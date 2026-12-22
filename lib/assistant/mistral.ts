// Appels à l'API Mistral (https://docs.mistral.ai/api), en HTTPS direct : serveur uniquement.
//   MISTRAL_API_KEY          clé de l'espace de travail (jamais exposée au navigateur)
//   MISTRAL_API_URL          adresse de l'API ; par défaut le point d'accès européen
//   MISTRAL_MODEL            modèle des réponses et du contrôle du sujet
//   MISTRAL_MODEL_ARABE     modèle des réponses en arabe (le petit modèle y mêle d'autres langues)
//   MISTRAL_EMBEDDING_MODEL  modèle de la recherche par le sens

const BASE = (process.env.MISTRAL_API_URL ?? "https://api.eu.mistral.ai").replace(/\/+$/, "")
export const MODELE = process.env.MISTRAL_MODEL ?? "mistral-small-2603"
export const MODELE_ARABE = process.env.MISTRAL_MODEL_ARABE ?? "mistral-large-4-0"
export const MODELE_RECHERCHE = process.env.MISTRAL_EMBEDDING_MODEL ?? "mistral-embed"

export interface AppelOutil {
  id: string
  type: "function"
  function: { name: string; arguments: string }
}

export type MessageMistral =
  | { role: "system" | "user"; content: string }
  | { role: "assistant"; content: string; tool_calls?: AppelOutil[] }
  | { role: "tool"; name: string; tool_call_id: string; content: string }

export interface Outil {
  type: "function"
  function: { name: string; description: string; parameters: Record<string, unknown> }
}

export const mistralConfigure = () => Boolean(process.env.MISTRAL_API_KEY)

async function appeler(chemin: string, corps: unknown, signal: AbortSignal): Promise<Response> {
  const reponse = await fetch(`${BASE}${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.MISTRAL_API_KEY}` },
    body: JSON.stringify(corps),
    cache: "no-store",
    signal,
  })
  if (!reponse.ok) {
    // Le détail peut reprendre le message du visiteur : seul le code est journalisé.
    await reponse.body?.cancel().catch(() => {})
    throw new Error(`Mistral ${chemin} : ${reponse.status}`)
  }
  return reponse
}

/** Réponse courte au format JSON (contrôle du sujet). null si le modèle ne renvoie pas du JSON. */
export async function demanderJson(messages: MessageMistral[], signal: AbortSignal): Promise<unknown> {
  const reponse = await appeler(
    "/v1/chat/completions",
    { model: MODELE, messages, temperature: 0, max_tokens: 300, response_format: { type: "json_object" } },
    signal
  )
  const donnees = (await reponse.json()) as { choices?: { message?: { content?: unknown } }[] }
  const contenu = donnees.choices?.[0]?.message?.content
  if (typeof contenu !== "string") return null
  try {
    return JSON.parse(contenu)
  } catch {
    return null
  }
}

/** Vecteurs normalisés, dans l'ordre des textes. */
export async function vectoriser(textes: string[], signal: AbortSignal): Promise<Float32Array[]> {
  const reponse = await appeler("/v1/embeddings", { model: MODELE_RECHERCHE, input: textes }, signal)
  const { data } = (await reponse.json()) as { data?: { index: number; embedding: number[] }[] }
  if (!data || data.length !== textes.length) throw new Error("Mistral /v1/embeddings : réponse incomplète")
  return [...data].sort((a, b) => a.index - b.index).map((d) => Float32Array.from(d.embedding))
}

interface Morceau {
  choices?: {
    delta?: {
      content?: string | { type: string; text?: string }[] | null
      tool_calls?: { id?: string; index?: number; function?: { name?: string; arguments?: string | object } }[] | null
    }
  }[]
}

/** Réponse au fil de l'eau : texte transmis à `surTexte`, appels d'outils renvoyés à la fin. */
export async function repondreEnFlux(
  options: { modele?: string; messages: MessageMistral[]; outils?: Outil[]; outilsAutorises?: boolean },
  surTexte: (texte: string) => void,
  signal: AbortSignal
): Promise<{ texte: string; appels: AppelOutil[] }> {
  const { modele = MODELE, messages, outils, outilsAutorises = true } = options
  const demander = (model: string) => appeler(
    "/v1/chat/completions",
    {
      model,
      messages,
      temperature: 0.1,
      max_tokens: 700,
      stream: true,
      ...(outils ? { tools: outils, tool_choice: outilsAutorises ? "auto" : "none" } : {}),
    },
    signal
  )
  // Un modèle particulier indisponible ne doit pas priver le visiteur de réponse.
  const reponse = await demander(modele).catch((e: unknown) => {
    if (modele === MODELE || signal.aborted) throw e
    console.warn(`[assistant] ${modele} indisponible, modèle habituel utilisé :`, e instanceof Error ? e.message : "erreur")
    return demander(MODELE)
  })
  if (!reponse.body) throw new Error("Mistral : réponse vide")

  let texte = ""
  const appels: AppelOutil[] = []

  const traiter = (ligne: string) => {
    if (!ligne.startsWith("data:")) return
    const contenu = ligne.slice(5).trim()
    if (!contenu || contenu === "[DONE]") return
    const delta = (JSON.parse(contenu) as Morceau).choices?.[0]?.delta
    const ajout =
      typeof delta?.content === "string"
        ? delta.content
        : (delta?.content ?? []).map((c) => (c.type === "text" ? (c.text ?? "") : "")).join("")
    if (ajout) {
      texte += ajout
      surTexte(ajout)
    }
    for (const appel of delta?.tool_calls ?? []) {
      const i = appel.index ?? appels.length
      const args = appel.function?.arguments
      const morceau = typeof args === "string" ? args : args ? JSON.stringify(args) : ""
      const cible = (appels[i] ??= { id: "", type: "function", function: { name: "", arguments: "" } })
      if (appel.id && appel.id !== "null") cible.id = appel.id
      if (appel.function?.name) cible.function.name = appel.function.name
      cible.function.arguments += morceau
    }
  }

  const decodeur = new TextDecoder()
  const lecteur = reponse.body.getReader()
  let tampon = ""
  for (;;) {
    const { done, value } = await lecteur.read()
    tampon += done ? decodeur.decode() : decodeur.decode(value, { stream: true })
    const lignes = tampon.split("\n")
    tampon = done ? "" : (lignes.pop() ?? "")
    for (const ligne of lignes) traiter(ligne.trim())
    if (done) break
  }
  return { texte, appels: appels.filter((a) => a?.function.name) }
}
