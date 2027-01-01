import type { Reference } from "@/lib/admin/crm-types"

// Réponse de GET /api/signatures/[genre]/[id] (CRM).
export interface Fichier {
  id: string
  url: string
}

export interface Demande {
  id: string
  titre: string
  statut: string
  erreur: string | null
  // Le client n'a pas reçu son exemplaire signé : ce qu'il reste à faire.
  alerteCopie?: string | null
  adresseExpedition: string
  auteurNom: string | null
  createdAt: string
  envoyeeLe: string | null
  signeeLe: string | null
  expireLe: string | null
  relances: number
  relancePossibleLe: string | null
  signataires: { nom: string; email: string; lu: boolean; statut: string; signeLe: string | null; motifRefus: string | null }[]
  fichiers: { nom: string; envoye: Fichier | null; signe: Fichier | null }[]
  certificat: Fichier | null
  journal: Fichier | null
  historique: { type: string; detail: string | null; le: string }[]
}

export interface Signatures {
  configuree: boolean
  adresses: string[]
  adresseProposee: string
  client: { nom: string; email: string }
  // `dossier` : numéro du contrat ou du devis où le fichier est rangé, si ce n'est pas celui-ci.
  documents: { id: string; nom: string; categorie: string | null; typeDocumentId: string | null; createdAt: string; dossier?: string | null }[]
  types: Reference[]
  // « Reformuler avec l'IA » disponible.
  reformulation: boolean
  demandes: Demande[]
}

// Position et taille de la signature, en % de la page (page à partir de 1).
export interface Cadre {
  page: number
  x: number
  y: number
  l: number
  h: number
}
