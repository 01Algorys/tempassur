import { paysLabel } from "@/lib/admin/pays"
import type { ClientRecord } from "@/lib/admin/crm-types"
import { MOTIF_SOUSCRIPTION_LABELS_FR, MOTIF_SOUSCRIPTION_VALUES } from "@/lib/motif-souscription"
import { TIER_LABELS } from "@/lib/admin/labels"
import { getPricingConfig } from "@/lib/pricing"
import { VEHICLE_SLUGS, type VehicleSlug } from "@/types"

const isVehicleSlug = (s: string): s is VehicleSlug => (VEHICLE_SLUGS as readonly string[]).includes(s)

// Catalogue des formulaires devis/contrat par catégorie. Une seule source pour
// le formulaire (dossier-form), la fiche détail (dossier-details) et les
// exports (export-columns) : ajouter un champ ici le fait apparaître partout.
// Les valeurs saisies sont stockées dans Devis/Contrat.details (JSON) côté CRM.

export type Categorie = "TEMPASSUR" | "VITRE_ASSUR" | "AUTRE"

export type FieldType = "text" | "textarea" | "number" | "date" | "time" | "boolean" | "select" | "pays"

export interface Option {
  value: string
  label: string
}

export interface FieldDef {
  key: string
  label: string
  type: FieldType
  options?: Option[]
  section: string
  // Affiché seulement si la condition est vraie (valeurs courantes du formulaire).
  showIf?: (details: Record<string, unknown>, sousCategorie: string) => boolean
  // Sur un contrat, ce champ correspond à une vraie colonne du CRM (lue par
  // wn-conseil-web-app) plutôt qu'à une clé de `details`.
  contratColumn?: "marque" | "modele" | "immatriculation" | "dateEffet" | "dureeJours"
  full?: boolean
  // Nécessaire pour envoyer le devoir de conseil (le dossier s'enregistre sans).
  requis?: boolean
  // Ancien champ, plus proposé à la saisie. `client` : colonne de la fiche client qui garde la valeur.
  // Ce qui est déjà enregistré reste en base et s'affiche comme « ancienne valeur » s'il diffère.
  ancien?: { client?: keyof ClientRecord }
}

export interface CategorieDef {
  value: Categorie
  label: string
  sousCategorieLabel: string
  // Liste fermée de sous-catégories ; absente = saisie libre (catégorie "Autre").
  sousCategories?: Option[]
  fields: FieldDef[]
}

export const CATEGORIE_LABELS: Record<Categorie, string> = {
  TEMPASSUR: "TempAssur",
  VITRE_ASSUR: "Vitre Assur",
  AUTRE: "Autre",
}

const opts = (labels: string[]): Option[] => labels.map((l) => ({ value: l, label: l }))

export const TERRITORY_OPTIONS: Option[] = [
  { value: "metropole", label: "France métropolitaine" },
  { value: "guadeloupe", label: "Guadeloupe" },
  { value: "martinique", label: "Martinique" },
  { value: "guyane", label: "Guyane" },
  { value: "reunion", label: "La Réunion" },
  { value: "mayotte", label: "Mayotte" },
  { value: "saint-martin", label: "Saint-Martin" },
  { value: "saint-barthelemy", label: "Saint-Barthélemy" },
  { value: "saint-pierre-et-miquelon", label: "Saint-Pierre-et-Miquelon" },
]

export const territoireLabel = (valeur: string | null | undefined) =>
  TERRITORY_OPTIONS.find((t) => t.value === valeur)?.label ?? valeur ?? ""

/** Usage refusé par les assureurs temporaires : le devoir de conseil ne peut pas partir. */
export const USAGE_TRANSPORT = "transport-livraison"

const tierOptions = (values: string[]): Option[] => values.map((v) => ({ value: v, label: TIER_LABELS[v] ?? v }))

// --- TempAssur : mêmes champs que le tunnel de souscription -----------------

export const TEMPASSUR_SOUS_CATEGORIES: Option[] = [
  { value: "automobiles", label: "Automobile" },
  { value: "poids-lourds", label: "Poids lourd" },
  { value: "camping-cars", label: "Camping-car" },
  { value: "quadricycles", label: "Quadricycles" },
  { value: "bus-autocars", label: "Bus, autocars" },
  { value: "tracteurs-agricoles", label: "Tracteur agricole" },
  { value: "remorques", label: "Remorques" },
  { value: "assurance-frontiere", label: "Assurance frontière" },
]

// Assuré / conducteur qui n'est pas le souscripteur (cas exceptionnel) : clés lues par le devoir de
// conseil, voir wane-conseil-api lib/conseil-champs.ts.
export const ASSURE_DIFFERENT = "assureDifferent"
const assure = (key: string, label: string, type: FieldType, requis = true): FieldDef => ({
  key,
  label,
  type,
  section: "Assuré / conducteur",
  showIf: (d) => d[ASSURE_DIFFERENT] === true,
  requis,
})

const ancien = (key: string, label: string, type: FieldType, client: keyof ClientRecord, options?: Option[]): FieldDef => ({
  key,
  label,
  type,
  options,
  section: "Anciennes valeurs",
  ancien: { client },
})

const TEMPASSUR_FIELDS: FieldDef[] = [
  {
    key: "ptacTier",
    label: "Poids (PTAC)",
    type: "select",
    options: [
      { value: "moins-3500kg", label: "3,5 t ou moins" },
      { value: "plus-3500kg", label: "Plus de 3,5 t" },
    ],
    section: "Véhicule",
    // Le tarif ne dépend du poids que pour les camping-cars ; le devoir de conseil en a besoin aussi pour les remorques.
    showIf: (_d, s) => isVehicleSlug(s) && (getPricingConfig(s).needsPtacTier || s === "remorques"),
  },
  {
    key: "cvTier",
    label: "Puissance fiscale",
    type: "select",
    options: tierOptions(["moins-16cv", "moins-30cv", "plus-30cv"]),
    section: "Véhicule",
    showIf: (_d, s) => isVehicleSlug(s) && getPricingConfig(s).needsCvTier,
  },
  {
    key: "quadSubtype",
    label: "Type de quadricycle",
    type: "select",
    options: tierOptions(["voiturette-sans-permis", "buggy", "quad-avec-permis"]),
    section: "Véhicule",
    showIf: (_d, s) => isVehicleSlug(s) && getPricingConfig(s).needsQuadSubtype,
  },
  { key: "marque", label: "Marque", type: "text", section: "Véhicule", contratColumn: "marque", requis: true },
  { key: "modele", label: "Modèle", type: "text", section: "Véhicule", contratColumn: "modele", requis: true },
  { key: "immatriculation", label: "Immatriculation", type: "text", section: "Véhicule", contratColumn: "immatriculation", requis: true },
  { key: "paysImmatriculation", label: "Pays d'immatriculation", type: "pays", section: "Véhicule", requis: true },
  {
    key: "territoireImmatriculation",
    label: "Territoire d'immatriculation",
    type: "select",
    options: TERRITORY_OPTIONS,
    section: "Véhicule",
    showIf: (d) => d.paysImmatriculation === "FR",
  },
  { key: "dateMiseEnCirculation", label: "1ère mise en circulation", type: "date", section: "Véhicule" },
  { key: "carteGriseBarree", label: "Carte grise barrée", type: "boolean", section: "Véhicule" },
  { key: "estVehiculeLocation", label: "Véhicule de location", type: "boolean", section: "Véhicule" },
  {
    key: "nomAgenceLocation",
    label: "Agence de location",
    type: "text",
    section: "Véhicule",
    showIf: (d) => d.estVehiculeLocation === true,
  },

  { key: "dateEffet", label: "Date d'effet", type: "date", section: "Durée & effet", contratColumn: "dateEffet" },
  { key: "heureEffet", label: "Heure d'effet", type: "time", section: "Durée & effet" },
  { key: "duree", label: "Durée (jours)", type: "number", section: "Durée & effet", contratColumn: "dureeJours" },

  {
    key: "motifSouscription",
    label: "Motif de souscription",
    type: "select",
    options: MOTIF_SOUSCRIPTION_VALUES.map((v) => ({ value: v, label: MOTIF_SOUSCRIPTION_LABELS_FR[v] })),
    section: "Besoins",
    requis: true,
  },
  {
    key: "motifSouscriptionAutre",
    label: "Motif (précision)",
    type: "text",
    section: "Besoins",
    showIf: (d) => d.motifSouscription === "autre",
  },
  {
    key: "usage",
    label: "Usage déclaré",
    type: "select",
    options: [
      { value: "prive-pro-occasionnel", label: "Privé ou professionnel occasionnel" },
      { value: USAGE_TRANSPORT, label: "Tournées, livraison, transport de personnes ou de marchandises" },
    ],
    section: "Besoins",
    requis: true,
  },
  { key: "optionAssistance", label: "Option assistance", type: "boolean", section: "Besoins" },
  { key: "optionGarantieConducteur", label: "Option garantie conducteur", type: "boolean", section: "Besoins" },
  { key: "autresInformations", label: "Autres informations", type: "textarea", section: "Besoins", full: true },

  assure("assureNom", "Nom", "text"),
  assure("assurePrenom", "Prénom", "text"),
  assure("assureDateNaissance", "Date de naissance", "date"),
  assure("assurePaysNaissance", "Pays de naissance", "pays", false),
  assure("assurePaysResidence", "Pays de résidence", "pays"),
  assure("assureNumeroPermis", "N° de permis", "text"),
  assure("assureDateObtentionPermis", "Date d'obtention du permis", "date"),
  assure("assurePaysPermis", "Pays du permis", "pays"),

  ancien("dateNaissance", "Date de naissance du conducteur", "date", "dateNaissance"),
  ancien("paysNaissance", "Pays de naissance", "pays", "paysNaissance"),
  ancien("paysResidence", "Pays de résidence", "pays", "paysResidence"),
  ancien("territoireResidence", "Territoire de résidence", "select", "territoireResidence", TERRITORY_OPTIONS),
  ancien("numeroPermis", "N° de permis", "text", "numeroPermis"),
  ancien("dateObtentionPermis", "Date d'obtention du permis", "date", "dateObtentionPermis"),
  ancien("paysObtentionPermis", "Pays d'obtention du permis", "pays", "paysPermis"),
  { key: "optionExtensionTn", label: "Option extension territoriale", type: "boolean", section: "Anciennes valeurs", ancien: {} },
]

/** Clés d'un assuré / conducteur différent, effacées quand il redevient le souscripteur. */
export const CLES_ASSURE = [ASSURE_DIFFERENT, ...TEMPASSUR_FIELDS.filter((f) => f.section === "Assuré / conducteur").map((f) => f.key)]

// --- Vitre Assur : questions du formulaire de devis du site vitre-assur ------

export const VITRE_ASSUR_SOUS_CATEGORIES: Option[] = [
  { value: "auto", label: "Auto" },
  { value: "taxi-vtc", label: "Taxi / VTC" },
  { value: "moto", label: "Moto" },
  { value: "decennale", label: "Décennale" },
  { value: "rc-pro", label: "RC Pro" },
  { value: "emprunteur", label: "Emprunteur" },
  { value: "sante", label: "Santé" },
  { value: "habitation", label: "Habitation" },
]

const forProduct = (...products: string[]) => (_d: Record<string, unknown>, s: string) => products.includes(s)

const VITRE_ASSUR_FIELDS: FieldDef[] = [
  // Questions propres au produit
  { key: "vehicule", label: "Type de véhicule", type: "select", options: opts(["Citadine", "Berline / SUV", "Utilitaire", "Véhicule de collection"]), section: "Besoin", showIf: forProduct("auto") },
  { key: "formule", label: "Formule souhaitée", type: "select", options: opts(["Au tiers", "Intermédiaire", "Tous risques", "Je ne sais pas"]), section: "Besoin", showIf: forProduct("auto") },
  { key: "profil", label: "Profil conducteur", type: "select", options: opts(["Bonus", "Jeune permis (< 3 ans)", "Malus", "Résilié"]), section: "Besoin", showIf: forProduct("auto") },
  { key: "activite", label: "Activité", type: "select", options: opts(["VTC", "Taxi", "Taxi conventionné", "Flotte / société"]), section: "Besoin", showIf: forProduct("taxi-vtc") },
  { key: "anciennete", label: "Ancienneté de l'activité", type: "select", options: opts(["Création", "Moins de 2 ans", "2 à 5 ans", "Plus de 5 ans"]), section: "Besoin", showIf: forProduct("taxi-vtc") },
  { key: "cylindree", label: "Cylindrée", type: "select", options: opts(["50 cm³ / scooter", "125 cm³", "Moins de 600 cm³", "600 cm³ et plus"]), section: "Besoin", showIf: forProduct("moto") },
  { key: "permis", label: "Permis", type: "select", options: opts(["Permis B + formation", "A1", "A2", "A"]), section: "Besoin", showIf: forProduct("moto") },
  { key: "usage", label: "Usage principal", type: "select", options: opts(["Loisir", "Trajets quotidiens", "Professionnel"]), section: "Besoin", showIf: forProduct("moto") },
  { key: "metier", label: "Corps de métier", type: "select", options: opts(["Gros œuvre / maçonnerie", "Plomberie / chauffage", "Électricité", "Second œuvre / finitions", "Toiture / étanchéité", "Autre"]), section: "Besoin", showIf: forProduct("decennale") },
  { key: "ancienneteEntreprise", label: "Ancienneté de l'entreprise", type: "select", options: opts(["Création", "Moins de 3 ans", "3 ans et plus"]), section: "Besoin", showIf: forProduct("decennale") },
  { key: "secteur", label: "Secteur d'activité", type: "select", options: opts(["Conseil / services", "Informatique / digital", "Commerce", "Santé / bien-être", "Artisanat", "Autre"]), section: "Besoin", showIf: forProduct("rc-pro") },
  { key: "chiffreAffaires", label: "Chiffre d'affaires annuel", type: "select", options: opts(["Moins de 50 k€", "50 à 200 k€", "200 k€ à 1 M€", "Plus de 1 M€"]), section: "Besoin", showIf: forProduct("rc-pro") },
  { key: "projet", label: "Projet", type: "select", options: opts(["Nouveau prêt", "Changer d'assurance (prêt en cours)", "Rachat de crédit"]), section: "Besoin", showIf: forProduct("emprunteur") },
  { key: "montantEmprunte", label: "Montant emprunté", type: "select", options: opts(["Moins de 150 k€", "150 à 300 k€", "300 à 500 k€", "Plus de 500 k€"]), section: "Besoin", showIf: forProduct("emprunteur") },
  { key: "emprunteurs", label: "Nombre d'emprunteurs", type: "select", options: opts(["Seul(e)", "À deux"]), section: "Besoin", showIf: forProduct("emprunteur") },
  { key: "beneficiaires", label: "Personnes à couvrir", type: "select", options: opts(["Moi seul(e)", "En couple", "Famille", "Senior"]), section: "Besoin", showIf: forProduct("sante") },
  { key: "priorite", label: "Priorité", type: "select", options: opts(["Hospitalisation", "Optique", "Dentaire", "Médecines douces"]), section: "Besoin", showIf: forProduct("sante") },
  { key: "logement", label: "Type de logement", type: "select", options: opts(["Appartement", "Maison", "Résidence secondaire", "Bien mis en location"]), section: "Besoin", showIf: forProduct("habitation") },
  { key: "occupant", label: "Occupant", type: "select", options: opts(["Locataire", "Propriétaire occupant", "Propriétaire non occupant"]), section: "Besoin", showIf: forProduct("habitation") },
  { key: "pieces", label: "Nombre de pièces", type: "select", options: opts(["1 – 2", "3 – 4", "5 et plus"]), section: "Besoin", showIf: forProduct("habitation") },

  // Questions communes à tous les produits
  { key: "statutProfessionnel", label: "Vous êtes", type: "select", options: opts(["Particulier", "Indépendant / auto-entrepreneur", "Profession libérale", "Entreprise / société"]), section: "Situation" },
  { key: "echeance", label: "Échéance souhaitée", type: "select", options: opts(["Dès que possible", "Dans le mois", "Dans 1 à 3 mois", "Je me renseigne"]), section: "Situation" },
  { key: "dejaAssure", label: "Actuellement assuré(e)", type: "select", options: opts(["Oui", "Non", "Contrat résilié par l'assureur"]), section: "Situation" },
  { key: "creneauRappel", label: "Créneau de rappel", type: "select", options: opts(["Peu importe", "Matin (9h – 12h)", "Midi (12h – 14h)", "Après-midi (14h – 17h)", "Fin de journée (17h – 19h)"]), section: "Situation" },
  { key: "compagnie", label: "Compagnie", type: "text", section: "Situation" },
  { key: "precisions", label: "Précisions", type: "textarea", section: "Situation", full: true },
]

// --- Autre : saisie libre -----------------------------------------------------

const AUTRE_FIELDS: FieldDef[] = [
  { key: "compagnie", label: "Compagnie", type: "text", section: "Contrat" },
  { key: "typeContrat", label: "Type de contrat", type: "text", section: "Contrat" },
  { key: "garanties", label: "Garanties", type: "textarea", section: "Contrat", full: true },
  { key: "description", label: "Description", type: "textarea", section: "Contrat", full: true },
]

export const CATEGORIES: Record<Categorie, CategorieDef> = {
  TEMPASSUR: {
    value: "TEMPASSUR",
    label: CATEGORIE_LABELS.TEMPASSUR,
    sousCategorieLabel: "Type de véhicule",
    sousCategories: TEMPASSUR_SOUS_CATEGORIES,
    fields: TEMPASSUR_FIELDS,
  },
  VITRE_ASSUR: {
    value: "VITRE_ASSUR",
    label: CATEGORIE_LABELS.VITRE_ASSUR,
    sousCategorieLabel: "Produit",
    sousCategories: VITRE_ASSUR_SOUS_CATEGORIES,
    fields: VITRE_ASSUR_FIELDS,
  },
  AUTRE: {
    value: "AUTRE",
    label: CATEGORIE_LABELS.AUTRE,
    sousCategorieLabel: "Type d'assurance",
    fields: AUTRE_FIELDS,
  },
}

export const CATEGORIE_OPTIONS: Option[] = Object.values(CATEGORIES).map((c) => ({ value: c.value, label: c.label }))

export function sousCategorieLabel(categorie: string | null | undefined, sousCategorie: string | null | undefined) {
  if (!sousCategorie) return ""
  const def = categorie ? CATEGORIES[categorie as Categorie] : undefined
  return def?.sousCategories?.find((o) => o.value === sousCategorie)?.label ?? sousCategorie
}

// Valeur d'un champ "details" formatée pour l'affichage/l'export.
export function formatDetailValue(field: FieldDef | undefined, value: unknown): string {
  if (value === null || value === undefined || value === "") return ""
  if (field?.type === "boolean" || typeof value === "boolean") return value ? "Oui" : "Non"
  if (field?.type === "pays") return paysLabel(String(value))
  if (field?.type === "select") return field.options?.find((o) => o.value === value)?.label ?? String(value)
  if (field?.type === "date" && typeof value === "string") {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? value : d.toLocaleDateString("fr-FR")
  }
  if (typeof value === "object") return JSON.stringify(value)
  return String(value)
}

// Tous les champs de toutes les catégories, dédoublonnés par clé — utilisé
// par les exports "tous les champs" (une colonne par clé de details).
export function allDetailFields(): FieldDef[] {
  const seen = new Map<string, FieldDef>()
  for (const cat of Object.values(CATEGORIES)) {
    for (const f of cat.fields) if (!seen.has(f.key)) seen.set(f.key, f)
  }
  return [...seen.values()]
}

export const NATURE_REMUNERATION_OPTIONS: Option[] = [
  { value: "FRAIS_COURTIER", label: "Encaissement frais courtier" },
  { value: "FRAIS_ASSUREUR", label: "Encaissement frais assureur" },
  { value: "COMMISSION_COURTIER", label: "Encaissement commission courtier" },
  { value: "COMMISSION_ASSUREUR", label: "Encaissement commission assureur" },
]

export function natureRemunerationLabel(value: string | null | undefined) {
  return NATURE_REMUNERATION_OPTIONS.find((o) => o.value === value)?.label ?? ""
}
