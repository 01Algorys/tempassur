// Types partagés entre l'assistant du site (navigateur) et sa route serveur.

/** Affiche l'assistant sur le site. Sans cette variable, rien ne change pour les visiteurs. */
const ASSISTANT_ACTIF = process.env.NEXT_PUBLIC_ASSISTANT === "1"

/** Langues où le bouton reste caché : en arabe, les réponses ne sont pas encore assez fiables. */
const LANGUES_SANS_ASSISTANT = ["ar"]

export const assistantVisible = (locale: string) => ASSISTANT_ACTIF && !LANGUES_SANS_ASSISTANT.includes(locale)

/** La route /api/assistant répond aussi avec la valeur "test" : essais en ligne, bouton caché. */
export const ASSISTANT_OUVERT = ASSISTANT_ACTIF || process.env.NEXT_PUBLIC_ASSISTANT === "test"

export const LONGUEUR_MAX_QUESTION = 600
export const LONGUEUR_MAX_REPONSE = 4000
/** Nombre de messages de l'échange transmis au modèle (question en cours comprise). */
export const MESSAGES_MAX = 9

export interface MessageAssistant {
  role: "user" | "assistant"
  content: string
}

export interface LienAssistant {
  label: string
  href: string
}

/** Une ligne JSON par événement dans la réponse de /api/assistant. */
export type EvenementAssistant =
  | { type: "texte"; v: string }
  | { type: "liens"; liens: LienAssistant[] }
  | { type: "hors_sujet" }
  | { type: "erreur" }
  | { type: "fin" }
