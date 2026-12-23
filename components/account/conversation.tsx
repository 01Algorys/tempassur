"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { FileText, Loader2, MessageSquare, Paperclip, Send } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useRouter } from "@/i18n/navigation"
import type { DossierClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

const TAILLE_MAX = 15 * 1024 * 1024
const ACCEPTES = ".pdf,.jpg,.jpeg,.png,.heic"
const ACTUALISATION_MS = 60_000

type Erreur = "failed" | "tooMany" | "tooBig" | "badFile" | "session"

const erreurDepuis = (statut: number): Erreur =>
  statut === 401 ? "session" : statut === 429 ? "tooMany" : statut === 413 ? "tooBig" : statut === 422 ? "badFile" : "failed"

async function poster(chemin: "messages" | "depot", corps: unknown) {
  return fetch(`/api/espace-client/${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  })
}

/** Bouton d'envoi d'un fichier : pour un document demandé, ou libre dans la conversation. */
export function EnvoyerDocument({
  dossier,
  demandeId = null,
  libelle,
  nomDocument,
}: {
  dossier: Pick<DossierClient, "id" | "genre">
  demandeId?: string | null
  libelle: string
  nomDocument?: string
}) {
  const t = useTranslations("pages.monCompte.conversation")
  const router = useRouter()
  const champ = useRef<HTMLInputElement>(null)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<Erreur | null>(null)

  async function envoyer(fichier: File): Promise<Erreur | null> {
    if (fichier.size > TAILLE_MAX) return "tooBig"
    try {
      const depot = await poster("depot", { genre: dossier.genre, id: dossier.id, demandeId })
      if (!depot.ok) return depot.status === 422 ? "failed" : erreurDepuis(depot.status)
      const { token, url } = (await depot.json()) as { token: string; url: string }
      const formulaire = new FormData()
      formulaire.append("file", fichier)
      const res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${token}` }, body: formulaire })
      return res.ok ? null : erreurDepuis(res.status)
    } catch {
      return "failed"
    }
  }

  return (
    <div className="flex flex-col items-start gap-1">
      <input
        ref={champ}
        type="file"
        accept={ACCEPTES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={async (e) => {
          const fichier = e.target.files?.[0]
          e.target.value = ""
          if (!fichier) return
          setOccupe(true)
          setErreur(null)
          const echec = await envoyer(fichier)
          setOccupe(false)
          setErreur(echec)
          if (!echec) router.refresh()
        }}
      />
      <Button
        type="button"
        variant="outline"
        className="h-10"
        disabled={occupe}
        aria-label={nomDocument ? `${libelle} : ${nomDocument}` : undefined}
        onClick={() => champ.current?.click()}
      >
        {occupe ? <Loader2 className="size-4 animate-spin" /> : <Paperclip className="size-4" />}
        {occupe ? t("uploading") : libelle}
      </Button>
      {erreur ? (
        <p role="alert" className="text-sm font-medium text-destructive">
          {t(`errors.${erreur}`)}
        </p>
      ) : null}
    </div>
  )
}

export function Conversation({ dossier }: { dossier: Pick<DossierClient, "id" | "genre" | "messages"> }) {
  const t = useTranslations("pages.monCompte.conversation")
  const langue = useLocale()
  const router = useRouter()
  const { messages } = dossier
  // Ouverte d'office quand il y a déjà un échange.
  const [ouverte, setOuverte] = useState(messages.length > 0)
  const [texte, setTexte] = useState("")
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<Erreur | null>(null)
  const fil = useRef<HTMLOListElement>(null)
  // Le serveur ne connaît pas le fuseau du client : heure UTC au premier rendu, puis heure locale.
  const [fuseau, setFuseau] = useState<string | undefined>("UTC")
  useEffect(() => setFuseau(undefined), [])

  // Nouvelle réponse de l'équipe sans recharger la page, tant que l'onglet est affiché.
  useEffect(() => {
    if (!ouverte) return
    const minuterie = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh()
    }, ACTUALISATION_MS)
    return () => clearInterval(minuterie)
  }, [ouverte, router])

  useEffect(() => {
    if (fil.current) fil.current.scrollTop = fil.current.scrollHeight
  }, [messages.length, ouverte])

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const contenu = texte.trim()
    if (!contenu || occupe) return
    setOccupe(true)
    setErreur(null)
    const res = await poster("messages", { genre: dossier.genre, id: dossier.id, contenu }).catch(() => null)
    setOccupe(false)
    if (!res?.ok) return setErreur(!res || res.status === 422 ? "failed" : erreurDepuis(res.status))
    setTexte("")
    router.refresh()
  }

  if (!ouverte) {
    return (
      <div className="mt-4 border-t border-border pt-4">
        <Button type="button" variant="outline" className="h-10" onClick={() => setOuverte(true)}>
          <MessageSquare className="size-4" /> {t("open")}
        </Button>
      </div>
    )
  }

  const quand = (v: string) => new Intl.DateTimeFormat(langue, { dateStyle: "medium", timeStyle: "short", timeZone: fuseau }).format(new Date(v))
  const champ = `message-${dossier.id}`

  return (
    <section className="mt-4 border-t border-border pt-4" aria-labelledby={`${champ}-titre`}>
      <h3 id={`${champ}-titre`} className="text-sm font-semibold text-navy">
        {t("title")}
      </h3>
      {messages.length > 0 ? (
        <ol ref={fil} tabIndex={0} className="mt-3 flex max-h-96 flex-col gap-3 overflow-y-auto rounded-xl bg-surface p-3">
          {messages.map((m) => (
            <li key={m.id} className={cn("flex max-w-[85%] flex-col gap-1", m.deClient ? "items-end self-end" : "items-start self-start")}>
              <div
                className={cn(
                  "rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words",
                  m.deClient ? "bg-[#1f55c4] text-white" : "border border-border bg-white text-foreground"
                )}
              >
                {m.piece ? (
                  <span className="flex items-center gap-2">
                    <FileText className="size-4 shrink-0" />
                    {m.fichierId ? (
                      <a href={`/api/espace-client/fichiers/document/${m.fichierId}`} download className="underline underline-offset-2">
                        <bdi>{m.contenu}</bdi>
                      </a>
                    ) : (
                      <bdi>{m.contenu}</bdi>
                    )}
                  </span>
                ) : (
                  <span dir="auto" className="block whitespace-pre-line">
                    {m.contenu}
                  </span>
                )}
              </div>
              <span className="px-1 text-xs text-muted-foreground">
                <bdi>{m.deClient ? t("you") : "TempAssur"}</bdi> · <bdi><time dateTime={m.date}>{quand(m.date)}</time></bdi>
              </span>
            </li>
          ))}
        </ol>
      ) : null}
      <form onSubmit={envoyer} className="mt-3 flex flex-col gap-3">
        <label htmlFor={champ} className="sr-only">
          {t("label")}
        </label>
        <Textarea id={champ} rows={3} maxLength={2000} dir={texte ? "auto" : undefined} placeholder={t("label")} value={texte} onChange={(e) => setTexte(e.target.value)} />
        {erreur ? (
          <p role="alert" className="text-sm font-medium text-destructive">
            {t(`errors.${erreur}`)}
          </p>
        ) : null}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <EnvoyerDocument dossier={dossier} libelle={t("addDocument")} />
          <Button type="submit" className="h-10" disabled={occupe || !texte.trim()}>
            {occupe ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4 rtl:-scale-x-100" />}
            {t("send")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t("formats")}</p>
      </form>
    </section>
  )
}
