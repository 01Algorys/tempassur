import { NextResponse } from "next/server"

// Lecture d'un document déposé dans le formulaire de souscription (permis recto, carte grise)
// pour préremplir quelques champs. Le fichier est transmis au service de lecture de WN Conseil
// (LECTEUR_URL, clé LECTEUR_CLE) : il n'est ni enregistré ici, ni envoyé à un tiers.
// Toute erreur renvoie simplement « aucun champ » : le formulaire ne dépend jamais de cette route.

export const runtime = "nodejs"
export const maxDuration = 20

const TAILLE_MAX = 4 * 1024 * 1024 // sous la limite de taille des requêtes de la plateforme
const EMPLACEMENTS = new Set(["permis_recto", "carte_grise"])
const FORMATS = new Set(["image/jpeg", "image/png", "image/webp"])

// Limite simple par adresse (par instance) : la lecture est coûteuse, le formulaire en demande deux.
const FENETRE_MS = 10 * 60 * 1000
const MAX_PAR_FENETRE = 20
const demandes = new Map<string, number[]>()

function tropDeDemandes(adresse: string): boolean {
  const maintenant = Date.now()
  const recentes = (demandes.get(adresse) ?? []).filter((t) => maintenant - t < FENETRE_MS)
  recentes.push(maintenant)
  demandes.set(adresse, recentes)
  if (demandes.size > 5000) demandes.clear()
  return recentes.length > MAX_PAR_FENETRE
}

// Seules des valeurs au format attendu repartent vers le navigateur.
const VALIDATEURS: Record<string, (v: string) => boolean> = {
  immatriculation: (v) => /^[A-Z]{2}-\d{3}-[A-Z]{2}$/.test(v),
  nom: (v) => /^[A-ZÀ-Ý][A-ZÀ-Ý' -]{1,49}$/.test(v),
  date_naissance: (v) => /^(19|20)\d{2}-\d{2}-\d{2}$/.test(v),
  pays_permis: (v) => v === "France",
}

const rien = (status = 200) => NextResponse.json({ champs: {} }, { status })

export async function POST(request: Request) {
  const url = process.env.LECTEUR_URL?.replace(/\/+$/, "")
  const cle = process.env.LECTEUR_CLE
  if (!url || !cle) return rien()

  // Appel attendu depuis le formulaire du site uniquement.
  const origine = request.headers.get("origin")
  if (origine && new URL(origine).host !== request.headers.get("host")) return rien(403)

  const adresse = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue"
  if (tropDeDemandes(adresse)) return rien(429)

  const formulaire = await request.formData().catch(() => null)
  const fichier = formulaire?.get("fichier")
  const emplacement = formulaire?.get("emplacement")
  if (!(fichier instanceof File) || typeof emplacement !== "string" || !EMPLACEMENTS.has(emplacement)) return rien(400)
  if (!FORMATS.has(fichier.type) || fichier.size === 0 || fichier.size > TAILLE_MAX) return rien()

  const envoi = new FormData()
  envoi.set("fichier", fichier, "document")
  envoi.set("emplacement", emplacement)

  try {
    const reponse = await fetch(`${url}/lire`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}` },
      body: envoi,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    })
    if (!reponse.ok) return rien()
    const donnees = (await reponse.json().catch(() => null)) as { champs?: Record<string, unknown> } | null
    const champs: Record<string, string> = {}
    for (const [nom, valider] of Object.entries(VALIDATEURS)) {
      const valeur = donnees?.champs?.[nom]
      if (typeof valeur === "string" && valider(valeur)) champs[nom] = valeur
    }
    return NextResponse.json({ champs })
  } catch {
    return rien()
  }
}
