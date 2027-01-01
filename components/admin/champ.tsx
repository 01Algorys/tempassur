import { useId } from "react"

import { BadgeLu } from "@/components/admin/import-documents-badge"
import { Label } from "@/components/ui/label"

/** Champ de formulaire dont le libellé est relié à la saisie. `requis` : nécessaire pour envoyer le devoir de conseil. */
export function Champ({
  label,
  requis,
  full,
  aide,
  lu,
  children,
}: {
  label: string
  requis?: boolean
  full?: boolean
  aide?: React.ReactNode
  // Clé du champ pour un document importé : « Lu sur… » s'affiche quand sa valeur en vient.
  lu?: string
  children: (id: string) => React.ReactNode
}) {
  const id = useId()
  return (
    <div className={full ? "space-y-1.5 sm:col-span-full" : "space-y-1.5"}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Label htmlFor={id}>
          {label}
          {requis ? <span className="text-destructive">*</span> : null}
        </Label>
        <BadgeLu cle={lu} />
      </div>
      {children(id)}
      {aide ? <p className="text-xs text-muted-foreground">{aide}</p> : null}
    </div>
  )
}
