"use client"

import { ChevronDown } from "lucide-react"

import { Checkbox } from "@/components/ui/checkbox"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { brancheLabel, isAutre } from "@/lib/admin/branches"
import type { Reference } from "@/lib/admin/crm-types"

// Sélection de plusieurs produits. Ceux de la branche choisie remontent en tête ; les autres restent
// accessibles en dessous. L'ordre de sélection est conservé (le premier est le produit principal).
export function ProduitsPicker({
  value,
  onChange,
  options,
  branche,
}: {
  value: string[]
  onChange: (ids: string[]) => void
  options: Reference[]
  branche: string
}) {
  // « Autre » reste toujours en fin de liste.
  const autreLast = (list: Reference[]) => [...list.filter((o) => !isAutre(o)), ...list.filter(isAutre)]
  const deLaBranche = branche ? options.filter((o) => o.branche === branche) : []
  const autres = autreLast(options.filter((o) => !deLaBranche.includes(o)))
  const selected = value.map((id) => options.find((o) => o.id === id)).filter((o): o is Reference => !!o)
  // Produit enregistré sur le dossier mais retiré de la liste active : il reste visible et décochable.
  const inconnus = value.filter((id) => !options.some((o) => o.id === id))

  const toggle = (id: string, checked: boolean) => onChange(checked ? [...value.filter((v) => v !== id), id] : value.filter((v) => v !== id))

  const row = (o: Reference) => (
    <label key={o.id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
      <Checkbox checked={value.includes(o.id)} onCheckedChange={(c) => toggle(o.id, c === true)} />
      <span className="text-foreground">{o.nom}</span>
    </label>
  )
  const heading = (text: string) => <p className="px-2 pt-2 pb-1 text-xs font-medium text-muted-foreground">{text}</p>

  const summary =
    selected.length === 0 && inconnus.length === 0
      ? "Aucun"
      : [...selected.map((o) => o.nom), ...(inconnus.length ? [`${inconnus.length} produit(s) retiré(s) de la liste`] : [])].join(", ")

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex min-h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-3 py-1.5 text-left text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <span className={selected.length || inconnus.length ? "text-foreground" : "text-muted-foreground"}>{summary}</span>
          <ChevronDown className="size-4 shrink-0 opacity-50" />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="max-h-80 w-(--radix-popover-trigger-width) min-w-64 overflow-y-auto p-1.5">
        {options.length === 0 ? <p className="px-2 py-2 text-sm text-muted-foreground">Aucun produit dans la liste.</p> : null}
        {deLaBranche.length > 0 ? (
          <>
            {heading(`Produits de la branche ${brancheLabel(branche)}`)}
            {deLaBranche.map(row)}
            {autres.length > 0 ? heading("Autres produits") : null}
          </>
        ) : null}
        {autres.map(row)}
        {inconnus.length > 0 ? (
          <>
            {heading("Retirés de la liste")}
            {inconnus.map((id) => (
              <label key={id} className="flex cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-sm hover:bg-muted">
                <Checkbox checked onCheckedChange={(c) => toggle(id, c === true)} />
                <span className="text-muted-foreground">Produit retiré de la liste</span>
              </label>
            ))}
          </>
        ) : null}
      </PopoverContent>
    </Popover>
  )
}
