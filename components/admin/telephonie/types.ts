export interface AppelRecord {
  id: string
  sens: "ENTRANT" | "SORTANT"
  statut: "EN_COURS" | "REPONDU" | "MANQUE" | "MESSAGERIE"
  debutLe: string
  dureeSecondes: number | null
  numeroClient: string | null
  numeroLigne: string | null
  utilisateurNom: string | null
  /** EFFACE : numéro et note effacés à la demande de la personne. */
  rattachement: "AUTO" | "MANUEL" | "PLUSIEURS" | "AUCUN" | "EFFACE"
  note: string | null
  enregistrementStatut: "DISPONIBLE" | "STOCKE" | "DESACTIVE" | "PURGE" | "ERREUR" | null
  enregistrementSecondes: number | null
  purgeLe: string | null
  client: { id: string; nom: string | null; prenom: string | null; raisonSociale: string | null; statutRelation: "PROSPECT" | "CLIENT" } | null
  lead: { id: string; firstName: string; lastName: string } | null
  modifiable: boolean
  ecoutable: boolean
  enregistrementSupprimable: boolean
}

/** Fiche qui porte un numéro donné. */
export interface FicheTrouvee {
  genre: "client" | "prospect"
  id: string
  nom: string
  statutRelation: "PROSPECT" | "CLIENT" | null
  contratsEnCours: number
  tachesOuvertes: number
  /** Les premiers seulement, et rien si le compte n'a pas accès à la rubrique. */
  contrats: { id: string; numero: string; produit: string | null; dateFin: string }[]
  taches: { id: string; titre: string; echeance: string | null }[]
}

export interface EtatTelephonie {
  actif: boolean
  configuration: { notifications: boolean; api: boolean; chiffrement: boolean }
}

/** « 1 h 05 min », « 2 min 10 s », « 45 s ». */
export function dureeFmt(secondes: number): string {
  const h = Math.floor(secondes / 3600)
  const min = Math.floor((secondes % 3600) / 60)
  const s = Math.round(secondes % 60)
  if (h) return `${h} h ${String(min).padStart(2, "0")} min`
  return min ? `${min} min ${String(s).padStart(2, "0")} s` : `${s} s`
}

export const pluriel = (n: number, un: string, plusieurs: string) => `${n} ${n > 1 ? plusieurs : un}`

/** Page à afficher quand celle demandée vient de se vider (dernier appel traité), sinon null. */
export const pageDeRepli = (d: { appels: unknown[]; total: number; parPage: number }, page: number) =>
  d.appels.length || page === 1 ? null : Math.max(1, Math.min(page - 1, Math.ceil(d.total / d.parPage)))

/** Fiches qui portent ce numéro. En POST : le numéro ne doit figurer dans aucune adresse. */
export async function chercherFiches(numero: string): Promise<FicheTrouvee[]> {
  const res = await fetch("/api/admin/crm/appels/recherche", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ numero }),
  })
  if (!res.ok) throw new Error("La recherche de la fiche a échoué.")
  return ((await res.json()) as { fiches: FicheTrouvee[] }).fiches
}
