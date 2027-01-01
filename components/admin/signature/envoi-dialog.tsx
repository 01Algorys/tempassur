"use client"

import { useEffect, useRef, useState } from "react"
import { Plus, Send, Upload, X } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { ReformulerIA } from "@/components/admin/courrier/reformuler-ia"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { dateFmt, formatFileSize } from "@/lib/admin/labels"
import { oversizedFiles, oversizedMessage, uploadAdminDocuments } from "@/lib/admin/upload-documents"
import { cn } from "@/lib/utils"
import { Placement } from "./placement"
import type { Cadre, Signatures } from "./types"

const TITRE_MAX = 120
const MESSAGE_MAX = 2000
const SANS_TYPE = "__aucun"

// Mêmes positions que celles du CRM quand aucune n'est choisie : bas de la dernière page.
const cadreParDefaut = (rang: number, page: number): Cadre => ({ page, x: rang === 0 ? 57 : 8, y: 85, l: 35, h: 9 })
const sansExtension = (nom: string) => nom.replace(/\.pdf$/i, "").slice(0, TITRE_MAX)

// Envoi d'un PDF à signer : mandat, attestation, avenant… Le devoir de conseil a son propre envoi.
export function EnvoiDialog({
  genre,
  id,
  donnees,
  open,
  onOpenChange,
  onEnvoye,
  onEchec,
}: {
  genre: "contrat" | "demande"
  id: string
  donnees: Signatures
  open: boolean
  onOpenChange: (open: boolean) => void
  onEnvoye: (info: string) => void
  onEchec: () => void
}) {
  const url = `/api/admin/crm/signatures/${genre}/${id}`
  const champFichier = useRef<HTMLInputElement>(null)
  const [fichier, setFichier] = useState<File | null>(null)
  // Document du client choisi, ou fichier déjà déposé : un nouvel essai ne le dépose pas deux fois.
  const [documentId, setDocumentId] = useState("")
  const [typeId, setTypeId] = useState("")
  // Type déjà enregistré sur le document : un autre choix est enregistré avant l'envoi.
  const [typeEnregistre, setTypeEnregistre] = useState("")
  const [survol, setSurvol] = useState(false)
  const [titre, setTitre] = useState("")
  const [signataires, setSignataires] = useState([{ nom: "", email: "" }])
  const [message, setMessage] = useState("")
  const [adresse, setAdresse] = useState("")
  const [pdf, setPdf] = useState<{ url: string; pages: { largeur: number; hauteur: number }[] } | null>(null)
  const [cadres, setCadres] = useState<Cadre[]>([])
  const [occupe, setOccupe] = useState<"envoi" | "pages" | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setFichier(null)
    setDocumentId("")
    setTypeId("")
    setTypeEnregistre("")
    setTitre("")
    setSignataires([donnees.client])
    setMessage("")
    setAdresse(donnees.adresses.includes(donnees.adresseProposee) ? donnees.adresseProposee : (donnees.adresses[0] ?? ""))
    setPdf(null)
    setErreur(null)
    // Les données relues pendant la saisie ne doivent pas l'effacer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  async function choisirFichier(f: File | undefined) {
    if (!f) return
    setErreur(null)
    const debut = await f.slice(0, 5).text()
    if (debut !== "%PDF-") return setErreur(`« ${f.name} » n'est pas un PDF. Enregistrez-le en PDF, puis recommencez.`)
    if (oversizedFiles([f]).length > 0) return setErreur(oversizedMessage([f]))
    // Un fichier glissé arrive parfois sans type : le CRM ne le reconnaîtrait pas comme PDF.
    setFichier(new File([f], f.name, { type: "application/pdf" }))
    setDocumentId("")
    setTypeId("")
    setPdf(null)
    setTitre(sansExtension(f.name))
  }

  function choisirDocument(docId: string) {
    const doc = donnees.documents.find((d) => d.id === docId)
    setFichier(null)
    setDocumentId(docId)
    setTypeId(doc?.typeDocumentId ?? "")
    setTypeEnregistre(doc?.typeDocumentId ?? "")
    setPdf(null)
    setErreur(null)
    setTitre((doc?.categorie ?? sansExtension(doc?.nom ?? "")).slice(0, TITRE_MAX))
  }

  async function deposer(): Promise<string> {
    if (documentId || !fichier) {
      if (typeId && typeId !== typeEnregistre) {
        const res = await fetch(`/api/admin/crm/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ typeDocumentId: typeId, ...(fichier && titre.trim() ? { libelleAutre: titre.trim() } : {}) }),
        })
        await ensureOk(res, "Le type du document n'a pas pu être enregistré. Réessayez.")
        setTypeEnregistre(typeId)
      }
      return documentId
    }
    const corps = new FormData()
    corps.append(genre === "contrat" ? "contratId" : "devisId", id)
    // Le titre ne sert de précision qu'à un type choisi : seul, il ferait passer un contrat non classé pour un autre document.
    if (typeId) {
      corps.append("typeDocumentId", typeId)
      if (titre.trim()) corps.append("libelleAutre", titre.trim())
    }
    corps.append("file", fichier)
    const res = await ensureOk(await uploadAdminDocuments(corps), "Le fichier n'a pas pu être déposé. Réessayez.")
    const [doc] = await res.json()
    setDocumentId(doc.id)
    setTypeEnregistre(typeId)
    return doc.id
  }

  async function agir(quoi: "envoi" | "pages", action: () => Promise<void>) {
    setOccupe(quoi)
    setErreur(null)
    try {
      await action()
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue. Réessayez.")
      onEchec()
    } finally {
      setOccupe(null)
    }
  }

  const placer = () =>
    agir("pages", async () => {
      const docId = await deposer()
      const res = await ensureOk(await fetch(`${url}?document=${encodeURIComponent(docId)}`), "Impossible de lire ce PDF.")
      const lu = await res.json()
      setPdf(lu)
      setCadres([0, 1].map((i) => cadreParDefaut(i, lu.pages.length)))
    })

  const envoyer = () =>
    agir("envoi", async () => {
      const docId = await deposer()
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          documentId: docId,
          titre,
          signataires: signataires.map((s, i) => ({ ...s, ...(pdf ? { cadre: cadres[i] } : {}) })),
          message: message.trim() || null,
          adresseExpedition: adresse,
        }),
      })
      await ensureOk(res, "L'envoi n'a pas abouti. Réessayez.")
      const retour: { emailEnvoye: boolean; message: string | null } = await res.json()
      onEnvoye(retour.emailEnvoye ? "Envoyé. Le lien de signature est parti par email." : (retour.message ?? "L'email n'est pas parti. Relancez le signataire."))
      onOpenChange(false)
    })

  const changerSignataire = (i: number, v: Partial<{ nom: string; email: string }>) =>
    setSignataires((l) => l.map((s, j) => (j === i ? { ...s, ...v } : s)))
  const complet = (documentId || fichier) && titre.trim() && adresse && signataires.every((s) => s.nom.trim() && s.email.trim())

  return (
    <Dialog open={open} onOpenChange={(o) => !occupe && onOpenChange(o)}>
      <DialogContent className={pdf ? "max-w-3xl" : "max-w-xl"}>
        <DialogHeader>
          <DialogTitle className="text-foreground">Envoyer un fichier pour signature</DialogTitle>
          <DialogDescription>Le signataire reçoit un lien par email. Le document signé est rangé dans ce dossier.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-5">
          <div className="space-y-2">
            <Label htmlFor="signature-fichier">Document à signer</Label>
            <div
              className={cn("rounded-lg border border-dashed border-border p-4 text-center text-sm", survol && "border-primary bg-primary/5")}
              onDragOver={(e) => {
                e.preventDefault()
                setSurvol(true)
              }}
              onDragLeave={() => setSurvol(false)}
              onDrop={(e) => {
                e.preventDefault()
                setSurvol(false)
                if (!occupe) void choisirFichier(e.dataTransfer.files[0])
              }}
            >
              {fichier ? (
                <p className="mb-2 font-medium break-words">
                  {fichier.name} <span className="font-normal text-muted-foreground">({formatFileSize(fichier.size)})</span>
                </p>
              ) : null}
              <input
                ref={champFichier}
                id="signature-fichier"
                type="file"
                accept="application/pdf,.pdf"
                className="sr-only"
                tabIndex={-1}
                onChange={(e) => {
                  void choisirFichier(e.target.files?.[0])
                  e.target.value = ""
                }}
              />
              <Button type="button" variant="outline" size="sm" disabled={!!occupe} onClick={() => champFichier.current?.click()}>
                <Upload /> {fichier ? "Changer de fichier" : "Choisir un PDF"}
              </Button>
              <p className="mt-2 text-xs text-muted-foreground">Ou glissez un PDF ici, 40 Mo maximum. Il sera rangé dans les documents du dossier.</p>
            </div>
            {donnees.documents.length > 0 ? (
              <Select value={fichier ? "" : documentId} onValueChange={choisirDocument} disabled={!!occupe}>
                <SelectTrigger className="w-full min-w-0" aria-label="Document du client">
                  <SelectValue placeholder="Ou choisir un document du client" />
                </SelectTrigger>
                <SelectContent>
                  {donnees.documents.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {[d.categorie ?? sansExtension(d.nom), dateFmt(d.createdAt), d.dossier].filter(Boolean).join(", ")}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            ) : null}
          </div>

          {(fichier || documentId) && !donnees.documents.find((d) => d.id === documentId)?.typeDocumentId ? (
            <div className="space-y-1.5">
              <Label htmlFor="signature-type">Type de document</Label>
              <Select value={typeId || SANS_TYPE} onValueChange={(v) => setTypeId(v === SANS_TYPE ? "" : v)} disabled={!!occupe}>
                <SelectTrigger id="signature-type" className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={SANS_TYPE}>Non classé</SelectItem>
                  {donnees.types.map((t) => (
                    <SelectItem key={t.id} value={t.id}>{t.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="signature-titre">Titre du document</Label>
            <Input id="signature-titre" maxLength={TITRE_MAX} value={titre} onChange={(e) => setTitre(e.target.value)} aria-describedby="signature-titre-aide" />
            <p id="signature-titre-aide" className="text-xs text-muted-foreground">Le signataire voit ce titre dans l&apos;email.</p>
          </div>

          {signataires.map((s, i) => (
            <fieldset key={i} className="space-y-2">
              <legend className="mb-2 flex w-full items-center justify-between text-sm font-medium">
                {i === 0 ? "Signataire" : "Second signataire"}
                {i === 1 ? (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setSignataires((l) => l.slice(0, 1))}>
                    <X /> Retirer
                  </Button>
                ) : null}
              </legend>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor={`signataire-nom-${i}`} className="font-normal">Nom</Label>
                  <Input id={`signataire-nom-${i}`} maxLength={120} value={s.nom} onChange={(e) => changerSignataire(i, { nom: e.target.value })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`signataire-email-${i}`} className="font-normal">Email</Label>
                  <Input id={`signataire-email-${i}`} type="email" maxLength={254} value={s.email} onChange={(e) => changerSignataire(i, { email: e.target.value })} />
                </div>
              </div>
            </fieldset>
          ))}
          {signataires.length === 1 ? (
            <Button type="button" variant="outline" size="sm" onClick={() => setSignataires((l) => [...l, { nom: "", email: "" }])}>
              <Plus /> Ajouter un second signataire
            </Button>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="signature-message">Message (facultatif)</Label>
            <Textarea id="signature-message" rows={3} maxLength={MESSAGE_MAX} value={message} disabled={!!occupe} onChange={(e) => setMessage(e.target.value)} />
            {donnees.reformulation ? <ReformulerIA genre={genre} id={id} texte={message} disabled={!!occupe} onRemplacer={setMessage} /> : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="signature-adresse">Envoyer depuis</Label>
            <Select value={adresse} onValueChange={setAdresse}>
              <SelectTrigger id="signature-adresse" className="w-full"><SelectValue placeholder="Aucune adresse configurée" /></SelectTrigger>
              <SelectContent>
                {donnees.adresses.map((a) => (
                  <SelectItem key={a} value={a}>{a}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-3">
            <p id="signature-place" className="text-sm font-medium">Emplacement de la signature</p>
            <RadioGroup
              aria-labelledby="signature-place"
              className="flex-col items-start gap-2"
              value={pdf ? "choisi" : "defaut"}
              disabled={!!occupe || !(documentId || fichier)}
              onValueChange={(v) => (v === "choisi" ? void placer() : setPdf(null))}
            >
              <Label className="font-normal"><RadioGroupItem value="defaut" /> En bas de la dernière page</Label>
              <Label className="font-normal">
                <RadioGroupItem value="choisi" /> {occupe === "pages" ? "Lecture du PDF..." : "Choisir l'emplacement"}
              </Label>
            </RadioGroup>
            {pdf ? (
              <Placement
                url={pdf.url}
                pages={pdf.pages}
                noms={signataires.map((s) => s.nom)}
                cadres={cadres.slice(0, signataires.length)}
                onChange={(l) => setCadres((avant) => avant.map((c, i) => l[i] ?? c))}
              />
            ) : null}
          </div>

          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={!!occupe} onClick={() => onOpenChange(false)}>Annuler</Button>
            <Button disabled={!!occupe || !complet} onClick={envoyer}>
              <Send /> {occupe === "envoi" ? "Envoi..." : "Envoyer"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
