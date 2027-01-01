import { Champ } from "@/components/admin/champ"
import { FormSection } from "@/components/admin/form-page"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { lire } from "./champs"
import { ChampsTexte } from "./saisies"
import type { Intervenant } from "./types"

const CITATION = "{{partenaires}}"

/** Coordonnées d'un organisme, avec ce qui manque encore en tête. */
export function FormulaireIntervenant({ initial, contenu, onChange }: { initial: Intervenant; contenu: Intervenant; onChange: (c: Intervenant) => void }) {
  const rempli = (champ: string) => {
    const v = lire(contenu, champ)
    return Array.isArray(v) ? v.some((x) => String(x).trim()) : typeof v === "string" && v.trim() !== ""
  }
  return (
    <>
      {initial.aCompleter.length > 0 ? (
        <section className="space-y-3 rounded-xl border border-destructive/30 bg-destructive/5 p-4 sm:p-5">
          <div>
            <h3 className="text-sm font-semibold">Informations manquantes</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">Tant qu&apos;il en reste une, aucun document avec cet organisme ne peut être établi. Saisissez l&apos;information plus bas, puis cochez-la ici.</p>
          </div>
          {initial.aCompleter.map((a) => {
            const reste = contenu.aCompleter.some((x) => x.champ === a.champ)
            const possible = rempli(a.champ)
            return (
              <Label key={a.champ} className="items-start leading-snug font-normal">
                <Checkbox
                  checked={!reste}
                  disabled={reste && !possible}
                  onCheckedChange={(v) => onChange({ ...contenu, aCompleter: initial.aCompleter.filter((x) => (x.champ === a.champ ? v !== true : contenu.aCompleter.some((y) => y.champ === x.champ))) })}
                />
                <span>
                  {a.description}
                  {possible ? null : <span className="block text-xs text-destructive">À saisir ci-dessous.</span>}
                </span>
              </Label>
            )
          })}
        </section>
      ) : null}
      {initial.aVerifier.length > 0 ? (
        <section className="space-y-3 rounded-xl border border-amber-500/40 bg-amber-500/5 p-4 sm:p-5">
          <div>
            <h3 className="text-sm font-semibold">À vérifier</h3>
            <p className="mt-0.5 text-sm text-muted-foreground">Cochez ce qui a été vérifié : l&apos;alerte disparaîtra des dossiers.</p>
          </div>
          {initial.aVerifier.map((a) => (
            <Label key={a} className="items-start leading-snug font-normal">
              <Checkbox
                checked={!contenu.aVerifier.includes(a)}
                onCheckedChange={(v) => onChange({ ...contenu, aVerifier: initial.aVerifier.filter((x) => (x === a ? v !== true : contenu.aVerifier.includes(x))) })}
              />
              {a}
            </Label>
          ))}
        </section>
      ) : null}
      <ChampsTexte couche="INTERVENANT" contenu={contenu} onChange={onChange} />
      <FormSection title="Partenaires">
        <Champ label="Un partenaire par ligne">
          {(id) => <Textarea id={id} rows={5} value={contenu.partenaires.join("\n")} onChange={(e) => onChange({ ...contenu, partenaires: e.target.value === "" ? [] : e.target.value.split("\n") })} />}
        </Champ>
        {contenu.partenaires.some((p) => p.trim()) && !contenu.statut?.includes(CITATION) ? (
          <div className="space-y-2 text-sm text-amber-700 dark:text-amber-400">
            <p>Cette liste n&apos;apparaît pas encore dans le document : le champ « Statut et partenaires » doit contenir {CITATION}.</p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => onChange({ ...contenu, statut: `${contenu.statut?.trim() ?? ""} Entreprises d'assurance partenaires : ${CITATION}.`.trim() })}
            >
              L&apos;ajouter au statut
            </Button>
          </div>
        ) : null}
      </FormSection>
    </>
  )
}
