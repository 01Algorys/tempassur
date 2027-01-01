import { Plus, X } from "lucide-react"

import { Champ } from "@/components/admin/champ"
import { FormSection } from "@/components/admin/form-page"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { ecrire, GROUPES, lire, type DefChamp } from "./champs"
import type { Contenu, Couche } from "./types"

/** Un texte du modèle. Vide, un champ facultatif est enregistré comme absent. */
export function ChampTexte<C extends Contenu>({ def, contenu, onChange }: { def: DefChamp; contenu: C; onChange: (c: C) => void }) {
  const actuel = lire(contenu, def.chemin)
  const valeur = typeof actuel === "string" ? actuel : ""
  const saisir = (v: string) => onChange(ecrire(contenu, def.chemin, v === "" && def.facultatif && def.chemin !== "entreprisePlus33" ? null : v))
  return (
    <Champ label={def.label} aide={def.aide}>
      {(id) =>
        def.lignes ? (
          <Textarea id={id} rows={def.lignes} maxLength={def.max} value={valeur} onChange={(e) => saisir(e.target.value)} />
        ) : (
          <Input id={id} maxLength={def.max} value={valeur} onChange={(e) => saisir(e.target.value)} />
        )
      }
    </Champ>
  )
}

/** Tous les champs de texte d'une couche, par groupe. */
export function ChampsTexte<C extends Contenu>({ couche, contenu, onChange }: { couche: Couche; contenu: C; onChange: (c: C) => void }) {
  return GROUPES[couche].map((g) => (
    <FormSection key={g.titre} title={g.titre} description={g.aide}>
      {g.champs.map((def) => <ChampTexte key={def.chemin} def={def} contenu={contenu} onChange={onChange} />)}
    </FormSection>
  ))
}

/** Liste de phrases, une zone de saisie par phrase. */
export function ListePhrases({ nom, valeurs, max, onChange }: { nom: string; valeurs: string[]; max: number; onChange: (v: string[]) => void }) {
  return (
    <div className="space-y-2">
      {valeurs.map((v, i) => (
        <div key={i} className="flex items-start gap-2">
          <Textarea aria-label={`${nom} ${i + 1}`} rows={2} maxLength={max} value={v} onChange={(e) => onChange(valeurs.map((x, j) => (j === i ? e.target.value : x)))} />
          <Button type="button" variant="ghost" size="icon-sm" aria-label={`Retirer : ${nom.toLowerCase()} ${i + 1}`} onClick={() => onChange(valeurs.filter((_, j) => j !== i))}>
            <X />
          </Button>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange([...valeurs, ""])}><Plus /> Ajouter</Button>
    </div>
  )
}

/** Nombre entier ; null quand le champ est vide. */
export function ChampNombre({ label, aide, value, onChange }: { label: string; aide?: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <Champ label={label} aide={aide}>
      {(id) => <Input id={id} type="number" min={0} step={1} value={value ?? ""} onChange={(e) => onChange(e.target.value === "" ? null : Number(e.target.value))} />}
    </Champ>
  )
}

const AUCUN = "__aucun"

export function ChampChoix({
  label,
  value,
  options,
  vide,
  onChange,
}: {
  label: string
  value: string | null
  options: { value: string; label: string }[]
  // Libellé du choix vide ; absent : un choix est obligatoire.
  vide?: string
  onChange: (v: string | null) => void
}) {
  return (
    <Champ label={label}>
      {(id) => (
        <Select value={value || (vide ? AUCUN : "")} onValueChange={(v) => onChange(v === AUCUN ? null : v)}>
          <SelectTrigger id={id} className="w-full min-w-0"><SelectValue placeholder="À choisir" /></SelectTrigger>
          <SelectContent>
            {vide ? <SelectItem value={AUCUN}>{vide}</SelectItem> : null}
            {options.map((o) => (
              <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Champ>
  )
}
