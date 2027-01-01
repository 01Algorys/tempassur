"use client"

import { useEffect, useState } from "react"
import { Check, RotateCcw, Sparkles } from "lucide-react"

import { ConfirmDialog } from "@/components/admin/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { dateTimeFmt } from "@/lib/admin/labels"
import type { Agir, EtatDisponible } from "./types"
import { useAction } from "./use-action"

const MIN = 40
const MAX = 2000
type Proposition = "motivation-auto" | "motivation-ia"

/** « Pourquoi ce conseil » : texte proposé, modifiable, puis validé par une personne. */
export function Motivation({
  etat,
  agir,
  saisie,
  onSaisie,
}: {
  etat: EtatDisponible
  agir: Agir
  // Texte en cours de saisie ; null : celui du CRM.
  saisie: string | null
  onSaisie: (texte: string | null) => void
}) {
  const { motivation: m, empreinte } = etat
  const [relu, setRelu] = useState(false)
  const [avis, setAvis] = useState<string | null>(null)
  const [aRemplacer, setARemplacer] = useState<Proposition | null>(null)
  const { occupe, erreur, lancer } = useAction()

  const texte = saisie ?? m.texte
  const modifie = texte !== m.texte
  const valide = m.valide && !modifie
  const longueur = texte.trim().length

  // La relecture vaut pour un texte et un dossier précis.
  useEffect(() => setRelu(false), [texte, empreinte])

  async function proposer(action: Proposition) {
    setAvis(null)
    const { avis: retour } = await agir({ action })
    onSaisie(null)
    setAvis(retour ?? (action === "motivation-ia" ? "Texte rédigé par l'IA. Relisez-le et corrigez-le si besoin avant de le valider." : null))
  }
  // Un texte écrit par l'équipe n'est pas remplacé sans prévenir.
  const demander = (action: Proposition) => (modifie || m.source === "MODIFIEE" ? setARemplacer(action) : void lancer(() => proposer(action)))

  const valider = () =>
    lancer(async () => {
      await agir({ action: "motivation-valider", texte, empreinte })
      onSaisie(null)
      setAvis(null)
    })

  return (
    <div className="space-y-3">
      {m.aRevoir ? (
        <p role="status" className="text-sm text-amber-700 dark:text-amber-400">Le dossier a changé depuis l&apos;écriture de ce texte. Relisez-le avant de le valider à nouveau.</p>
      ) : null}
      <div className="space-y-1.5">
        <Label htmlFor="conseil-motivation">Pourquoi ce conseil</Label>
        <Textarea id="conseil-motivation" rows={5} maxLength={MAX} value={texte} disabled={occupe} onChange={(e) => onSaisie(e.target.value)} aria-describedby="conseil-motivation-aide" />
        <p id="conseil-motivation-aide" className="text-xs text-muted-foreground">
          Ce texte apparaît dans le document du client. {longueur} caractères sur {MAX}, {MIN} au minimum.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {etat.mistral ? (
          <Button type="button" variant="outline" size="sm" disabled={occupe} onClick={() => demander("motivation-ia")}>
            <Sparkles /> Rédiger avec l&apos;IA
          </Button>
        ) : null}
        {modifie || m.source !== "AUTOMATIQUE" ? (
          <Button type="button" variant="ghost" size="sm" disabled={occupe} onClick={() => demander("motivation-auto")}>
            <RotateCcw /> Reprendre le texte automatique
          </Button>
        ) : null}
      </div>
      {occupe ? <p role="status" className="text-sm text-muted-foreground">Un instant...</p> : null}
      {avis ? <p role="status" className="text-sm text-amber-700 dark:text-amber-400">{avis}</p> : null}
      {valide ? (
        <p role="status" className="flex items-start gap-1.5 text-sm text-emerald-700 dark:text-emerald-400">
          <Check className="mt-0.5 size-4 shrink-0" />
          <span>Validé par {m.valideePar ?? "l'équipe"} le {dateTimeFmt(m.valideeLe)}.</span>
        </p>
      ) : (
        <div className="flex flex-wrap items-center gap-3">
          <Label className="leading-snug font-normal">
            <Checkbox checked={relu} disabled={occupe || longueur < MIN} onCheckedChange={(v) => setRelu(v === true)} />
            J&apos;ai relu ce texte et je le valide
          </Label>
          <Button size="sm" disabled={occupe || !relu} onClick={valider}>Valider ce texte</Button>
        </div>
      )}
      {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      <ConfirmDialog
        open={aRemplacer !== null}
        onOpenChange={(o) => !o && setARemplacer(null)}
        title="Remplacer votre texte"
        description="Le texte que vous avez écrit sera remplacé par la nouvelle proposition."
        confirmLabel="Remplacer"
        onConfirm={() => (aRemplacer ? proposer(aRemplacer) : undefined)}
      />
    </div>
  )
}
