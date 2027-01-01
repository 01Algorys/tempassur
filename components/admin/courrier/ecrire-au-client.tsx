"use client"

import { useId, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { FolderOpen, Paperclip, Plus, Send, X } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { CaseContrat } from "@/components/admin/case-contrat"
import { ChoisirDocuments } from "@/components/admin/courrier/choisir-documents"
import {
  ACCEPTES,
  ADRESSES,
  FICHIERS_MAX,
  TAILLE_MAX,
  type Adresse,
  type ConversationEquipe,
  type GenreDossier,
  type RetourEnvoi,
} from "@/components/admin/courrier/conversation-equipe"
import { ReformulerIA } from "@/components/admin/courrier/reformuler-ia"
import { SIGNATURES_CHANGEES } from "@/components/admin/signature/signatures-card"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatFileSize } from "@/lib/admin/labels"
import { estAutre, uploadAdminDocuments } from "@/lib/admin/upload-documents"
import { cn } from "@/lib/utils"

const AUTRE = "__autre"

interface Joint {
  cle: string
  nom: string
  taille: number | null
  // Fichier de l'ordinateur ; `documentId` arrive une fois enregistré, et évite un doublon si l'envoi est repris.
  fichier?: File
  documentId?: string
  // Type choisi pour un fichier de l'ordinateur, précisé si c'est « Autre », et ce qui est déjà enregistré.
  typeId?: string
  precision?: string
  typeEnregistre?: string
  estContrat?: boolean
}

/** Écrire au client : adresse d'envoi, message, fichiers joints et documents demandés. */
export function EcrireAuClient({
  genre,
  id,
  data,
  adresse,
  onAdresse,
  occupe,
  onEnvoyer,
}: {
  genre: GenreDossier
  id: string
  data: ConversationEquipe
  adresse: Adresse | null
  onAdresse: (adresse: Adresse) => void
  occupe: boolean
  // Renvoie false si rien n'a été enregistré : la saisie reste alors en place.
  onEnvoyer: (preparer: () => Promise<Record<string, unknown>>, succes: (retour: RetourEnvoi) => string) => Promise<boolean>
}) {
  const champ = useId()
  const router = useRouter()
  const parcourir = useRef<HTMLInputElement>(null)
  const [texte, setTexte] = useState("")
  const [joints, setJoints] = useState<Joint[]>([])
  const [choix, setChoix] = useState(false)
  const [survol, setSurvol] = useState(false)
  const [refus, setRefus] = useState<string | null>(null)
  const [aussiEmail, setAussiEmail] = useState(false)
  const [documents, setDocuments] = useState<{ typeDocumentId: string | null; libelle: string }[]>([])
  const [typeId, setTypeId] = useState("")
  const [precision, setPrecision] = useState("")

  // Document choisi ou décrit mais pas encore ajouté à la liste : il part quand même avec l'envoi.
  const type = data.types.find((t) => t.id === typeId)
  const libelleEnCours = [type?.nom, precision.trim()].filter(Boolean).join(" — ")
  const aDemander = libelleEnCours ? [...documents, { typeDocumentId: type?.id ?? null, libelle: libelleEnCours }].slice(0, 10) : documents
  const canal = data.compte && !aussiEmail ? "COMPTE" : "EMAIL"
  const sansAdresse = data.adresses.length > 0 && !adresse

  function ajouterDocument() {
    if (!libelleEnCours) return
    setDocuments(aDemander)
    setTypeId("")
    setPrecision("")
  }

  function ajouterFichiers(fichiers: File[]) {
    const refuses = fichiers.filter((f) => f.size > TAILLE_MAX || !ACCEPTES.split(",").some((ext) => f.name.toLowerCase().endsWith(ext)))
    const acceptes = fichiers.filter((f) => !refuses.includes(f))
    const gardes = acceptes.slice(0, FICHIERS_MAX - joints.length)
    setJoints([...joints, ...gardes.map((f) => ({ cle: crypto.randomUUID(), nom: f.name, taille: f.size, fichier: f }))])
    setRefus(
      refuses.length > 0
        ? `Non ajouté : ${refuses.map((f) => f.name).join(", ")}. PDF, JPG, PNG, HEIC, Word ou Excel, 15 Mo au plus par fichier.`
        : gardes.length < acceptes.length
          ? `${FICHIERS_MAX} fichiers au plus par message.`
          : null
    )
  }

  /** Enregistre les fichiers de l'ordinateur dans les Documents du dossier, puis renvoie le message à envoyer. */
  async function preparer() {
    const documentIds: string[] = []
    for (const j of joints) {
      let documentId = j.documentId
      const libelleAutre = estAutre(data.types, j.typeId) ? j.precision?.trim() || null : null
      const typeChoisi = `${j.typeId ?? ""} ${libelleAutre ?? ""}`
      if (!documentId && j.fichier) {
        const formulaire = new FormData()
        formulaire.append("file", j.fichier)
        formulaire.append("clientId", data.clientId)
        formulaire.append(genre === "contrat" ? "contratId" : "devisId", id)
        formulaire.append("note", "Ajouté pour un message au client.")
        if (j.typeId) formulaire.append("typeDocumentId", j.typeId)
        if (libelleAutre) formulaire.append("libelleAutre", libelleAutre)
        if (j.estContrat) formulaire.append("nature", "CONTRAT")
        const res = await ensureOk(await uploadAdminDocuments(formulaire), `« ${j.nom} » n'a pas pu être ajouté.`)
        documentId = ((await res.json()) as { id: string }[])[0].id
      } else if (j.fichier && typeChoisi !== j.typeEnregistre) {
        // Envoi repris après avoir précisé le type : le fichier est déjà dans les Documents.
        const res = await fetch(`/api/admin/crm/documents/${documentId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ typeDocumentId: j.typeId ?? null, libelleAutre }),
        })
        await ensureOk(res, `Le type de « ${j.nom} » n'a pas pu être enregistré.`)
      }
      setJoints((l) => l.map((x) => (x.cle === j.cle ? { ...x, documentId, typeEnregistre: typeChoisi } : x)))
      if (documentId) documentIds.push(documentId)
    }
    return { contenu: texte.trim() || undefined, documents: aDemander, documentIds, canal, adresseExpedition: adresse ?? undefined }
  }

  async function envoyer() {
    const fait = await onEnvoyer(preparer, (retour) =>
      retour.emailEnvoye
        ? canal === "COMPTE"
          ? "Envoyé. Le client lit le message dans son compte, un email le prévient."
          : "Envoyé par email."
        : ""
    )
    if (joints.length > 0) {
      // Même si l'envoi a échoué, les fichiers sont peut-être déjà dans la carte Documents de la page.
      router.refresh()
      // Un exemplaire signé joint au message lève l'alerte de la carte Signatures.
      window.dispatchEvent(new Event(SIGNATURES_CHANGEES))
    }
    if (!fait) return
    setTexte("")
    setJoints([])
    setRefus(null)
    setDocuments([])
    setTypeId("")
    setPrecision("")
  }

  return (
    <div
      className={cn("space-y-4 border-t border-border pt-4", survol && "rounded-lg bg-primary/5 ring-2 ring-primary/40")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        setSurvol(true)
      }}
      onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setSurvol(false)}
      onDrop={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return
        e.preventDefault()
        setSurvol(false)
        if (!occupe) ajouterFichiers([...e.dataTransfer.files])
      }}
    >
      {data.adresses.length > 0 ? (
        <div className="space-y-1.5">
          <Label htmlFor={`${champ}-de`}>Envoyer depuis</Label>
          <Select value={adresse ?? ""} onValueChange={(v) => onAdresse(v as Adresse)}>
            <SelectTrigger id={`${champ}-de`} className="w-full sm:w-80"><SelectValue placeholder="Choisir une adresse" /></SelectTrigger>
            <SelectContent>
              {ADRESSES.map((a) => (
                <SelectItem key={a} value={a} disabled={!data.adresses.includes(a)}>
                  {a}
                  {data.adresses.includes(a) ? "" : " (non configurée)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Les adresses d&apos;envoi ne sont pas encore configurées : l&apos;email partira de l&apos;adresse habituelle du CRM.</p>
      )}

      <div className="space-y-2">
        <Label htmlFor={`${champ}-texte`}>Message au client</Label>
        <Textarea id={`${champ}-texte`} rows={4} maxLength={2000} value={texte} disabled={occupe} onChange={(e) => setTexte(e.target.value)} />
        {data.reformulation ? <ReformulerIA genre={genre} id={id} texte={texte} disabled={occupe} onRemplacer={setTexte} /> : null}
      </div>

      <div className="space-y-2">
        <input
          ref={parcourir}
          type="file"
          multiple
          accept={ACCEPTES}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            ajouterFichiers([...(e.target.files ?? [])])
            e.target.value = ""
          }}
        />
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={occupe || joints.length >= FICHIERS_MAX} onClick={() => parcourir.current?.click()}>
            <Paperclip /> Joindre un fichier
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={occupe || joints.length >= FICHIERS_MAX} onClick={() => setChoix(true)}>
            <FolderOpen /> Choisir dans ses documents
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">
          PDF, JPG, PNG, HEIC, Word ou Excel, 15 Mo au plus par fichier, {FICHIERS_MAX} fichiers au plus. Vous pouvez aussi les déposer ici.
        </p>
        {joints.length > 0 ? (
          <ul className="space-y-1">
            {joints.map((j) => (
              <li key={j.cle} className="flex items-center justify-between gap-2 rounded-lg bg-muted py-1 pr-1 pl-3 text-sm">
                <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="min-w-0 break-words">
                    {j.nom} <span className="text-xs text-muted-foreground">({formatFileSize(j.taille)})</span>
                  </span>
                  {j.fichier ? (
                    <Select value={j.typeId ?? ""} disabled={occupe} onValueChange={(v) => setJoints((l) => l.map((x) => (x.cle === j.cle ? { ...x, typeId: v } : x)))}>
                      <SelectTrigger size="sm" className="w-48 bg-background" aria-label={`Type de ${j.nom}`}><SelectValue placeholder="Type de document" /></SelectTrigger>
                      <SelectContent>
                        {data.types.map((t) => (
                          <SelectItem key={t.id} value={t.id}>{t.nom}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : null}
                  {estAutre(data.types, j.typeId) ? (
                    <Input
                      className="h-7 w-48 bg-background"
                      maxLength={60}
                      placeholder="Précisez le type"
                      aria-label={`Précisez le type de ${j.nom}`}
                      value={j.precision ?? ""}
                      disabled={occupe}
                      onChange={(e) => setJoints((l) => l.map((x) => (x.cle === j.cle ? { ...x, precision: e.target.value } : x)))}
                    />
                  ) : null}
                  {j.fichier ? (
                    // Une fois le fichier enregistré, sa nature ne change plus.
                    <CaseContrat
                      nom={j.nom}
                      checked={!!j.estContrat}
                      disabled={occupe || !!j.documentId}
                      onChange={(v) => setJoints((l) => l.map((x) => (x.cle === j.cle ? { ...x, estContrat: v } : x)))}
                    />
                  ) : null}
                </span>
                <Button variant="ghost" size="icon-sm" disabled={occupe} aria-label={`Retirer ${j.nom}`} onClick={() => setJoints((l) => l.filter((x) => x.cle !== j.cle))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
        {refus ? <p role="alert" className="text-sm text-destructive">{refus}</p> : null}
        {choix ? (
          <ChoisirDocuments
            clientId={data.clientId}
            dejaJoints={joints.flatMap((j) => j.documentId ?? [])}
            places={FICHIERS_MAX - joints.length}
            onFermer={() => setChoix(false)}
            onChoisir={(docs) => {
              setJoints([...joints, ...docs.map((d) => ({ cle: d.id, nom: d.nomAffiche ?? d.nom, taille: d.taille, documentId: d.id }))])
              setChoix(false)
            }}
          />
        ) : null}
      </div>

      <div className="space-y-1.5">
        <Label>Demander un document</Label>
        <div className="flex flex-wrap gap-2">
          <Select value={typeId || AUTRE} disabled={occupe} onValueChange={(v) => setTypeId(v === AUTRE ? "" : v)}>
            <SelectTrigger className="w-full sm:w-56" aria-label="Type de document"><SelectValue /></SelectTrigger>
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
            disabled={occupe}
            onChange={(e) => setPrecision(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return
              e.preventDefault()
              ajouterDocument()
            }}
          />
          <Button type="button" variant="outline" disabled={occupe || !libelleEnCours} onClick={ajouterDocument}>
            <Plus /> Ajouter
          </Button>
        </div>
        {documents.length > 0 ? (
          <ul className="flex flex-wrap gap-2 pt-1">
            {documents.map((d, i) => (
              <li key={i} className="flex items-center gap-1 rounded-full bg-muted py-1 pr-1 pl-3 text-sm">
                {d.libelle}
                <Button variant="ghost" size="icon-xs" disabled={occupe} aria-label={`Retirer ${d.libelle}`} onClick={() => setDocuments((l) => l.filter((_, j) => j !== i))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        ) : null}
      </div>

      {data.compte ? (
        <div className="flex items-start gap-3">
          <Checkbox id={`${champ}-email`} className="mt-0.5" checked={aussiEmail} onCheckedChange={(v) => setAussiEmail(v === true)} />
          <div>
            <Label htmlFor={`${champ}-email`}>Envoyer aussi par e-mail</Label>
            <p className="text-xs text-muted-foreground">Sans cette case, l&apos;email annonce seulement un nouveau message, à lire dans le compte.</p>
          </div>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 basis-60 text-xs break-words text-muted-foreground">
          {canal === "COMPTE"
            ? `Le client reçoit le message dans son compte, et un avis à ${data.destinataire}.`
            : `Le message complet part par email à ${data.destinataire}.`}
        </p>
        <Button disabled={occupe || sansAdresse || (!texte.trim() && joints.length === 0 && aDemander.length === 0)} onClick={envoyer}>
          <Send /> {occupe ? "Envoi..." : "Envoyer au client"}
        </Button>
      </div>
    </div>
  )
}
