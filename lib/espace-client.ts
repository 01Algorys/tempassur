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
  aFournir: { nom: string; refuse: boolean }[]
  fichiers: FichierClient[]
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
