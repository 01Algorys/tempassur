// Lecture d'un document dans les formulaires devis et contrat : ce qui circule entre le formulaire
// (components/admin/import-documents.tsx) et la route /api/admin/lecture-document.

export const EMPLACEMENTS = ["permis_recto", "permis_verso", "carte_grise", "piece_identite"] as const
export type Emplacement = (typeof EMPLACEMENTS)[number]

export const CHAMPS_LUS = [
  "nom",
  "prenoms",
  "date_naissance",
  "numero_permis",
  "pays_permis",
  "date_obtention_permis",
  "immatriculation",
  "marque",
  "modele",
  "date_mise_en_circulation",
  "genre",
  "poids",
  "adresse",
  "code_postal",
  "ville",
] as const
export type ChampsLus = Partial<Record<(typeof CHAMPS_LUS)[number], string>>

export type EtatLecture = "lu" | "illisible" | "format_non_lu" | "trop_lourd" | "trop_de_lectures" | "indisponible"

export interface Lecture {
  etat: EtatLecture
  // Lectures assez sûres pour remplir un champ vide.
  champs: ChampsLus
  // Lectures seulement proposées : une personne les confirme.
  aVerifier: ChampsLus
}

export const FORMATS_LUS = ["image/jpeg", "image/png", "application/pdf"]
// Sous la limite de taille des requêtes de la plateforme (4,5 Mo).
export const LECTURE_TAILLE_MAX = 4 * 1024 * 1024

export const sansLecture = (etat: EtatLecture): Lecture => ({ etat, champs: {}, aVerifier: {} })

/** Fait lire un document. Ne lève jamais d'erreur : sans lecture, le formulaire se remplit à la main. */
export async function lireDocument(fichier: File, emplacement: Emplacement): Promise<Lecture> {
  if (!FORMATS_LUS.includes(fichier.type)) return sansLecture("format_non_lu")
  if (fichier.size > LECTURE_TAILLE_MAX) return sansLecture("trop_lourd")
  const corps = new FormData()
  // Sans le nom du fichier, qui peut contenir celui du client.
  corps.set("fichier", fichier, "document")
  corps.set("emplacement", emplacement)
  try {
    const reponse = await fetch("/api/admin/lecture-document", { method: "POST", body: corps })
    const lecture = (await reponse.json()) as Partial<Lecture>
    return lecture.etat ? { ...sansLecture(lecture.etat), ...lecture } : sansLecture("indisponible")
  } catch {
    return sansLecture("indisponible")
  }
}
