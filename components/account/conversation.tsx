"use client"

import { useEffect, useRef, useState, type FormEvent } from "react"
import { FileText, Paperclip, Send, X } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { ACCEPTES, Avancement, envoyerFichiers, erreurDepuis, FICHIERS_MAX, poster, type ErreurEnvoi } from "@/components/account/envoyer-document"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useRouter } from "@/i18n/navigation"
import type { DossierClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

export function Conversation({ dossier }: { dossier: Pick<DossierClient, "id" | "genre" | "messages"> }) {
  const t = useTranslations("pages.monCompte.conversation")
  const langue = useLocale()
  const router = useRouter()
  const { messages } = dossier
  const [texte, setTexte] = useState("")
  const [fichiers, setFichiers] = useState<File[]>([])
  const [part, setPart] = useState(0)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null)
  const fil = useRef<HTMLOListElement>(null)
  const parcourir = useRef<HTMLInputElement>(null)
  // Le serveur ne connaît pas le fuseau du client : heure UTC au premier rendu, puis heure locale.
  const [fuseau, setFuseau] = useState<string | undefined>("UTC")
  useEffect(() => setFuseau(undefined), [])

  useEffect(() => {
    if (fil.current) fil.current.scrollTop = fil.current.scrollHeight
  }, [messages.length])

  async function ecrire(contenu: string): Promise<ErreurEnvoi | null> {
    const res = await poster("messages", { genre: dossier.genre, id: dossier.id, contenu }).catch(() => null)
    return res?.ok ? null : !res || res.status === 422 ? "failed" : erreurDepuis(res.status)
  }

  async function envoyer(e: FormEvent) {
    e.preventDefault()
    const contenu = texte.trim()
    if ((!contenu && fichiers.length === 0) || occupe) return
    setOccupe(true)
    setErreur(null)
    setPart(0)
    const echec = fichiers.length > 0 ? await envoyerFichiers(dossier, { fichiers, contenu }, setPart) : await ecrire(contenu)
    setOccupe(false)
    if (echec) return setErreur(echec)
    setTexte("")
    setFichiers([])
    router.refresh()
  }

  const quand = (v: string) => new Intl.DateTimeFormat(langue, { dateStyle: "medium", timeStyle: "short", timeZone: fuseau }).format(new Date(v))
  const champ = `message-${dossier.id}`

  return (
    <section className="flex h-full flex-col" aria-labelledby={`${champ}-titre`}>
      <h3 id={`${champ}-titre`} className="font-semibold text-navy">
        {t("title")}
      </h3>
      {messages.length > 0 ? (
        <ol ref={fil} tabIndex={0} className="mt-4 flex max-h-96 flex-col gap-3 overflow-y-auto">
          {messages.map((m) => (
            <li key={m.id} className={cn("espace-monte flex max-w-[88%] flex-col gap-1", m.deClient ? "items-end self-end" : "items-start self-start")}>
              <div
                className={cn(
                  "rounded-2xl px-4 py-2 text-sm leading-relaxed break-words",
                  m.deClient ? "rounded-ee-md bg-[#1f55c4] text-white" : "rounded-es-md border border-border bg-white text-foreground"
                )}
              >
                {m.texte ? (
                  <span dir="auto" className="block whitespace-pre-line">
                    {m.texte}
                  </span>
                ) : null}
                {m.fichiers.map((f, i) => (
                  <span key={i} className={cn("flex items-center gap-2", (m.texte || i > 0) && "mt-1.5")}>
                    <FileText className="size-4 shrink-0" />
                    {f.id ? (
                      <a href={`/api/espace-client/fichiers/document/${f.id}`} download className="min-w-0 underline underline-offset-2">
                        <bdi>{f.nom}</bdi>
                      </a>
                    ) : (
                      <bdi className="min-w-0">{f.nom}</bdi>
                    )}
                  </span>
                ))}
              </div>
              <span className="px-1 text-xs text-muted-foreground">
                <bdi>{m.deClient ? t("you") : "TempAssur"}</bdi> · <bdi><time dateTime={m.date}>{quand(m.date)}</time></bdi>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{t("empty")}</p>
      )}
      <form onSubmit={envoyer} className="mt-auto flex flex-col gap-3 pt-4">
        <label htmlFor={champ} className="sr-only">
          {t("label")}
        </label>
        <Textarea
          id={champ}
          rows={3}
          maxLength={2000}
          dir={texte ? "auto" : undefined}
          placeholder={t("label")}
          className="bg-white"
          value={texte}
          disabled={occupe}
          onChange={(e) => setTexte(e.target.value)}
        />
        <input
          ref={parcourir}
          type="file"
          multiple
          accept={ACCEPTES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            const tous = [...fichiers, ...(e.target.files ?? [])]
            e.target.value = ""
            setErreur(tous.length > FICHIERS_MAX ? "tooManyFiles" : null)
            setFichiers(tous.slice(0, FICHIERS_MAX))
          }}
        />
        {fichiers.length > 0 ? (
          <ul className="flex flex-col gap-1.5">
            {fichiers.map((f, i) => (
              <li key={i} className="flex items-center justify-between gap-2 rounded-lg border border-border bg-white py-1 ps-3 pe-1 text-sm">
                <bdi className="min-w-0 break-words">{f.name}</bdi>
                <Button type="button" variant="ghost" size="icon-sm" disabled={occupe} aria-label={t("removeFile", { nom: f.name })} onClick={() => setFichiers(fichiers.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {erreur ? (
          <p role="alert" className="espace-monte text-sm font-medium text-destructive">
            {t(`errors.${erreur}`)}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {occupe && fichiers.length > 0 ? (
            <Avancement part={part} className="h-10 w-44" />
          ) : (
            <Button type="button" variant="outline" className="h-10" disabled={occupe || fichiers.length >= FICHIERS_MAX} onClick={() => parcourir.current?.click()}>
              <Paperclip className="size-4" />
              {t("addDocument")}
            </Button>
          )}
          <Button type="submit" className="h-10 px-4" disabled={occupe || (!texte.trim() && fichiers.length === 0)}>
            <Send className={cn("size-4 transition-transform duration-500 rtl:-scale-x-100", occupe && "translate-x-1 -translate-y-1 opacity-60")} />
            {t("send")}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">{t("formats")}</p>
      </form>
    </section>
  )
}
