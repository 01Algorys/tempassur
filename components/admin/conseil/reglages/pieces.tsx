"use client"

import { useState } from "react"
import { ExternalLink, Upload } from "lucide-react"

import { Champ } from "@/components/admin/champ"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { StatusBadge } from "@/components/admin/status-badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import { dateContratFmt, dateTimeFmt } from "@/lib/admin/labels"
import { useAction } from "../use-action"
import type { FichierAnnexe, Piece } from "./types"

const TAILLE_MAX = 20 * 1024 * 1024
// Au-delà, Vercel refuse la requête : le fichier part directement au CRM, comme les documents des dossiers.
const TAILLE_PROXY = 4 * 1024 * 1024
const CHEMIN = "modeles-conseil/annexes"

const GRIS = "bg-muted text-muted-foreground"
const VERT = "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"

function etatFichier(f: FichierAnnexe): { label: string; classe: string } {
  const jour = new Date().toISOString().slice(0, 10)
  if (f.enVigueur) return { label: "En vigueur", classe: VERT }
  if (!f.actif) return { label: "Retiré", classe: GRIS }
  if (f.valideDu && f.valideDu.slice(0, 10) > jour) return { label: "À venir", classe: "bg-blue-500/15 text-blue-700 dark:text-blue-400" }
  if (f.valideAu && f.valideAu.slice(0, 10) < jour) return { label: "Expiré", classe: GRIS }
  return { label: "Non utilisé", classe: GRIS }
}

function validite(f: FichierAnnexe): string {
  if (f.valideDu && f.valideAu) return `valable du ${dateContratFmt(f.valideDu)} au ${dateContratFmt(f.valideAu)}`
  if (f.valideDu) return `valable à partir du ${dateContratFmt(f.valideDu)}`
  return f.valideAu ? `valable jusqu'au ${dateContratFmt(f.valideAu)}` : "sans date limite"
}

async function deposer(corps: FormData, taille: number): Promise<Response> {
  if (taille <= TAILLE_PROXY) return fetch(`/api/admin/crm/${CHEMIN}`, { method: "POST", body: corps })
  const session: { url: string; token: string } | null = await fetch("/api/admin/upload-session", { method: "POST" }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
  if (!session) throw new Error("L'envoi de ce fichier de plus de 4 Mo n'a pas pu commencer. Réessayez, ou réduisez sa taille.")
  try {
    return await fetch(new URL(`/api/${CHEMIN}`, session.url), { method: "POST", headers: { Authorization: `Bearer ${session.token}` }, body: corps })
  } catch {
    throw new Error("L'envoi a été interrompu. Vérifiez votre connexion, puis réessayez.")
  }
}

const modifier = async (id: string, corps: { actif?: boolean; valideDu?: string | null; valideAu?: string | null }) => {
  const res = await fetch(`/api/admin/crm/${CHEMIN}/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
  await ensureOk(res, "La modification n'a pas abouti. Réessayez.")
}

interface Ouvert {
  piece: Piece
  // Fichier dont on change les dates ou l'état ; absent pour un dépôt.
  fichier?: FichierAnnexe
  action: "depot" | "dates" | "retrait"
}

/** IPID, conditions générales et listes joints au document : fichier en vigueur, versions et dates. */
export function Pieces({ pieces, peutModifier, recharger }: { pieces: Piece[]; peutModifier: boolean; recharger: () => Promise<void> }) {
  const [ouvert, setOuvert] = useState<Ouvert | null>(null)
  const fermer = () => setOuvert(null)
  const manque = (p: Piece) => !p.fichiers.some((f) => f.enVigueur)
  const triees = [...pieces.filter(manque), ...pieces.filter((p) => !manque(p))]

  return (
    <>
      <ul className="space-y-3">
        {triees.map((p) => (
          <LignePiece key={p.cle} piece={p} peutModifier={peutModifier} onAction={(action, fichier) => setOuvert({ piece: p, action, fichier })} recharger={recharger} />
        ))}
      </ul>
      {ouvert?.action === "depot" ? <DepotDialog piece={ouvert.piece} onFermer={fermer} recharger={recharger} /> : null}
      {ouvert?.action === "dates" && ouvert.fichier ? <DatesDialog fichier={ouvert.fichier} onFermer={fermer} recharger={recharger} /> : null}
      <ConfirmDialog
        open={ouvert?.action === "retrait"}
        onOpenChange={(o) => !o && fermer()}
        title="Retirer ce fichier"
        description="Il ne sera plus joint aux nouveaux documents. Il reste consultable ici et dans les documents déjà établis. Sans autre fichier en vigueur, les dossiers concernés ne pourront plus partir en signature."
        confirmLabel="Retirer"
        onConfirm={async () => {
          if (ouvert?.fichier) await modifier(ouvert.fichier.id, { actif: false })
          await recharger()
        }}
      />
    </>
  )
}

function LignePiece({ piece: p, peutModifier, onAction, recharger }: { piece: Piece; peutModifier: boolean; onAction: (action: Ouvert["action"], fichier?: FichierAnnexe) => void; recharger: () => Promise<void> }) {
  const actuel = p.fichiers.find((f) => f.enVigueur)
  const autres = p.fichiers.filter((f) => f !== actuel)
  const ligne = (f: FichierAnnexe) => <LigneFichier key={f.id} fichier={f} peutModifier={peutModifier} onAction={onAction} recharger={recharger} />
  return (
    <li className="space-y-3 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium break-words">{p.titre}</p>
          <p className="text-xs text-muted-foreground">{p.cas.join(", ")}</p>
        </div>
        {actuel ? null : <StatusBadge label="Fichier manquant" className="bg-destructive/10 text-destructive" />}
      </div>
      {actuel ? ligne(actuel) : <p className="text-muted-foreground">Sans ce fichier, les dossiers concernés ne peuvent pas partir en signature.</p>}
      {peutModifier ? (
        <Button variant="outline" size="sm" aria-label={`${actuel ? "Déposer une nouvelle version" : "Déposer le PDF"} : ${p.titre}`} onClick={() => onAction("depot")}>
          <Upload /> {actuel ? "Déposer une nouvelle version" : "Déposer le PDF"}
        </Button>
      ) : null}
      {autres.length > 0 ? (
        <details>
          <summary className="cursor-pointer text-muted-foreground">Autres fichiers ({autres.length})</summary>
          <div className="mt-3 space-y-3">{autres.map(ligne)}</div>
        </details>
      ) : null}
    </li>
  )
}

function LigneFichier({ fichier: f, peutModifier, onAction, recharger }: { fichier: FichierAnnexe; peutModifier: boolean; onAction: (action: Ouvert["action"], fichier: FichierAnnexe) => void; recharger: () => Promise<void> }) {
  const etat = etatFichier(f)
  const { occupe, erreur, lancer } = useAction()
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <a href={proxiedFileUrl(f.url)} target="_blank" rel="noopener noreferrer" className="inline-flex min-w-0 items-center gap-1 break-words underline underline-offset-2">
          <ExternalLink className="size-3.5 shrink-0" /> Version {f.version}
        </a>
        <StatusBadge label={etat.label} className={etat.classe} />
      </div>
      <p className="text-xs text-muted-foreground">
        {f.pages} page{f.pages > 1 ? "s" : ""}, {validite(f)}. Déposé le {dateTimeFmt(f.createdAt)}
        {f.auteurNom ? ` par ${f.auteurNom}` : ""}.
      </p>
      {peutModifier ? (
        <div className="flex flex-wrap gap-1">
          <Button variant="ghost" size="sm" disabled={occupe} onClick={() => onAction("dates", f)}>Modifier les dates</Button>
          {f.actif ? (
            <Button variant="ghost" size="sm" onClick={() => onAction("retrait", f)}>Retirer</Button>
          ) : (
            <Button variant="ghost" size="sm" disabled={occupe} onClick={() => lancer(async () => { await modifier(f.id, { actif: true }); await recharger() })}>Remettre</Button>
          )}
        </div>
      ) : null}
      {erreur ? <p role="alert" className="text-destructive">{erreur}</p> : null}
    </div>
  )
}

interface Dates {
  valideDu: string
  valideAu: string
}

function ChampsDates({ dates, onChange }: { dates: Dates; onChange: (d: Dates) => void }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <Champ label="Valable à partir du (facultatif)">{(id) => <Input id={id} type="date" value={dates.valideDu} onChange={(e) => onChange({ ...dates, valideDu: e.target.value })} />}</Champ>
      <Champ label="Valable jusqu'au (facultatif)">{(id) => <Input id={id} type="date" value={dates.valideAu} onChange={(e) => onChange({ ...dates, valideAu: e.target.value })} />}</Champ>
    </div>
  )
}

function DepotDialog({ piece, onFermer, recharger }: { piece: Piece; onFermer: () => void; recharger: () => Promise<void> }) {
  const [fichier, setFichier] = useState<File | null>(null)
  const [titre, setTitre] = useState(piece.titre)
  const [version, setVersion] = useState("")
  const [dates, setDates] = useState<Dates>({ valideDu: "", valideAu: "" })
  const { occupe, erreur, lancer } = useAction()

  const envoyer = () =>
    lancer(async () => {
      if (!fichier) return
      if (fichier.size > TAILLE_MAX) throw new Error("Ce PDF dépasse 20 Mo. Réduisez sa taille, puis recommencez.")
      const corps = new FormData()
      for (const [cle, v] of Object.entries({ cle: piece.cle, titre: titre.trim(), version: version.trim(), ...dates })) if (v) corps.append(cle, v)
      corps.append("file", fichier)
      await ensureOk(await deposer(corps, fichier.size), "Le dépôt n'a pas abouti. Réessayez.")
      await recharger()
      onFermer()
    })

  return (
    <Dialog open onOpenChange={(o) => !o && !occupe && onFermer()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-foreground">Déposer un PDF</DialogTitle>
          <DialogDescription>Le nouveau fichier sera joint aux prochains documents. L&apos;ancien reste consultable, et les documents déjà établis gardent le leur.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
          <Champ label="Fichier PDF" aide="20 Mo maximum, sans mot de passe.">
            {(id) => <Input id={id} type="file" accept="application/pdf,.pdf" onChange={(e) => setFichier(e.target.files?.[0] ?? null)} />}
          </Champ>
          <Champ label="Titre" aide="Affiché au client dans la liste des documents joints.">
            {(id) => <Input id={id} maxLength={200} value={titre} onChange={(e) => setTitre(e.target.value)} />}
          </Champ>
          <Champ label="Version" aide="Référence ou date inscrite sur le document, par exemple 2026-11.">
            {(id) => <Input id={id} maxLength={60} value={version} onChange={(e) => setVersion(e.target.value)} />}
          </Champ>
          <ChampsDates dates={dates} onChange={setDates} />
          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <DialogFooter>
            <Button variant="outline" disabled={occupe} onClick={onFermer}>Annuler</Button>
            <Button disabled={occupe || !fichier || !version.trim()} onClick={envoyer}><Upload /> {occupe ? "Envoi..." : "Déposer"}</Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function DatesDialog({ fichier, onFermer, recharger }: { fichier: FichierAnnexe; onFermer: () => void; recharger: () => Promise<void> }) {
  const [dates, setDates] = useState<Dates>({ valideDu: fichier.valideDu?.slice(0, 10) ?? "", valideAu: fichier.valideAu?.slice(0, 10) ?? "" })
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onFermer()}
      title="Dates de validité"
      description={`${fichier.titre}, version ${fichier.version}. En dehors de ces dates, le fichier n'est pas joint.`}
      confirmLabel="Enregistrer"
      onConfirm={async () => {
        await modifier(fichier.id, { valideDu: dates.valideDu || null, valideAu: dates.valideAu || null })
        await recharger()
      }}
    >
      <ChampsDates dates={dates} onChange={setDates} />
    </ConfirmDialog>
  )
}
