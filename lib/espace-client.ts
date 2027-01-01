import { cookies } from "next/headers"
import type { NextRequest } from "next/server"

// Espace client : le CRM vérifie l'e-mail (code à usage unique) et délivre une session limitée aux
// dossiers TempAssur de cette adresse. Le site ne fait que garder ce jeton dans un cookie illisible
// par le navigateur et le renvoyer au CRM.
export const ESPACE_COOKIE = "tempassur_client"

export type StatutClient =
  | "RECUE"
  | "EN_TRAITEMENT"
  | "INFO_MANQUANTE"
  | "PAIEMENT"
  | "PRET"
  | "EXPIRE"
  | "RESILIE"
  | "NON_FINALISEE"

export interface FichierClient {
  id: string
  genre: "document" | "facture"
  nom: string
  taille: number | null
  date: string
}

export interface MessageClient {
  id: string
  deClient: boolean
  date: string
  // Vide si le message ne contient que des fichiers.
  texte: string
  // `id` : null si le fichier ne peut plus être ouvert.
  fichiers: { id: string | null; nom: string; taille: number | null }[]
}

export interface DossierClient {
  id: string
  genre: "contrat" | "demande"
  numero: string | null
  statut: StatutClient
  vehicule: string | null
  immatriculation: string | null
  dateDebut: string | null
  dateFin: string | null
  montant: number | null
  creeLe: string
  // `id` : demande de l'équipe à laquelle le fichier envoyé répondra.
  aFournir: { id: string | null; nom: string; refuse: boolean }[]
  fichiers: FichierClient[]
  messages: MessageClient[]
}

export interface EspaceClient {
  email: string
  prenom: string | null
  dossiers: DossierClient[]
}

/** Appel serveur à serveur avec la clé partenaire (demande de code, connexion). */
export async function appelerEspace(chemin: "code" | "connexion", corps: Record<string, unknown>): Promise<Response> {
  const base = process.env.CRM_API_URL
  const cle = process.env.CRM_PARTNER_API_KEY
  if (!base || !cle) throw new Error("CRM_API_URL or CRM_PARTNER_API_KEY is not set")
  return fetch(`${base}/api/espace-client/${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${cle}` },
    body: JSON.stringify(corps),
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  })
}

/** Transmet au CRM une action du client connecté, avec sa session. */
export async function relayerEspace(req: NextRequest, chemin: "messages" | "depot"): Promise<{ statut: number; corps: unknown }> {
  const jeton = req.cookies.get(ESPACE_COOKIE)?.value
  if (!jeton) return { statut: 401, corps: null }
  try {
    const res = await fetch(`${process.env.CRM_API_URL}/api/espace-client/${chemin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${jeton}` },
      body: await req.text(),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    })
    return { statut: res.status >= 500 ? 502 : res.status, corps: await res.json().catch(() => null) }
  } catch (err) {
    console.error(`[espace-client] ${chemin}`, err instanceof Error ? err.message : err)
    return { statut: 502, corps: null }
  }
}

/** Adresse IP du visiteur : le CRM ne voit que celle du serveur et en a besoin pour limiter les essais. */
export const ipVisiteur = (req: NextRequest) =>
  req.headers.get("x-real-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? undefined

export type LectureEspace = { etat: "ok"; espace: EspaceClient } | { etat: "deconnecte" } | { etat: "indisponible" }

export async function lireEspace(): Promise<LectureEspace> {
  const jeton = (await cookies()).get(ESPACE_COOKIE)?.value
  if (!jeton) return { etat: "deconnecte" }
  try {
    const res = await fetch(`${process.env.CRM_API_URL}/api/espace-client`, {
      headers: { Authorization: `Bearer ${jeton}` },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    })
    if (res.status === 401) return { etat: "deconnecte" }
    if (!res.ok) return { etat: "indisponible" }
    return { etat: "ok", espace: (await res.json()) as EspaceClient }
  } catch {
    return { etat: "indisponible" }
  }
}
