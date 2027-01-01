// Réponse de GET /api/conseil/[genre]/[id] (CRM).
export type Genre = "contrat" | "demande"

export interface Controle {
  code: string
  // BLOQUANT : ni document ni envoi ; BLOQUANT_SIGNATURE : envoi possible, pas la signature ; ALERTE : à vérifier.
  niveau: "BLOQUANT" | "BLOQUANT_SIGNATURE" | "ALERTE"
  message: string
  champ?: string
}

export interface Envoi {
  id: string
  canal: "EMAIL" | "ESPACE" | "WHATSAPP"
  destinataire: string | null
  adresseExpedition: string | null
  statut: "ENVOYE" | "ECHEC"
  erreur: string | null
  auteurNom: string | null
  createdAt: string
}

export interface Version {
  id: string
  version: number
  statut: string
  courante: boolean
  etabliLe: string | null
  auteurNom: string | null
  signeLe: string | null
  motivation: string | null
  motivationValideePar: string | null
  motivationValideeLe: string | null
  url: string | null
  annexes: { cle: string; titre: string; version: string }[]
  envois: Envoi[]
}

interface Commun {
  dossier: { clientId: string }
  contratBloque: string | null
  versions: Version[]
}

export interface EtatDisponible extends Commun {
  disponible: true
  empreinte: string
  donnees: { total: number | null; dureeJours: number | null; effet: string | null }
  cas: { distributeur: string; assureurRc: string; assureurDefense: string } | null
  controles: Controle[]
  motivation: {
    texte: string
    source: "AUTOMATIQUE" | "MISTRAL" | "MODIFIEE"
    valideePar: string | null
    valideeLe: string | null
    valide: boolean
    aRevoir: boolean
  }
  mistral: boolean
  annexes: { cle: string; titre: string; version: string; url: string | null }[]
  annexesManquantes: { cle: string; titre: string }[]
  prochaineVersion: number
  ecarts: ("DONNEES" | "TEXTES" | "ANNEXES")[]
  peutEnvoyer: boolean
  peutSigner: boolean
  signatureConfiguree: boolean
  envoi: {
    adresses: string[]
    adresseProposee: string
    destinataires: string[]
    espace: { possible: boolean; raison: string | null }
    whatsapp: { texte: string | null; raison: string | null; telephone: string | null }
  }
}

export type Etat = EtatDisponible | (Commun & { disponible: false; raison: string })

export interface Reponse {
  etat: Etat
  avis?: string | null
  version?: { id: string; version: number }
  envoi?: { statut: Envoi["statut"]; erreur: string | null }
}

/** Envoie une action au CRM et met l'écran à jour. Lève une erreur lisible si elle est refusée. */
export type Agir = (corps: { action: string } & Record<string, unknown>) => Promise<Reponse>
