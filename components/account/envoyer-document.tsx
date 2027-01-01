"use client"

import { useRef, useState } from "react"
import { Paperclip, Upload } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { useRouter } from "@/i18n/navigation"
import type { DossierClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

// Mêmes limites que le CRM, qui les revérifie.
const TAILLE_MAX = 15 * 1024 * 1024
const TAILLE_MAX_ENVOI = 50 * 1024 * 1024
export const FICHIERS_MAX = 10
export const ACCEPTES = ".pdf,.jpg,.jpeg,.png,.heic,.doc,.docx,.xls,.xlsx"

export type ErreurEnvoi = "failed" | "tooManyFiles" | "tooMany" | "tooBig" | "badFile" | "session"

export const erreurDepuis = (statut: number): ErreurEnvoi =>
  statut === 401 ? "session" : statut === 429 ? "tooMany" : statut === 413 ? "tooBig" : statut === 422 ? "badFile" : "failed"

export async function poster(chemin: "messages" | "depot", corps: unknown) {
  return fetch(`/api/espace-client/${chemin}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(corps),
  })
}

// XMLHttpRequest et non fetch : lui seul indique l'avancement d'un envoi.
function televerser(url: string, token: string, fichiers: File[], contenu: string, avancer: (part: number) => void) {
  return new Promise<number>((resolve) => {
    const xhr = new XMLHttpRequest()
    xhr.open("POST", url)
    xhr.setRequestHeader("Authorization", `Bearer ${token}`)
    xhr.upload.onprogress = (e) => e.lengthComputable && avancer(e.loaded / e.total)
    xhr.onload = () => resolve(xhr.status)
    xhr.onerror = xhr.onabort = () => resolve(0)
    const formulaire = new FormData()
    for (const fichier of fichiers) formulaire.append("file", fichier)
    if (contenu) formulaire.append("contenu", contenu)
    xhr.send(formulaire)
  })
}

/** Envoie des fichiers, avec ou sans texte, en un seul message. Renvoie l'erreur à afficher, ou null. */
export async function envoyerFichiers(
  dossier: Pick<DossierClient, "id" | "genre">,
  { fichiers, contenu = "", demandeId = null }: { fichiers: File[]; contenu?: string; demandeId?: string | null },
  avancer: (part: number) => void
): Promise<ErreurEnvoi | null> {
  if (fichiers.length > FICHIERS_MAX) return "tooManyFiles"
  if (fichiers.some((f) => f.size > TAILLE_MAX) || fichiers.reduce((t, f) => t + f.size, 0) > TAILLE_MAX_ENVOI) return "tooBig"
  try {
    const depot = await poster("depot", { genre: dossier.genre, id: dossier.id, demandeId })
    if (!depot.ok) return depot.status === 422 ? "failed" : erreurDepuis(depot.status)
    const { token, url } = (await depot.json()) as { token: string; url: string }
    const statut = await televerser(url, token, fichiers, contenu, avancer)
    return statut >= 200 && statut < 300 ? null : erreurDepuis(statut)
  } catch {
    return "failed"
  }
}

/** Avancement d'un envoi, de 0 à 1. */
export function Avancement({ part, className }: { part: number; className?: string }) {
  const t = useTranslations("pages.monCompte.conversation")
  const pourcentage = Math.round(part * 100)
  return (
    <div className={cn("flex flex-col justify-center gap-2", className)}>
      <p className="flex justify-between gap-3 text-sm font-medium text-navy">
        <span>{t("uploading")}</span>
        <span className="tabular-nums" dir="ltr">{pourcentage} %</span>
      </p>
      <span role="progressbar" aria-label={t("uploading")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pourcentage} className="h-1.5 overflow-hidden rounded-full bg-primary/15">
        <span className="block h-full origin-left rounded-full bg-primary transition-transform duration-300 rtl:origin-right" style={{ transform: `scaleX(${part})` }} />
      </span>
    </div>
  )
}

/** Bouton d'envoi d'un document demandé (un ou plusieurs fichiers, par exemple recto et verso). */
export function EnvoyerDocument({
  dossier,
  demandeId = null,
  libelle,
  nomDocument,
  principal = false,
  onEnvoye,
}: {
  dossier: Pick<DossierClient, "id" | "genre">
  demandeId?: string | null
  libelle: string
  nomDocument?: string
  principal?: boolean
  onEnvoye?: () => void
}) {
  const t = useTranslations("pages.monCompte.conversation")
  const router = useRouter()
  const champ = useRef<HTMLInputElement>(null)
  // Part envoyée, de 0 à 1 ; null : aucun envoi en cours.
  const [part, setPart] = useState<number | null>(null)
  const [erreur, setErreur] = useState<ErreurEnvoi | null>(null)

  return (
    <div className={cn("flex flex-col items-start gap-2", principal && "w-full sm:w-auto")}>
      <input
        ref={champ}
        type="file"
        multiple
        accept={ACCEPTES}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={async (e) => {
          const fichiers = [...(e.target.files ?? [])]
          e.target.value = ""
          if (fichiers.length === 0) return
          setPart(0)
          setErreur(null)
          const echec = await envoyerFichiers(dossier, { fichiers, demandeId }, setPart)
          setPart(null)
          setErreur(echec)
          if (echec) return
          onEnvoye?.()
          router.refresh()
        }}
      />
      {part === null ? (
        <Button
          type="button"
          variant={principal ? "default" : "outline"}
          className={cn("h-10", principal && "h-11 w-full px-5 font-semibold sm:w-auto")}
          aria-label={nomDocument ? `${libelle} : ${nomDocument}` : undefined}
          onClick={() => champ.current?.click()}
        >
          {principal ? <Upload className="size-4" /> : <Paperclip className="size-4" />}
          {libelle}
        </Button>
      ) : (
        <Avancement part={part} className={principal ? "h-11 w-full sm:w-52" : "h-10 w-44"} />
      )}
      {erreur ? (
        // Largeur calée sur le bouton : un message long passe à la ligne sans pousser ce qui est à côté.
        <p role="alert" className="espace-monte w-0 min-w-full text-sm font-medium text-destructive">
          {t(`errors.${erreur}`)}
        </p>
      ) : null}
    </div>
  )
}
