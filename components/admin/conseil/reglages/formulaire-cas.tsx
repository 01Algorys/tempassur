import { useState } from "react"
import { Plus, X } from "lucide-react"

import { Champ } from "@/components/admin/champ"
import { FormGrid, FormSection } from "@/components/admin/form-page"
import { PaysSelect } from "@/components/admin/pays-select"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { ASSUREUR_OPTIONS } from "@/lib/admin/branches"
import { paysLabel } from "@/lib/admin/pays"
import { ChampChoix, ChampNombre, ChampsTexte, ChampTexte, ListePhrases } from "./saisies"
import { deCouche, type AnnexeAttendue, type Cas, type Intervenant, type Modele, type Piece, type Produit, type Regle, type Reglages } from "./types"

interface Props {
  contenu: Cas
  onChange: (c: Cas) => void
}
type Code = Regle["code"]
type RegleDe<C extends Code> = Extract<Regle, { code: C }> | Extract<Regle, { code: "AGE_MINIMUM" | "PERMIS_MINIMUM" }> & { code: C }

const regleDe = <C extends Code>(cas: Cas, code: C) => cas.regles.find((r) => r.code === code) as RegleDe<C> | undefined

/** Remplace la règle de ce code, l'ajoute, ou la retire (null). Les autres ne bougent pas. */
function avecRegle(cas: Cas, code: Code, regle: Regle | null): Cas {
  const actuelle = regleDe(cas, code) as Regle | undefined
  if (!regle) return { ...cas, regles: cas.regles.filter((r) => r !== actuelle) }
  return { ...cas, regles: actuelle ? cas.regles.map((r) => (r === actuelle ? regle : r)) : [...cas.regles, regle] }
}

const POIDS = [
  { value: "moins-3500kg", label: "3,5 t ou moins" },
  { value: "plus-3500kg", label: "Plus de 3,5 t" },
]
const ROLES = [
  { value: "IPID", label: "IPID" },
  { value: "CG", label: "Conditions générales" },
  { value: "LISTE", label: "Liste d'assureurs" },
]
const OPTIONS = [
  { value: "ASSISTANCE", label: "Si l'assistance est demandée" },
  { value: "CONDUCTEUR", label: "Si la garantie conducteur est demandée" },
]

/** Organismes, garanties, conditions et pièces jointes d'un distributeur (et, chez +Simple, d'un assureur). */
export function FormulaireCas({ contenu, onChange, reglages }: Props & { reglages: Reglages }) {
  const { modeles, annexes: pieces } = reglages
  const vehicules = deCouche<Produit>(modeles, "PRODUIT").find((p) => p.cle === contenu.produit)?.contenu.vehicules ?? []
  return (
    <>
      <Dossiers contenu={contenu} onChange={onChange} reglages={reglages} />
      <Organismes contenu={contenu} onChange={onChange} modeles={modeles} />
      <ChampsTexte couche="CAS" contenu={contenu} onChange={onChange} />
      <OptionConducteur contenu={contenu} onChange={onChange} />
      <FormSection title="Déclarations du client" description="Le client déclare remplir ces conditions en signant.">
        <ListePhrases nom="Déclaration" valeurs={contenu.declarations} max={500} onChange={(declarations) => onChange({ ...contenu, declarations })} />
      </FormSection>
      <Conditions contenu={contenu} onChange={onChange} />
      {vehicules.length > 0 ? <ReglesVehicule contenu={contenu} onChange={onChange} vehicules={vehicules} /> : null}
      <Annexes contenu={contenu} onChange={onChange} vehicules={vehicules} pieces={pieces} />
    </>
  )
}

/** Dossiers auxquels ces réglages s'appliquent. */
function Dossiers({ contenu, onChange, reglages }: Props & { reglages: Reglages }) {
  return (
    <FormSection title="Dossiers concernés" description="Le document utilise ces réglages quand le dossier a ce produit et ce distributeur.">
      <FormGrid>
        <ChampChoix
          label="Produit"
          value={contenu.produit}
          options={deCouche<Produit>(reglages.modeles, "PRODUIT").map((p) => ({ value: p.cle, label: `Assurance ${p.contenu.libelle}` }))}
          onChange={(v) => v && onChange({ ...contenu, produit: v })}
        />
        <ChampChoix
          label="Distributeur du dossier"
          value={contenu.distributeur}
          options={reglages.distributeurs.map((d) => ({ value: d.code, label: d.nom }))}
          onChange={(v) => v && onChange({ ...contenu, distributeur: v, assureur: null })}
        />
        {/* +Simple est le seul dont le dossier précise l'assureur. */}
        {contenu.distributeur === "PLUS_SIMPLE" ? (
          <ChampChoix label="Assureur du dossier" value={contenu.assureur} options={ASSUREUR_OPTIONS} vide="Tous" onChange={(assureur) => onChange({ ...contenu, assureur })} />
        ) : null}
      </FormGrid>
    </FormSection>
  )
}

function Organismes({ contenu, onChange, modeles }: Props & { modeles: Modele[] }) {
  const options = deCouche<Intervenant>(modeles, "INTERVENANT").map((i) => ({ value: i.cle, label: i.contenu.nom }))
  const i = contenu.intervenants
  const changer = (v: Partial<Cas["intervenants"]>) => onChange({ ...contenu, intervenants: { ...i, ...v } })
  return (
    <FormSection title="Organismes" description="Ils sont cités dans le document, jamais à choisir sur un dossier.">
      <FormGrid>
        <ChampChoix label="Distributeur" value={i.distributeur} options={options} onChange={(v) => v && changer({ distributeur: v })} />
        <ChampChoix label="Grossiste" value={i.grossiste} options={options} vide="Aucun" onChange={(grossiste) => changer({ grossiste })} />
        <ChampChoix label="Assureur de la garantie principale" value={i.rc} options={options} onChange={(v) => v && changer({ rc: v })} />
        <ChampChoix
          label="Assureur défense pénale et recours"
          value={i.defense}
          options={options}
          vide="Garantie non prévue"
          onChange={(defense) => onChange({ ...contenu, intervenants: { ...i, defense }, defense: defense ? (contenu.defense ?? { nom: "Défense pénale et recours", texte: "" }) : null })}
        />
        <ChampChoix
          label="Assureur assistance"
          value={i.assistance}
          options={options}
          vide="Assistance non prévue"
          // L'option existe seulement avec son assureur.
          onChange={(assistance) => onChange({ ...contenu, intervenants: { ...i, assistance }, assistance: assistance ? (contenu.assistance ?? { nom: "Option assistance", texte: "" }) : null })}
        />
      </FormGrid>
      {contenu.defense ? (
        <>
          <ChampTexte def={{ chemin: "defense.nom", label: "Défense pénale et recours, nom", max: 160 }} contenu={contenu} onChange={onChange} />
          <ChampTexte def={{ chemin: "defense.texte", label: "Défense pénale et recours, description", max: 800, lignes: 4 }} contenu={contenu} onChange={onChange} />
        </>
      ) : null}
      {contenu.assistance ? (
        <>
          <ChampTexte def={{ chemin: "assistance.nom", label: "Option assistance, nom", max: 160 }} contenu={contenu} onChange={onChange} />
          <ChampTexte def={{ chemin: "assistance.texte", label: "Option assistance, description", max: 800, lignes: 4 }} contenu={contenu} onChange={onChange} />
        </>
      ) : null}
    </FormSection>
  )
}

function OptionConducteur({ contenu, onChange }: Props) {
  return (
    <FormSection title="Garantie conducteur">
      <Label className="font-normal">
        <Checkbox checked={contenu.conducteur !== null} onCheckedChange={(v) => onChange({ ...contenu, conducteur: v === true ? { nom: "Option garantie conducteur", texte: "" } : null })} />
        Proposée en option par ce distributeur
      </Label>
      {contenu.conducteur ? (
        <>
          <ChampTexte def={{ chemin: "conducteur.nom", label: "Nom", max: 160 }} contenu={contenu} onChange={onChange} />
          <ChampTexte def={{ chemin: "conducteur.texte", label: "Description", max: 800, lignes: 4 }} contenu={contenu} onChange={onChange} />
        </>
      ) : null}
    </FormSection>
  )
}

const FRANCHISE = "Une franchise de {{montant}} reste à votre charge en cas d'accident dont vous êtes responsable si le conducteur a {{ageMax}} ans ou moins ou a son permis depuis moins de {{permisMoinsDe}} ans."

function Conditions({ contenu, onChange }: Props) {
  const franchise = regleDe(contenu, "FRANCHISE")
  const societe = regleDe(contenu, "SOCIETE")
  const pays = regleDe(contenu, "PAYS")
  const minimum = (code: "AGE_MINIMUM" | "PERMIS_MINIMUM", label: string) => (
    <ChampNombre
      label={label}
      aide="En dessous, le document est bloqué. Vide : pas de minimum."
      value={regleDe(contenu, code)?.ans ?? null}
      onChange={(ans) => onChange(avecRegle(contenu, code, ans === null ? null : { code, ans }))}
    />
  )
  const nombreFranchise = (cle: "montant" | "ageMax" | "permisMoinsDe", label: string) =>
    franchise ? <ChampNombre label={label} value={franchise[cle]} onChange={(v) => onChange(avecRegle(contenu, "FRANCHISE", { ...franchise, [cle]: v }))} /> : null

  return (
    <FormSection title="Conditions et contrôles">
      <FormGrid>
        {minimum("AGE_MINIMUM", "Âge minimum du conducteur")}
        {minimum("PERMIS_MINIMUM", "Années de permis au minimum")}
      </FormGrid>
      <Label className="font-normal">
        <Checkbox
          checked={!!franchise}
          onCheckedChange={(v) => onChange({ ...avecRegle(contenu, "FRANCHISE", v === true ? { code: "FRANCHISE", montant: null, ageMax: null, permisMoinsDe: null } : null), franchise: v === true ? FRANCHISE : null })}
        />
        Franchise pour les conducteurs jeunes ou récents
      </Label>
      {franchise ? (
        <>
          <FormGrid>
            {nombreFranchise("montant", "Montant (€)")}
            {nombreFranchise("ageMax", "Âge jusqu'auquel elle s'applique")}
            {nombreFranchise("permisMoinsDe", "Permis de moins de (années)")}
          </FormGrid>
          <ChampTexte
            def={{ chemin: "franchise", label: "Texte de la franchise", max: 600, lignes: 4, aide: "Gardez {{montant}}, {{ageMax}}, {{permisMoinsDe}} : le CRM y met les valeurs ci-dessus." }}
            contenu={contenu}
            onChange={onChange}
          />
        </>
      ) : null}
      <Champ label="Alerte si le souscripteur est une société" aide="Vide : pas d'alerte.">
        {(id) => (
          <Textarea id={id} rows={2} maxLength={300} value={societe?.message ?? ""} onChange={(e) => onChange(avecRegle(contenu, "SOCIETE", e.target.value === "" ? null : { code: "SOCIETE", message: e.target.value }))} />
        )}
      </Champ>
      <PaysAConfirmer
        regle={pays}
        onChange={(r) => onChange(avecRegle(contenu, "PAYS", r))}
      />
    </FormSection>
  )
}

function PaysAConfirmer({ regle, onChange }: { regle: RegleDe<"PAYS"> | undefined; onChange: (r: Regle | null) => void }) {
  const message = regle?.message ?? "Résidence ou immatriculation dans un pays exclu de la couverture, à confirmer avec le distributeur"
  const choisis = regle?.pays ?? []
  const changer = (pays: string[]) => onChange(pays.length ? { code: "PAYS", pays, message } : null)
  return (
    <div className="space-y-3">
      <Champ label="Pays à faire confirmer" aide="Alerte si le client y réside ou si le véhicule y est immatriculé.">
        {(id) => <PaysSelect id={id} value="" onChange={(code) => code && !choisis.includes(code) && changer([...choisis, code])} />}
      </Champ>
      {choisis.length > 0 ? (
        <>
          <ul className="flex flex-wrap gap-1.5">
            {choisis.map((p) => (
              <li key={p} className="inline-flex items-center gap-1 rounded-full bg-muted py-0.5 pr-1 pl-2.5 text-xs">
                {paysLabel(p)}
                <Button type="button" variant="ghost" size="icon-xs" aria-label={`Retirer ${paysLabel(p)}`} onClick={() => changer(choisis.filter((x) => x !== p))}><X /></Button>
              </li>
            ))}
          </ul>
          <Champ label="Message de l'alerte">
            {(id) => <Input id={id} maxLength={300} value={message} onChange={(e) => onChange({ code: "PAYS", pays: choisis, message: e.target.value })} />}
          </Champ>
        </>
      ) : null}
    </div>
  )
}

/** Cases à cocher d'une liste de codes. */
function Cases({ legende, options, valeurs, onChange }: { legende: string; options: { value: string; label: string }[]; valeurs: string[]; onChange: (v: string[]) => void }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{legende}</legend>
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {options.map((o) => (
          <Label key={o.value} className="leading-snug font-normal">
            <Checkbox checked={valeurs.includes(o.value)} onCheckedChange={(v) => onChange(v === true ? [...valeurs, o.value] : valeurs.filter((x) => x !== o.value))} />
            {o.label}
          </Label>
        ))}
      </div>
    </fieldset>
  )
}

function Bloc({ titre, onRetirer, children }: { titre: string; onRetirer: () => void; children: React.ReactNode }) {
  return (
    <div className="space-y-3 rounded-lg border border-border p-3">
      <div className="flex items-start justify-between gap-2">
        <p className="min-w-0 text-sm font-medium break-words">{titre}</p>
        <Button type="button" variant="ghost" size="sm" aria-label={`Retirer : ${titre}`} onClick={onRetirer}><X /> Retirer</Button>
      </div>
      {children}
    </div>
  )
}

type Vehicules = Produit["vehicules"]

function ReglesVehicule({ contenu, onChange, vehicules }: Props & { vehicules: Vehicules }) {
  const changer = (r: Regle, apres: Regle | null) => onChange({ ...contenu, regles: contenu.regles.flatMap((x) => (x !== r ? [x] : apres ? [apres] : [])) })
  return (
    <FormSection title="Véhicules exclus ou à confirmer">
      {contenu.regles.map((r, i) =>
        r.code === "VEHICULE" ? (
          <Bloc key={i} titre={r.message || "Nouveau contrôle"} onRetirer={() => changer(r, null)}>
            <Cases legende="Véhicules concernés" options={vehicules.map((v) => ({ value: v.code, label: v.libelle }))} valeurs={r.types} onChange={(types) => changer(r, { ...r, types })} />
            <div className="grid gap-4 sm:grid-cols-2">
              <ChampChoix label="Poids" value={r.poids} options={POIDS} vide="Tous" onChange={(poids) => changer(r, { ...r, poids })} />
              <ChampChoix
                label="Effet"
                value={r.niveau}
                options={[{ value: "BLOQUANT", label: "Bloque le document" }, { value: "ALERTE", label: "Simple alerte" }]}
                onChange={(v) => changer(r, { ...r, niveau: v === "BLOQUANT" ? "BLOQUANT" : "ALERTE" })}
              />
            </div>
            <Champ label="Message affiché à l'équipe">
              {(id) => <Input id={id} maxLength={300} value={r.message} onChange={(e) => changer(r, { ...r, message: e.target.value })} />}
            </Champ>
          </Bloc>
        ) : null,
      )}
      <Button type="button" variant="outline" size="sm" onClick={() => onChange({ ...contenu, regles: [...contenu.regles, { code: "VEHICULE", types: [], poids: null, niveau: "BLOQUANT", message: "" }] })}>
        <Plus /> Ajouter un contrôle
      </Button>
    </FormSection>
  )
}

const AUTRE_PIECE = "__nouvelle"

function Annexes({ contenu, onChange, vehicules, pieces }: Props & { vehicules: Vehicules; pieces: Piece[] }) {
  const [ajout, setAjout] = useState<string | null>(null)
  const { annexes } = contenu
  const changer = (i: number, v: Partial<AnnexeAttendue>) => onChange({ ...contenu, annexes: annexes.map((a, j) => (j === i ? { ...a, ...v } : a)) })
  // Un IPID vaut pour une famille de véhicules : on la montre par les véhicules qui la composent.
  const familles = [...new Set(vehicules.flatMap((v) => (v.classeLourd ? [v.classe, v.classeLourd] : [v.classe])))].map((classe) => ({
    value: classe,
    label: vehicules.flatMap((v) => (v.classe === classe ? [v.libelle] : v.classeLourd === classe ? [`${v.libelle} de plus de 3,5 t`] : [])).join(", "),
  }))

  function ajouter() {
    const connue = pieces.find((p) => p.cle === ajout)
    // Une pièce déjà connue garde son repère : ses fichiers déposés servent aussi ici.
    onChange({ ...contenu, annexes: [...annexes, { cle: connue?.cle ?? "", titre: connue?.titre ?? "", role: (connue?.role ?? "CG") as AnnexeAttendue["role"], classes: null, option: null }] })
    setAjout(null)
  }

  return (
    <FormSection title="Pièces jointes attendues" description="Les fichiers se déposent dans l'onglet « Pièces jointes ».">
      {annexes.map((a, i) => (
        <Bloc key={i} titre={a.titre || "Nouvelle pièce"} onRetirer={() => onChange({ ...contenu, annexes: annexes.filter((_, j) => j !== i) })}>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <Champ label="Titre">{(id) => <Input id={id} maxLength={200} value={a.titre} onChange={(e) => changer(i, { titre: e.target.value })} />}</Champ>
            </div>
            <ChampChoix label="Nature" value={a.role} options={ROLES} onChange={(v) => v && changer(i, { role: v as AnnexeAttendue["role"] })} />
            <ChampChoix label="Jointe" value={a.option} options={OPTIONS} vide="Toujours" onChange={(v) => changer(i, { option: v as AnnexeAttendue["option"] })} />
          </div>
          {familles.length > 0 ? (
            <Cases legende="Véhicules concernés (aucune case : tous)" options={familles} valeurs={a.classes ?? []} onChange={(v) => changer(i, { classes: v.length ? v : null })} />
          ) : null}
        </Bloc>
      ))}
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 flex-1 basis-60">
          <ChampChoix
            label="Ajouter une pièce"
            value={ajout}
            options={[...pieces.filter((p) => !annexes.some((a) => a.cle === p.cle)).map((p) => ({ value: p.cle, label: p.titre })), { value: AUTRE_PIECE, label: "Une nouvelle pièce" }]}
            onChange={setAjout}
          />
        </div>
        <Button type="button" variant="outline" disabled={!ajout} onClick={ajouter}><Plus /> Ajouter</Button>
      </div>
    </FormSection>
  )
}
