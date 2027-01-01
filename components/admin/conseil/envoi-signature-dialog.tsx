"use client"

import { useState } from "react"
import { PenLine } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ChoixAdresse, adresseInitiale } from "./choix-adresse"
import type { EtatDisponible, Version } from "./types"
import { useAction } from "./use-action"

/** Envoi du devoir de conseil et de ses pièces jointes en signature électronique. */
export function EnvoiSignatureDialog({
  etat,
  version,
  onFermer,
  onEnvoye,
  onEchec,
}: {
  etat: EtatDisponible
  version: Version
  onFermer: () => void
  onEnvoye: (info: string) => void
  onEchec: () => void
}) {
  const [adresse, setAdresse] = useState(adresseInitiale(etat.envoi))
  const { occupe, erreur, lancer } = useAction()

  const envoyer = () =>
    lancer(async () => {
      try {
        const res = await fetch(`/api/admin/crm/signatures/conseil/${version.id}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adresseExpedition: adresse }),
        })
        await ensureOk(res, "L'envoi n'a pas abouti. Réessayez.")
        const retour: { emailEnvoye: boolean; message: string | null } = await res.json()
        onEnvoye(
          retour.emailEnvoye
            ? "Envoyé pour signature. Le lien est parti par email ; le suivi se fait dans « Signatures électroniques »."
            : (retour.message ?? "La demande est créée, mais l'email n'est pas parti. Relancez le client dans « Signatures électroniques »."),
        )
        onFermer()
      } catch (err) {
        onEchec()
        throw err
      }
    })

  return (
    <Dialog open onOpenChange={(o) => !o && !occupe && onFermer()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-foreground">Envoyer pour signature</DialogTitle>
          <DialogDescription>Le client reçoit un lien par email pour lire les documents et signer en ligne.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
          <p className="text-sm break-words">Signataire : <span className="font-medium">{etat.envoi.destinataires[0]}</span></p>
          <ChoixAdresse label="Envoyer depuis" adresses={etat.envoi.adresses} value={adresse} onChange={setAdresse} />
          <div className="space-y-1.5 text-sm">
            <p className="font-medium">Documents envoyés</p>
            <ul className="list-disc space-y-0.5 pl-5">
              <li>Devis et devoir de conseil, version {version.version}, à signer</li>
              {version.annexes.map((a) => <li key={a.cle}>{a.titre}</li>)}
            </ul>
          </div>
          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={occupe} onClick={onFermer}>Annuler</Button>
            <Button disabled={occupe || !adresse} onClick={envoyer}>
              <PenLine /> {occupe ? "Envoi..." : "Envoyer pour signature"}
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
