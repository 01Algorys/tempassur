// Préremplissage du formulaire à partir d'un document (permis recto, carte grise).
// Activé par NEXT_PUBLIC_LECTURE_DOCUMENTS=1 ; sans cela le formulaire est inchangé.

export const LECTURE_DOCUMENTS_ACTIVE = process.env.NEXT_PUBLIC_LECTURE_DOCUMENTS === "1"

export type EmplacementLecture = "permis_recto" | "carte_grise"

export interface ChampsLus {
  immatriculation?: string
  nom?: string
  date_naissance?: string
  pays_permis?: string
}

const TAILLE_MAX = 4 * 1024 * 1024

/** Renvoie les champs lus avec certitude, ou un objet vide (PDF, photo illisible, service indisponible…). */
export async function lireDocument(fichier: File, emplacement: EmplacementLecture): Promise<ChampsLus> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(fichier.type) || fichier.size > TAILLE_MAX) return {}
  try {
    const corps = new FormData()
    corps.set("fichier", fichier)
    corps.set("emplacement", emplacement)
    const reponse = await fetch("/api/lecture-document", { method: "POST", body: corps })
    if (!reponse.ok) return {}
    const donnees = (await reponse.json()) as { champs?: ChampsLus }
    return donnees.champs ?? {}
  } catch {
    return {}
  }
}
