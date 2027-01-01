"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Download, Eye, EyeOff, FileText, Lock, Mic, Pencil, Trash2, Upload } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog"
import { CaseContrat } from "@/components/admin/case-contrat"
import { StatusBadge } from "@/components/admin/status-badge"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { CloudBackupBadge, CloudBackupSummary } from "@/components/admin/document-cloud-backup"
import { estAutre, oversizedFiles, oversizedMessage, uploadAdminDocuments } from "@/lib/admin/upload-documents"
import { DOCUMENT_STATUS_LABELS, DOCUMENT_STATUS_BADGE, formatFileSize, dateFmt, dateTimeFmt } from "@/lib/admin/labels"
import { proxiedFileUrl, type DocumentRecord, type Reference } from "@/lib/admin/crm-types"

// `verrouille` : pièce à conserver (signature, devoir de conseil), que le CRM refuse de supprimer.
export type AdminDocument = DocumentRecord

export const isAudio = (doc: Pick<DocumentRecord, "type">) => doc.type?.startsWith("audio/")

interface Owner {
  contratId?: string
  devisId?: string
  clientId?: string
}

function ownerFormData(owner: Owner) {
  const formData = new FormData()
  if (owner.contratId) formData.append("contratId", owner.contratId)
  if (owner.devisId) formData.append("devisId", owner.devisId)
  if (owner.clientId) formData.append("clientId", owner.clientId)
  return formData
}

/** Type d'un document, avec sa précision quand c'est « Autre » : seule, cette réponse n'apprend rien. */
function ChoixType({ types, typeId, precision, onType, onPrecision }: { types: Reference[]; typeId: string; precision: string; onType: (id: string) => void; onPrecision: (v: string) => void }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor="document-type">Catégorie</Label>
      <Select value={typeId || "__none"} onValueChange={(v) => onType(v === "__none" ? "" : v)}>
        <SelectTrigger id="document-type" className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          <SelectItem value="__none">Non classé</SelectItem>
          {types.map((t) => (
            <SelectItem key={t.id} value={t.id}>{t.nom}</SelectItem>
          ))}
        </SelectContent>
      </Select>
      {estAutre(types, typeId) ? (
        <Input aria-label="Précisez le type de document" placeholder="Précisez, par exemple : relevé bancaire" maxLength={60} value={precision} onChange={(e) => onPrecision(e.target.value)} />
      ) : null}
    </div>
  )
}

/** Types de document proposés par le CRM, lus à l'ouverture d'une fenêtre. */
function useTypes(open: boolean): Reference[] {
  const [types, setTypes] = useState<Reference[]>([])
  useEffect(() => {
    if (!open) return
    fetch("/api/admin/crm/documents?full=1&page=1&pageSize=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => data && setTypes(data.types ?? []))
      .catch(() => {})
  }, [open])
  return types
}

// Modale d'envoi : catégorie (type de document) + note, un ou plusieurs fichiers.
export function UploadDocumentDialog({
  open,
  onOpenChange,
  owner,
  accept,
  onUploaded,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  owner: Owner
  accept?: string
  onUploaded: () => void
}) {
  const types = useTypes(open)
  const [typeId, setTypeId] = useState("")
  const [precision, setPrecision] = useState("")
  const [note, setNote] = useState("")
  const [files, setFiles] = useState<File[]>([])
  const [visibleClient, setVisibleClient] = useState(false)
  const [estContrat, setEstContrat] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setTypeId("")
    setPrecision("")
    setNote("")
    setFiles([])
    setVisibleClient(false)
    setEstContrat(false)
    setError(null)
  }, [open])

  async function handleUpload() {
    if (files.length === 0) return
    setUploading(true)
    setError(null)
    try {
      const formData = ownerFormData(owner)
      if (typeId) formData.append("typeDocumentId", typeId)
      if (note.trim()) formData.append("note", note.trim())
      if (visibleClient) formData.append("visibleClient", "1")
      if (estContrat) formData.append("nature", "CONTRAT")
      if (accept === "audio/*") formData.append("libelleAutre", "Audio")
      else if (estAutre(types, typeId) && precision.trim()) formData.append("libelleAutre", precision.trim())
      for (const f of files) formData.append("file", f)
      const res = await uploadAdminDocuments(formData)
      await ensureOk(res, "Échec de l'envoi du document.")
      onUploaded()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
    } finally {
      setUploading(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{accept === "audio/*" ? "Ajouter un audio" : "Ajouter un document"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label>Fichier(s)</Label>
            <Input
              type="file"
              multiple
              accept={accept}
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? [])
                const tooBig = oversizedFiles(picked)
                setError(tooBig.length > 0 ? oversizedMessage(tooBig) : null)
                setFiles(picked.filter((f) => !tooBig.includes(f)))
              }}
            />
            <p className="text-xs text-muted-foreground">40 Mo maximum par fichier.</p>
          </div>
          {accept === "audio/*" ? null : <ChoixType types={types} typeId={typeId} precision={precision} onType={setTypeId} onPrecision={setPrecision} />}
          <div className="space-y-1.5">
            <Label>Note</Label>
            <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
          {accept === "audio/*" || !(owner.contratId || owner.devisId) ? null : (
            <>
              <CaseContrat checked={estContrat} onChange={setEstContrat} />
              <Label className="flex items-center gap-2 font-normal">
                <Checkbox checked={visibleClient} onCheckedChange={(v) => setVisibleClient(v === true)} />
                Visible par le client dans son espace TempAssur
              </Label>
            </>
          )}
          {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button onClick={handleUpload} disabled={uploading || files.length === 0}>
            <Upload /> {uploading ? "Envoi..." : "Envoyer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export function EditNoteDialog({
  document,
  onOpenChange,
  onSaved,
}: {
  document: DocumentRecord | null
  onOpenChange: (open: boolean) => void
  onSaved: () => void
}) {
  const types = useTypes(!!document && !isAudio(document))
  const [typeId, setTypeId] = useState("")
  const [precision, setPrecision] = useState("")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    setNote(document?.note ?? "")
    setTypeId(document?.typeDocumentRef?.id ?? "")
    setPrecision(document?.libelleAutre ?? "")
    setError(null)
  }, [document])

  const ref = document?.typeDocumentRef
  // Un type désactivé depuis n'est plus dans la liste, mais reste celui de ce document.
  const choix = ref && !types.some((t) => t.id === ref.id) ? [ref, ...types] : types

  async function handleSave() {
    if (!document) return
    const typeChange = typeId !== (ref?.id ?? "")
    // La précision de « Autre » ne décrit plus rien une fois le document classé, et le CRM la lirait encore.
    const quitteAutre = typeChange && estAutre(choix, ref?.id) && !estAutre(choix, typeId)
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/crm/documents/${document.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        // Le type n'est envoyé que s'il a changé : le libellé d'un document déjà classé reste en place.
        body: JSON.stringify({
          note: note.trim() || null,
          ...(typeChange ? { typeDocumentId: typeId || null } : {}),
          ...(quitteAutre ? { libelleAutre: null } : {}),
          ...(estAutre(choix, typeId) && precision.trim() !== (document.libelleAutre ?? "") ? { libelleAutre: precision.trim() || null } : {}),
        }),
      })
      await ensureOk(res, "Échec de l'enregistrement.")
      onSaved()
      onOpenChange(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={!!document} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Modifier le document</DialogTitle>
        </DialogHeader>
        {document && !isAudio(document) ? <ChoixType types={choix} typeId={typeId} precision={precision} onType={setTypeId} onPrecision={setPrecision} /> : null}
        <div className="space-y-1.5">
          <Label htmlFor="document-note">Note</Label>
          <Textarea id="document-note" rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </div>
        {error ? <p className="text-sm text-destructive">{error}</p> : null}
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Annuler</Button>
          <Button onClick={handleSave} disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function useDocumentActions(onChange: () => void) {
  const [editing, setEditing] = useState<DocumentRecord | null>(null)
  const [deleting, setDeleting] = useState<DocumentRecord | null>(null)

  const dialogs = (
    <>
      <EditNoteDialog document={editing} onOpenChange={(o) => !o && setEditing(null)} onSaved={onChange} />
      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Supprimer le document"
        description={deleting ? `Supprimer définitivement « ${deleting.nomAffiche ?? deleting.nom} » ?` : ""}
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await ensureOk(await fetch(`/api/admin/crm/documents/${deleting.id}`, { method: "DELETE" }), "Échec de la suppression.")
          onChange()
        }}
      />
    </>
  )
  return { setEditing, setDeleting, dialogs }
}

// Partage d'un document avec le client (espace client TempAssur). Rien n'est partagé par défaut.
function PartageClientButton({ doc, onChange, onRefus }: { doc: DocumentRecord; onChange: () => void; onRefus: (message: string | null) => void }) {
  const [saving, setSaving] = useState(false)
  const visible = !!doc.visibleClient
  const action = visible ? "Ne plus montrer au client" : "Montrer au client"

  return (
    <Button
      variant={visible ? "secondary" : "ghost"}
      size="sm"
      disabled={saving}
      title={`${action} dans son espace TempAssur`}
      aria-pressed={visible}
      onClick={async () => {
        setSaving(true)
        onRefus(null)
        try {
          const res = await fetch(`/api/admin/crm/documents/${doc.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ visibleClient: !visible }),
          })
          await ensureOk(res, "Le partage n'a pas été enregistré. Réessayez.")
          onChange()
        } catch (err) {
          // Le CRM explique son refus, par exemple un contrat pas encore signé.
          onRefus(err instanceof Error ? err.message : "Le partage n'a pas été enregistré. Réessayez.")
        } finally {
          setSaving(false)
        }
      }}
    >
      {visible ? <Eye className="text-emerald-600" /> : <EyeOff className="text-muted-foreground" />}
      {visible ? "Visible client" : "Interne"}
    </Button>
  )
}

// À la place du bouton de suppression, pour les documents que le CRM garde comme preuve.
export function PieceConservee() {
  return (
    <span title="Ce document sert de preuve : il ne peut pas être supprimé." className="inline-flex items-center gap-1 text-xs whitespace-nowrap text-muted-foreground">
      <Lock className="size-3.5" /> À conserver
    </span>
  )
}

// Message qui a apporté ou envoyé ce fichier.
export function MessageOrigine({ doc }: { doc: DocumentRecord }) {
  const m = doc.messageOrigine
  if (!m) return null
  return (
    <p className="mt-1 text-xs break-words text-muted-foreground">
      Message du {dateFmt(m.le)}, {m.auteur}
      {m.extrait ? ` : « ${m.extrait} »` : ""}
    </p>
  )
}

function DocumentRow({
  doc,
  onChange,
  onEditNote,
  onDelete,
}: {
  doc: AdminDocument
  onChange: () => void
  onEditNote: () => void
  onDelete: () => void
}) {
  const name = doc.nomAffiche ?? doc.nom
  const [refus, setRefus] = useState<string | null>(null)
  return (
    <div className="rounded-lg border border-border px-3 py-2.5 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        {isAudio(doc) ? (
          <Mic className="size-4.5 shrink-0 text-muted-foreground" />
        ) : (
          <FileText className="size-4.5 shrink-0 text-muted-foreground" />
        )}
        <a href={proxiedFileUrl(doc.url)} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 basis-40">
          <p className="truncate font-medium text-foreground">
            {doc.typeDocumentRef?.nom ?? (isAudio(doc) ? "Audio" : doc.nature === "CONTRAT" ? "Contrat" : "Document")}
            {doc.libelleAutre && doc.libelleAutre !== "Audio" ? ` — ${doc.libelleAutre}` : ""}
          </p>
          <p className="truncate text-xs text-muted-foreground">
            {name} · {formatFileSize(doc.taille)} · {dateTimeFmt(doc.createdAt)}
          </p>
        </a>
        {/* « En attente de validation » n'est plus affiché ; les autres statuts restent visibles. */}
        {isAudio(doc) || doc.statutDocument === "EN_ATTENTE" ? null : (
          <StatusBadge
            label={DOCUMENT_STATUS_LABELS[doc.statutDocument] ?? doc.statutDocument}
            className={DOCUMENT_STATUS_BADGE[doc.statutDocument]}
          />
        )}
        {isAudio(doc) || !(doc.contratId || doc.devisId) ? null : <PartageClientButton doc={doc} onChange={onChange} onRefus={setRefus} />}
        <CloudBackupBadge doc={doc} />
        <a href={proxiedFileUrl(doc.url, name)} aria-label="Télécharger">
          <Download className="size-4 shrink-0 text-muted-foreground hover:text-foreground" />
        </a>
        <Button variant="ghost" size="icon-sm" onClick={onEditNote} aria-label="Modifier le type ou la note">
          <Pencil className="size-3.5" />
        </Button>
        {doc.verrouille ? (
          <PieceConservee />
        ) : (
          <Button variant="ghost" size="icon-sm" onClick={onDelete} aria-label="Supprimer">
            <Trash2 className="text-destructive" />
          </Button>
        )}
      </div>
      <MessageOrigine doc={doc} />
      {refus ? <p role="alert" className="mt-1.5 text-xs text-destructive">{refus}</p> : null}
      {isAudio(doc) ? <audio controls preload="none" src={proxiedFileUrl(doc.url)} className="mt-2 h-9 w-full" /> : null}
      {doc.note ? <p className="mt-1.5 whitespace-pre-line text-xs text-foreground">{doc.note}</p> : null}
    </div>
  )
}

export function DocumentsCard({
  documents,
  contratId,
  devisId,
  clientId,
  audio = false,
}: {
  documents: AdminDocument[]
  // Où rattacher les nouveaux documents (au moins un des trois).
  contratId?: string
  devisId?: string
  clientId?: string
  // true : carte "Audio" (fichiers audio seulement) ; false : autres documents.
  audio?: boolean
}) {
  const router = useRouter()
  const [uploadOpen, setUploadOpen] = useState(false)
  const refresh = () => router.refresh()
  const { setEditing, setDeleting, dialogs } = useDocumentActions(refresh)
  const canUpload = !!(contratId || devisId || clientId)
  const shown = documents.filter((d) => (audio ? isAudio(d) : !isAudio(d)))
  const owner = { contratId, devisId, clientId: contratId || devisId ? undefined : clientId }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          {audio ? <Mic className="size-4.5 text-muted-foreground" /> : null}
          {audio ? "Audio" : "Documents"} ({shown.length})
        </CardTitle>
        {canUpload ? (
          <Button variant="outline" size="sm" onClick={() => setUploadOpen(true)}>
            <Upload /> {audio ? "Ajouter un audio" : "Ajouter un document"}
          </Button>
        ) : null}
      </CardHeader>
      <CardContent>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">{audio ? "Aucun enregistrement audio." : "Aucun document déposé."}</p>
        ) : (
          <div className="space-y-2">
            <CloudBackupSummary documents={shown} />
            {shown.map((doc) => (
              <DocumentRow key={doc.id} doc={doc} onChange={refresh} onEditNote={() => setEditing(doc)} onDelete={() => setDeleting(doc)} />
            ))}
          </div>
        )}
      </CardContent>
      {canUpload ? (
        <UploadDocumentDialog
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          owner={owner}
          accept={audio ? "audio/*" : undefined}
          onUploaded={refresh}
        />
      ) : null}
      {dialogs}
    </Card>
  )
}
