import type { Cas, Contenu, Couche, Modele, Produit } from "./types"

const nouveau = <C extends Contenu>(couche: Couche, contenu: C): Modele<C> => ({ couche, cle: "", version: 0, contenu, auteurNom: null, createdAt: "" })

/** Produit à remplir. Les phrases déjà écrites valent pour toutes les assurances. */
export const NOUVEAU_PRODUIT = nouveau<Produit>("PRODUIT", {
  libelle: "",
  branches: [],
  dureeMaxJours: 366,
  permis: false,
  champs: [],
  motifs: [],
  usages: [],
  vehicules: [],
  garantiesBase: "",
  garantiesEncadre: "",
  garantieRc: { risque: "", nom: "", texte: "" },
  introDeclarations: "En signant, vous déclarez remplir ces conditions :",
  declarationUsage: null,
  pointDuree: "",
  pointConducteur: "La garantie conducteur n'est acquise que si elle figure aux conditions particulières.",
  obligations: [
    "Répondre exactement aux questions posées, fournir les justificatifs demandés et payer la cotisation.",
    "Signaler à l'assureur, pendant le contrat, tout changement qui rend vos déclarations inexactes.",
    "Déclarer tout sinistre à l'assureur dès que vous en avez connaissance, et au plus tard dans les 5 jours ouvrés.",
  ],
  renonciation: "",
  motivation: {
    base: "Vous souhaitez vous assurer pour {{duree}} jour(s). Nous vous conseillons le contrat de {{assureurRc}}, qui répond aux besoins que vous nous avez indiqués.",
    assistance: "Vous avez demandé une assistance : elle est assurée par {{assureurAssistance}}.",
    assistanceAbsente: "Vous avez demandé une assistance : ce contrat ne la prévoit pas.",
    conducteur: "Vous avez demandé une garantie conducteur : elle est ajoutée en option et doit figurer aux conditions particulières.",
  },
})

/** Réglages d'un distributeur pour un produit, à remplir. */
export const NOUVEAU_DISTRIBUTEUR = nouveau<Cas>("CAS", {
  titre: "",
  produit: "",
  distributeur: "",
  assureur: null,
  roleDistributeur: "courtier, distributeur du contrat",
  roleGrossiste: "courtier grossiste",
  intervenants: { distributeur: "", grossiste: null, rc: "", defense: null, assistance: null },
  defense: null,
  assistance: null,
  conducteur: null,
  declarations: [""],
  franchise: null,
  vol: null,
  effet: "",
  renonciationAssistance: null,
  regles: [],
  annexes: [],
})
