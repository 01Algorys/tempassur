// Recherche des passages utiles à une question (le « R » de RAG) : proximité de sens
// (vecteurs Mistral) combinée aux mots communs. Si les vecteurs sont indisponibles, la
// recherche par mots suffit à répondre : l'assistant ne dépend pas d'eux.
import { createHash } from "node:crypto"
import { unstable_cache } from "next/cache"

import { passages, type Passage } from "@/lib/assistant/connaissances"
import { MODELE_RECHERCHE, vectoriser } from "@/lib/assistant/mistral"

const NB_PASSAGES = 7
const TAILLE_LOT = 40
const DELAI_VECTEURS_MS = 4000

// --- Mots -------------------------------------------------------------------

const MOTS_VIDES = new Set(
  "a ai au aux avec c ce ces cette comment d dans de des du elle en est et eu il ils j je l la le les leur lui ma mais me mes moi mon n ne nos notre nous on ou par pas pour puis qu que quel quelle quelles quels qui quoi s sa se ses si son sont suis sur t ta te tes toi ton tu un une vos votre vous y peut faire fait avoir etre faut tempassur assurance assurer assure temporaire".split(" ")
)

export function mots(texte: string): string[] {
  return texte
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((m) => m && !MOTS_VIDES.has(m) && (m.length > 1 || /\d/.test(m)))
    // Racine approximative : pluriels et terminaisons courantes.
    .map((m) => (m.length > 5 ? m.replace(/(ements?|ations?|ees?|er|ez|es|s|e)$/, "") : m.replace(/s$/, "")))
}

interface IndexMots {
  frequences: Map<string, number>[]
  documents: Map<string, number>
  longueurs: number[]
  moyenne: number
}

let indexMots: IndexMots | null = null

function construireIndexMots(liste: Passage[]): IndexMots {
  const documents = new Map<string, number>()
  const longueurs: number[] = []
  const frequences = liste.map((p) => {
    const tous = mots(`${p.page} ${p.texte}`)
    longueurs.push(tous.length)
    const f = new Map<string, number>()
    for (const m of tous) f.set(m, (f.get(m) ?? 0) + 1)
    for (const m of f.keys()) documents.set(m, (documents.get(m) ?? 0) + 1)
    return f
  })
  return { frequences, documents, longueurs, moyenne: longueurs.reduce((a, b) => a + b, 0) / liste.length }
}

/** Classement par mots (BM25), du plus proche au moins proche ; passages sans mot commun exclus. */
function classerParMots(liste: Passage[], question: string): number[] {
  const index = (indexMots ??= construireIndexMots(liste))
  const cherches = [...new Set(mots(question))]
  return liste
    .map((_, i) => {
      let score = 0
      for (const m of cherches) {
        const f = index.frequences[i].get(m)
        if (!f) continue
        const n = index.documents.get(m) ?? 0
        const idf = Math.log(1 + (liste.length - n + 0.5) / (n + 0.5))
        score += (idf * f * 2.2) / (f + 1.2 * (0.25 + (0.75 * index.longueurs[i]) / index.moyenne))
      }
      return { i, score }
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((r) => r.i)
}

// --- Vecteurs ---------------------------------------------------------------

// Un lot de passages n'est vectorisé qu'une fois : la clé du cache est l'empreinte de son texte.
async function vecteursDuLot(textes: string[]): Promise<Float32Array[]> {
  const empreinte = createHash("sha256").update(JSON.stringify(textes)).digest("hex")
  const encodes = await unstable_cache(
    async () => {
      const vecteurs = await vectoriser(textes, AbortSignal.timeout(15_000))
      return vecteurs.map((v) => Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString("base64"))
    },
    ["assistant-vecteurs", MODELE_RECHERCHE, empreinte]
  )()
  return encodes.map((e) => {
    const octets = Uint8Array.from(Buffer.from(e, "base64"))
    return new Float32Array(octets.buffer)
  })
}

let vecteursPassages: Promise<Float32Array[]> | null = null

function chargerVecteurs(liste: Passage[]): Promise<Float32Array[]> {
  vecteursPassages ??= (async () => {
    const tous: Float32Array[] = []
    for (let i = 0; i < liste.length; i += TAILLE_LOT) {
      tous.push(...(await vecteursDuLot(liste.slice(i, i + TAILLE_LOT).map((p) => `${p.page}\n${p.texte}`))))
    }
    return tous
  })().catch((e) => {
    vecteursPassages = null // nouvel essai à la prochaine question
    throw e
  })
  return vecteursPassages
}

async function classerParSens(liste: Passage[], question: string): Promise<number[]> {
  const [vecteurs, [q]] = await Promise.all([
    chargerVecteurs(liste),
    vectoriser([question], AbortSignal.timeout(DELAI_VECTEURS_MS)),
  ])
  return vecteurs
    .map((v, i) => {
      let score = 0
      for (let k = 0; k < q.length; k++) score += v[k] * q[k]
      return { i, score }
    })
    .sort((a, b) => b.score - a.score)
    .map((r) => r.i)
}

// --- Combinaison ------------------------------------------------------------

export async function rechercher(question: string): Promise<Passage[]> {
  const liste = passages()
  const parMots = classerParMots(liste, question)
  const parSens = await Promise.race([
    classerParSens(liste, question).catch((e) => {
      console.error("[assistant] recherche par le sens indisponible", e instanceof Error ? e.message : e)
      return null
    }),
    new Promise<null>((r) => setTimeout(() => r(null), DELAI_VECTEURS_MS)),
  ])

  // Fusion des deux classements par rang (reciprocal rank fusion).
  const scores = new Map<number, number>()
  for (const classement of [parMots, parSens ?? []]) {
    classement.slice(0, 30).forEach((i, rang) => scores.set(i, (scores.get(i) ?? 0) + 1 / (60 + rang)))
  }
  return [...scores.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, NB_PASSAGES)
    .map(([i]) => liste[i])
}
