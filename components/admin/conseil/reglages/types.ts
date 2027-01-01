// Textes et données du devoir de conseil : même forme que lib/conseil/modeles.ts du CRM, qui vérifie tout.
export type Couche = "COMMUN" | "PRODUIT" | "CAS" | "INTERVENANT"
export type Contenu = Record<string, unknown>

export interface Intervenant extends Contenu {
  nom: string
  statut: string | null
  partenaires: string[]
  aCompleter: { champ: string; description: string }[]
  aVerifier: string[]
}

export interface Produit extends Contenu {
  libelle: string
  branches: string[]
  permis: boolean
  // Questions du formulaire reprises dans le document ; `cle` : leur nom dans les détails du dossier.
  champs: { cle: string; libelle: string; obligatoire: boolean }[]
  motifs: { code: string; libelle: string; precision: boolean }[]
  usages: { code: string; libelle: string; accepte: boolean }[]
  // `classe` : IPID du véhicule ; `classeLourd` : celui au-delà de 3,5 t.
  vehicules: { code: string; libelle: string; classe: string; classeLourd: string | null }[]
  obligations: string[]
}

export type Regle =
  | { code: "AGE_MINIMUM" | "PERMIS_MINIMUM"; ans: number }
  // null : pas encore saisi, refusé par le CRM.
  | { code: "FRANCHISE"; montant: number | null; ageMax: number | null; permisMoinsDe: number | null }
  | { code: "VEHICULE"; types: string[]; poids: string | null; niveau: "BLOQUANT" | "ALERTE"; message: string }
  | { code: "SOCIETE"; message: string }
  | { code: "PAYS"; pays: string[]; message: string }

export interface AnnexeAttendue {
  cle: string
  titre: string
  role: "IPID" | "CG" | "LISTE"
  // Véhicules concernés ; null : tous.
  classes: string[] | null
  option: "ASSISTANCE" | "CONDUCTEUR" | null
}

export interface Cas extends Contenu {
  titre: string
  produit: string
  // Repère du distributeur dans la liste du CRM, et assureur choisi sur le dossier (null : tous).
  distributeur: string
  assureur: string | null
  intervenants: { distributeur: string; grossiste: string | null; rc: string; defense: string | null; assistance: string | null }
  defense: { nom: string; texte: string } | null
  assistance: { nom: string; texte: string } | null
  conducteur: { nom: string; texte: string } | null
  declarations: string[]
  franchise: string | null
  renonciationAssistance: string | null
  regles: Regle[]
  annexes: AnnexeAttendue[]
}

export interface Modele<C extends Contenu = Contenu> {
  couche: Couche
  cle: string
  version: number
  contenu: C
  // null : version d'origine.
  auteurNom: string | null
  createdAt: string
}

export interface FichierAnnexe {
  id: string
  titre: string
  version: string
  valideDu: string | null
  valideAu: string | null
  actif: boolean
  pages: number
  auteurNom: string | null
  createdAt: string
  url: string
  enVigueur: boolean
}

export interface Piece {
  cle: string
  titre: string
  role: string
  cas: string[]
  fichiers: FichierAnnexe[]
}

export interface Reglages {
  peutModifier: boolean
  modeles: Modele[]
  distributeurs: { code: string; nom: string }[]
  annexes: Piece[]
}

/** Textes d'une couche, avec le type de leur contenu. */
export const deCouche = <C extends Contenu>(modeles: Modele[], couche: Couche) => modeles.filter((m) => m.couche === couche) as Modele<C>[]
