import type { Reference } from "@/lib/admin/crm-types"

export type GenreDossier = "contrat" | "demande"

export const ADRESSES = ["contact@wnconseil.com", "contact@tempassur.com"] as const
export type Adresse = (typeof ADRESSES)[number]

// Mêmes limites que le CRM (lib/courrier/fichiers-recus.ts).
export const FICHIERS_MAX = 10
export const TAILLE_MAX = 15 * 1024 * 1024
export const ACCEPTES = ".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx"

export interface MessageEquipe {
  id: string
  auteur: "CLIENT" | "EQUIPE"
  auteurNom: string | null
  contenu: string
  // false : le texte affiché est raccourci (historique cité dans une réponse par email).
  complet: boolean
  traiteLe: string | null
  createdAt: string
  documentId: string | null
  document: { url: string } | null
  canal: "COMPTE" | "EMAIL" | null
  adresseExpedition: string | null
  origine: "CRM" | "ESPACE" | "EMAIL" | null
  emailStatut: "ENVOYE" | "ECHEC" | "EN_COURS" | null
  emailErreur: string | null
  pieces: {
    id: string
    nom: string
    taille: number | null
    url: string | null
    liens: { id: string; expireLe: string; ouvertures: number }[]
  }[]
}

export interface ConversationEquipe {
  // Pourquoi le client ne peut pas voir ce dossier dans son espace (null : il le peut).
  raison: string | null
  derniereVisite: string | null
  messages: MessageEquipe[]
  demandes: { id: string; libelle: string; createdAt: string }[]
  types: Reference[]
  clientId: string
  // Adresse email du client, null si elle n'est pas valide.
  destinataire: string | null
  // Le client a déjà ouvert son espace et y voit ce dossier.
  compte: boolean
  visible: boolean
  // Adresses configurées sur le serveur.
  adresses: Adresse[]
  adresseProposee: Adresse
  reformulation: boolean
}

export interface RetourEnvoi {
  emailEnvoye?: boolean
  erreurEmail?: string | null
}
