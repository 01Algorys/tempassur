"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { Copy, Download, Eye, EyeOff, FileText, KeyRound, Mic, Pencil, Plus, Trash2, Upload, Users } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { dateTimeFmt } from "@/lib/admin/labels"
import { oversizedFiles, oversizedMessage, uploadPartenaireFichiers } from "@/lib/admin/upload-documents"
import {
  proxiedFileUrl,
  type PartenaireContactRecord,
  type PartenaireFichierRecord,
  type PartenaireRecord,
} from "@/lib/admin/crm-types"

const api = (id: string, rest = "") => `/api/admin/crm/partenaires/${id}${rest}`
const json = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: body === undefined ? undefined : JSON.stringify(body),
})
const errMsg = (err: unknown) => (err instanceof Error ? err.message : "Une erreur est survenue.")

// --- En-tête : renommer, désactiver ------------------------------------------------

export function PartenaireActions({ partenaire }: { partenaire: PartenaireRecord }) {
  const router = useRouter()
  const [renaming, setRenaming] = useState(false)
  const [nom, setNom] = useState(partenaire.distributeur.nom)
  const [toggling, setToggling] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const actif = partenaire.distributeur.actif

  async function rename() {
    setSaving(true)
    setError(null)
    try {
      await ensureOk(await fetch(api(partenaire.id), json("PATCH", { nom: nom.trim() })), "Échec du renommage.")
      setRenaming(false)
      router.refresh()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button
        variant="outline"
        size="sm"
        onClick={() => {
          setNom(partenaire.distributeur.nom)
          setError(null)
          setRenaming(true)
        }}
      >
        <Pencil /> Renommer
      </Button>
      <Button variant="outline" size="sm" onClick={() => setToggling(true)}>
        {actif ? "Désactiver" : "Réactiver"}
      </Button>

      <Dialog open={renaming} onOpenChange={setRenaming}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Renommer le partenaire</DialogTitle>
            <DialogDescription>Le nouveau nom s’affiche aussi dans la liste Distributeur et sur les contrats déjà rattachés.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="partenaire-nom">Nom</Label>
            <Input id="partenaire-nom" value={nom} maxLength={120} onChange={(e) => setNom(e.target.value)} />
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenaming(false)}>Annuler</Button>
            <Button onClick={rename} disabled={saving || !nom.trim()}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toggling}
        onOpenChange={setToggling}
        title={actif ? "Désactiver le partenaire" : "Réactiver le partenaire"}
        description={
          actif
            ? "Il ne sera plus proposé dans la liste Distributeur des nouveaux contrats et devis. Sa fiche, ses fichiers et les contrats déjà rattachés sont conservés."
            : "Il sera de nouveau proposé dans la liste Distributeur."
        }
        confirmLabel={actif ? "Désactiver" : "Réactiver"}
        onConfirm={async () => {
          await ensureOk(await fetch(api(partenaire.id), json("PATCH", { actif: !actif })), "Échec de la mise à jour.")
          router.refresh()
        }}
      />
    </div>
  )
}

// --- Contacts ------------------------------------------------------------------

const EMPTY_CONTACT = { nom: "", role: "", telephone: "", email: "" }

export function PartenaireContacts({ partenaireId, contacts }: { partenaireId: string; contacts: PartenaireContactRecord[] }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<PartenaireContactRecord | null>(null)
  const [values, setValues] = useState(EMPTY_CONTACT)
  const [deleting, setDeleting] = useState<PartenaireContactRecord | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function start(contact: PartenaireContactRecord | null) {
    setEditing(contact)
    setValues(contact ? { nom: contact.nom, role: contact.role ?? "", telephone: contact.telephone ?? "", email: contact.email ?? "" } : EMPTY_CONTACT)
    setError(null)
    setOpen(true)
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      const url = editing ? api(partenaireId, `/contacts/${editing.id}`) : api(partenaireId, "/contacts")
      await ensureOk(await fetch(url, json(editing ? "PATCH" : "POST", values)), "Échec de l'enregistrement du contact.")
      setOpen(false)
      router.refresh()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  const field = (key: keyof typeof EMPTY_CONTACT, label: string, type = "text") => (
    <div className="space-y-1.5">
      <Label htmlFor={`contact-${key}`}>{label}</Label>
      <Input id={`contact-${key}`} type={type} value={values[key]} maxLength={200} onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))} />
    </div>
  )

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Users className="size-4.5 text-muted-foreground" /> Contacts ({contacts.length})
        </CardTitle>
        <Button variant="outline" size="sm" onClick={() => start(null)}>
          <Plus /> Ajouter
        </Button>
      </CardHeader>
      <CardContent>
        {contacts.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aucun contact.</p>
        ) : (
          <div className="space-y-2">
            {contacts.map((c) => (
              <div key={c.id} className="flex items-start gap-3 rounded-lg border border-border px-3 py-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-foreground">
                    {c.nom}
                    {c.role ? <span className="font-normal text-muted-foreground"> · {c.role}</span> : null}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {c.telephone ? <a href={`tel:${c.telephone.replace(/\s/g, "")}`} className="hover:underline">{c.telephone}</a> : null}
                    {c.telephone && c.email ? " · " : null}
                    {c.email ? <a href={`mailto:${c.email}`} className="hover:underline">{c.email}</a> : null}
                    {!c.telephone && !c.email ? "Pas de coordonnées" : null}
                  </p>
                </div>
                <Button variant="ghost" size="icon-sm" onClick={() => start(c)} aria-label={`Modifier ${c.nom}`}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(c)} aria-label={`Supprimer ${c.nom}`}>
                  <Trash2 className="text-destructive" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier le contact" : "Nouveau contact"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            {field("nom", "Nom")}
            {field("role", "Rôle")}
            {field("telephone", "Téléphone", "tel")}
            {field("email", "Email", "email")}
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={save} disabled={saving || !values.nom.trim()}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Supprimer le contact"
        description={deleting ? `Supprimer définitivement « ${deleting.nom} » de cette fiche ?` : ""}
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await ensureOk(await fetch(api(partenaireId, `/contacts/${deleting.id}`), { method: "DELETE" }), "Échec de la suppression.")
          router.refresh()
        }}
      />
    </Card>
  )
}

// --- Conditions et notes (texte libre, enregistré à la demande) ----------------------

export function PartenaireTextes({
  partenaireId,
  title,
  fields,
}: {
  partenaireId: string
  title: string
  fields: { key: "commissionnement" | "accords" | "notes"; label: string; value: string | null; rows?: number }[]
}) {
  const router = useRouter()
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.key, f.value ?? ""])) as Record<string, string>)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const dirty = fields.some((f) => (f.value ?? "") !== values[f.key])

  async function save() {
    setSaving(true)
    setError(null)
    try {
      await ensureOk(await fetch(api(partenaireId), json("PATCH", values)), "Échec de l'enregistrement.")
      setSaved(true)
      router.refresh()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        {fields.map((f) => (
          <div key={f.key} className="space-y-1.5">
            <Label htmlFor={`partenaire-${f.key}`}>{f.label}</Label>
            <Textarea
              id={`partenaire-${f.key}`}
              rows={f.rows ?? 4}
              value={values[f.key]}
              onChange={(e) => {
                setSaved(false)
                setValues((v) => ({ ...v, [f.key]: e.target.value }))
              }}
            />
          </div>
        ))}
        <div className="flex items-center gap-3">
          <Button size="sm" onClick={save} disabled={saving || !dirty}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          {saved && !dirty ? <span className="text-sm text-muted-foreground">Enregistré.</span> : null}
          {error ? <span className="text-sm text-destructive">{error}</span> : null}
        </div>
      </CardContent>
    </Card>
  )
}

// --- Identifiants d'extranet : masqués par défaut ------------------------------------

const MASK = "••••••••"
const REVEAL_SECONDS = 60

export function PartenaireExtranet({ partenaire }: { partenaire: PartenaireRecord }) {
  const router = useRouter()
  const { extranet } = partenaire
  const [shown, setShown] = useState<{ identifiant: string | null; motDePasse: string | null; illisible: boolean } | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [copied, setCopied] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [form, setForm] = useState({ url: "", identifiant: "", motDePasse: "" })
  const [saving, setSaving] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Les valeurs affichées se remasquent toutes seules et ne restent pas en mémoire au-delà.
  const hide = () => {
    if (timer.current) clearTimeout(timer.current)
    setShown(null)
  }
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current) }, [])

  async function reveal() {
    setLoading(true)
    setError(null)
    try {
      const res = await ensureOk(await fetch(api(partenaire.id, "/extranet"), { method: "POST", cache: "no-store" }), "Échec de l'affichage.")
      setShown(await res.json())
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => setShown(null), REVEAL_SECONDS * 1000)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setLoading(false)
    }
  }

  async function copy(label: string, value: string | null) {
    if (!value) return
    try {
      await navigator.clipboard.writeText(value)
      setCopied(label)
      setTimeout(() => setCopied(null), 1500)
    } catch {
      setError("Copie impossible dans ce navigateur.")
    }
  }

  async function save() {
    setSaving(true)
    setError(null)
    try {
      // Champ laissé vide = valeur enregistrée inchangée.
      const body: Record<string, string | null> = { extranetUrl: form.url.trim() || null }
      if (form.identifiant) body.extranetIdentifiant = form.identifiant
      if (form.motDePasse) body.extranetMotDePasse = form.motDePasse
      await ensureOk(await fetch(api(partenaire.id), json("PATCH", body)), "Échec de l'enregistrement.")
      setEditing(false)
      setForm({ url: "", identifiant: "", motDePasse: "" })
      hide()
      router.refresh()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setSaving(false)
    }
  }

  const renseigne = extranet.identifiantRenseigne || extranet.motDePasseRenseigne
  const line = (label: string, present: boolean, value: string | null | undefined) => (
    <div className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="truncate font-mono text-sm text-foreground">{!present ? "—" : shown ? value ?? "illisible" : MASK}</p>
      </div>
      {present && shown && value ? (
        <Button variant="ghost" size="sm" onClick={() => copy(label, value)}>
          <Copy /> {copied === label ? "Copié" : "Copier"}
        </Button>
      ) : null}
    </div>
  )

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <KeyRound className="size-4.5 text-muted-foreground" /> Accès extranet
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setForm({ url: extranet.url ?? "", identifiant: "", motDePasse: "" })
            setError(null)
            setEditing(true)
          }}
        >
          <Pencil /> Modifier
        </Button>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Adresse de l’extranet</p>
          {extranet.url ? (
            <a href={extranet.url} target="_blank" rel="noopener noreferrer" className="break-all underline">{extranet.url}</a>
          ) : (
            <p>—</p>
          )}
        </div>
        {line("Identifiant", extranet.identifiantRenseigne, shown?.identifiant)}
        {line("Mot de passe", extranet.motDePasseRenseigne, shown?.motDePasse)}
        {shown?.illisible ? (
          <p className="text-xs text-destructive">Ces identifiants ne peuvent plus être relus (la clé de chiffrement a changé). Saisissez-les à nouveau.</p>
        ) : null}
        {renseigne ? (
          <div className="flex flex-wrap items-center gap-2">
            {shown ? (
              <Button variant="outline" size="sm" onClick={hide}><EyeOff /> Masquer</Button>
            ) : (
              <Button variant="outline" size="sm" onClick={reveal} disabled={loading}><Eye /> {loading ? "Chargement..." : "Afficher"}</Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setClearing(true)}>Effacer les identifiants</Button>
          </div>
        ) : null}
        <p className="text-xs text-muted-foreground">
          Stockés chiffrés, masqués par défaut et jamais exportés. Chaque affichage est inscrit au journal d’audit
          {shown ? ` ; ils se remasquent après ${REVEAL_SECONDS} secondes.` : "."}
        </p>
        {error && !editing ? <p className="text-sm text-destructive">{error}</p> : null}
      </CardContent>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Accès extranet</DialogTitle>
            <DialogDescription>Laissez l’identifiant ou le mot de passe vide pour garder la valeur déjà enregistrée.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="extranet-url">Adresse de l’extranet</Label>
              <Input id="extranet-url" type="url" placeholder="https://…" value={form.url} maxLength={500} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extranet-identifiant">Identifiant</Label>
              <Input
                id="extranet-identifiant"
                autoComplete="off"
                placeholder={extranet.identifiantRenseigne ? "Inchangé" : ""}
                value={form.identifiant}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, identifiant: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="extranet-mdp">Mot de passe</Label>
              <Input
                id="extranet-mdp"
                type="password"
                autoComplete="new-password"
                placeholder={extranet.motDePasseRenseigne ? "Inchangé" : ""}
                value={form.motDePasse}
                maxLength={500}
                onChange={(e) => setForm((f) => ({ ...f, motDePasse: e.target.value }))}
              />
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>Annuler</Button>
            <Button onClick={save} disabled={saving}>{saving ? "Enregistrement..." : "Enregistrer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={clearing}
        onOpenChange={setClearing}
        title="Effacer les identifiants"
        description="L’identifiant et le mot de passe enregistrés pour cet extranet seront effacés. L’adresse est conservée."
        confirmLabel="Effacer"
        destructive
        onConfirm={async () => {
          await ensureOk(
            await fetch(api(partenaire.id), json("PATCH", { extranetIdentifiant: null, extranetMotDePasse: null })),
            "Échec de l'effacement."
          )
          hide()
          router.refresh()
        }}
      />
    </Card>
  )
}

// --- Documents et enregistrements audio ----------------------------------------------

const taille = (octets: number | null) =>
  octets === null ? "" : octets < 1024 * 1024 ? `${Math.max(1, Math.round(octets / 1024))} Ko` : `${(octets / (1024 * 1024)).toFixed(1).replace(".", ",")} Mo`

export function PartenaireFichiers({
  partenaireId,
  fichiers,
  genre,
}: {
  partenaireId: string
  fichiers: PartenaireFichierRecord[]
  genre: "DOCUMENT" | "AUDIO"
}) {
  const router = useRouter()
  const audio = genre === "AUDIO"
  const shown = fichiers.filter((f) => f.genre === genre)
  const [open, setOpen] = useState(false)
  const [files, setFiles] = useState<File[]>([])
  const [note, setNote] = useState("")
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [removing, setRemoving] = useState<PartenaireFichierRecord | null>(null)

  async function send() {
    if (files.length === 0) return
    const tooBig = oversizedFiles(files)
    if (tooBig.length > 0) {
      setError(oversizedMessage(tooBig))
      return
    }
    setSending(true)
    setError(null)
    try {
      const formData = new FormData()
      for (const f of files) formData.append("file", f)
      formData.append("genre", genre)
      if (note.trim()) formData.append("note", note.trim())
      await ensureOk(await uploadPartenaireFichiers(partenaireId, formData), "Échec de l'envoi du fichier.")
      setOpen(false)
      setFiles([])
      setNote("")
      router.refresh()
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          {audio ? <Mic className="size-4.5 text-muted-foreground" /> : <FileText className="size-4.5 text-muted-foreground" />}
          {audio ? "Enregistrements audio" : "Documents"} ({shown.length})
        </CardTitle>
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setError(null)
            setFiles([])
            setNote("")
            setOpen(true)
          }}
        >
          <Upload /> {audio ? "Ajouter un audio" : "Ajouter un document"}
        </Button>
      </CardHeader>
      <CardContent>
        {shown.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {audio ? "Aucun enregistrement audio." : "Aucun document. Déposez ici les conventions signées avec le partenaire."}
          </p>
        ) : (
          <div className="space-y-2">
            {shown.map((f) => (
              <div key={f.id} className="rounded-lg border border-border px-3 py-2 text-sm">
                <div className="flex items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-foreground">{f.nom}</p>
                    <p className="text-xs text-muted-foreground">
                      {dateTimeFmt(f.dateAppel ?? f.createdAt)}
                      {f.taille ? ` · ${taille(f.taille)}` : ""}
                      {f.ajouteParNom ? ` · ${f.ajouteParNom}` : ""}
                      {f.source !== "MANUEL" ? ` · ${f.source}` : ""}
                    </p>
                    {f.note ? <p className="mt-1 whitespace-pre-line text-xs text-foreground">{f.note}</p> : null}
                  </div>
                  <Button variant="ghost" size="icon-sm" asChild>
                    <a href={proxiedFileUrl(f.url, f.nom)} aria-label={`Télécharger ${f.nom}`}>
                      <Download className="size-4" />
                    </a>
                  </Button>
                  <Button variant="ghost" size="icon-sm" onClick={() => setRemoving(f)} aria-label={`Retirer ${f.nom}`}>
                    <Trash2 className="text-destructive" />
                  </Button>
                </div>
                {audio ? <audio controls preload="none" src={proxiedFileUrl(f.url)} className="mt-2 h-9 w-full" /> : null}
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{audio ? "Ajouter un audio" : "Ajouter un document"}</DialogTitle>
            <DialogDescription>
              {audio ? "Fichiers MP3, M4A, WAV, OGG ou WebM, 40 Mo maximum." : "PDF, image, Word ou Excel, 40 Mo maximum."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor={`partenaire-fichier-${genre}`}>Fichier</Label>
              <Input
                id={`partenaire-fichier-${genre}`}
                type="file"
                multiple
                accept={audio ? "audio/*" : ".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx,.csv"}
                onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor={`partenaire-fichier-note-${genre}`}>Note</Label>
              <Textarea id={`partenaire-fichier-note-${genre}`} rows={2} value={note} maxLength={5000} onChange={(e) => setNote(e.target.value)} />
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Annuler</Button>
            <Button onClick={send} disabled={sending || files.length === 0}>{sending ? "Envoi..." : "Envoyer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={!!removing}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={audio ? "Retirer l'enregistrement" : "Retirer le document"}
        description={removing ? `Retirer « ${removing.nom} » de la fiche de ce partenaire ?` : ""}
        confirmLabel="Retirer"
        destructive
        onConfirm={async () => {
          if (!removing) return
          await ensureOk(await fetch(api(partenaireId, `/fichiers/${removing.id}`), { method: "DELETE" }), "Échec du retrait.")
          router.refresh()
        }}
      />
    </Card>
  )
}
