"use client"

import { Champ } from "@/components/admin/champ"
import { PaysSelect } from "@/components/admin/pays-select"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { CATEGORIES, type Categorie, type FieldDef } from "@/lib/admin/categories"

interface FieldsProps {
  categorie: Categorie
  sousCategorie: string
  details: Record<string, unknown>
  getValue: (field: FieldDef) => unknown
  setValue: (field: FieldDef, value: unknown) => void
}

const champsVisibles = ({ categorie, sousCategorie, details }: FieldsProps) =>
  CATEGORIES[categorie].fields.filter((f) => !f.ancien && (!f.showIf || f.showIf(details, sousCategorie)))

// Champs propres à la catégorie (catalogue lib/admin/categories.ts), groupés
// par section. `getValue`/`setValue` permettent au parent de router certains
// champs vers de vraies colonnes (contrat : marque, modèle, immatriculation).
export function CategoryFields(props: FieldsProps) {
  const fields = champsVisibles(props)
  const sections = [...new Set(fields.map((f) => f.section))]

  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <div key={section} className="space-y-3">
          <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{section}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <SectionFields {...props} section={section} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** Champs d'une seule section du catalogue, à placer dans une grille. */
export function SectionFields({ section, ...props }: FieldsProps & { section: string }) {
  return champsVisibles(props)
    .filter((f) => f.section === section)
    .map((f) => <FieldInput key={f.key} field={f} value={props.getValue(f)} onChange={(v) => props.setValue(f, v)} />)
}

function FieldInput({ field, value, onChange }: { field: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  if (field.type === "boolean") {
    return (
      <label className="flex items-center gap-2 self-end pb-2 text-sm">
        <Checkbox checked={value === true} onCheckedChange={(v) => onChange(v === true)} />
        {field.label}
      </label>
    )
  }

  const str = value === null || value === undefined ? "" : String(value)
  const saisie = (id: string) => {
    if (field.type === "pays") return <PaysSelect id={id} value={str} onChange={onChange} />
    if (field.type === "textarea") return <Textarea id={id} rows={2} value={str} onChange={(e) => onChange(e.target.value)} />
    if (field.type === "select") {
      return (
        <Select value={str || undefined} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
          <SelectTrigger id={id} className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="__none">—</SelectItem>
            {field.options?.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )
    }
    return (
      <Input
        id={id}
        type={field.type}
        value={field.type === "date" ? str.slice(0, 10) : str}
        onChange={(e) => onChange(field.type === "number" ? (e.target.value === "" ? "" : Number(e.target.value)) : e.target.value)}
      />
    )
  }

  return (
    <Champ label={field.label} requis={field.requis} full={field.full || field.type === "textarea"} lu={field.key}>
      {saisie}
    </Champ>
  )
}
