// Formes des enregistrements renvoyés par wn-conseil-api (voir son schema.prisma).
// Seuls les champs utilisés par le panel sont typés précisément.

import type { OrigineWeb } from "@/lib/admin/origine-web"

export interface Reference {
  id: string
  nom: string
  couleur?: string | null
  // Produit : branche à laquelle il appartient.
  branche?: string | null
  // Distributeur : code stable sur lequel reposent les règles (le nom, lui, peut changer).
  code?: string | null
}

export interface ClientRecord {
  id: string
  type?: "PARTICULIER" | "PROFESSIONNEL"
  statutRelation?: "PROSPECT" | "CLIENT"
  civilite?: string | null
  nom?: string | null
  prenom?: string | null
  telephone?: string | null
  // Numéros étiquetés à la saisie (le type n'est jamais deviné) : portable et fixe.
  telephoneMobile?: string | null
  telephoneFixe?: string | null
  email?: string | null
  telephones?: string[]
  emails?: string[]
  raisonSociale?: string | null
  siret?: string | null
  secteurActivite?: string | null
  nationalite?: string | null
  adresse?: string | null
  codePostal?: string | null
  ville?: string | null
  pays?: string | null
  dateNaissance?: string | null
  paysNaissance?: string | null
  paysResidence?: string | null
  territoireResidence?: string | null
  numeroPermis?: string | null
  paysPermis?: string | null
  dateObtentionPermis?: string | null
  notes?: string | null
  isVip?: boolean
  // Source du client : code d'un site ou d'un canal hors site (null : non renseignée).
  siteOrigine?: string | null
  // Dernier contrôle Efficiale : AUCUNE_CORRESPONDANCE | ALERTE | A_REVERIFIER, null si jamais contrôlé.
  conformiteStatut?: string | null
  conformiteVerifieeLe?: string | null
  createdAt?: string
  updatedAt?: string
  _count?: { contrats?: number; devis?: number; documents?: number }
}

interface DossierCommon {
  id: string
  numero: string | null
  clientId: string
  client: ClientRecord | null
  categorie: "TEMPASSUR" | "VITRE_ASSUR" | "AUTRE" | null
  sousCategorie: string | null
  details: Record<string, unknown> | null
  // Classement métier des nouveaux dossiers (vide sur les dossiers antérieurs).
  branche?: string | null
  brancheAutre?: string | null
  produitIds?: string[]
  // Produits du dossier, résolus par le CRM (nom et branche), dans l'ordre choisi.
  produits?: Reference[]
  produitAutre?: string | null
  produitDistributeur?: string | null
  distributeurAutre?: string | null
  // Assureur choisi chez +Simple (WAKAM ou BALCIA).
  assureur?: string | null
  // Source : code d'un site ou d'un canal hors site — voir lib/admin/sites.ts.
  siteOrigine?: string | null
  // Précision libre quand la source est « Autre ».
  sourceAutre?: string | null
  // Origine web captée par le site à la souscription (lecture seule) — voir lib/admin/origine-web.ts.
  origineCanal?: string | null
  origineWeb?: OrigineWeb | null
  natureRemuneration: string | null
  encaissement: number | null
  prime: number | null
  honoraires: number | null
  distributeurId?: string | null
  produitId?: string | null
  distributeur?: Reference | null
  besoinsExprimes?: string | null
  createdAt: string
  updatedAt?: string
}

export interface DevisRecord extends DossierCommon {
  statutPipeline: string
  montantEstime: number | null
  dateCreation: string
  dateRelance: string | null
  probabilite: number | null
  motifPerte: string | null
  notes: string | null
  contratId: string | null
  produit?: Reference | null
}

export interface ContratRecord extends DossierCommon {
  numero: string
  numeroDemande: string | null
  // Demande d'avis Google faite au client (une seule fois).
  avisDemandeLe?: string | null
  avisDemandeCanal?: "EMAIL" | "WHATSAPP" | "ECHEC_EMAIL" | null
  statutRefId: string | null
  statutRef?: Reference | null
  // Tâches ouvertes du contrat, renvoyées avec la liste des contrats.
  taches?: Pick<TacheRecord, "id" | "titre" | "statut" | "echeance">[]
  produitRef?: Reference | null
  marque: string | null
  modele: string | null
  immatriculation: string | null
  dateDebut: string
  dateFin: string
  dateSouscription: string | null
  dateEffet: string | null
  dureeJours: number | null
  dateResiliation: string | null
  motifResiliation: string | null
  dateRappel: string | null
  notesInternes: string | null
  prime: number
  honoraires: number
}

export interface TacheRecord {
  id: string
  titre: string
  type: string
  // Précision saisie quand le type est « Autre ».
  typeAutre?: string | null
  description: string | null
  statut: "A_TRAITER" | "EN_COURS" | "TRAITE" | "ANNULE"
  priorite: string
  echeance: string | null
  clientId: string | null
  contratId: string | null
  devisId: string | null
  client?: ClientRecord | null
  contrat?: (Pick<ContratRecord, "id" | "numero"> & { client?: ClientRecord | null; statutRef?: Reference | null }) | null
  devis?: (Pick<DevisRecord, "id" | "numero" | "statutPipeline"> & { client?: ClientRecord | null }) | null
  createdAt: string
}

// Note de suivi d'une tâche (horodatée, jamais écrasée).
export interface TacheNoteRecord {
  id: string
  texte: string
  auteurNom: string | null
  createdAt: string
}

export interface DocumentRecord {
  id: string
  nom: string
  nomAffiche?: string
  type: string
  url: string
  taille: number | null
  note: string | null
  libelleAutre: string | null
  statutDocument: string
  // Partagé avec le client dans son espace TempAssur.
  visibleClient?: boolean
  // Pièce à conserver (devoir de conseil, signature) : ne se supprime pas.
  verrouille?: boolean
  nature?: string | null
  // Message qui a apporté ou envoyé ce fichier.
  messageOrigine?: { le: string; auteur: string; extrait: string } | null
  createdAt: string
  clientId: string | null
  contratId: string | null
  devisId: string | null
  typeDocumentId: string | null
  // Copie de sauvegarde dans Google Cloud : null = pas encore tentée.
  sauvegardeStatut?: "SAUVEGARDE" | "ECHEC" | "FICHIER_ABSENT" | null
  sauvegardeChemin?: string | null
  sauvegardeLe?: string | null
  sauvegardeErreur?: string | null
  typeDocumentRef?: Reference | null
  client?: ClientRecord | null
  contrat?: { id: string; numero: string; categorie?: string | null } | null
  devis?: { id: string; numero: string | null; categorie?: string | null } | null
}

export function clientFullName(client: Pick<ClientRecord, "prenom" | "nom" | "raisonSociale"> | null | undefined) {
  if (!client) return ""
  return [client.prenom, client.nom].filter(Boolean).join(" ") || client.raisonSociale || ""
}

// Clé de comparaison d'un numéro : chiffres seuls, +33 / 0033 ramenés à 0 (même numéro écrit autrement).
const phoneKey = (phone: string) => {
  const digits = phone.replace(/[^\d+]/g, "").replace(/^00/, "+")
  return (digits.startsWith("+33") ? `0${digits.slice(3)}` : digits).replace(/\D/g, "")
}

// Numéros français : 06/07 (ou +33 6/7) = mobile ; 01 à 05 et 09 = fixe. Les numéros
// étrangers ne se distinguent pas de façon fiable et restent sans étiquette précise.
export function phoneKind(phone: string): "Mobile" | "Fixe" | "Téléphone" {
  const national = phoneKey(phone)
  if (/^0[67]\d{8}$/.test(national)) return "Mobile"
  if (/^0[1-59]\d{8}$/.test(national)) return "Fixe"
  return "Téléphone"
}

export type PhoneLabel = "Téléphone portable" | "Téléphone fixe" | "Autre téléphone" | "Téléphone"
export interface PhoneLine {
  label: PhoneLabel
  value: string
}

// Numéros du client, étiquetés. Un numéro saisi comme portable ou comme fixe est affiché tel quel ;
// les autres sont « Autre téléphone ». Pour une fiche enregistrée avant cette distinction (aucun
// portable ni fixe saisi), rien n'est réattribué : chaque numéro garde l'étiquette qu'on pouvait
// déduire de son format français, ou « Téléphone » quand on ne peut pas savoir.
export function phoneLines(client: ClientRecord | null | undefined): PhoneLine[] {
  if (!client) return []
  const mobile = client.telephoneMobile?.trim() || null
  const fixe = client.telephoneFixe?.trim() || null
  const seen = new Set<string>()
  const others = [client.telephone, ...(client.telephones ?? [])].filter((v): v is string => !!v && !!v.trim())
  const unique = (list: string[]) =>
    list.filter((v) => {
      const k = phoneKey(v) || v
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })

  if (mobile || fixe) {
    const lines: PhoneLine[] = []
    for (const v of unique([mobile, fixe].filter((v): v is string => !!v))) {
      lines.push({ label: v === mobile || phoneKey(v) === phoneKey(mobile ?? "") ? "Téléphone portable" : "Téléphone fixe", value: v })
    }
    // Si le portable et le fixe sont le même numéro, une seule ligne : le portable.
    for (const v of unique(others)) lines.push({ label: "Autre téléphone", value: v })
    return lines
  }

  const lines = unique(others).map((value): PhoneLine => {
    const kind = phoneKind(value)
    return { label: kind === "Mobile" ? "Téléphone portable" : kind === "Fixe" ? "Téléphone fixe" : "Téléphone", value }
  })
  // Affichage seulement (les données ne bougent pas) : le portable identifié avec certitude d'abord,
  // puis le fixe, puis les numéros dont on ne peut pas savoir le type, chacun dans son ordre d'origine.
  const rank = (l: PhoneLine) => (l.label === "Téléphone portable" ? 0 : l.label === "Téléphone fixe" ? 1 : 2)
  return lines.map((l, i) => ({ l, i })).sort((a, b) => rank(a.l) - rank(b.l) || a.i - b.i).map((x) => x.l)
}

// Tous les numéros, le portable d'abord quand il est connu (c'est lui qu'on appelle).
export function allPhones(client: ClientRecord | null | undefined): string[] {
  return phoneLines(client).map((l) => l.value)
}

export function labeledPhones(client: ClientRecord | null | undefined): string[] {
  return phoneLines(client).map((l) => `${l.label} : ${l.value}`)
}

export function allEmails(client: ClientRecord | null | undefined): string[] {
  if (!client) return []
  return [client.email, ...(client.emails ?? [])].filter((v): v is string => !!v)
}

// Lien vers un fichier du CRM via le proxy authentifié du panel.
export function proxiedFileUrl(url: string, downloadName?: string): string {
  const marker = "/api/files/"
  const idx = url.indexOf(marker)
  const rest = idx >= 0 ? url.slice(idx + marker.length) : url
  const query = downloadName ? `?download=${encodeURIComponent(downloadName)}` : ""
  return `/api/admin/files/${rest}${query}`
}

// --- Partenaires (distributeurs) ---------------------------------------------------

export interface PartenaireContactRecord {
  id: string
  nom: string
  role: string | null
  telephone: string | null
  email: string | null
}

export interface PartenaireFichierRecord {
  id: string
  genre: "DOCUMENT" | "AUDIO"
  nom: string
  url: string
  typeMime: string | null
  taille: number | null
  note: string | null
  source: string
  dateAppel: string | null
  ajouteParNom: string | null
  createdAt: string
}

export interface PartenaireRecord {
  id: string
  distributeurId: string
  distributeur: { id: string; nom: string; actif: boolean }
  commissionnement: string | null
  accords: string | null
  notes: string | null
  // Les identifiants ne sont jamais dans la fiche : seulement s'ils sont renseignés.
  extranet: { url: string | null; identifiantRenseigne: boolean; motDePasseRenseigne: boolean }
  contacts?: PartenaireContactRecord[]
  fichiers?: PartenaireFichierRecord[]
  _count?: { contacts: number; fichiers: number }
  nbContrats?: number
  nbDevis?: number
  createdAt: string
  updatedAt: string
}
