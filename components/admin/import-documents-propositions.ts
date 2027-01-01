import { CATEGORIES, formatDetailValue, sousCategorieLabel, type FieldDef } from "@/lib/admin/categories"
import type { ChampsLus, Emplacement } from "@/lib/admin/lecture-document"
import { codePays, texteSimple } from "@/lib/admin/pays"

// Ce qu'un document importé propose au formulaire. Fonctions sans effet : l'écran est dans import-documents.tsx.

/** Valeurs des champs du formulaire, par clé. */
export type ValeursFormulaire = Record<string, string>

export interface DocumentLu {
  emplacement: Emplacement
  champs: ChampsLus
  aVerifier: ChampsLus
}

export interface Proposition {
  cle: string
  label: string
  emplacement: Emplacement
  // Assez sûre pour remplir un champ vide ; sinon elle attend un clic.
  sure: boolean
  // Une seule clé le plus souvent ; l'adresse, le code postal et la ville vont ensemble.
  lu: ValeursFormulaire
  actuel: ValeursFormulaire
}

const ADRESSE = ["adresse", "codePostal", "ville"]

// Champ lu sur le permis ou la pièce d'identité -> champ de la fiche client, champ d'un autre conducteur.
const PERSONNE: [keyof ChampsLus, string, string][] = [
  ["nom", "nom", "assureNom"],
  ["prenoms", "prenom", "assurePrenom"],
  ["date_naissance", "dateNaissance", "assureDateNaissance"],
  ["numero_permis", "numeroPermis", "assureNumeroPermis"],
  ["date_obtention_permis", "dateObtentionPermis", "assureDateObtentionPermis"],
  ["pays_permis", "paysPermis", "assurePaysPermis"],
]
export const CLES_CLIENT = [...PERSONNE.map(([, client]) => client), ...ADRESSE]
export const CLES_CONDUCTEUR = PERSONNE.map(([, , conducteur]) => conducteur)
export const CLES_VEHICULE = ["sousCategorie", "ptacTier", "marque", "modele", "immatriculation", "dateMiseEnCirculation"]

// Genre national (J.1) -> type de véhicule. VASP n'y est pas : camping-car, ambulance ou dépanneuse.
const TYPE_PAR_GENRE: Record<string, string> = {
  VP: "automobiles",
  CTTE: "automobiles",
  CAM: "poids-lourds",
  TRR: "poids-lourds",
  TCP: "bus-autocars",
  TRA: "tracteurs-agricoles",
  REM: "remorques",
  SREM: "remorques",
  RESP: "remorques",
  REA: "remorques",
  SREA: "remorques",
  QM: "quadricycles",
  QLEM: "quadricycles",
  QLOM: "quadricycles",
  QLOMP: "quadricycles",
}

const mots = (v: string) => texteSimple(v).split(" ").filter(Boolean)

/** Même nom, ou l'un contient l'autre en entier (nom composé, nom d'usage, prénoms suivants). */
export function memeNom(a: string, b: string): boolean {
  const [court, long] = [mots(a), mots(b)].sort((x, y) => x.length - y.length)
  return court.every((m) => long.includes(m)) || court.join("") === long.join("")
}

export const nomLu = (d: DocumentLu | undefined) => d?.champs.nom ?? d?.aVerifier.nom ?? ""

export const champDossier = (cle: string) => CATEGORIES.TEMPASSUR.fields.find((f) => f.key === cle && !f.ancien)

const CHAMPS_FICHE: Record<string, Pick<FieldDef, "label" | "type">> = {
  nom: { label: "Nom", type: "text" },
  prenom: { label: "Prénom", type: "text" },
  dateNaissance: { label: "Date de naissance", type: "date" },
  numeroPermis: { label: "N° de permis", type: "text" },
  dateObtentionPermis: { label: "Date d'obtention du permis", type: "date" },
  paysPermis: { label: "Pays du permis", type: "pays" },
  adresse: { label: "Adresse du titulaire de la carte grise", type: "text" },
}

function labelDe(cle: string): string {
  if (cle === "sousCategorie") return "Type de véhicule"
  const label = CHAMPS_FICHE[cle]?.label ?? champDossier(cle)?.label ?? cle
  return CLES_CONDUCTEUR.includes(cle) ? `Conducteur : ${label}` : label
}

function afficher(cle: string, valeur: string): string {
  if (cle === "sousCategorie") return sousCategorieLabel("TEMPASSUR", valeur)
  return formatDetailValue((CHAMPS_FICHE[cle] ?? champDossier(cle)) as FieldDef | undefined, valeur)
}

/** Valeur lisible d'une proposition ; vide si aucun de ses champs n'est rempli. */
export const texteDe = (valeurs: ValeursFormulaire) =>
  Object.entries(valeurs)
    .map(([cle, v]) => afficher(cle, v))
    .filter(Boolean)
    .join(" ")

const compact = (v: string) => texteSimple(v).replaceAll(" ", "")

function memeValeur(cle: string, a: string, b: string): boolean {
  if (cle === "paysPermis" || cle === "assurePaysPermis") return codePays(a) === codePays(b)
  if (cle === "prenom" || cle === "assurePrenom") return a !== "" && memeNom(a, b)
  return compact(a) === compact(b)
}
export const memesValeurs = (a: ValeursFormulaire, b: ValeursFormulaire) =>
  Object.keys(b).every((cle) => memeValeur(cle, a[cle] ?? "", b[cle]))

/** Identité d'une lecture : la même valeur lue pour le même champ n'est traitée qu'une fois. */
export const empreinte = (p: Pick<Proposition, "lu">) => JSON.stringify(p.lu)

function valeursLues(emplacement: Emplacement, lus: ChampsLus, autreConducteur: boolean): [string, ValeursFormulaire][] {
  if (emplacement === "carte_grise") {
    const poids = Number(lus.poids)
    return [
      ["sousCategorie", { sousCategorie: TYPE_PAR_GENRE[lus.genre ?? ""] ?? "" }],
      ["ptacTier", { ptacTier: !poids ? "" : poids > 3500 ? "plus-3500kg" : "moins-3500kg" }],
      ["marque", { marque: lus.marque ?? "" }],
      ["modele", { modele: lus.modele ?? "" }],
      ["immatriculation", { immatriculation: lus.immatriculation ?? "" }],
      ["dateMiseEnCirculation", { dateMiseEnCirculation: lus.date_mise_en_circulation ?? "" }],
      ["adresse", { adresse: lus.adresse ?? "", codePostal: lus.code_postal ?? "", ville: lus.ville ?? "" }],
    ]
  }
  // Le permis est celui du conducteur ; la pièce d'identité, celle du souscripteur.
  const conducteur = autreConducteur && emplacement !== "piece_identite"
  return PERSONNE.map(([lu, client, autre]) => {
    const cle = conducteur ? autre : client
    return [cle, { [cle]: lus[lu] ?? "" }]
  })
}

/** Une proposition par champ : d'abord les lectures sûres, puis celles à vérifier. */
export function propositions(
  documents: DocumentLu[],
  formulaire: ValeursFormulaire,
  // Champs affichés : les autres ne reçoivent rien, ils seraient enregistrés sans avoir été vus.
  visibles: string[],
  autreConducteur: boolean,
): Proposition[] {
  const parCle = new Map<string, Proposition>()
  for (const sure of [true, false]) {
    for (const d of documents) {
      for (const [cle, lu] of valeursLues(d.emplacement, sure ? d.champs : d.aVerifier, autreConducteur)) {
        const cles = Object.keys(lu)
        if (parCle.has(cle) || !cles.every((c) => lu[c] && visibles.includes(c))) continue
        const actuel = Object.fromEntries(cles.map((c) => [c, formulaire[c]]))
        // « Assurance frontière » n'est pas un type de véhicule : la carte grise ne la contredit pas.
        if (actuel.sousCategorie === "assurance-frontiere") continue
        parCle.set(cle, { cle, label: labelDe(cle), emplacement: d.emplacement, sure, lu, actuel })
      }
    }
  }
  return [...parCle.values()]
}
