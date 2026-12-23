"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, FileText, MessageSquare, Plus, Send, X } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { MESSAGES_CHANGES } from "@/components/admin/messages-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { proxiedFileUrl, type Reference } from "@/lib/admin/crm-types"
import { dateTimeFmt } from "@/lib/admin/labels"
import { cn } from "@/lib/utils"

interface ConversationEquipe {
  // Pourquoi le client ne peut pas voir ce dossier dans son espace (null : il le peut).
  raison: string | null
  derniereVisite: string | null
  messages: {
    id: string
    auteur: "CLIENT" | "EQUIPE"
    auteurNom: string | null
    contenu: string
    traiteLe: string | null
    createdAt: string
    documentId: string | null
    document: { url: string } | null
  }[]
  demandes: { id: string; libelle: string; createdAt: string }[]
  types: Reference[]
}

const AUTRE = "__autre"

// Échange avec le client dans son espace TempAssur : messages et documents demandés.
export function MessagesClientCard({ genre, id }: { genre: "contrat" | "demande"; id: string }) {
  const url = `/api/admin/crm/messages/${genre}/${id}`
  const [data, setData] = useState<ConversationEquipe | null>(null)
  const [texte, setTexte] = useState("")
  const [documents, setDocuments] = useState<{ typeDocumentId: string | null; libelle: string }[]>([])
  const [typeId, setTypeId] = useState("")
  const [precision, setPrecision] = useState("")
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await fetch(url)
      await ensureOk(res, "Impossible de charger les messages.")
      setData(await res.json())
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible de charger les messages.")
    }
  }, [url])

  useEffect(() => void charger(), [charger])

  async function agir(method: "POST" | "PATCH", corps: unknown): Promise<{ emailEnvoye?: boolean } | null> {
    setOccupe(true)
    setErreur(null)
    setInfo(null)
    try {
      const res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      await ensureOk(res, "L'enregistrement a échoué.")
      const retour = await res.json()
      await charger()
      window.dispatchEvent(new Event(MESSAGES_CHANGES))
      return retour
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue.")
      return null
    } finally {
      setOccupe(false)
    }
  }

  async function envoyer() {
    const retour = await agir("POST", { contenu: texte.trim() || undefined, documents: aDemander })
    if (!retour) return
    setTexte("")
    setDocuments([])
    setTypeId("")
    setPrecision("")
    setInfo(
      retour.emailEnvoye
        ? "Envoyé. Le client est prévenu par email."
        : "Enregistré dans l'espace du client, mais l'email n'est pas parti. Prévenez-le autrement."
    )
  }

  // Document choisi ou décrit mais pas encore ajouté à la liste : il part quand même avec l'envoi.
  const type = data?.types.find((t) => t.id === typeId)
  const libelleEnCours = [type?.nom, precision.trim()].filter(Boolean).join(" — ")
  const aDemander = libelleEnCours ? [...documents, { typeDocumentId: type?.id ?? null, libelle: libelleEnCours }].slice(0, 10) : documents

  function ajouterDocument() {
    if (!libelleEnCours) return
    setDocuments(aDemander)
    setTypeId("")
    setPrecision("")
  }

  const aTraiter = data?.messages.filter((m) => m.auteur === "CLIENT" && !m.traiteLe).length ?? 0
  const visite = data?.derniereVisite ? new Date(data.derniereVisite) : null

  return (
    <Card id="messages">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="size-4.5 text-muted-foreground" />
          Messages avec le client
          {aTraiter > 0 ? (
            <span className="rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-orange-foreground">{aTraiter} à traiter</span>
          ) : null}
        </CardTitle>
        {aTraiter > 0 ? (
          <Button variant="outline" size="sm" disabled={occupe} onClick={() => agir("PATCH", { traite: true })}>
            <Check /> Marquer comme traité
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {data?.raison ? <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">{data.raison}</p> : null}
        {data && !data.raison ? (
          <p className="text-xs text-muted-foreground">
            {visite ? `Le client a ouvert son espace pour la dernière fois le ${dateTimeFmt(visite.toISOString())}.` : "Le client n'a pas encore ouvert son espace."}
          </p>
        ) : null}

        {data && data.messages.length > 0 ? (
          <ol className="max-h-96 space-y-3 overflow-y-auto">
            {data.messages.map((m) => (
              <li key={m.id} className={cn("flex flex-col gap-1", m.auteur === "EQUIPE" ? "items-end" : "items-start")}>
                <div
                  className={cn(
                    "max-w-[85%] rounded-xl px-3 py-2 text-sm whitespace-pre-line break-words",
                    m.auteur === "EQUIPE" ? "bg-primary/10 text-foreground" : "border border-border",
                    m.auteur === "CLIENT" && !m.traiteLe && "border-orange"
                  )}
                >
                  {m.auteur === "CLIENT" && m.documentId ? (
                    <span className="flex items-center gap-2">
                      <FileText className="size-4 shrink-0 text-muted-foreground" />
                      {m.document ? (
                        <a href={proxiedFileUrl(m.document.url)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
                          {m.contenu}
                        </a>
                      ) : (
                        m.contenu
                      )}
                    </span>
                  ) : (
                    m.contenu
                  )}
                </div>
                <span className="text-xs text-muted-foreground">
                  {m.auteur === "CLIENT" ? "Client" : (m.auteurNom ?? "Équipe")} · {dateTimeFmt(m.createdAt)}
                </span>
              </li>
            ))}
          </ol>
        ) : null}

        {data && data.demandes.length > 0 ? (
          <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-400">Documents attendus du client</p>
            <ul className="mt-1 space-y-1">
              {data.demandes.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3">
                  <span>{d.libelle}</span>
                  <Button variant="ghost" size="sm" disabled={occupe} onClick={() => agir("PATCH", { annulerDemande: d.id })}>
                    Ne plus demander
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {data && !data.raison ? (
          <div className="space-y-3 border-t border-border pt-4">
            <div className="space-y-1.5">
              <Label htmlFor={`message-${id}`}>Message au client</Label>
              <Textarea id={`message-${id}`} rows={3} maxLength={2000} value={texte} onChange={(e) => setTexte(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Demander un document</Label>
              <div className="flex flex-wrap gap-2">
                <Select value={typeId || AUTRE} onValueChange={(v) => setTypeId(v === AUTRE ? "" : v)}>
                  <SelectTrigger className="w-56" aria-label="Type de document"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value={AUTRE}>Autre (à préciser)</SelectItem>
                    {data.types.map((t) => (
                      <SelectItem key={t.id} value={t.id}>{t.nom}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Input
                  className="min-w-40 flex-1"
                  maxLength={60}
                  placeholder="Précision, par exemple : verso, photo plus nette"
                  aria-label="Précision sur le document"
                  value={precision}
                  onChange={(e) => setPrecision(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return
                    e.preventDefault()
                    ajouterDocument()
                  }}
                />
                <Button type="button" variant="outline" disabled={!libelleEnCours} onClick={ajouterDocument}>
                  <Plus /> Ajouter
                </Button>
              </div>
              {documents.length > 0 ? (
                <ul className="flex flex-wrap gap-2 pt-1">
                  {documents.map((d, i) => (
                    <li key={i} className="flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm">
                      {d.libelle}
                      <Button variant="ghost" size="icon-xs" aria-label={`Retirer ${d.libelle}`} onClick={() => setDocuments((l) => l.filter((_, j) => j !== i))}>
                        <X />
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-muted-foreground">Le client reçoit le message et la liste des documents par email.</p>
              <Button disabled={occupe || (!texte.trim() && aDemander.length === 0)} onClick={envoyer}>
                <Send /> {occupe ? "Envoi..." : "Envoyer au client"}
              </Button>
            </div>
          </div>
        ) : null}
        {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      </CardContent>
    </Card>
  )
}
