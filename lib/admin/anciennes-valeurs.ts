import { CATEGORIES, formatDetailValue, type FieldDef } from "@/lib/admin/categories"
import type { ClientRecord } from "@/lib/admin/crm-types"
import { dateInputValue } from "@/lib/admin/date-input"
import { codePays, texteSimple } from "@/lib/admin/pays"

// Champs qui existaient deux fois (fiche client et détails du dossier). La fiche client fait foi ; la
// valeur des détails n'est montrée que si elle dit autre chose.

export const CHAMPS_ANCIENS: FieldDef[] = CATEGORIES.TEMPASSUR.fields.filter((f) => f.ancien)

// Même règle que wane-conseil-api, lib/reprise-champs.ts.
function comparable(field: FieldDef, valeur: string): string {
  if (field.type === "date") return dateInputValue(valeur) || valeur
  if (field.type === "pays") return codePays(valeur) ?? texteSimple(valeur)
  if (field.type === "select") {
    return texteSimple(field.options?.find((o) => o.label === valeur)?.value ?? valeur).replace(/^la /, "")
  }
  return valeur.replace(/\s/g, "").toUpperCase()
}

/** Ancienne valeur à montrer, mise en forme ; vide si elle est absente ou identique à celle de la fiche. */
export function ancienneValeur(
  field: FieldDef,
  details: Record<string, unknown> | null,
  client: ClientRecord | null | undefined,
): string {
  const valeur = details?.[field.key]
  if (valeur === undefined || valeur === null || valeur === "" || valeur === false) return ""
  const gardee = field.ancien?.client ? client?.[field.ancien.client] : null
  if (gardee && comparable(field, String(gardee)) === comparable(field, String(valeur))) return ""
  return formatDetailValue(field, valeur)
}
