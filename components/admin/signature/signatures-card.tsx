"use client"

import { useCallback, useEffect, useState } from "react"
import { Ban, FileText, PenLine, Send } from "lucide-react"

import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { StatusBadge } from "@/components/admin/status-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import { dateFmt, dateTimeFmt } from "@/lib/admin/labels"
import { EnvoiDialog } from "./envoi-dialog"
import type { Demande, Signatures } from "./types"

// À émettre après un envoi ou une annulation fait ailleurs sur la page : la liste se recharge.
export const SIGNATURES_CHANGEES = "signatures-changees"

const GRIS = "bg-muted text-muted-foreground"
const ORANGE = "bg-amber-500/15 text-amber-700 dark:text-amber-400"
const STATUTS: Record<string, { label: string; classe: string }> = {
  PREPARATION: { label: "Envoi en vérification", classe: ORANGE },
  ENVOYEE: { label: "Envoyé", classe: "bg-blue-500/15 text-blue-700 dark:text-blue-400" },
  CONSULTEE: { label: "Consulté", classe: "bg-violet-500/15 text-violet-700 dark:text-violet-400" },
  SIGNEE: { label: "Signé", classe: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  REFUSEE: { label: "Refusé", classe: "bg-destructive/10 text-destructive" },
  ANNULEE: { label: "Annulé", classe: GRIS },
  EXPIREE: { label: "Expiré", classe: GRIS },
  ERREUR: { label: "Non envoyé", classe: "bg-destructive/10 text-destructive" },
}

const HISTORIQUE: Record<string, string> = {
  CREEE: "Demande créée par",
  ENVOYEE: "Document prêt à signer",
  EMAIL_ENVOYE: "Email envoyé à",
  EMAIL_ECHEC: "Email non parti pour",
  RELANCE: "Relance par",
  CONSULTEE: "Document ouvert",
  SIGNATAIRE: "Signature de",
  SIGNEE: "Document signé et certificat rangés",
  REFUSEE: "Signature refusée",
  ANNULATION_DEMANDEE: "Annulation par",
  ANNULEE: "Demande annulée",
  EXPIREE: "Délai de signature dépassé",
  ERREUR: "Envoi abandonné",
  COPIE_ENVOYEE: "Exemplaire signé envoyé par email",
  COPIE_ECHEC: "L'exemplaire signé n'a pas pu être envoyé par email",
  ANNULATION_ENVOYEE: "Annulation annoncée par email",
  ANNULATION_ECHEC: "L'annulation n'a pas pu être annoncée par email",
}
// Ces étapes disent de qui il s'agit ; le détail des autres est technique.
const AVEC_DETAIL = /(par|à|pour|de)$/

const enCours = (d: Demande) => d.statut === "ENVOYEE" || d.statut === "CONSULTEE"
const tousOntSigne = (d: Demande) => d.signataires.every((s) => s.statut === "SIGNED")

// Ce qui se passe ensuite, ou ce qu'il reste à faire.
function suite(d: Demande): string {
  if (d.statut === "PREPARATION") return "L'envoi est vérifié automatiquement dans quelques minutes. Rien à faire pour le moment."
  if (d.statut === "SIGNEE") return `Signé le ${dateTimeFmt(d.signeeLe)}.`
  if (d.statut === "REFUSEE") return "Contactez le signataire, puis faites un nouvel envoi si besoin."
  if (d.statut === "EXPIREE") return "Le délai pour signer est dépassé. Faites un nouvel envoi si besoin."
  if (!enCours(d)) return ""
  if (tousOntSigne(d)) return "Tout le monde a signé. Le document signé arrive dans quelques minutes."
  return `En attente de signature${d.expireLe ? ` jusqu'au ${dateFmt(d.expireLe)}` : ""}.`
}

// Signatures électroniques du dossier, et envoi de n'importe quel PDF à signer.
export function SignaturesCard({ genre, id }: { genre: "contrat" | "demande"; id: string }) {
  const [donnees, setDonnees] = useState<Signatures | null>(null)
  const [envoiOuvert, setEnvoiOuvert] = useState(false)
  const [aAnnuler, setAAnnuler] = useState<Demande | null>(null)
  const [motif, setMotif] = useState("")
  const [relanceDe, setRelanceDe] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/crm/signatures/${genre}/${id}`)
      await ensureOk(res, "Impossible de charger les signatures.")
      setDonnees(await res.json())
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible de charger les signatures.")
    }
  }, [genre, id])

  useEffect(() => {
    void charger()
    window.addEventListener(SIGNATURES_CHANGEES, charger)
    return () => window.removeEventListener(SIGNATURES_CHANGEES, charger)
  }, [charger])

  async function agir(demandeId: string, corps: { action: "relancer" } | { action: "annuler"; motif?: string }) {
    setInfo(null)
    setErreur(null)
    try {
      const res = await fetch(`/api/admin/crm/signatures/suivi/${demandeId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(corps),
      })
      await ensureOk(res, "L'action n'a pas abouti. Réessayez.")
      return (await res.json()) as { emailEnvoye?: boolean }
    } finally {
      // Même refusée, l'action a pu relire un nouvel état (signé entre-temps, par exemple). L'événement
      // recharge cette carte et celle du devoir de conseil.
      window.dispatchEvent(new Event(SIGNATURES_CHANGEES))
    }
  }

  async function relancer(d: Demande) {
    setRelanceDe(d.id)
    try {
      const { emailEnvoye } = await agir(d.id, { action: "relancer" })
      if (emailEnvoye) setInfo("Relance envoyée par email.")
      else setErreur("L'email de relance n'est pas parti. Réessayez dans quelques minutes.")
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La relance n'a pas abouti. Réessayez.")
    } finally {
      setRelanceDe(null)
    }
  }

  if (donnees && !donnees.configuree && donnees.demandes.length === 0) {
    return <p className="rounded-lg border border-border px-4 py-3 text-sm text-muted-foreground">La signature électronique n&apos;est pas encore configurée.</p>
  }

  return (
    <Card id="signatures">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <PenLine className="size-4.5 text-muted-foreground" />
          Signatures électroniques
        </CardTitle>
        {donnees?.configuree ? (
          <Button variant="outline" size="sm" onClick={() => setEnvoiOuvert(true)}>
            <Send /> Envoyer un fichier pour signature
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {donnees && !donnees.configuree ? (
          <p className="text-sm text-muted-foreground">Le service de signature n&apos;est pas configuré : aucun envoi ni relance possible pour le moment.</p>
        ) : null}
        {donnees?.demandes.length === 0 ? <p className="text-sm text-muted-foreground">Aucun document envoyé à signer.</p> : null}
        {donnees && donnees.demandes.length > 0 ? (
          <ul className="space-y-3">
            {donnees.demandes.map((d) => (
              <LigneDemande
                key={d.id}
                demande={d}
                actions={donnees.configuree}
                relance={relanceDe === d.id}
                onRelancer={() => relancer(d)}
                onAnnuler={() => {
                  setMotif("")
                  setAAnnuler(d)
                }}
              />
            ))}
          </ul>
        ) : null}
        {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      </CardContent>

      {donnees ? (
        <EnvoiDialog
          genre={genre}
          id={id}
          donnees={donnees}
          open={envoiOuvert}
          onOpenChange={setEnvoiOuvert}
          onEnvoye={(texte) => {
            setErreur(null)
            setInfo(texte)
            void charger()
          }}
          onEchec={() => void charger()}
        />
      ) : null}
      <ConfirmDialog
        open={!!aAnnuler}
        onOpenChange={(o) => !o && setAAnnuler(null)}
        title="Annuler la demande de signature"
        description="Le lien ne fonctionnera plus et le signataire sera prévenu par email. Le document reste dans le dossier."
        confirmLabel="Annuler la demande"
        destructive
        onConfirm={async () => {
          if (!aAnnuler) return
          await agir(aAnnuler.id, { action: "annuler", motif: motif.trim() || undefined })
          setInfo("Demande annulée.")
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="motif-annulation">Motif (facultatif, visible par l&apos;équipe seulement)</Label>
          <Textarea id="motif-annulation" rows={2} maxLength={300} value={motif} onChange={(e) => setMotif(e.target.value)} />
        </div>
      </ConfirmDialog>
    </Card>
  )
}

function LigneDemande({
  demande: d,
  actions,
  relance,
  onRelancer,
  onAnnuler,
}: {
  demande: Demande
  actions: boolean
  relance: boolean
  onRelancer: () => void
  onAnnuler: () => void
}) {
  const statut = STATUTS[d.statut] ?? { label: d.statut, classe: GRIS }
  const texte = suite(d)
  const tropTot = d.relancePossibleLe && new Date(d.relancePossibleLe) > new Date() ? d.relancePossibleLe : null
  const liens = [
    ...d.fichiers.flatMap((f) => (f.signe ? [{ nom: `${f.nom} (signé)`, url: f.signe.url }] : f.envoye ? [{ nom: f.nom, url: f.envoye.url }] : [])),
    ...(d.certificat ? [{ nom: "Certificat de signature", url: d.certificat.url }] : []),
    ...(d.journal ? [{ nom: "Journal de signature", url: d.journal.url }] : []),
  ]

  return (
    <li className="space-y-2 rounded-lg border border-border px-3 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="min-w-0 font-medium break-words">{d.titre}</p>
        <StatusBadge label={statut.label} className={statut.classe} />
      </div>
      {d.erreur ? <p className="text-destructive">{d.erreur}</p> : null}
      {d.alerteCopie ? <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-400">{d.alerteCopie}</p> : null}
      {texte ? <p className="text-muted-foreground">{texte}</p> : null}
      <ul className="space-y-0.5 text-xs text-muted-foreground">
        {d.signataires.map((s) => (
          <li key={s.email} className="break-words">
            {s.nom} ({s.email}) : {s.statut === "SIGNED" ? `signé le ${dateTimeFmt(s.signeLe)}` : s.statut === "REJECTED" ? "a refusé" : s.lu ? "document ouvert, pas encore signé" : "pas encore ouvert"}
            {s.motifRefus ? <span className="block text-foreground">Motif du refus : {s.motifRefus}</span> : null}
          </li>
        ))}
      </ul>
      {liens.length > 0 ? (
        <ul className="flex flex-wrap gap-x-4 gap-y-1">
          {liens.map((l) => (
            <li key={l.url} className="min-w-0">
              <a href={proxiedFileUrl(l.url)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 underline underline-offset-2">
                <FileText className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 break-words">{l.nom}</span>
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {actions && enCours(d) && !tousOntSigne(d) ? (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" disabled={relance || !!tropTot} onClick={onRelancer}>
            <Send /> {relance ? "Relance..." : "Relancer"}
          </Button>
          <Button variant="ghost" size="sm" disabled={relance} onClick={onAnnuler}>
            <Ban /> Annuler la demande
          </Button>
          {tropTot ? <span className="text-xs text-muted-foreground">Relance possible à partir du {dateTimeFmt(tropTot)}.</span> : null}
        </div>
      ) : null}
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">
          Historique{d.relances > 0 ? ` (${d.relances} relance${d.relances > 1 ? "s" : ""})` : ""}
        </summary>
        <ol className="mt-1.5 space-y-1">
          {d.historique.map((h, i) => (
            <li key={i} className="break-words">
              {dateTimeFmt(h.le)} : {HISTORIQUE[h.type] ?? h.type}
              {h.detail && AVEC_DETAIL.test(HISTORIQUE[h.type] ?? "") ? ` ${h.detail}` : ""}
            </li>
          ))}
          <li>Adresse d&apos;envoi : {d.adresseExpedition}</li>
        </ol>
      </details>
    </li>
  )
}
