import type { Categorie } from "@/lib/admin/categories"
import type { Reference } from "@/lib/admin/crm-types"

// Branches proposées dans le formulaire contrat/devis : le classement métier des nouveaux dossiers.
// Les codes sont ceux du CRM (wane-conseil-api, lib/dossier-schema.ts).
export const BRANCHE_OPTIONS = [
  { value: "ASSURANCE_TEMPORAIRE", label: "Assurance temporaire" },
  { value: "AUTOMOBILE", label: "Automobile" },
  { value: "COMPLEMENTAIRE_SANTE", label: "Complémentaire santé" },
  { value: "DEUX_ROUES", label: "Deux-roues" },
  { value: "EMPRUNTEUR", label: "Emprunteur" },
  { value: "FAMILLE", label: "Famille" },
  { value: "HABITATION", label: "Habitation" },
  { value: "LOISIR", label: "Loisir" },
  { value: "PROFESSIONNEL", label: "Professionnel" },
  { value: "PREVOYANCE", label: "Prévoyance" },
  { value: "PREVOYANCE_TNS", label: "Prévoyance TNS" },
  { value: "RISQUES_DIVERS", label: "Risques divers" },
  { value: "SANTE_ANIMALE", label: "Santé animale" },
  { value: "AUTRE", label: "Autre" },
] as const

export type Branche = (typeof BRANCHE_OPTIONS)[number]["value"]

export function brancheLabel(branche: string | null | undefined, precision?: string | null): string {
  if (!branche) return ""
  const label = BRANCHE_OPTIONS.find((o) => o.value === branche)?.label ?? branche
  return branche === "AUTRE" && precision ? `${label} : ${precision}` : label
}

// Formulaire de détails affiché pour une branche. `categorie` (TempAssur / Vitre Assur / Autre) reste
// le sélecteur technique des champs de détails ; il se déduit de la branche choisie.
const FORMULAIRE: Record<Branche, { categorie: Categorie; sousCategorie?: string }> = {
  ASSURANCE_TEMPORAIRE: { categorie: "TEMPASSUR" },
  AUTOMOBILE: { categorie: "VITRE_ASSUR", sousCategorie: "auto" },
  COMPLEMENTAIRE_SANTE: { categorie: "VITRE_ASSUR", sousCategorie: "sante" },
  DEUX_ROUES: { categorie: "VITRE_ASSUR", sousCategorie: "moto" },
  EMPRUNTEUR: { categorie: "VITRE_ASSUR", sousCategorie: "emprunteur" },
  HABITATION: { categorie: "VITRE_ASSUR", sousCategorie: "habitation" },
  // Professionnel : taxi/VTC, décennale ou RC Pro, à préciser dans le formulaire.
  PROFESSIONNEL: { categorie: "VITRE_ASSUR" },
  FAMILLE: { categorie: "AUTRE" },
  LOISIR: { categorie: "AUTRE" },
  PREVOYANCE: { categorie: "AUTRE" },
  PREVOYANCE_TNS: { categorie: "AUTRE" },
  RISQUES_DIVERS: { categorie: "AUTRE" },
  SANTE_ANIMALE: { categorie: "AUTRE" },
  AUTRE: { categorie: "AUTRE" },
}

export const formulairePourBranche = (branche: Branche) => FORMULAIRE[branche]

// Sous-catégories proposées pour préciser le formulaire d'une branche (absent = toutes).
export const SOUS_CATEGORIES_PAR_BRANCHE: Partial<Record<Branche, string[]>> = {
  PROFESSIONNEL: ["taxi-vtc", "decennale", "rc-pro"],
}

// Produit de l'assurance temporaire -> type de véhicule du formulaire TempAssur, pour ne pas le saisir deux fois.
const TYPE_VEHICULE_PAR_PRODUIT: Record<string, string> = {
  automobile: "automobiles",
  "poids lourd": "poids-lourds",
  "camping-car": "camping-cars",
  quad: "quadricycles",
  "voiturette sans permis": "quadricycles",
  buggy: "quadricycles",
  bus: "bus-autocars",
  "tracteur agricole": "tracteurs-agricoles",
  remorque: "remorques",
  "assurance frontière": "assurance-frontiere",
}
export const typeVehiculePourProduit = (nom: string | null | undefined) => (nom ? TYPE_VEHICULE_PAR_PRODUIT[nom.trim().toLowerCase()] : undefined)

// L'entrée « Autre » d'une liste de référence ouvre un champ de précision libre.
export const isAutre = (ref: { nom: string } | null | undefined) => !!ref && ref.nom.trim().toLowerCase() === "autre"

// +Simple travaille avec plusieurs assureurs : lui seul demande de préciser lequel.
export const demandeAssureur = (distributeur: Reference | null | undefined) => distributeur?.code === "PLUS_SIMPLE"
export const ASSUREUR_OPTIONS = [
  { value: "WAKAM", label: "Wakam" },
  { value: "BALCIA", label: "Balcia" },
]
export const assureurLabel = (code: string | null | undefined) =>
  ASSUREUR_OPTIONS.find((o) => o.value === code)?.label ?? code ?? ""

interface DossierClasse {
  produits?: Reference[]
  produit?: Reference | null
  produitRef?: Reference | null
  produitAutre?: string | null
  distributeur?: Reference | null
  distributeurAutre?: string | null
}

// Produits d'un dossier, pour l'affichage : « Autre » est remplacé par sa précision quand elle existe.
// Un dossier antérieur à la sélection multiple ressort avec son produit unique.
export function produitsLabels(record: DossierClasse): string[] {
  const list = record.produits?.length ? record.produits : [record.produit ?? record.produitRef].filter((p): p is Reference => !!p)
  return list.map((p) => (isAutre(p) && record.produitAutre ? `Autre : ${record.produitAutre}` : p.nom))
}

export function distributeurLabel(record: DossierClasse): string {
  const d = record.distributeur
  if (!d) return ""
  return isAutre(d) && record.distributeurAutre ? `Autre : ${record.distributeurAutre}` : d.nom
}
