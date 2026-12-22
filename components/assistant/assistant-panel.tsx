"use client"

import { useEffect, useRef, useState } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowUp, Bot, MessageCircle, RotateCcw, X } from "lucide-react"

import { Link } from "@/i18n/navigation"
import { cn } from "@/lib/utils"
import { whatsappUrl } from "@/lib/site"
import {
  LONGUEUR_MAX_QUESTION,
  LONGUEUR_MAX_REPONSE,
  MESSAGES_MAX,
  type EvenementAssistant,
  type LienAssistant,
  type MessageAssistant,
} from "@/lib/assistant/types"

interface Message extends MessageAssistant {
  id: number
  liens?: LienAssistant[]
  /** Message fixe du site (hors sujet, erreur, limite) : jamais renvoyé au modèle. */
  fixe?: "offTopic" | "error" | "limit"
}

const Fleche = () => (
  <span aria-hidden className="inline-block rtl:-scale-x-100">
    →
  </span>
)

/** Texte du modèle : gras et listes à tirets seulement, jamais de HTML ni de lien. */
function TexteReponse({ texte }: { texte: string }) {
  const gras = (ligne: string) =>
    ligne.split(/\*\*(.+?)\*\*/g).map((partie, i) => (i % 2 ? <strong key={i}>{partie}</strong> : partie))
  return (
    <div className="flex flex-col gap-1.5">
      {texte
        .split("\n")
        // Un lien écrit par le modèle malgré la consigne : on n'en garde que le libellé.
        .map((l) => l.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").trim())
        // Italique et séparateurs éventuels : retirés, seul le gras est mis en forme.
        .map((l) => l.replace(/(^|[^*])\*([^*\s](?:[^*]*[^*\s])?)\*(?!\*)/g, "$1$2"))
        .filter((l) => l && !/^[-_*]{3,}$/.test(l))
        .map((ligne, i) => {
          const puce = ligne.match(/^[-*•]\s+(.*)$/)
          return puce ? (
            <p key={i} className="flex gap-2">
              <span aria-hidden>•</span>
              <span>{gras(puce[1])}</span>
            </p>
          ) : (
            <p key={i}>{gras(ligne.replace(/^#+\s*/, ""))}</p>
          )
        })}
    </div>
  )
}

export default function AssistantPanel({ ouvert, surFermeture }: { ouvert: boolean; surFermeture: () => void }) {
  const t = useTranslations("assistant")
  const locale = useLocale()
  const [messages, setMessages] = useState<Message[]>([])
  const [saisie, setSaisie] = useState("")
  const [enCours, setEnCours] = useState(false)
  const champ = useRef<HTMLTextAreaElement>(null)
  const defilement = useRef<HTMLDivElement>(null)
  const requete = useRef<AbortController | null>(null)
  const prochainId = useRef(1)

  // Pas de saisie automatique sur mobile : le clavier masquerait l'accueil et les suggestions.
  const saisir = () => {
    if (window.innerWidth >= 640) champ.current?.focus()
  }
  useEffect(() => {
    if (ouvert) saisir()
  }, [ouvert])
  useEffect(() => () => requete.current?.abort(), [])
  useEffect(() => {
    defilement.current?.scrollTo({ top: defilement.current.scrollHeight })
  }, [messages, enCours])

  async function envoyer(question: string) {
    const content = question.trim().slice(0, LONGUEUR_MAX_QUESTION)
    if (!content || enCours) return

    const idReponse = prochainId.current + 1
    const precedents = messages
    setMessages([...precedents, { id: prochainId.current, role: "user", content }])
    prochainId.current += 2
    setSaisie("")
    setEnCours(true)
    saisir()

    const majReponse = (maj: (m: Message) => Message) =>
      setMessages((liste) => {
        const existe = liste.some((m) => m.id === idReponse)
        const base: Message = { id: idReponse, role: "assistant", content: "" }
        return existe ? liste.map((m) => (m.id === idReponse ? maj(m) : m)) : [...liste, maj(base)]
      })
    const fixe = (cle: NonNullable<Message["fixe"]>) => majReponse((m) => ({ ...m, content: "", liens: undefined, fixe: cle }))

    const arret = new AbortController()
    requete.current = arret
    try {
      // Une question restée sans vraie réponse n'est pas renvoyée au modèle.
      const historique: MessageAssistant[] = []
      precedents.forEach((m, i) => {
        const suivant = precedents[i + 1]
        if (m.role === "user" && suivant?.role === "assistant" && suivant.content && !suivant.fixe) {
          historique.push(
            { role: "user", content: m.content },
            { role: "assistant", content: suivant.content.slice(0, LONGUEUR_MAX_REPONSE) }
          )
        }
      })
      const reponse = await fetch("/api/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ locale, messages: [...historique.slice(-(MESSAGES_MAX - 1)), { role: "user", content }] }),
        signal: arret.signal,
      })
      if (reponse.status === 429) return fixe("limit")
      if (!reponse.ok || !reponse.body) return fixe("error")

      let termine = false
      const traiter = (ligne: string) => {
        if (!ligne.trim()) return
        const e = JSON.parse(ligne) as EvenementAssistant
        if (e.type === "texte") majReponse((m) => ({ ...m, content: m.content + e.v }))
        else if (e.type === "liens") majReponse((m) => ({ ...m, liens: e.liens }))
        else if (e.type === "hors_sujet") fixe("offTopic")
        else if (e.type === "erreur") fixe("error")
        if (e.type === "fin" || e.type === "erreur") termine = true
      }
      const lecteur = reponse.body.pipeThrough(new TextDecoderStream()).getReader()
      let tampon = ""
      for (;;) {
        const { done, value } = await lecteur.read()
        if (done) break
        tampon += value
        const lignes = tampon.split("\n")
        tampon = lignes.pop() ?? ""
        lignes.forEach(traiter)
      }
      traiter(tampon)
      if (!termine) fixe("error")
    } catch {
      if (!arret.signal.aborted) fixe("error")
    } finally {
      if (requete.current === arret) {
        requete.current = null
        setEnCours(false)
      }
    }
  }

  function recommencer() {
    requete.current?.abort()
    requete.current = null
    setEnCours(false)
    setMessages([])
    saisir()
  }

  const dernier = messages[messages.length - 1]
  const attente = enCours && dernier?.role === "user"

  return (
    <div
      role="dialog"
      aria-label={t("title")}
      hidden={!ouvert}
      onKeyDown={(e) => e.key === "Escape" && surFermeture()}
      className={cn(
        "fixed inset-0 z-[55] flex-col overflow-hidden bg-white sm:inset-auto sm:right-5 sm:bottom-5 sm:h-[min(620px,calc(100dvh-2.5rem))] sm:w-[390px] sm:rounded-2xl sm:border sm:border-border sm:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.35)]",
        ouvert ? "flex" : "hidden"
      )}
    >
      <div className="flex items-center gap-3 bg-navy px-4 py-3 text-white">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-white/15">
          <Bot className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold">{t("title")}</p>
          <p className="truncate text-xs text-white/75">{t("subtitle")}</p>
        </div>
        {messages.length > 0 ? (
          <button type="button" onClick={recommencer} aria-label={t("reset")} title={t("reset")} className="rounded-lg p-2 hover:bg-white/15">
            <RotateCcw className="size-4.5" />
          </button>
        ) : null}
        <button type="button" onClick={surFermeture} aria-label={t("close")} className="rounded-lg p-2 hover:bg-white/15">
          <X className="size-5" />
        </button>
      </div>

      <div ref={defilement} aria-live="polite" className="flex flex-1 flex-col gap-3 overflow-y-auto overscroll-contain p-4 text-sm leading-relaxed">
        <div className="max-w-[88%] self-start rounded-2xl rounded-ss-sm bg-surface px-3.5 py-2.5 text-navy">{t("greeting")}</div>
        {messages.length === 0 ? (
          <div className="flex flex-col items-start gap-2">
            {(t.raw("suggestions") as string[]).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => envoyer(s)}
                className="rounded-full border border-primary/40 px-3.5 py-2 text-start text-primary transition-colors hover:bg-primary/5"
              >
                {s}
              </button>
            ))}
          </div>
        ) : null}

        {messages.map((m) =>
          m.role === "user" ? (
            <div key={m.id} dir="auto" className="max-w-[88%] self-end rounded-2xl rounded-ee-sm bg-primary px-3.5 py-2.5 [overflow-wrap:anywhere] whitespace-pre-wrap text-primary-foreground">
              {m.content}
            </div>
          ) : (
            <div key={m.id} className="flex max-w-[88%] flex-col items-start gap-2 self-start">
              <div dir="auto" className="rounded-2xl rounded-ss-sm bg-surface px-3.5 py-2.5 [overflow-wrap:anywhere] text-navy">
                {m.fixe ? t(m.fixe) : <TexteReponse texte={m.content} />}
              </div>
              {m.liens?.map((lien) => (
                <Link
                  key={lien.href}
                  href={lien.href}
                  onClick={() => window.innerWidth < 640 && surFermeture()}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  {lien.label} <Fleche />
                </Link>
              ))}
              {m.fixe === "error" || m.fixe === "limit" ? (
                <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-primary hover:underline">
                  {t("whatsapp")} <Fleche />
                </a>
              ) : null}
            </div>
          )
        )}
        {attente ? (
          <div role="status" className="self-start rounded-2xl rounded-ss-sm bg-surface px-3.5 py-2.5 text-muted-foreground motion-safe:animate-pulse">
            {t("thinking")}
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2 border-t border-border p-3">
        <form
          onSubmit={(e) => {
            e.preventDefault()
            envoyer(saisie)
          }}
          className="flex items-end gap-2"
        >
          <textarea
            ref={champ}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                envoyer(saisie)
              }
            }}
            rows={2}
            dir={saisie ? "auto" : undefined}
            maxLength={LONGUEUR_MAX_QUESTION}
            placeholder={t("placeholder")}
            aria-label={t("placeholder")}
            // 16 px : en dessous, iOS agrandit la page à la saisie.
            className="flex-1 resize-none rounded-xl border border-border bg-white px-3 py-2 text-base outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 sm:text-sm"
          />
          <button
            type="submit"
            disabled={enCours || !saisie.trim()}
            aria-label={t("send")}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-5" />
          </button>
        </form>
        <a href={whatsappUrl()} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 self-start text-xs font-semibold text-navy hover:underline">
          <MessageCircle className="size-4 text-[#25D366]" />
          {t("whatsapp")}
        </a>
        <p className="text-[11px] leading-snug text-muted-foreground">
          {t("notice")}{" "}
          <Link href="/politique-de-confidentialite" className="underline">
            {t("privacy")}
          </Link>
        </p>
      </div>
    </div>
  )
}
