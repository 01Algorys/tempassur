"use client"

import { useEffect, useState } from "react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { ACCEPTES, TAILLE_MAX } from "@/components/admin/courrier/conversation-equipe"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import type { DocumentRecord } from "@/lib/admin/crm-types"
import { dateFmt, formatFileSize } from "@/lib/admin/labels"

const envoyable = (d: DocumentRecord) =>
  !["MANQUANT", "REFUSE"].includes(d.statutDocument) && (d.taille ?? 0) <= TAILLE_MAX && ACCEPTES.split(",").some((ext) => d.url.toLowerCase().endsWith(ext))

/** Choix de documents déjà présents sur la fiche du client, à joindre au message. */
export function ChoisirDocuments({
  clientId,
  dejaJoints,
  places,
  onFermer,
  onChoisir,
}: {
  clientId: string
  dejaJoints: string[]
  // Nombre de fichiers que le message peut encore recevoir.
  places: number
  onFermer: () => void
  onChoisir: (documents: DocumentRecord[]) => void
}) {
  const [documents, setDocuments] = useState<DocumentRecord[] | null>(null)
  const [choisis, setChoisis] = useState<string[]>([])
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    fetch(`/api/admin/crm/documents?clientId=${encodeURIComponent(clientId)}`)
      .then((res) => ensureOk(res, "Impossible de charger les documents."))
      .then((res) => res.json())
      .then((data: DocumentRecord[]) => actif && setDocuments(data))
      .catch((err) => actif && setErreur(err instanceof Error ? err.message : "Impossible de charger les documents."))
    return () => {
      actif = false
    }
  }, [clientId])

  const liste = documents?.filter((d) => envoyable(d) && !dejaJoints.includes(d.id)) ?? []

  return (
    <Dialog open onOpenChange={(ouvert) => !ouvert && onFermer()}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Documents du client</DialogTitle>
          <DialogDescription>Cochez les documents à joindre au message. Les fichiers de plus de 15 Mo et les audios ne sont pas proposés.</DialogDescription>
        </DialogHeader>
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
        {!documents && !erreur ? <p className="text-sm text-muted-foreground">Chargement...</p> : null}
        {documents && liste.length === 0 ? <p className="text-sm text-muted-foreground">Aucun document à joindre sur cette fiche.</p> : null}
        <ul className="space-y-1">
          {liste.map((d) => {
            const coche = choisis.includes(d.id)
            return (
              <li key={d.id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 text-sm hover:bg-muted">
                  <Checkbox
                    className="mt-0.5"
                    checked={coche}
                    disabled={!coche && choisis.length >= places}
                    onCheckedChange={() => setChoisis((l) => (coche ? l.filter((x) => x !== d.id) : [...l, d.id]))}
                  />
                  <span className="min-w-0">
                    <span className="block break-words text-foreground">{d.nomAffiche ?? d.nom}</span>
                    <span className="block text-xs text-muted-foreground">
                      {[d.contrat?.numero ?? d.devis?.numero, dateFmt(d.createdAt), formatFileSize(d.taille)].filter(Boolean).join(" · ")}
                    </span>
                  </span>
                </label>
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onFermer}>Annuler</Button>
          <Button disabled={choisis.length === 0} onClick={() => onChoisir(liste.filter((d) => choisis.includes(d.id)))}>
            {choisis.length > 1 ? `Joindre ${choisis.length} documents` : "Joindre le document"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
