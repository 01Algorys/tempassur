"use client"

import { useState } from "react"
import { MessageCircle, Send } from "lucide-react"

import { Champ } from "@/components/admin/champ"
import { normaliserTelephone } from "@/components/admin/telephonie/numero"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import { ChoixAdresse, adresseInitiale } from "./choix-adresse"
import type { Agir, Envoi, EtatDisponible, Version } from "./types"
import { useAction } from "./use-action"

const MESSAGE_MAX = 2000

/** Envoi du devis au client, sans signature : email, espace client ou WhatsApp. */
export function EnvoiDevisDialog({
  etat,
  version,
  agir,
  onFermer,
  onEnvoye,
}: {
  etat: EtatDisponible
  version: Version
  agir: Agir
  onFermer: () => void
  onEnvoye: (info: string) => void
}) {
  const { adresses, destinataires, espace, whatsapp } = etat.envoi
  const numero = normaliserTelephone(whatsapp.telephone)?.slice(1)
  // Raison pour laquelle un canal n'est pas possible, ou null.
  const indisponible: Record<Envoi["canal"], string | null> = {
    EMAIL: adresses.length === 0 ? "Aucune adresse d'envoi n'est configurée sur le serveur." : destinataires.length === 0 ? "La fiche du client n'a pas d'adresse email." : null,
    ESPACE: espace.possible ? null : (espace.raison ?? "L'espace client n'est pas disponible pour ce dossier."),
    WHATSAPP: whatsapp.texte === null ? (whatsapp.raison ?? "WhatsApp n'est pas disponible pour ce dossier.") : numero ? null : "La fiche du client n'a pas de numéro de téléphone utilisable.",
  }
  const canaux: { canal: Envoi["canal"]; nom: string; aide: string }[] = [
    { canal: "EMAIL", nom: "Email", aide: "Le devis et ses documents partent en pièces jointes." },
    { canal: "ESPACE", nom: "Espace client", aide: "Le devis et ses documents s'affichent dans l'espace du client. Il n'est pas prévenu automatiquement." },
    { canal: "WHATSAPP", nom: "WhatsApp", aide: "Un message sans fichier, pour dire au client où trouver son devis." },
  ]

  const [canal, setCanal] = useState<Envoi["canal"] | "">(canaux.find((c) => !indisponible[c.canal])?.canal ?? "")
  const [adresse, setAdresse] = useState(adresseInitiale(etat.envoi))
  const [destinataire, setDestinataire] = useState(destinataires[0] ?? "")
  const [message, setMessage] = useState("")
  const { occupe, erreur, lancer } = useAction()

  const envoyer = (info: string, details: Record<string, unknown> = {}) =>
    lancer(async () => {
      const { envoi } = await agir({ action: "envoyer", canal, ...details })
      if (envoi?.statut === "ECHEC") throw new Error(`L'email n'est pas parti. ${envoi.erreur ?? "Réessayez dans quelques minutes."}`)
      onEnvoye(info)
      onFermer()
    })

  return (
    <Dialog open onOpenChange={(o) => !o && !occupe && onFermer()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="text-foreground">Envoyer le devis au client</DialogTitle>
          <DialogDescription>Version {version.version}, sans demande de signature.</DialogDescription>
        </DialogHeader>
        <div className="min-w-0 space-y-4">
          <RadioGroup aria-label="Moyen d'envoi" className="flex-col items-stretch gap-2" value={canal} disabled={occupe} onValueChange={(v) => setCanal(v as Envoi["canal"])}>
            {canaux.map((c) => (
              <Label key={c.canal} className="items-start rounded-lg border border-border p-3 leading-snug font-normal">
                <RadioGroupItem value={c.canal} disabled={!!indisponible[c.canal]} />
                <span>
                  <span className="block font-medium">{c.nom}</span>
                  <span className="text-xs text-muted-foreground">{indisponible[c.canal] ?? c.aide}</span>
                </span>
              </Label>
            ))}
          </RadioGroup>

          {canal === "EMAIL" ? (
            <>
              {destinataires.length > 1 ? (
                <ChoixAdresse label="Destinataire" adresses={destinataires} value={destinataire} onChange={setDestinataire} />
              ) : (
                <p className="text-sm break-words">Destinataire : <span className="font-medium">{destinataire}</span></p>
              )}
              <ChoixAdresse label="Envoyer depuis" adresses={adresses} value={adresse} onChange={setAdresse} />
              <Champ label="Message (facultatif)" aide="Ajouté au texte habituel de l'email.">
                {(id) => <Textarea id={id} rows={3} maxLength={MESSAGE_MAX} value={message} disabled={occupe} onChange={(e) => setMessage(e.target.value)} />}
              </Champ>
            </>
          ) : null}
          {canal === "WHATSAPP" ? <p className="rounded-lg bg-muted px-3 py-2 text-sm break-words whitespace-pre-line">{whatsapp.texte}</p> : null}

          {canal === "EMAIL" || canal === "ESPACE" ? (
            <div className="space-y-1.5 text-sm">
              <p className="font-medium">Documents envoyés</p>
              <ul className="list-disc space-y-0.5 pl-5">
                <li>Devis et devoir de conseil, version {version.version}</li>
                {version.annexes.map((a) => <li key={a.cle}>{a.titre}</li>)}
              </ul>
              {etat.annexesManquantes.length > 0 ? (
                <p className="text-amber-700 dark:text-amber-400">Ne seront pas joints, car absents des paramètres : {etat.annexesManquantes.map((a) => a.titre).join(", ")}.</p>
              ) : null}
            </div>
          ) : null}

          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={occupe} onClick={onFermer}>Annuler</Button>
            {canal === "WHATSAPP" ? (
              // Un vrai lien : ouvert après l'enregistrement, WhatsApp serait bloqué par le navigateur.
              <Button asChild>
                <a
                  href={`https://wa.me/${numero}?text=${encodeURIComponent(whatsapp.texte ?? "")}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => void envoyer("WhatsApp est ouvert avec le message. Il part quand vous l'envoyez.")}
                >
                  <MessageCircle /> Ouvrir WhatsApp
                </a>
              </Button>
            ) : canal === "ESPACE" ? (
              <Button disabled={occupe} onClick={() => envoyer("Devis partagé dans l'espace client.")}>
                <Send /> {occupe ? "Partage..." : "Partager"}
              </Button>
            ) : (
              <Button
                disabled={occupe || !canal}
                onClick={() => envoyer(`Devis envoyé à ${destinataire}.`, { adresseExpedition: adresse, destinataire, message: message.trim() || undefined })}
              >
                <Send /> {occupe ? "Envoi..." : "Envoyer l'email"}
              </Button>
            )}
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}
