import { NextResponse } from "next/server"

import { getAdminAccess, getAdminSession } from "@/lib/admin/server-session"
import { hasPermission } from "@/lib/admin/permissions"
import {
  CHAMPS_LUS,
  EMPLACEMENTS,
  FORMATS_LUS,
  LECTURE_TAILLE_MAX,
  sansLecture,
  type ChampsLus,
  type EtatLecture,
} from "@/lib/admin/lecture-document"

// Lecture d'un document déposé dans un devis ou un contrat du CRM. Le fichier est transmis au service de
// lecture de WN Conseil (LECTEUR_URL, clé LECTEUR_CLE) : rien n'est enregistré ni noté dans les journaux,
// et rien n'est envoyé à un tiers. La route publique du site (/api/lecture-document) reste à part : elle
// limite les lectures par adresse, ce qui bloquerait un bureau entier.

export const runtime = "nodejs"
// Paris : les documents d'identité ne passent pas par les États-Unis, région par défaut du projet.
export const preferredRegion = "cdg1"
export const maxDuration = 60

// Par compte et par instance : de quoi remplir une quinzaine de dossiers en dix minutes.
const FENETRE_MS = 10 * 60 * 1000
const MAX_PAR_FENETRE = 60
const lectures = new Map<string, number[]>()

function tropDeLectures(compte: string): boolean {
  const maintenant = Date.now()
  const recentes = (lectures.get(compte) ?? []).filter((t) => maintenant - t < FENETRE_MS)
  if (recentes.length >= MAX_PAR_FENETRE) return true
  lectures.set(compte, [...recentes, maintenant])
  return false
}

/** Date réelle et passée, au format AAAA-MM-JJ. */
function datePassee(v: string): boolean {
  const d = new Date(`${v}T00:00:00Z`)
  return /^(19|20)\d{2}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().startsWith(v) && d.getTime() <= Date.now()
}

// Seules des valeurs au format attendu repartent vers le navigateur.
const VALIDATEURS: Record<(typeof CHAMPS_LUS)[number], (v: string) => boolean> = {
  nom: (v) => /^[A-ZÀ-Ý][A-ZÀ-Ý' -]{1,49}$/.test(v),
  prenoms: (v) => /^[A-Za-zÀ-ÿ][A-Za-zÀ-ÿ' -]{1,59}$/.test(v),
  date_naissance: datePassee,
  numero_permis: (v) => /^[A-Z0-9]{6,16}$/.test(v),
  pays_permis: (v) => v === "FR",
  date_obtention_permis: datePassee,
  immatriculation: (v) => /^[A-Z]{2}-\d{3}-[A-Z]{2}$/.test(v),
  marque: (v) => /^[A-Z0-9À-Ý][A-Z0-9À-Ý .,'/+&-]{0,29}$/.test(v),
  modele: (v) => /^[A-Z0-9À-Ý][A-Z0-9À-Ý .,'/+&-]{0,39}$/.test(v),
  date_mise_en_circulation: datePassee,
  genre: (v) => /^[A-Z]{2,5}$/.test(v),
  poids: (v) => /^\d{3,5}$/.test(v),
  adresse: (v) => /^[0-9A-ZÀ-Ý][0-9A-ZÀ-Ý .,'/°-]{3,99}$/.test(v),
  code_postal: (v) => /^\d{5}$/.test(v),
  ville: (v) => /^[A-ZÀ-Ý][A-ZÀ-Ý' -]{1,59}$/.test(v),
}

function champsValides(recus: unknown): ChampsLus {
  const r = (recus ?? {}) as Record<string, unknown>
  const aPlat: Record<string, unknown> = {
    ...r,
    ...(r.adresse_postale as Record<string, unknown> | undefined),
    pays_permis: r.pays_permis === "France" ? "FR" : undefined,
    poids: typeof r.poids === "number" ? String(r.poids) : undefined,
  }
  const champs: ChampsLus = {}
  for (const cle of CHAMPS_LUS) {
    const v = aPlat[cle]
    if (typeof v === "string" && VALIDATEURS[cle](v)) champs[cle] = v
  }
  return champs
}

const reponse = (etat: EtatLecture, status = 200) => NextResponse.json(sansLecture(etat), { status })

export async function POST(request: Request) {
  const session = await getAdminSession()
  if (!session || !hasPermission(await getAdminAccess(), "devis", "contrats")) {
    return NextResponse.json({ message: "Non autorisé." }, { status: 401 })
  }

  const url = process.env.LECTEUR_URL?.replace(/\/+$/, "")
  const cle = process.env.LECTEUR_CLE
  if (!url || !cle) return reponse("indisponible")

  const formulaire = await request.formData().catch(() => null)
  const fichier = formulaire?.get("fichier")
  const emplacement = EMPLACEMENTS.find((e) => e === formulaire?.get("emplacement"))
  if (!(fichier instanceof File) || fichier.size === 0 || !emplacement) {
    return NextResponse.json({ message: "Document manquant." }, { status: 400 })
  }
  if (!FORMATS_LUS.includes(fichier.type)) return reponse("format_non_lu")
  if (fichier.size > LECTURE_TAILLE_MAX) return reponse("trop_lourd", 413)
  if (tropDeLectures(session.id)) return reponse("trop_de_lectures", 429)

  const envoi = new FormData()
  envoi.set("fichier", fichier, "document")
  envoi.set("emplacement", emplacement)
  envoi.set("niveau", "equipe")

  try {
    const res = await fetch(`${url}/lire`, {
      method: "POST",
      headers: { Authorization: `Bearer ${cle}` },
      body: envoi,
      cache: "no-store",
      // Un PDF de deux pages difficiles demande plusieurs lectures.
      signal: AbortSignal.timeout(45_000),
    })
    if (!res.ok) return reponse("indisponible")
    const donnees = (await res.json()) as { champs?: unknown; a_verifier?: unknown; motif?: string }
    if (donnees.motif === "format_non_lu") return reponse("format_non_lu")
    const champs = champsValides(donnees.champs)
    const aVerifier = champsValides(donnees.a_verifier)
    const lu = Object.keys(champs).length + Object.keys(aVerifier).length > 0
    return lu ? NextResponse.json({ etat: "lu", champs, aVerifier }, { headers: { "Cache-Control": "no-store" } }) : reponse("illisible")
  } catch {
    return reponse("indisponible")
  }
}
