import { useState } from "react"
import { Plus, X } from "lucide-react"

import { Champ } from "@/components/admin/champ"
import { FormGrid, FormSection } from "@/components/admin/form-page"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { BRANCHE_OPTIONS, formulairePourBranche, SOUS_CATEGORIES_PAR_BRANCHE, type Branche } from "@/lib/admin/branches"
import { CATEGORIES } from "@/lib/admin/categories"
import { ChampChoix, ChampNombre, ChampsTexte, ListePhrases } from "./saisies"
import { deCouche, type Modele, type Produit } from "./types"

interface Props {
  contenu: Produit
  onChange: (c: Produit) => void
}

const LISTES = [
  { cle: "motifs", titre: "Motifs de souscription", max: 80 },
  { cle: "usages", titre: "Usages", max: 160 },
  { cle: "vehicules", titre: "Types de véhicule", max: 80 },
] as const

/**
 * Textes du produit, et questions du formulaire des dossiers qu'il reprend. Les motifs, usages et véhicules
 * n'existent que dans le formulaire de l'assurance temporaire : seuls leurs libellés se modifient.
 */
export function FormulaireProduit({ cle, contenu, onChange, modeles }: Props & { cle: string; modeles: Modele[] }) {
  const autres = deCouche<Produit>(modeles, "PRODUIT").filter((p) => p.cle !== cle)
  return (
    <>
      <ChampsTexte couche="PRODUIT" contenu={contenu} onChange={onChange} />
      {contenu.vehicules.length === 0 ? <Besoins contenu={contenu} onChange={onChange} prises={autres.flatMap((p) => p.contenu.branches)} /> : null}
      <FormSection title="Durée">
        <ChampNombre label="Durée maximale en jours" value={contenu.dureeMaxJours as number | null} onChange={(v) => onChange({ ...contenu, dureeMaxJours: v })} />
      </FormSection>
      <FormSection title="Obligations du client">
        <ListePhrases nom="Obligation" valeurs={contenu.obligations} max={500} onChange={(obligations) => onChange({ ...contenu, obligations })} />
      </FormSection>
      {LISTES.filter(({ cle }) => contenu[cle].length > 0).map(({ cle, titre, max }) => (
        <FormSection key={cle} title={titre} description="Libellés affichés dans le document. La liste est celle du formulaire des dossiers.">
          <FormGrid>
            {contenu[cle].map((x, i) => (
              <Champ key={x.code} label={`Libellé ${i + 1}`}>
                {(id) => (
                  <Input id={id} maxLength={max} value={x.libelle} onChange={(e) => onChange({ ...contenu, [cle]: contenu[cle].map((y, j) => (j === i ? { ...y, libelle: e.target.value } : y)) })} />
                )}
              </Champ>
            ))}
          </FormGrid>
        </FormSection>
      ))}
    </>
  )
}

/** Questions du formulaire affiché pour cette branche. */
function questionsDe(branche: Branche | undefined) {
  if (!branche) return []
  const { categorie, sousCategorie } = formulairePourBranche(branche)
  const sousCategories = sousCategorie ? [sousCategorie] : (SOUS_CATEGORIES_PAR_BRANCHE[branche] ?? [])
  return CATEGORIES[categorie].fields.filter((f) => !f.showIf || sousCategories.some((s) => f.showIf?.({}, s)))
}

function Besoins({ contenu, onChange, prises }: Props & { prises: string[] }) {
  const [ajout, setAjout] = useState<string | null>(null)
  const { champs } = contenu
  const questions = questionsDe(contenu.branches[0] as Branche | undefined)
  const changer = (i: number, v: Partial<Produit["champs"][number]>) => onChange({ ...contenu, champs: champs.map((c, j) => (j === i ? { ...c, ...v } : c)) })

  return (
    <FormSection title="Besoins du client" description="Le document reprend ces réponses du dossier, en plus de l'identité du client et de la durée.">
      <ChampChoix
        label="Branche"
        value={contenu.branches[0] ?? null}
        options={BRANCHE_OPTIONS.filter((b) => !prises.includes(b.value))}
        // Chaque branche a son formulaire : les questions de l'ancienne n'y existent pas.
        onChange={(v) => v && onChange({ ...contenu, branches: [v], champs: [] })}
      />
      <Label className="font-normal">
        <Checkbox checked={contenu.permis} onCheckedChange={(v) => onChange({ ...contenu, permis: v === true })} />
        Demander le permis de conduire
      </Label>
      {champs.map((c, i) => (
        <div key={c.cle} className="flex flex-wrap items-end gap-3 rounded-lg border border-border p-3">
          <div className="min-w-0 flex-1 basis-60">
            <Champ label={`Question ${i + 1}`}>{(id) => <Input id={id} maxLength={80} value={c.libelle} onChange={(e) => changer(i, { libelle: e.target.value })} />}</Champ>
          </div>
          <Label className="h-9 font-normal">
            <Checkbox checked={c.obligatoire} onCheckedChange={(v) => changer(i, { obligatoire: v === true })} />
            Obligatoire
          </Label>
          <Button type="button" variant="ghost" size="sm" aria-label={`Retirer : ${c.libelle}`} onClick={() => onChange({ ...contenu, champs: champs.filter((_, j) => j !== i) })}><X /> Retirer</Button>
        </div>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <ChampChoix
            label="Ajouter une question du formulaire"
            value={ajout}
            options={questions.filter((q) => !champs.some((c) => c.cle === q.key)).map((q) => ({ value: q.key, label: q.label }))}
            onChange={setAjout}
          />
        </div>
        <Button
          type="button"
          variant="outline"
          disabled={!ajout}
          onClick={() => {
            onChange({ ...contenu, champs: [...champs, { cle: ajout ?? "", libelle: questions.find((q) => q.key === ajout)?.label ?? "", obligatoire: true }] })
            setAjout(null)
          }}
        >
          <Plus /> Ajouter la question
        </Button>
      </div>
    </FormSection>
  )
}
