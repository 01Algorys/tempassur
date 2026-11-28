// Origine web d'une souscription en ligne : captée automatiquement par le site à l'arrivée du
// visiteur (référent, paramètres UTM, identifiants de clic publicitaire, page d'atterrissage)
// et enregistrée par le CRM à la création du devis / contrat. Lecture seule : rien ne se
// saisit à la main ici. Distincte du champ « Source », qui se choisit dans le CRM.

export interface OrigineWeb {
  referrer?: string | null
  utmSource?: string | null
  utmMedium?: string | null
  utmCampaign?: string | null
  utmContent?: string | null
  utmTerm?: string | null
  gclid?: string | null
  fbclid?: string | null
  landing?: string | null
  capturedAt?: string | null
}

export const ORIGINE_CANAL_OPTIONS = [
  { value: "recherche", label: "Moteur de recherche" },
  { value: "publicite", label: "Publicité payante" },
  { value: "reseaux-sociaux", label: "Réseaux sociaux" },
  { value: "ia", label: "IA" },
  { value: "email", label: "Email" },
  { value: "campagne", label: "Autre campagne" },
  { value: "site-referent", label: "Autre site" },
  { value: "direct", label: "Direct" },
] as const

const BADGE_CLASSES: Record<string, string> = {
  recherche: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
  publicite: "bg-violet-100 text-violet-800 dark:bg-violet-950 dark:text-violet-300",
  "reseaux-sociaux": "bg-pink-100 text-pink-800 dark:bg-pink-950 dark:text-pink-300",
  ia: "bg-teal-100 text-teal-800 dark:bg-teal-950 dark:text-teal-300",
  email: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
}

export const origineCanalBadgeClass = (canal: string) => BADGE_CLASSES[canal] ?? "bg-muted text-foreground"

/** Libellé du canal ; chaîne vide si l'origine n'a pas été captée. */
export function origineCanalLabel(canal: string | null | undefined): string {
  if (!canal) return ""
  return ORIGINE_CANAL_OPTIONS.find((o) => o.value === canal)?.label ?? canal
}

type AvecOrigine = { origineCanal?: string | null; origineWeb?: OrigineWeb | null }

function referrerHost(referrer: string | null | undefined): string {
  if (!referrer) return ""
  try {
    return new URL(referrer).hostname.replace(/^www\./, "")
  } catch {
    return referrer
  }
}

/** Précision affichée à côté du canal : la source UTM, sinon la régie publicitaire ou le site référent. */
export function origineDetail(record: AvecOrigine): string {
  const o = record.origineWeb
  if (!o) return ""
  if (o.utmSource) return o.utmCampaign ? `${o.utmSource} · ${o.utmCampaign}` : o.utmSource
  if (o.gclid) return "Google Ads"
  if (o.fbclid) return "Meta (Facebook / Instagram)"
  return referrerHost(o.referrer)
}

/** « Publicité payante — google · ete-2027 » ; chaîne vide si non captée. */
export function origineResume(record: AvecOrigine): string {
  const label = origineCanalLabel(record.origineCanal)
  if (!label) return ""
  const detail = origineDetail(record)
  return detail ? `${label} — ${detail}` : label
}

/** Lignes du bloc « Origine web » et colonnes d'export (mêmes libellés). */
export const ORIGINE_WEB_FIELDS: { key: keyof OrigineWeb; label: string }[] = [
  { key: "referrer", label: "Référent (page d'où vient le visiteur)" },
  { key: "landing", label: "Page d'atterrissage" },
  { key: "utmSource", label: "utm_source" },
  { key: "utmMedium", label: "utm_medium" },
  { key: "utmCampaign", label: "utm_campaign" },
  { key: "utmContent", label: "utm_content" },
  { key: "utmTerm", label: "utm_term" },
  { key: "gclid", label: "gclid (clic Google Ads)" },
  { key: "fbclid", label: "fbclid (clic Meta)" },
]
