import { getStoredCookieConsent } from "@/lib/cookie-consent"

// Origine web de la visite : d'où vient le visiteur (référent, paramètres UTM, identifiants de
// clic publicitaire, page d'atterrissage). Captée à l'arrivée, sans rien demander au client, et
// transmise au CRM à la création du devis (lib/devis.ts → /api/create-devis).
//
// Conservation :
// - pendant la visite : en mémoire seulement (rien n'est écrit dans le navigateur) ;
// - 30 jours, pour les visites suivantes : dans le navigateur, uniquement si le visiteur a
//   accepté les cookies sur le bandeau. S'il refuse (ou revient sur son choix), la valeur
//   enregistrée est effacée.
// Un passage direct ultérieur n'écrase jamais une origine déjà enregistrée.

export interface WebOrigin {
  referrer: string | null
  utmSource: string | null
  utmMedium: string | null
  utmCampaign: string | null
  utmContent: string | null
  utmTerm: string | null
  gclid: string | null
  fbclid: string | null
  landing: string | null
  capturedAt: string
}

export const WEB_ORIGIN_STORAGE_KEY = "tempassur-web-origin"
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

// Retours de paiement et d'authentification bancaire : ce ne sont pas des origines de visite.
const IGNORED_REFERRERS = ["stripe.com", "stripe.network", "paypal.com"]

let current: WebOrigin | null = null

const cut = (value: string | null | undefined, max: number) => (value ? value.trim().slice(0, max) || null : null)

/** Référent externe, sans paramètres ; null si absent, interne au site ou à ignorer. */
function externalReferrer(): string | null {
  if (!document.referrer) return null
  try {
    const url = new URL(document.referrer)
    const host = url.hostname.toLowerCase()
    if (!host || host === window.location.hostname.toLowerCase()) return null
    if (IGNORED_REFERRERS.some((d) => host === d || host.endsWith(`.${d}`))) return null
    if (url.protocol !== "http:" && url.protocol !== "https:") return cut(`${url.protocol}//${host}/`, 500)
    return cut(`${url.origin}${url.pathname}`, 500)
  } catch {
    return null
  }
}

function readVisit(): WebOrigin {
  const params = new URLSearchParams(window.location.search)
  const param = (name: string, max = 200) => cut(params.get(name), max)
  return {
    referrer: externalReferrer(),
    utmSource: param("utm_source"),
    utmMedium: param("utm_medium"),
    utmCampaign: param("utm_campaign"),
    utmContent: param("utm_content"),
    utmTerm: param("utm_term"),
    gclid: param("gclid", 500),
    fbclid: param("fbclid", 500),
    landing: cut(window.location.pathname, 300),
    capturedAt: new Date().toISOString(),
  }
}

/** La visite apporte-t-elle une information d'origine (autre qu'un accès direct) ? */
function hasSignal(o: WebOrigin): boolean {
  return !!(o.referrer || o.utmSource || o.utmMedium || o.utmCampaign || o.utmContent || o.utmTerm || o.gclid || o.fbclid)
}

function readStored(): WebOrigin | null {
  try {
    if (getStoredCookieConsent() !== "granted") return null
    const raw = window.localStorage.getItem(WEB_ORIGIN_STORAGE_KEY)
    if (!raw) return null
    const stored = JSON.parse(raw) as Partial<WebOrigin> | null
    const at = stored && typeof stored.capturedAt === "string" ? Date.parse(stored.capturedAt) : NaN
    if (!stored || Number.isNaN(at) || Date.now() - at > MAX_AGE_MS) {
      window.localStorage.removeItem(WEB_ORIGIN_STORAGE_KEY)
      return null
    }
    const text = (v: unknown, max: number) => (typeof v === "string" ? cut(v, max) : null)
    return {
      referrer: text(stored.referrer, 500),
      utmSource: text(stored.utmSource, 200),
      utmMedium: text(stored.utmMedium, 200),
      utmCampaign: text(stored.utmCampaign, 200),
      utmContent: text(stored.utmContent, 200),
      utmTerm: text(stored.utmTerm, 200),
      gclid: text(stored.gclid, 500),
      fbclid: text(stored.fbclid, 500),
      landing: text(stored.landing, 300),
      capturedAt: stored.capturedAt as string,
    }
  } catch {
    return null
  }
}

/** Écrit (cookies acceptés) ou efface (refusés / pas encore de choix) l'origine dans le navigateur. */
export function syncWebOriginStorage() {
  try {
    if (current && getStoredCookieConsent() === "granted") {
      window.localStorage.setItem(WEB_ORIGIN_STORAGE_KEY, JSON.stringify(current))
    } else {
      window.localStorage.removeItem(WEB_ORIGIN_STORAGE_KEY)
    }
  } catch {
    // Stockage indisponible (navigation privée, quota) : l'origine reste en mémoire.
  }
}

/**
 * À appeler à l'arrivée sur la première page. Une fois par chargement : les pages suivantes
 * de la même visite ne changent rien.
 */
export function captureWebOrigin() {
  if (current || typeof window === "undefined") return
  const visit = readVisit()
  const stored = readStored()
  // Nouvelle information d'origine : elle remplace l'ancienne. Accès direct : on garde
  // l'origine déjà enregistrée s'il y en a une (moins de 30 jours).
  current = hasSignal(visit) || !stored ? visit : stored
  syncWebOriginStorage()
}

/** Origine de la visite en cours (captée au besoin). Jamais d'erreur : au pire, un accès direct. */
export function getWebOrigin(): WebOrigin | null {
  if (typeof window === "undefined") return null
  try {
    captureWebOrigin()
  } catch {
    // Ne doit jamais empêcher une souscription.
  }
  return current
}
