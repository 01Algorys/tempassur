import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"

/** Déclare qu'un fichier ajouté est le contrat : le CRM le retient tant que le devoir de conseil n'est pas signé. */
export function CaseContrat({ nom, checked, disabled, onChange }: { nom?: string; checked: boolean; disabled?: boolean; onChange: (coche: boolean) => void }) {
  return (
    <Label className="items-start leading-snug font-normal">
      <Checkbox
        className="bg-background"
        aria-label={nom ? `C'est le contrat : ${nom}` : undefined}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onChange(v === true)}
      />
      <span>
        C&apos;est le contrat
        <span className="block text-xs text-muted-foreground">Le client ne le verra qu&apos;après avoir signé le devis et devoir de conseil, si le dossier en demande un.</span>
      </span>
    </Label>
  )
}
