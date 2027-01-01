"use client"

import { useEffect, useRef, useState } from "react"
import { Loader2, Trash2, UploadCloud, UserPlus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { compressImageFile } from "@/components/forms/subscription/compress-image"
import type { FichierJoint } from "@/components/admin/dossier-form"
import { FormSection } from "@/components/admin/form-page"
import {
  CLES_CLIENT,
  empreinte,
  memeNom,
  memesValeurs,
  nomLu,
  propositions as proposer,
  texteDe,
  type DocumentLu,
  type Proposition,
  type ValeursFormulaire,
} from "@/components/admin/import-documents-propositions"
import { EMPLACEMENTS, lireDocument, sansLecture, type Emplacement, type EtatLecture } from "@/lib/admin/lecture-document"
import { oversizedFiles, oversizedMessage } from "@/lib/admin/upload-documents"
import { cn } from "@/lib/utils"

// Libellés du référentiel TYPE_DOCUMENT : la vérification des pièces du contrat les compare tels quels.
const DOCUMENTS: Record<Emplacement, { label: string; source: string; typeDocument: string; libelleAutre: string | null }> = {
  permis_recto: { label: "Permis, recto", source: "le permis", typeDocument: "Permis de conduire", libelleAutre: "Recto" },
  permis_verso: { label: "Permis, verso", source: "le verso du permis", typeDocument: "Permis de conduire", libelleAutre: "Verso" },
  carte_grise: { label: "Carte grise", source: "la carte grise", typeDocument: "Carte grise", libelleAutre: null },
  piece_identite: { label: "Pièce d’identité (facultatif)", source: "la pièce d’identité", typeDocument: "Pièce d'identité", libelleAutre: null },
}

const SUITE = "Le fichier sera joint au dossier : saisissez les informations à la main."
const MESSAGES: Record<EtatLecture | "lecture", string> = {
  lecture: "Lecture en cours…",
  lu: "Document lu. Vérifiez les informations reportées.",
  illisible: `Rien n’a pu être lu sur ce document. ${SUITE}`,
  format_non_lu: `Ce format ne se lit pas automatiquement : seuls le JPG, le PNG, le WebP et le PDF le sont. ${SUITE}`,
  trop_lourd: `Ce fichier est trop lourd pour être lu (4 Mo au maximum). ${SUITE}`,
  trop_de_lectures: `Trop de documents lus en peu de temps. ${SUITE} Ou déposez-le de nouveau dans dix minutes.`,
  indisponible: `La lecture automatique n’est pas disponible pour le moment. ${SUITE}`,
}

// Types acceptés par le stockage des documents, et l'extension que chacun doit porter.
const EXTENSIONS: Record<string, string[]> = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/heic": ["heic"],
  "application/pdf": ["pdf"],
}
const ACCEPTES = [...Object.keys(EXTENSIONS), "image/webp"]

async function webpEnJpeg(fichier: File): Promise<File> {
  try {
    const image = await createImageBitmap(fichier)
    const toile = document.createElement("canvas")
    toile.width = image.width
    toile.height = image.height
    const dessin = toile.getContext("2d")!
    dessin.fillStyle = "white" // fond des zones transparentes, noires sinon
    dessin.fillRect(0, 0, toile.width, toile.height)
    dessin.drawImage(image, 0, 0)
    const jpeg = await new Promise<Blob | null>((fini) => toile.toBlob(fini, "image/jpeg", 0.9))
    if (jpeg) return new File([jpeg], fichier.name, { type: "image/jpeg" })
  } catch {
    // Image abîmée : message ci-dessous.
  }
  throw new Error("Cette image WebP n’a pas pu être convertie. Enregistrez-la en JPG, puis déposez-la de nouveau.")
}

/** Fichier tel qu'il sera joint au dossier : l'original, sauf le WebP que le stockage refuse. */
async function preparer(fichier: File): Promise<File> {
  if (!ACCEPTES.includes(fichier.type)) throw new Error("Ce type de fichier n’est pas accepté. Déposez une photo (JPG, PNG, WebP, HEIC) ou un PDF.")
  if (fichier.size === 0) throw new Error("Ce fichier est vide. Choisissez-le de nouveau.")
  if (oversizedFiles([fichier]).length > 0) throw new Error(oversizedMessage([fichier]))
  const garde = fichier.type === "image/webp" ? await webpEnJpeg(fichier) : fichier
  const extensions = EXTENSIONS[garde.type]
  const extension = garde.name.split(".").pop()?.toLowerCase() ?? ""
  // « photo.jfif », « photo.webp » : le stockage vérifie que l'extension correspond au type.
  return extensions.includes(extension)
    ? garde
    : new File([garde], `${garde.name.replace(/\.[^.]*$/, "")}.${extensions[0]}`, { type: garde.type })
}

interface DocumentImporte extends DocumentLu {
  fichier: FichierJoint
  etat: EtatLecture | "lecture"
}

// Valeur lue déjà traitée : reportée dans le formulaire (avec ce qu'elle a remplacé), ou écartée.
interface Traite {
  lu: ValeursFormulaire
  avant: ValeursFormulaire | null
}

interface Options {
  formulaire: ValeursFormulaire
  visibles: string[]
  ecrire: (valeurs: ValeursFormulaire) => void
  // Fiche choisie, telle qu'elle est enregistrée ; null pour un nouveau client ou sans client.
  client: { id: string; nom?: string | null } | null
  autreConducteur: boolean
  fichiers: FichierJoint[]
  setFichiers: React.Dispatch<React.SetStateAction<FichierJoint[]>>
}

/**
 * Documents importés dans un devis ou un contrat. Une valeur lue remplit un champ vide, ne fait rien si le
 * champ la contient déjà, et attend un choix dans les autres cas. Rien n'est enregistré ici : les fichiers
 * rejoignent la liste d'envoi du formulaire, qui part après l'enregistrement du dossier.
 */
export function useImportDocuments({ formulaire, visibles, ecrire, client, autreConducteur, fichiers, setFichiers }: Options) {
  const [documents, setDocuments] = useState<Partial<Record<Emplacement, DocumentImporte>>>({})
  const [erreurs, setErreurs] = useState<Partial<Record<Emplacement, string>>>({})
  const [traites, setTraites] = useState<Record<string, Traite>>({})
  const [confirmes, setConfirmes] = useState<string[]>([])
  // Dernier dépôt de chaque emplacement : une préparation ou une lecture plus ancienne est ignorée.
  const depots = useRef<Partial<Record<Emplacement, number>>>({})
  // Le service lit un document à la fois : les suivants attendent ici plutôt que là-bas, où ils expireraient.
  const file = useRef<Promise<void>>(Promise.resolve())

  const presents = EMPLACEMENTS.map((e) => documents[e]).filter((d): d is DocumentImporte => !!d)

  // Nom lu différent de celui de la fiche : rien n'est repris ni joint sans confirmation. Le verso ne porte
  // pas de nom, il suit le recto. Le permis d'un autre conducteur n'a pas à porter le nom du client.
  const alertes = (["permis_recto", "piece_identite"] as const).flatMap((emplacement) => {
    const nom = nomLu(documents[emplacement])
    if (!nom || !client?.nom?.trim() || (autreConducteur && emplacement === "permis_recto") || memeNom(nom, client.nom)) return []
    const cle = `${client.id} ${emplacement} ${nom}`
    return confirmes.includes(cle) ? [] : [{ emplacement, nom, cle }]
  })
  const enAttente = (e: Emplacement) => alertes.some((a) => a.emplacement === (e === "permis_verso" ? "permis_recto" : e))

  const proposees = proposer(presents.filter((d) => !enAttente(d.emplacement)), formulaire, visibles, autreConducteur)
  const dejaTraitee = (p: Proposition) => !!traites[p.cle] && empreinte(traites[p.cle]) === empreinte(p)
  const aTrancher = proposees.filter((p) => !memesValeurs(p.actuel, p.lu) && !dejaTraitee(p))

  const signature = proposees.map((p) => p.cle + empreinte(p)).join()
  useEffect(() => {
    const suivants: Record<string, Traite> = {}
    for (const [cle, t] of Object.entries(traites)) {
      if (proposees.some((p) => p.cle === cle)) suivants[cle] = t
      // Document retiré, ou champ qui n'est plus affiché ou ne le concerne plus : ce qu'il avait rempli est
      // repris, sauf si quelqu'un l'a modifié depuis.
      else if (t.avant && Object.keys(t.lu).every((c) => formulaire[c] === t.lu[c])) ecrire(t.avant)
    }
    for (const p of proposees) {
      if (!p.sure || dejaTraitee(p) || Object.values(p.actuel).some(Boolean)) continue
      ecrire(p.lu)
      suivants[p.cle] = { lu: p.lu, avant: p.actuel }
    }
    setTraites(suivants)
    // Seulement quand les lectures ou les champs concernés changent, jamais pendant la saisie : un champ
    // que l'on vide pour le corriger ne doit pas se remplir tout seul.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature])

  const oublier = (e: Emplacement) => {
    const ancien = documents[e]?.fichier
    if (ancien) setFichiers((liste) => liste.filter((f) => f !== ancien))
  }

  async function deposer(emplacement: Emplacement, choisi: File) {
    const numero = (depots.current[emplacement] ?? 0) + 1
    depots.current[emplacement] = numero
    const perime = () => depots.current[emplacement] !== numero
    setErreurs((e) => ({ ...e, [emplacement]: undefined }))
    let garde: File
    try {
      garde = await preparer(choisi)
    } catch (err) {
      if (!perime()) setErreurs((e) => ({ ...e, [emplacement]: (err as Error).message }))
      return
    }
    if (perime()) return
    const { typeDocument, libelleAutre } = DOCUMENTS[emplacement]
    const fichier: FichierJoint = { file: garde, typeDocument, libelleAutre }
    oublier(emplacement)
    setFichiers((liste) => [...liste, fichier])
    setDocuments((d) => ({ ...d, [emplacement]: { ...sansLecture("indisponible"), etat: "lecture", emplacement, fichier } }))
    file.current = file.current.then(async () => {
      if (perime()) return
      const lecture = await lireDocument(await compressImageFile(garde), emplacement)
      if (!perime()) setDocuments((d) => ({ ...d, [emplacement]: { ...lecture, emplacement, fichier } }))
    })
  }

  function retirer(emplacement: Emplacement) {
    depots.current[emplacement] = (depots.current[emplacement] ?? 0) + 1
    oublier(emplacement)
    setDocuments((d) => ({ ...d, [emplacement]: undefined }))
  }

  const reportes = proposees.filter((p) => dejaTraitee(p) && traites[p.cle].avant && memesValeurs(p.actuel, p.lu))

  return {
    documents,
    erreurs,
    alertes,
    aTrancher,
    deposer,
    retirer,
    // Déjà envoyé lors d'un enregistrement dont la suite a échoué : il n'est plus dans la liste d'envoi.
    envoye: (d: DocumentImporte) => !fichiers.includes(d.fichier),
    confirmer: (cle: string) => setConfirmes((c) => [...c, cle]),
    remplacer: (p: Proposition) => {
      ecrire(p.lu)
      setTraites((t) => ({ ...t, [p.cle]: { lu: p.lu, avant: p.actuel } }))
    },
    garder: (p: Proposition) => setTraites((t) => ({ ...t, [p.cle]: { lu: p.lu, avant: null } })),
    /** Clé de champ -> document d'où vient sa valeur, pour ChampsLusContext. */
    sources: Object.fromEntries(reportes.flatMap((p) => Object.keys(p.lu).map((c) => [c, DOCUMENTS[p.emplacement].source]))),
    /** Identité lue alors qu'aucun client n'est choisi : rien ne peut la recevoir. */
    identiteSansClient: presents.find((d) => nomLu(d) && !CLES_CLIENT.some((c) => visibles.includes(c)) && !(autreConducteur && d.emplacement === "permis_recto")),
    /** Ce qui empêche d'enregistrer ; null si rien. */
    blocage: presents.some((d) => d.etat === "lecture")
      ? "Un document est en cours de lecture. Attendez la fin de la lecture, ou retirez-le."
      : alertes.length > 0
        ? "Le nom lu sur un document n’est pas celui du client. Confirmez ce document ou retirez-le avant d’enregistrer."
        : null,
  }
}

type Import = ReturnType<typeof useImportDocuments>

export function ImportDocuments({
  imports,
  clientNom,
  precision,
  onNouveauClient,
}: {
  imports: Import
  // Nom du client existant choisi, pour rappeler de le comparer au document quand le nom n'a pas été lu.
  clientNom: string | null
  // Ce que la branche choisie ne permet pas de reporter.
  precision: string | null
  // null quand un client est déjà choisi ou en cours de saisie.
  onNouveauClient: (() => void) | null
}) {
  const { documents, aTrancher, alertes, identiteSansClient } = imports
  const quelqueChoseDeLu = EMPLACEMENTS.some((e) => documents[e]?.etat === "lu")
  return (
    <FormSection
      title="Importer un document"
      description="Les informations lues remplissent les champs vides, sans remplacer ce qui est déjà saisi. Les fichiers sont joints au dossier à l’enregistrement ; le client ne les voit pas dans son espace."
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {EMPLACEMENTS.map((e) => (
          <Depot key={e} emplacement={e} imports={imports} clientNom={clientNom} />
        ))}
      </div>

      {alertes.map((a) => (
        <div key={a.cle} role="alert" className="space-y-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
          <p>
            Le nom lu sur {DOCUMENTS[a.emplacement].source} est « {a.nom} », alors que le client choisi est « {clientNom} ». Rien n&apos;est repris
            de ce document tant que vous n&apos;avez pas confirmé qu&apos;il est bien à lui.
          </p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => imports.confirmer(a.cle)}>
              C&apos;est bien ce client
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={() => imports.retirer(a.emplacement)}>
              Retirer le document
            </Button>
          </div>
        </div>
      ))}

      {identiteSansClient && onNouveauClient ? (
        <div role="status" className="space-y-2 rounded-lg border border-border p-3 text-sm">
          <p>
            Nom lu : <span className="font-medium">{nomLu(identiteSansClient)}</span>. Cherchez d&apos;abord ce client plus bas. S&apos;il n&apos;existe
            pas encore, ouvrez une nouvelle fiche : elle reprendra les informations lues et ne sera créée qu&apos;à l&apos;enregistrement.
          </p>
          <Button type="button" size="sm" variant="outline" onClick={onNouveauClient}>
            <UserPlus /> Nouveau client avec ces informations
          </Button>
        </div>
      ) : null}

      {quelqueChoseDeLu && precision ? <p role="status" className="text-sm text-muted-foreground">{precision}</p> : null}

      {aTrancher.length > 0 ? (
        <div className="space-y-2">
          <p role="status" className="text-sm font-medium text-foreground">
            Informations lues à confirmer ({aTrancher.length})
          </p>
          <ul className="divide-y divide-border rounded-lg border border-border">
            {aTrancher.map((p) => (
              <LigneATrancher key={p.cle} p={p} imports={imports} />
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Sans réponse, le formulaire reste tel quel.</p>
        </div>
      ) : null}
    </FormSection>
  )
}

function LigneATrancher({ p, imports }: { p: Proposition; imports: Import }) {
  const actuel = texteDe(p.actuel)
  return (
    <li className="flex flex-col gap-2 p-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 space-y-0.5 break-words">
        <p className="font-medium text-foreground">{p.label}</p>
        {actuel ? <p className="text-muted-foreground">Dans le formulaire : {actuel}</p> : null}
        <p>
          Lu sur {DOCUMENTS[p.emplacement].source} : {texteDe(p.lu)}
          {p.sure ? null : <span className="text-amber-700 dark:text-amber-400"> (à vérifier)</span>}
        </p>
      </div>
      <div className="flex shrink-0 gap-2">
        <Button type="button" size="sm" variant="outline" aria-label={`${actuel ? "Garder" : "Ignorer"} : ${p.label}`} onClick={() => imports.garder(p)}>
          {actuel ? "Garder" : "Ignorer"}
        </Button>
        <Button type="button" size="sm" variant="secondary" aria-label={`${actuel ? "Remplacer" : "Utiliser"} : ${p.label}`} onClick={() => imports.remplacer(p)}>
          {actuel ? "Remplacer" : "Utiliser"}
        </Button>
      </div>
    </li>
  )
}

function Depot({ emplacement, imports, clientNom }: { emplacement: Emplacement; imports: Import; clientNom: string | null }) {
  const [survol, setSurvol] = useState(false)
  const { label } = DOCUMENTS[emplacement]
  const d = imports.documents[emplacement]
  const erreur = imports.erreurs[emplacement]
  const nomAbsent = clientNom && d && d.etat !== "lecture" && !nomLu(d) && (emplacement === "permis_recto" || emplacement === "piece_identite")
  return (
    <div className="min-w-0 space-y-1.5">
      <label
        onDragOver={(e) => {
          e.preventDefault()
          setSurvol(true)
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault()
          setSurvol(false)
          const depose = e.dataTransfer.files[0]
          if (depose) void imports.deposer(emplacement, depose)
        }}
        className={cn(
          "flex min-h-20 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-input p-3 text-center text-sm focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/60",
          survol && "bg-muted",
        )}
      >
        <UploadCloud aria-hidden className="size-4 text-muted-foreground" />
        <span className="font-medium text-foreground">{label}</span>
        <span className="text-xs text-muted-foreground">{d ? "Remplacer le fichier" : "Photo ou PDF"}</span>
        <input
          type="file"
          accept={`${ACCEPTES.join(",")},.heic`}
          className="sr-only"
          onChange={(e) => {
            const choisi = e.target.files?.[0]
            if (choisi) void imports.deposer(emplacement, choisi)
            e.target.value = ""
          }}
        />
      </label>
      {d ? (
        <div className="flex items-center justify-between gap-1 text-xs">
          <span className="truncate">{d.fichier.file.name}</span>
          {imports.envoye(d) ? (
            <span className="shrink-0 text-muted-foreground">Envoyé</span>
          ) : (
            <Button type="button" variant="ghost" size="icon-sm" aria-label={`Retirer : ${label}`} onClick={() => imports.retirer(emplacement)}>
              <Trash2 className="size-3.5" />
            </Button>
          )}
        </div>
      ) : null}
      <p role="status" className="text-xs text-muted-foreground">
        {d?.etat === "lecture" ? <Loader2 aria-hidden className="mr-1 inline size-3 animate-spin" /> : null}
        {d ? MESSAGES[d.etat] : null}
        {nomAbsent ? " Le nom n’a pas été lu : vérifiez que ce document est bien celui du client." : null}
      </p>
      {erreur ? <p role="alert" className="text-xs text-destructive">{erreur}</p> : null}
    </div>
  )
}
