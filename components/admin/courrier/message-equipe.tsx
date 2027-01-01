"use client"

import { useState } from "react"
import { FileText, RotateCw } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import type { MessageEquipe } from "@/components/admin/courrier/conversation-equipe"
import { Button } from "@/components/ui/button"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import { dateFmt, dateTimeFmt, formatFileSize } from "@/lib/admin/labels"
import { cn } from "@/lib/utils"

function provenance(m: MessageEquipe) {
  if (m.auteur === "CLIENT") return m.origine === "EMAIL" ? "Client, par email" : "Client"
  const depuis = m.adresseExpedition ? ` depuis ${m.adresseExpedition}` : ""
  const envoi = m.canal === "EMAIL" ? `, par email${depuis}` : m.canal === "COMPTE" ? `, dans son compte, avis par email${depuis}` : ""
  return `${m.auteurNom ?? "Équipe"}${envoi}`
}

function Fichier({ nom, url, taille }: { nom: string; url: string | null; taille?: number | null }) {
  return (
    <span className="flex items-start gap-2">
      <FileText className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 break-words">
        {url ? (
          <a href={proxiedFileUrl(url)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            {nom}
          </a>
        ) : (
          nom
        )}
        {taille ? <span className="text-xs text-muted-foreground"> ({formatFileSize(taille)})</span> : null}
      </span>
    </span>
  )
}

/** Un message de la conversation, vu par l'équipe. */
export function MessageDansConversation({
  message: m,
  url,
  occupe,
  onReessayer,
  onFermerLien,
}: {
  message: MessageEquipe
  // Adresse du message dans l'API.
  url: string
  occupe: boolean
  onReessayer: () => void
  onFermerLien: (lienId: string) => void
}) {
  const [integral, setIntegral] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  async function lireTout() {
    setErreur(null)
    try {
      const res = await ensureOk(await fetch(url), "Le message complet n'a pas pu être chargé.")
      setIntegral((await res.json()).contenu)
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Le message complet n'a pas pu être chargé.")
    }
  }

  const echec = m.emailStatut === "ECHEC"
  const liens = m.pieces.flatMap((p) => p.liens.map((l) => ({ ...l, nom: p.nom })))

  return (
    <li className={cn("flex flex-col gap-1", m.auteur === "EQUIPE" ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[85%] space-y-2 rounded-xl px-3 py-2 text-sm break-words",
          m.auteur === "EQUIPE" ? "bg-primary/10 text-foreground" : "border border-border",
          m.auteur === "CLIENT" && !m.traiteLe && "border-orange",
          echec && "border border-destructive"
        )}
      >
        {m.documentId ? (
          <Fichier nom={m.contenu} url={m.document?.url ?? null} />
        ) : m.contenu ? (
          <p className="max-h-80 overflow-y-auto whitespace-pre-line">{integral ?? m.contenu}</p>
        ) : null}
        {m.complet === false ? (
          <Button variant="link" size="xs" className="px-0" onClick={() => (integral === null ? lireTout() : setIntegral(null))}>
            {integral === null ? "Voir l'email complet" : "Réduire"}
          </Button>
        ) : null}
        {m.pieces.map((p) => (
          <Fichier key={p.id} nom={p.nom} url={p.url} taille={p.taille} />
        ))}
      </div>
      <span className={cn("max-w-[85%] text-xs text-muted-foreground", m.auteur === "EQUIPE" && "text-right")}>
        {provenance(m)} · {dateTimeFmt(m.createdAt)}
      </span>
      {liens.map((l) => (
        <span key={l.id} className="flex max-w-[85%] flex-wrap items-center justify-end gap-x-2 text-xs text-muted-foreground">
          <span>
            {l.nom} envoyé par lien, valable jusqu&apos;au {dateFmt(l.expireLe)}, {l.ouvertures > 0 ? `ouvert ${l.ouvertures} fois` : "pas encore ouvert"}
          </span>
          <Button variant="link" size="xs" className="px-0" disabled={occupe} onClick={() => onFermerLien(l.id)}>
            Désactiver le lien
          </Button>
        </span>
      ))}
      {m.emailStatut === "EN_COURS" ? <span className="text-xs text-muted-foreground">Envoi de l&apos;email en cours</span> : null}
      {echec ? (
        <span className="flex max-w-[85%] flex-wrap items-center justify-end gap-2 text-xs text-destructive">
          <span>Email non envoyé. {m.emailErreur ?? "L'envoi a été interrompu."}</span>
          <Button variant="outline" size="xs" disabled={occupe} onClick={onReessayer}>
            <RotateCw /> Réessayer
          </Button>
        </span>
      ) : null}
      {erreur ? <span role="alert" className="text-xs text-destructive">{erreur}</span> : null}
    </li>
  )
}
