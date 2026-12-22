"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { ArrowUp, Check, Copy, ListTodo, RotateCcw, Sparkles, Square } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { TacheFormDialog, type TachePreremplie } from "@/components/admin/tache-form-dialog"
import { tacheTypeLabel } from "@/lib/admin/tache-types"

// Assistant IA du CRM : questions sur les dossiers, chiffres, brouillons d'e-mails, tâches à
// préparer. Les réponses viennent de wn-conseil-api (/api/assistant), en lecture seule.

type TypeFiche = "client" | "contrat" | "devis"
interface Fiche {
  type: TypeFiche
  id: string
  libelle: string
}

type Evenement =
  | { type: "etape" | "texte"; v: string }
  | { type: "fiches"; fiches: Fiche[] }
  | { type: "tache"; tache: TachePreremplie }
  | { type: "erreur" | "fin" }

interface Message {
  id: number
  role: "user" | "assistant"
  content: string
  fiches?: Fiche[]
  taches?: TachePreremplie[]
  erreur?: string
}

const PAGES: Record<TypeFiche, string> = { client: "clients", contrat: "contracts", devis: "quotes" }
const NB_MESSAGES_MAX = 14
const LONGUEUR_MAX = 4000

const SUGGESTIONS = [
  "Quelles tâches sont en retard ?",
  "Quels contrats se terminent dans les 7 prochains jours ?",
  "Quels devis sont à relancer cette semaine ?",
  "Compare les chiffres de ce mois avec le mois dernier.",
]
const SUGGESTIONS_DOSSIER = [
  "Résume ce dossier et dis-moi ce qui reste à faire.",
  "Rédige un e-mail pour demander les documents manquants.",
  "Prépare un rappel client pour dans 3 jours.",
]

/** Dossier ouvert à l'écran : /admin-panel/contracts/<id>, /clients/<id>, /quotes/<id>. */
function dossierDeLaPage(pathname: string): { type: TypeFiche; id: string } | null {
  const [, , section, id] = pathname.split("/")
  const type = (Object.keys(PAGES) as TypeFiche[]).find((t) => PAGES[t] === section)
  return type && id && id !== "new" ? { type, id } : null
}

function Texte({ texte }: { texte: string }) {
  const gras = (ligne: string) => ligne.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <strong key={i}>{p}</strong> : p))
  return (
    <div className="space-y-1.5">
      {texte.split("\n").map((brute, i) => {
        const ligne = brute.trim()
        if (!ligne) return null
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

function BoutonCopier({ texte }: { texte: string }) {
  const [copie, setCopie] = useState(false)
  return (
    <Button
      variant="ghost"
      size="sm"
      className="h-7 gap-1.5 px-2 text-xs text-muted-foreground"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(texte.replace(/\*\*(.+?)\*\*/g, "$1").trim())
          setCopie(true)
          setTimeout(() => setCopie(false), 2000)
        } catch {
          // Presse-papiers refusé par le navigateur : le texte reste sélectionnable.
        }
      }}
    >
      {copie ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      {copie ? "Copié" : "Copier"}
    </Button>
  )
}

export function AssistantCrm() {
  const pathname = usePathname()
  const dossier = dossierDeLaPage(pathname)
  const [actif, setActif] = useState(false)
  const [ouvert, setOuvert] = useState(false)
  const [messages, setMessages] = useState<Message[]>([])
  const [saisie, setSaisie] = useState("")
  const [enCours, setEnCours] = useState(false)
  const [etape, setEtape] = useState<string | null>(null)
  const [tache, setTache] = useState<TachePreremplie | null>(null)
  const [enregistrees, setEnregistrees] = useState<TachePreremplie[]>([])
  const requete = useRef<AbortController | null>(null)
  const bas = useRef<HTMLDivElement>(null)
  const prochainId = useRef(1)

  // Bouton visible seulement si l'assistant est configuré côté CRM.
  useEffect(() => {
    fetch("/api/admin/crm/assistant")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { actif?: boolean } | null) => setActif(d?.actif === true))
      .catch(() => {})
    return () => requete.current?.abort()
  }, [])

  useEffect(() => {
    bas.current?.scrollIntoView({ block: "end" })
  }, [messages, etape])

  async function envoyer(question: string) {
    const content = question.trim().slice(0, LONGUEUR_MAX)
    if (!content || enCours) return
    const idReponse = prochainId.current + 1
    // Seuls les échanges aboutis sont rappelés au modèle.
    const historique = messages
      .flatMap((m, i) => {
        const reponse = messages[i + 1]
        return m.role === "user" && reponse?.content.trim() && !reponse.erreur ? [m, reponse] : []
      })
      .slice(-NB_MESSAGES_MAX)
      .map((m) => ({ role: m.role, content: m.content.slice(0, 8000) }))

    setMessages((l) => [...l, { id: prochainId.current, role: "user", content }, { id: idReponse, role: "assistant", content: "" }])
    prochainId.current += 2
    setSaisie("")
    setEnCours(true)
    setEtape("Réflexion")
    const maj = (f: (m: Message) => Message) => setMessages((l) => l.map((m) => (m.id === idReponse ? f(m) : m)))

    const arret = new AbortController()
    requete.current = arret
    try {
      const res = await fetch("/api/admin/crm/assistant", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: [...historique, { role: "user", content }], page: dossier }),
        signal: arret.signal,
      })
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => null)) as { message?: string } | null
        throw new Error(data?.message ?? "L'assistant n'a pas pu répondre.")
      }
      let termine = false
      const traiter = (ligne: string) => {
        if (!ligne.trim()) return
        const e = JSON.parse(ligne) as Evenement
        if (e.type === "etape") setEtape(e.v)
        else if (e.type === "texte") {
          if (e.v.trim()) setEtape(null)
          maj((m) => ({ ...m, content: m.content + e.v }))
        } else if (e.type === "fiches") maj((m) => ({ ...m, fiches: e.fiches }))
        else if (e.type === "tache") maj((m) => ({ ...m, taches: [...(m.taches ?? []), e.tache] }))
        else if (e.type === "erreur") throw new Error("L'assistant n'a pas pu répondre. Réessayez dans un instant.")
        else if (e.type === "fin") termine = true
      }
      const lecteur = res.body.pipeThrough(new TextDecoderStream()).getReader()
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
      if (!termine) throw new Error("La réponse a été interrompue. Réessayez.")
    } catch (err) {
      const message = arret.signal.aborted ? "Réponse arrêtée." : err instanceof Error ? err.message : "Une erreur est survenue."
      maj((m) => ({ ...m, erreur: message }))
    } finally {
      if (requete.current === arret) {
        requete.current = null
        setEnCours(false)
        setEtape(null)
      }
    }
  }

  function recommencer() {
    requete.current?.abort()
    requete.current = null
    setEnCours(false)
    setEtape(null)
    setMessages([])
  }

  if (!actif) return null

  return (
    <>
      <Button variant="ghost" size="sm" className="gap-1.5" onClick={() => setOuvert(true)}>
        <Sparkles className="size-4.5" />
        <span className="hidden sm:inline">Assistant</span>
      </Button>

      <Sheet open={ouvert} onOpenChange={setOuvert}>
        <SheetContent side="right" className="w-full gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          <SheetHeader className="border-b border-border pr-12">
            <div className="flex items-start justify-between gap-2">
              <div>
                <SheetTitle>Assistant</SheetTitle>
                <SheetDescription>
                  Recherche, résumés et brouillons à partir du CRM. Il ne modifie rien.
                </SheetDescription>
              </div>
              {messages.length > 0 ? (
                <Button variant="ghost" size="icon" aria-label="Nouvelle conversation" title="Nouvelle conversation" onClick={recommencer}>
                  <RotateCcw className="size-4" />
                </Button>
              ) : null}
            </div>
          </SheetHeader>

          <div aria-live="polite" className="flex-1 space-y-4 overflow-y-auto overscroll-contain p-4 text-sm leading-relaxed">
            {messages.length === 0 ? (
              <div className="flex flex-col items-start gap-2">
                {[...(dossier ? SUGGESTIONS_DOSSIER : []), ...SUGGESTIONS].slice(0, 5).map((s) => (
                  <Button key={s} variant="outline" size="sm" className="h-auto py-2 text-left whitespace-normal" onClick={() => envoyer(s)}>
                    {s}
                  </Button>
                ))}
              </div>
            ) : null}

            {messages.map((m, i) =>
              m.role === "user" ? (
                <div key={m.id} className="ml-8 rounded-lg bg-primary px-3 py-2 [overflow-wrap:anywhere] whitespace-pre-wrap text-primary-foreground">
                  {m.content}
                </div>
              ) : (
                <div key={m.id} className="space-y-2">
                  {m.content.trim() ? (
                    <div className="rounded-lg bg-muted px-3 py-2 [overflow-wrap:anywhere]">
                      <Texte texte={m.content} />
                    </div>
                  ) : null}
                  {m.erreur ? <p className="text-sm text-destructive">{m.erreur}</p> : null}
                  {enCours && i === messages.length - 1 && etape ? (
                    <p role="status" className="text-xs text-muted-foreground motion-safe:animate-pulse">{etape}…</p>
                  ) : null}
                  {m.fiches?.length ? (
                    <div className="flex flex-wrap gap-1.5">
                      {m.fiches.map((f) => (
                        <Button key={f.id} asChild variant="outline" size="sm" className="h-7 text-xs">
                          <Link href={`/admin-panel/${PAGES[f.type]}/${f.id}`}>{f.libelle}</Link>
                        </Button>
                      ))}
                    </div>
                  ) : null}
                  {m.taches?.map((t, k) => (
                    <div key={k} className="flex items-start justify-between gap-3 rounded-lg border border-border p-3">
                      <div className="min-w-0">
                        <p className="font-medium [overflow-wrap:anywhere]">{t.titre}</p>
                        <p className="text-xs text-muted-foreground">
                          {[
                            tacheTypeLabel(t.type),
                            t.echeance ? `le ${t.echeance.split("-").reverse().join("/")}` : null,
                            t.dossier?.numero,
                          ].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      {enregistrees.includes(t) ? (
                        <span className="flex shrink-0 items-center gap-1 text-xs text-emerald-600 dark:text-emerald-400">
                          <Check className="size-3.5" /> Enregistrée
                        </span>
                      ) : (
                        <Button size="sm" className="shrink-0 gap-1.5" onClick={() => setTache(t)}>
                          <ListTodo className="size-3.5" /> Vérifier et enregistrer
                        </Button>
                      )}
                    </div>
                  ))}
                  {m.content.trim() && !(enCours && i === messages.length - 1) ? <BoutonCopier texte={m.content} /> : null}
                </div>
              )
            )}
            <div ref={bas} />
          </div>

          <form
            className="space-y-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault()
              envoyer(saisie)
            }}
          >
            <div className="flex items-end gap-2">
              <Textarea
                value={saisie}
                onChange={(e) => setSaisie(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault()
                    envoyer(saisie)
                  }
                }}
                rows={2}
                maxLength={LONGUEUR_MAX}
                placeholder={dossier ? "Votre question sur ce dossier ou sur le CRM…" : "Votre question…"}
                aria-label="Votre question"
                className="max-h-40 min-h-0 flex-1 resize-none"
              />
              {enCours ? (
                <Button type="button" size="icon" variant="outline" aria-label="Arrêter" onClick={() => requete.current?.abort()}>
                  <Square className="size-4" />
                </Button>
              ) : (
                <Button type="submit" size="icon" aria-label="Envoyer" disabled={!saisie.trim()}>
                  <ArrowUp className="size-4" />
                </Button>
              )}
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Réponses générées par une IA (Mistral) : à vérifier avant usage. Les noms des clients et les données des dossiers consultés lui sont transmis, pas leurs coordonnées.
            </p>
          </form>
        </SheetContent>
      </Sheet>

      <TacheFormDialog
        open={tache !== null}
        onOpenChange={(o) => !o && setTache(null)}
        prefill={tache}
        onSaved={() => tache && setEnregistrees((l) => [...l, tache])}
      />
    </>
  )
}
