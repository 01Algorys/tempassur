"use client"

import { SelectGroup, SelectItem, SelectLabel } from "@/components/ui/select"
import { sourceOptionGroups } from "@/lib/admin/sites"
import { useSources } from "@/lib/admin/use-sources"

/**
 * Options « Source » d'une liste déroulante, rangées par groupe (Sites, Hors site).
 * `keep` : valeurs à garder sélectionnables même si elles ne sont plus dans la liste active
 * (source désactivée, ancien code déjà enregistré).
 */
export function SourceSelectItems({ keep = [] }: { keep?: (string | null | undefined)[] }) {
  const sources = useSources()
  return (
    <>
      {sourceOptionGroups(sources, keep).map((group) => (
        <SelectGroup key={group.label}>
          <SelectLabel>{group.label}</SelectLabel>
          {group.options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectGroup>
      ))}
    </>
  )
}
