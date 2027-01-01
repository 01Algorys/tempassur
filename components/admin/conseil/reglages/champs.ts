import { assureurLabel, brancheLabel } from "@/lib/admin/branches"
import { paysLabel } from "@/lib/admin/pays"
import type { Contenu, Couche } from "./types"

// Champs de texte de chaque couche : libellé, limite et aide. Les limites sont celles du CRM.
export interface DefChamp {
  // Chemin dans le contenu, par exemple « garantieRc.nom ».
  chemin: string
  label: string
  max: number
  // Plus d'une ligne : grande zone de saisie.
  lignes?: number
  aide?: string
  // Peut rester vide : la ligne n'apparaît alors pas dans le document.
  facultatif?: boolean
}
interface Groupe {
  titre: string
  aide?: string
  champs: DefChamp[]
}

const garde = (...noms: string[]) => `Gardez ${noms.map((n) => `{{${n}}}`).join(", ")} : le CRM y met la valeur du dossier.`

export const GROUPES: Record<Couche, Groupe[]> = {
  COMMUN: [
    {
      titre: "Dépendance à un assureur (article R521-1)",
      aide: "À remplir seulement si, l'année précédente, plus de 33 % du chiffre d'affaires de courtage vient d'une même entreprise ou d'un même groupe d'assurance.",
      champs: [
        { chemin: "entreprisePlus33", label: "Entreprise ou groupe d'assurance", max: 200, facultatif: true },
        { chemin: "entreprisePlus33Texte", label: "Phrase affichée dans ce cas", max: 400, lignes: 3, aide: garde("entreprise") },
      ],
    },
    {
      titre: "En-tête du document",
      champs: [
        { chemin: "titre", label: "Titre", max: 150, aide: "{{produit}} est remplacé par le nom du produit." },
        { chemin: "sousTitre", label: "Sous-titre", max: 300, lignes: 2 },
        { chemin: "bandeauTitre", label: "Bandeau, première phrase", max: 200 },
        { chemin: "bandeauTexte", label: "Bandeau, suite", max: 400, lignes: 2 },
        { chemin: "tarifMention", label: "Mention sous le tarif", max: 300, lignes: 2, aide: garde("dateEtablissement") },
        { chemin: "roleCourtier", label: "Rôle de WN Conseil", max: 120 },
      ],
    },
    {
      titre: "Réclamations, données personnelles et consentement",
      champs: [
        { chemin: "reclamationsIntro", label: "Réclamations, début", max: 500, lignes: 3, aide: "Suivi des contacts du distributeur et du grossiste." },
        { chemin: "reclamationsSuite", label: "Réclamations, délais et médiation", max: 1200, lignes: 5 },
        { chemin: "donneesPersonnelles", label: "Données personnelles", max: 3000, lignes: 8, aide: garde("dpo") },
        { chemin: "consentement", label: "Consentement électronique", max: 600, lignes: 3 },
      ],
    },
    {
      titre: "Besoins et conseil",
      champs: [
        { chemin: "introBesoins", label: "Introduction du recueil des besoins", max: 800, lignes: 3 },
        { chemin: "pointExclusions", label: "Point d'attention : exclusions", max: 600, lignes: 3 },
        { chemin: "pointFausseDeclaration", label: "Point d'attention : fausse déclaration", max: 600, lignes: 3 },
        { chemin: "introDocuments", label: "Introduction des documents joints", max: 400, lignes: 2 },
      ],
    },
    {
      titre: "Tarif, signatures et pied de page",
      champs: [
        { chemin: "compositionTarif", label: "Composition du tarif", max: 1500, lignes: 5, aide: garde("total", "honoraires") },
        { chemin: "confirmation", label: "Confirmation du client", max: 1200, lignes: 4 },
        { chemin: "signatureClient", label: "Libellé de la signature du client", max: 150 },
        { chemin: "signatureCourtier", label: "Libellé de la signature de WN Conseil", max: 150 },
        { chemin: "piedDePage", label: "Pied de page", max: 1200, lignes: 6 },
      ],
    },
  ],
  PRODUIT: [
    {
      titre: "Produit",
      champs: [
        { chemin: "libelle", label: "Nom du produit", max: 80, aide: "Complète « Votre devis d'assurance »." },
        { chemin: "garantiesBase", label: "Garanties toujours comprises", max: 200 },
        { chemin: "garantiesEncadre", label: "Garanties toujours comprises, dans l'encadré du tarif", max: 200 },
        { chemin: "garantieRc.nom", label: "Garantie principale, nom", max: 120 },
        { chemin: "garantieRc.risque", label: "Garantie principale, en quelques mots", max: 80, aide: "Complète « assureur de la », par exemple « responsabilité civile »." },
        { chemin: "garantieRc.texte", label: "Garantie principale, description", max: 800, lignes: 4 },
      ],
    },
    {
      titre: "Déclarations, points d'attention et renonciation",
      champs: [
        { chemin: "introDeclarations", label: "Introduction des déclarations du client", max: 400, lignes: 2 },
        { chemin: "declarationUsage", label: "Déclaration sur l'usage du véhicule", max: 400, lignes: 3, facultatif: true },
        { chemin: "pointDuree", label: "Point d'attention : durée", max: 400, lignes: 3 },
        { chemin: "pointConducteur", label: "Point d'attention : garantie conducteur", max: 400, lignes: 2 },
        { chemin: "renonciation", label: "Droit de renonciation", max: 600, lignes: 3 },
      ],
    },
    {
      titre: "Motivation automatique",
      aide: "Texte proposé avant la relecture par un conseiller.",
      champs: [
        { chemin: "motivation.base", label: "Texte de base", max: 1500, lignes: 5, aide: `${garde("duree", "assureurRc")} {{garantieDefense}} est le nom de la défense pénale et recours, {{motif}} celui du motif choisi.` },
        { chemin: "motivation.assistance", label: "Assistance demandée et prévue", max: 400, lignes: 2, aide: garde("assureurAssistance") },
        { chemin: "motivation.assistanceAbsente", label: "Assistance demandée mais non prévue", max: 400, lignes: 2 },
        { chemin: "motivation.conducteur", label: "Garantie conducteur demandée", max: 400, lignes: 2 },
      ],
    },
  ],
  CAS: [
    {
      titre: "Présentation",
      champs: [
        { chemin: "titre", label: "Titre", max: 80, aide: "Affiché dans le CRM seulement." },
        { chemin: "roleDistributeur", label: "Rôle du distributeur", max: 160 },
        { chemin: "roleGrossiste", label: "Rôle du grossiste", max: 200 },
      ],
    },
    {
      titre: "Garanties et vie du contrat",
      champs: [
        { chemin: "vol", label: "En cas de vol", max: 500, lignes: 2, facultatif: true },
        { chemin: "effet", label: "Prise d'effet et fin", max: 800, lignes: 3 },
        { chemin: "renonciationAssistance", label: "Renonciation à l'assistance", max: 800, lignes: 3, facultatif: true },
      ],
    },
  ],
  INTERVENANT: [
    {
      titre: "Coordonnées et mentions",
      aide: "Un champ vide n'apparaît pas dans le document.",
      champs: [
        { chemin: "nom", label: "Nom", max: 120 },
        { chemin: "identite", label: "Forme, capital, immatriculation, siège et contacts", max: 800, lignes: 4 },
        { chemin: "orias", label: "ORIAS", max: 800, lignes: 3, facultatif: true },
        { chemin: "garantie", label: "Responsabilité professionnelle et garantie financière", max: 400, lignes: 2, facultatif: true },
        { chemin: "controle", label: "Autorité de contrôle", max: 600, lignes: 2, facultatif: true },
        { chemin: "association", label: "Association professionnelle", max: 400, lignes: 2, facultatif: true },
        { chemin: "participations", label: "Participations", max: 600, lignes: 3, facultatif: true },
        { chemin: "statut", label: "Statut et partenaires", max: 1500, lignes: 5, facultatif: true, aide: "{{partenaires}} est remplacé par la liste des partenaires." },
        { chemin: "reclamation", label: "Contact pour les réclamations", max: 400, lignes: 2, facultatif: true },
        { chemin: "dpo", label: "Contact pour les données personnelles", max: 300, lignes: 2, facultatif: true },
      ],
    },
  ],
}

// Données saisies autrement que par un simple texte.
const AUTRES: Record<string, string> = {
  partenaires: "Partenaires",
  aCompleter: "Informations manquantes",
  aVerifier: "Informations à vérifier",
  dureeMaxJours: "Durée maximale en jours",
  branches: "Branche",
  permis: "Permis de conduire",
  champs: "Questions du formulaire",
  motifs: "Motifs de souscription",
  usages: "Usages",
  vehicules: "Types de véhicule",
  obligations: "Obligations du client",
  produit: "Produit",
  distributeur: "Distributeur du dossier",
  assureur: "Assureur du dossier",
  "intervenants.distributeur": "Organisme distributeur",
  "intervenants.grossiste": "Grossiste",
  "intervenants.rc": "Assureur de la garantie principale",
  "intervenants.defense": "Assureur défense pénale et recours",
  "intervenants.assistance": "Assureur assistance",
  defense: "Défense pénale et recours",
  assistance: "Option assistance",
  conducteur: "Option garantie conducteur",
  declarations: "Déclarations du client",
  franchise: "Texte de la franchise",
  regles: "Conditions et contrôles",
  "regles.AGE_MINIMUM": "Âge minimum",
  "regles.PERMIS_MINIMUM": "Ancienneté minimale du permis",
  "regles.FRANCHISE": "Franchise",
  "regles.VEHICULE": "Véhicule exclu ou à confirmer",
  "regles.SOCIETE": "Alerte pour une société",
  "regles.PAYS": "Pays à faire confirmer",
  annexes: "Pièces jointes attendues",
}
const LIBELLES: Record<string, string> = { ...AUTRES, ...Object.fromEntries(Object.values(GROUPES).flatMap((gs) => gs.flatMap((g) => g.champs.map((c) => [c.chemin, c.label])))) }

const INCONNU = "Autres réglages"

/** Libellé d'un chemin comme « regles.2.message » ; à défaut, celui de l'élément qui le contient. */
export function libelle(chemin: string): string {
  const segments = chemin.split(".").filter((s) => !/^\d+$/.test(s))
  for (let n = segments.length; n > 0; n--) {
    const trouve = LIBELLES[segments.slice(0, n).join(".")]
    if (trouve) return trouve
  }
  return INCONNU
}

/** Message du CRM (« garantieRc.nom : … ») avec le libellé du champ à la place de son chemin. */
export function messageLisible(message: string): string {
  const m = message.match(/^([A-Za-z]\w*(?:\.\w+)*) : ([\s\S]*)$/)
  if (!m || libelle(m[1]) === INCONNU) return message
  // Messages par défaut du vérificateur, en anglais, et choix laissé vide.
  const detail = /^(Clé invalide|Expected|Invalid|Number|String|Array|Required|Unrecognized)/.test(m[2]) ? "valeur absente ou incorrecte." : m[2]
  return `${libelle(m[1])} : ${detail}`
}

export const lire = (contenu: Contenu, chemin: string): unknown => chemin.split(".").reduce<unknown>((o, cle) => (o as Contenu | null)?.[cle], contenu)

export function ecrire<C extends Contenu>(contenu: C, chemin: string, valeur: unknown): C {
  const [cle, ...reste] = chemin.split(".")
  return { ...contenu, [cle]: reste.length ? ecrire((contenu[cle] ?? {}) as Contenu, reste.join("."), valeur) : valeur }
}

/** Le contenu d'une version, libellé par libellé, pour le relire ou le comparer. `nomDe` : nom d'un organisme, d'un produit ou d'un distributeur. */
export function enLignes(contenu: Contenu, nomDe: (cle: string) => string): Map<string, string> {
  const lignes = new Map<string, string[]>()
  const ajouter = (chemin: string, texte: string) => {
    const nom = libelle(chemin)
    if (nom !== INCONNU) lignes.set(nom, [...(lignes.get(nom) ?? []), texte])
  }
  const parcourir = (valeur: unknown, chemin: string) => {
    if (valeur === null || valeur === undefined || valeur === "") return
    if (Array.isArray(valeur)) {
      for (const v of valeur) {
        const code = chemin === "regles" ? `.${(v as { code: string }).code}` : ""
        // Un élément de liste tient sur une ligne, sans ses repères internes.
        if (v !== null && typeof v === "object") ajouter(chemin + code, resumer(v as Contenu))
        else ajouter(chemin, chemin === "branches" ? brancheLabel(v) : String(v))
      }
    } else if (typeof valeur === "object") for (const [cle, v] of Object.entries(valeur)) parcourir(v, `${chemin}.${cle}`)
    else if (/^(intervenants\.|produit$|distributeur$)/.test(chemin)) ajouter(chemin, nomDe(String(valeur)))
    else if (chemin === "assureur") ajouter(chemin, assureurLabel(String(valeur)))
    else if (chemin === "permis") ajouter(chemin, valeur ? "demandé" : "non demandé")
    else ajouter(chemin, String(valeur))
  }
  for (const [cle, v] of Object.entries(contenu)) parcourir(v, cle)
  return new Map([...lignes].map(([cle, textes]) => [cle, textes.join("\n")]))
}

const VALEURS: Record<string, string> = {
  ans: "ans",
  montant: "euros",
  ageMax: "ans ou moins",
  permisMoinsDe: "ans de permis au plus",
}
const MOTS: Record<string, string> = { BLOQUANT: "bloquant", ALERTE: "simple alerte", ASSISTANCE: "si assistance", CONDUCTEUR: "si garantie conducteur", "moins-3500kg": "3,5 t ou moins", "plus-3500kg": "plus de 3,5 t" }

function resumer(element: Contenu): string {
  return Object.entries(element)
    .filter(([cle, v]) => !["code", "cle", "champ"].includes(cle) && v !== null && v !== "")
    .map(([cle, v]) => {
      if (cle === "pays") return (v as string[]).map(paysLabel).join(", ")
      if (cle === "accepte") return v ? "accepté" : "refusé"
      if (cle === "obligatoire") return v ? "obligatoire" : ""
      if (cle === "precision") return v ? "avec précision à saisir" : ""
      if (Array.isArray(v)) return v.join(", ")
      return VALEURS[cle] ? `${v} ${VALEURS[cle]}` : (MOTS[String(v)] ?? String(v))
    })
    .filter(Boolean)
    .join(" ; ")
}
