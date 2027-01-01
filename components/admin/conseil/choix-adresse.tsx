import { Champ } from "@/components/admin/champ"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import type { EtatDisponible } from "./types"

/** Adresse proposée au départ : celle du site du client si elle est configurée. */
export const adresseInitiale = ({ adresses, adresseProposee }: EtatDisponible["envoi"]) => (adresses.includes(adresseProposee) ? adresseProposee : (adresses[0] ?? ""))

export function ChoixAdresse({ label, adresses, value, onChange }: { label: string; adresses: string[]; value: string; onChange: (adresse: string) => void }) {
  return (
    <Champ label={label}>
      {(id) => (
        <Select value={value} onValueChange={onChange}>
          <SelectTrigger id={id} className="w-full min-w-0"><SelectValue /></SelectTrigger>
          <SelectContent>
            {adresses.map((a) => (
              <SelectItem key={a} value={a}>{a}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Champ>
  )
}
