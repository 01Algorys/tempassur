import { CloudAlert, CloudCheck, CloudUpload } from "lucide-react"

import { dateTimeFmt } from "@/lib/admin/labels"
import type { DocumentRecord } from "@/lib/admin/crm-types"

type Backup = Pick<DocumentRecord, "sauvegardeStatut" | "sauvegardeChemin" | "sauvegardeLe" | "sauvegardeErreur">

// État de la copie Google Cloud d'un document, sous forme d'une petite pastille.
export function CloudBackupBadge({ doc }: { doc: Backup }) {
  if (doc.sauvegardeStatut === "SAUVEGARDE") {
    return (
      <span
        title={`Sauvegardé dans Google Cloud le ${doc.sauvegardeLe ? dateTimeFmt(doc.sauvegardeLe) : ""}\n${doc.sauvegardeChemin ?? ""}`}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
      >
        <CloudCheck className="size-3" /> Sauvegardé
      </span>
    )
  }
  if (doc.sauvegardeStatut === "ECHEC") {
    return (
      <span
        title={`La sauvegarde a échoué, elle sera retentée automatiquement.\n${doc.sauvegardeErreur ?? ""}`}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-medium text-destructive"
      >
        <CloudAlert className="size-3" /> Échec
      </span>
    )
  }
  if (doc.sauvegardeStatut === "FICHIER_ABSENT") {
    return (
      <span
        title={doc.sauvegardeErreur ?? "Fichier introuvable sur le serveur."}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"
      >
        <CloudAlert className="size-3" /> Fichier absent
      </span>
    )
  }
  return (
    <span
      title="Pas encore envoyé dans Google Cloud : la sauvegarde se fait automatiquement."
      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400"
    >
      <CloudUpload className="size-3" /> En attente
    </span>
  )
}

// Ligne de synthèse en tête de la carte des documents : combien de pièces sont sauvegardées.
export function CloudBackupSummary({ documents }: { documents: Backup[] }) {
  if (documents.length === 0) return null
  const saved = documents.filter((d) => d.sauvegardeStatut === "SAUVEGARDE").length
  const failed = documents.filter((d) => d.sauvegardeStatut === "ECHEC").length
  const all = saved === documents.length
  return (
    <p
      className={`mb-3 flex items-center gap-1.5 text-xs ${
        all ? "text-emerald-700 dark:text-emerald-400" : failed > 0 ? "text-destructive" : "text-muted-foreground"
      }`}
    >
      {all ? <CloudCheck className="size-3.5" /> : <CloudUpload className="size-3.5" />}
      {all
        ? documents.length === 1
          ? "Ce document est sauvegardé dans Google Cloud."
          : `Les ${documents.length} documents sont sauvegardés dans Google Cloud.`
        : `${saved} sur ${documents.length} sauvegardés dans Google Cloud${failed > 0 ? ` · ${failed} en échec, nouvelle tentative automatique` : " · les autres suivent automatiquement"}.`}
    </p>
  )
}
