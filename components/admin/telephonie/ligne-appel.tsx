"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Link2, NotebookPen, PhoneIncoming, PhoneMissed, PhoneOutgoing, Play, Trash2, Unlink, Voicemail } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ClientPicker } from "@/components/admin/client-picker"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { StatusBadge } from "@/components/admin/status-badge"
import { BoutonAppel } from "@/components/admin/telephonie/bouton-appel"
import { afficherNumero } from "@/components/admin/telephonie/numero"
import { chercherFiches, dureeFmt, type AppelRecord, type FicheTrouvee } from "@/components/admin/telephonie/types"
import { clientFullName } from "@/lib/admin/crm-types"
import { dateFmt, dateTimeFmt } from "@/lib/admin/labels"

const VERT = "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
const AMBRE = "bg-amber-500/10 text-amber-600 dark:text-amber-400"
const GRIS = "bg-gray-500/10 text-gray-600 dark:text-gray-400"

function statutAffiche(a: AppelRecord): { label: string; className: string } {
  if (a.statut === "REPONDU") return { label: "Abouti", className: VERT }
  if (a.statut === "MESSAGERIE") return { label: "Message vocal", className: AMBRE }
  if (a.statut === "MANQUE") return a.sens === "ENTRANT" ? { label: "Manqué", className: AMBRE } : { label: "Sans réponse", className: GRIS }
  // La notification de fin n'est jamais arrivée.
  if (Date.now() - Date.parse(a.debutLe) > 4 * 3_600_000) return { label: "Fin inconnue", className: GRIS }
  return { label: "En cours", className: "bg-sky-500/10 text-sky-600 dark:text-sky-400" }
}

const ENREGISTREMENT: Record<string, string> = {
  DISPONIBLE: "Enregistrement en cours de récupération",
  DESACTIVE: "Enregistrement non conservé dans le CRM",
  PURGE: "Enregistrement supprimé",
  ERREUR: "Enregistrement pas encore récupéré, nouvel essai automatique",
}

async function modifier(id: string, corps: { note?: string; clientId?: string | null }): Promise<AppelRecord> {
  const res = await ensureOk(
    await fetch(`/api/admin/crm/appels/${id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) }),
    "L'appel n'a pas pu être modifié. Réessayez.",
  )
  return res.json()
}

/** Un appel : qui, quand, combien de temps, note, rattachement et écoute. */
export function LigneAppel({ appel, avecFiche = false, onModifie }: { appel: AppelRecord; avecFiche?: boolean; onModifie: () => void }) {
  const [note, setNote] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [rattacher, setRattacher] = useState(false)
  const [detacher, setDetacher] = useState(false)
  const [supprimer, setSupprimer] = useState(false)

  const Icone = appel.statut === "MESSAGERIE" ? Voicemail : appel.sens === "SORTANT" ? PhoneOutgoing : appel.statut === "MANQUE" ? PhoneMissed : PhoneIncoming
  const statut = statutAffiche(appel)
  const nom = clientFullName(appel.client)
  const efface = appel.rattachement === "EFFACE"

  async function enregistrerNote(e: React.FormEvent) {
    e.preventDefault()
    setEnvoi(true)
    setErreur(null)
    try {
      await modifier(appel.id, { note: note ?? "" })
      setNote(null)
      onModifie()
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La note n'a pas pu être enregistrée.")
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <li className="rounded-lg border border-border px-3 py-2 text-sm">
      <div className="flex flex-wrap items-start gap-3">
        <Icone className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
        <div className="min-w-48 flex-1">
          {avecFiche ? (
            <p className="font-medium text-foreground">
              {appel.client ? (
                <Link href={`/admin-panel/clients/${appel.client.id}`} className="hover:underline">{nom || "Client sans nom"}</Link>
              ) : appel.lead ? (
                `${appel.lead.firstName} ${appel.lead.lastName} (ancienne demande)`
              ) : appel.rattachement === "PLUSIEURS" ? (
                "Plusieurs fiches possibles"
              ) : (
                "Sans fiche"
              )}
            </p>
          ) : null}
          <p className="flex flex-wrap items-center gap-2 text-foreground">
            {efface ? "Numéro effacé" : afficherNumero(appel.numeroClient)}
            {appel.numeroClient ? <BoutonAppel numero={appel.numeroClient} nom={nom} /> : null}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {[
              appel.sens === "ENTRANT" ? "Entrant" : "Sortant",
              dateTimeFmt(appel.debutLe),
              appel.dureeSecondes ? dureeFmt(appel.dureeSecondes) : null,
              appel.utilisateurNom ?? "Sans commercial",
            ].filter(Boolean).join(" · ")}
          </p>
        </div>
        <StatusBadge label={statut.label} className={statut.className} />
      </div>

      {appel.note && note === null ? <p className="mt-2 text-sm whitespace-pre-line text-foreground">{appel.note}</p> : null}
      {appel.enregistrementStatut && appel.enregistrementStatut !== "STOCKE" && !efface ? (
        <p className="mt-2 text-xs text-muted-foreground">{ENREGISTREMENT[appel.enregistrementStatut]}</p>
      ) : null}

      {note !== null ? (
        <form onSubmit={enregistrerNote} className="mt-2 space-y-2">
          <Label htmlFor={`note-${appel.id}`}>Note sur l&apos;appel</Label>
          <Textarea id={`note-${appel.id}`} value={note} maxLength={2000} rows={3} onChange={(e) => setNote(e.target.value)} autoFocus />
          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={envoi}>{envoi ? "Enregistrement…" : "Enregistrer"}</Button>
            <Button type="button" size="sm" variant="outline" onClick={() => setNote(null)} disabled={envoi}>Annuler</Button>
          </div>
        </form>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {appel.ecoutable ? <Ecoute appel={appel} /> : null}
          {appel.modifiable ? (
            <>
              <Button size="sm" variant="ghost" onClick={() => setNote(appel.note ?? "")}>
                <NotebookPen /> {appel.note ? "Modifier la note" : "Ajouter une note"}
              </Button>
              {appel.client ? (
                <Button size="sm" variant="ghost" onClick={() => setDetacher(true)}><Unlink /> Détacher</Button>
              ) : (
                <Button size="sm" variant="ghost" onClick={() => setRattacher(true)}><Link2 /> Rattacher à un client</Button>
              )}
            </>
          ) : null}
          {appel.enregistrementSupprimable ? (
            <Button size="sm" variant="ghost" onClick={() => setSupprimer(true)}><Trash2 /> Supprimer l&apos;enregistrement</Button>
          ) : null}
        </div>
      )}

      {rattacher ? (
        <RattacherDialog
          appel={appel}
          onFermer={() => setRattacher(false)}
          onChoisi={async (clientId) => {
            await modifier(appel.id, { clientId })
            setRattacher(false)
            onModifie()
          }}
        />
      ) : null}
      <ConfirmDialog
        open={detacher}
        onOpenChange={setDetacher}
        title="Détacher cet appel ?"
        description={`L'appel quitte la fiche de ${nom || "ce client"} et rejoint les appels à rattacher. Sa note et son enregistrement sont gardés.`}
        confirmLabel="Détacher"
        onConfirm={async () => {
          await modifier(appel.id, { clientId: null })
          onModifie()
        }}
      />
      <ConfirmDialog
        open={supprimer}
        onOpenChange={setSupprimer}
        title="Supprimer l'enregistrement ?"
        description="Il sera supprimé définitivement du CRM. L'appel et sa note restent dans l'historique. Supprimez aussi l'original dans Ringover."
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          await ensureOk(
            await fetch(`/api/admin/crm/appels/${appel.id}/enregistrement`, { method: "DELETE" }),
            "L'enregistrement n'a pas pu être supprimé. Réessayez.",
          )
          onModifie()
        }}
      />
    </li>
  )
}

/** Chaque demande d'écoute est notée par le CRM : le son n'est chargé qu'au clic. */
function Ecoute({ appel }: { appel: AppelRecord }) {
  const [url, setUrl] = useState<string | null>(null)
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => () => { if (url) URL.revokeObjectURL(url) }, [url])

  async function charger() {
    setChargement(true)
    setErreur(null)
    try {
      const res = await ensureOk(await fetch(`/api/admin/crm/appels/${appel.id}/enregistrement`), "L'enregistrement n'a pas pu être chargé. Réessayez.")
      setUrl(URL.createObjectURL(await res.blob()))
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "L'enregistrement n'a pas pu être chargé. Réessayez.")
    } finally {
      setChargement(false)
    }
  }

  if (url) return <audio src={url} controls autoPlay controlsList="nodownload" aria-label="Enregistrement de l'appel" className="h-9 w-full max-w-sm" />
  return (
    <>
      <Button size="sm" variant="outline" onClick={charger} disabled={chargement}>
        <Play /> {chargement ? "Chargement…" : "Écouter"}
      </Button>
      <span className="text-xs text-muted-foreground">
        {[appel.enregistrementSecondes ? dureeFmt(appel.enregistrementSecondes) : null, appel.purgeLe ? `gardé jusqu'au ${dateFmt(appel.purgeLe)}` : null].filter(Boolean).join(", ")}
      </span>
      {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
    </>
  )
}

function RattacherDialog({ appel, onFermer, onChoisi }: { appel: AppelRecord; onFermer: () => void; onChoisi: (clientId: string) => Promise<void> }) {
  const [fiches, setFiches] = useState<FicheTrouvee[]>([])
  const [envoi, setEnvoi] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    if (!appel.numeroClient) return
    chercherFiches(appel.numeroClient)
      .then((liste) => setFiches(liste.filter((f) => f.genre === "client")))
      // Sans proposition, la recherche par nom reste possible.
      .catch(() => {})
  }, [appel.numeroClient])

  async function choisir(id: string) {
    setEnvoi(true)
    setErreur(null)
    try {
      await onChoisi(id)
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "L'appel n'a pas pu être rattaché. Réessayez.")
      setEnvoi(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !envoi && onFermer()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Rattacher l&apos;appel à un client</DialogTitle>
          <DialogDescription>{afficherNumero(appel.numeroClient)}, {dateTimeFmt(appel.debutLe)}</DialogDescription>
        </DialogHeader>
        {fiches.length ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">{fiches.length > 1 ? "Fiches qui portent ce numéro" : "Fiche qui porte ce numéro"}</p>
            {fiches.map((f) => (
              <Button key={f.id} type="button" variant="outline" className="w-full justify-start" disabled={envoi} onClick={() => choisir(f.id)}>
                <Link2 /> <span className="truncate">{f.nom}</span>
              </Button>
            ))}
          </div>
        ) : null}
        <div className="min-h-48 space-y-2">
          <p className="text-sm font-medium text-foreground">{fiches.length ? "Ou un autre client" : "Chercher le client"}</p>
          <ClientPicker selected={null} onChange={(c) => c && choisir(c.id)} />
        </div>
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      </DialogContent>
    </Dialog>
  )
}
