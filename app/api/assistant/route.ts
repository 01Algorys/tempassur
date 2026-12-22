import { NextResponse } from "next/server"
import { z } from "zod"

import { LOCALES } from "@/i18n/routing"
import { avecRappelLangue, consignesReponse, controlerSujet, masquerDonneesPersonnelles } from "@/lib/assistant/consignes"
import { MODELE_ARABE, mistralConfigure, repondreEnFlux, type MessageMistral } from "@/lib/assistant/mistral"
import { rechercher } from "@/lib/assistant/recherche"
import { calculerTarif, OUTIL_TARIF } from "@/lib/assistant/tarif"
import {
  ASSISTANT_OUVERT,
  LONGUEUR_MAX_QUESTION,
  LONGUEUR_MAX_REPONSE,
  MESSAGES_MAX,
  type EvenementAssistant,
  type LienAssistant,
} from "@/lib/assistant/types"

// Assistant du site : contrôle du sujet, recherche dans le contenu du site, puis réponse au fil
// de l'eau (une ligne JSON par événement). Les échanges ne sont ni enregistrés ni journalisés.

export const runtime = "nodejs"
export const maxDuration = 45

const TOURS_OUTIL_MAX = 3
const LIENS_MAX = 2

// Limite simple par adresse (par instance), comme pour la lecture des documents. Le plafond de
// dépense se règle dans la console Mistral.
const FENETRE_MS = 10 * 60 * 1000
const MAX_PAR_FENETRE = 20
const demandes = new Map<string, number[]>()

function tropDeDemandes(adresse: string): boolean {
  const maintenant = Date.now()
  const recentes = (demandes.get(adresse) ?? []).filter((t) => maintenant - t < FENETRE_MS)
  if (recentes.length >= MAX_PAR_FENETRE) return true
  recentes.push(maintenant)
  if (demandes.size > 5000) demandes.clear()
  demandes.set(adresse, recentes)
  return false
}

function memeSite(request: Request): boolean {
  const origine = request.headers.get("origin")
  if (!origine) return false
  try {
    return new URL(origine).host === request.headers.get("host")
  } catch {
    return false
  }
}

const corpsAttendu = z.object({
  locale: z.enum(LOCALES).catch("fr"),
  messages: z
    .array(
      z.discriminatedUnion("role", [
        z.object({ role: z.literal("user"), content: z.string().trim().min(1).max(LONGUEUR_MAX_QUESTION) }),
        z.object({ role: z.literal("assistant"), content: z.string().trim().min(1).max(LONGUEUR_MAX_REPONSE) }),
      ])
    )
    .min(1)
    .max(MESSAGES_MAX)
    .refine((m) => m.at(-1)?.role === "user"),
})

export async function POST(request: Request) {
  if (!ASSISTANT_OUVERT || !mistralConfigure()) return NextResponse.json({ erreur: "indisponible" }, { status: 503 })
  if (!memeSite(request)) return NextResponse.json({ erreur: "origine" }, { status: 403 })

  const lu = corpsAttendu.safeParse(await request.json().catch(() => null))
  if (!lu.success) return NextResponse.json({ erreur: "message" }, { status: 400 })

  const adresse = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "inconnue"
  if (tropDeDemandes(adresse)) return NextResponse.json({ erreur: "limite" }, { status: 429 })

  const { locale } = lu.data
  const echange = lu.data.messages.map((m) => (m.role === "user" ? { ...m, content: masquerDonneesPersonnelles(m.content) } : m))

  const arret = new AbortController()
  const signal = AbortSignal.any([request.signal, arret.signal, AbortSignal.timeout(40_000)])
  const encodeur = new TextEncoder()

  const flux = new ReadableStream<Uint8Array>({
    async start(controle) {
      const envoyer = (e: EvenementAssistant) => {
        if (!signal.aborted) controle.enqueue(encodeur.encode(`${JSON.stringify(e)}\n`))
      }
      try {
        const sujet = await controlerSujet(echange, signal)
        if (sujet.categorie === "hors_sujet") {
          envoyer({ type: "hors_sujet" })
        } else {
          const passages = sujet.categorie === "site" ? await rechercher(sujet.question) : []
          const fil: MessageMistral[] = [consignesReponse(passages, locale), ...avecRappelLangue(echange, sujet.langue)]
          const liensTarif: LienAssistant[] = []
          let ecrit = false

          for (let tour = 0; tour < TOURS_OUTIL_MAX; tour++) {
            const { texte, appels } = await repondreEnFlux(
              // Au dernier tour, le modèle doit répondre avec ce qu'il a.
              { modele: sujet.langue === "arabe" ? MODELE_ARABE : undefined, messages: fil, outils: [OUTIL_TARIF], outilsAutorises: tour < TOURS_OUTIL_MAX - 1 },
              (v) => {
                ecrit = true
                envoyer({ type: "texte", v })
              },
              signal
            )
            if (appels.length === 0) break
            fil.push({ role: "assistant", content: texte, tool_calls: appels })
            for (const appel of appels) {
              const { resultat, lien } =
                appel.function.name === OUTIL_TARIF.function.name
                  ? calculerTarif(appel.function.arguments)
                  : { resultat: { erreur: "Outil inconnu." }, lien: undefined }
              if (lien) liensTarif.push(lien)
              fil.push({ role: "tool", name: appel.function.name, tool_call_id: appel.id, content: JSON.stringify(resultat) })
            }
          }

          if (!ecrit) throw new Error("réponse vide")
          // Liens : la page de souscription du véhicule chiffré, puis les pages d'où viennent les extraits.
          const liens = new Map<string, LienAssistant>()
          for (const l of [...liensTarif, ...passages.slice(0, 3).map((p) => ({ label: p.page, href: p.href }))]) {
            const page = l.href.split("?")[0]
            if (!liens.has(page) && liens.size < LIENS_MAX) liens.set(page, l)
          }
          if (liens.size) envoyer({ type: "liens", liens: [...liens.values()] })
        }
        envoyer({ type: "fin" })
      } catch (e) {
        if (!request.signal.aborted) {
          console.error("[assistant]", e instanceof Error ? e.message : "erreur")
          // Le délai global peut être la cause : on écrit sans passer par `envoyer`.
          try {
            controle.enqueue(encodeur.encode(`${JSON.stringify({ type: "erreur" } satisfies EvenementAssistant)}\n`))
          } catch {}
        }
      } finally {
        try {
          controle.close()
        } catch {}
      }
    },
    cancel() {
      arret.abort()
    },
  })

  return new Response(flux, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Accel-Buffering": "no" },
  })
}
