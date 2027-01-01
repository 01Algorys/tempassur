"use client"

import { Fragment } from "react"
import { Minus, Plus } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Champ } from "@/components/admin/champ"
import { BadgeLu } from "@/components/admin/import-documents-badge"
import { PaysSelect } from "@/components/admin/pays-select"
import { TERRITORY_OPTIONS } from "@/lib/admin/categories"
import { dateInputValue } from "@/lib/admin/date-input"
import { PAYS, codePays } from "@/lib/admin/pays"
import type { ClientRecord } from "@/lib/admin/crm-types"
import { SourceSelectItems } from "@/components/admin/source-select-items"
import { FormGrid, FormSection } from "@/components/admin/form-page"

// Valeurs du formulaire client. Téléphones/emails en listes : le premier
// élément va dans Client.telephone/email (lu par les écrans existants), les
// suivants dans Client.telephones/emails.
export interface ClientFormValues {
  type: "PARTICULIER" | "PROFESSIONNEL"
  statutRelation: "PROSPECT" | "CLIENT"
  civilite: string
  nom: string
  prenom: string
  // Numéros étiquetés ; `phones` = les autres numéros (sans type).
  telephoneMobile: string
  telephoneFixe: string
  phones: string[]
  emails: string[]
  raisonSociale: string
  siret: string
  secteurActivite: string
  adresse: string
  codePostal: string
  ville: string
  pays: string
  nationalite: string
  dateNaissance: string
  paysNaissance: string
  paysResidence: string
  territoireResidence: string
  numeroPermis: string
  paysPermis: string
  dateObtentionPermis: string
  isVip: boolean
  notes: string
  siteOrigine: string
}

const dateInput = dateInputValue

const phoneDigits = (v: string) => v.replace(/\D/g, "")

// Numéros de la fiche qui ne sont ni le portable ni le fixe saisis (au moins une ligne vide à remplir).
function otherPhones(client?: ClientRecord | null): string[] {
  const labelled = [client?.telephoneMobile, client?.telephoneFixe].filter((v): v is string => !!v).map(phoneDigits)
  const rest = [client?.telephone ?? "", ...(client?.telephones ?? [])].filter((v) => v && !labelled.includes(phoneDigits(v)))
  return rest.length ? rest : [""]
}

export function toClientForm(client?: ClientRecord | null): ClientFormValues {
  return {
    type: client?.type ?? "PARTICULIER",
    statutRelation: client?.statutRelation ?? "PROSPECT",
    civilite: client?.civilite ?? "",
    nom: client?.nom ?? "",
    prenom: client?.prenom ?? "",
    telephoneMobile: client?.telephoneMobile ?? "",
    telephoneFixe: client?.telephoneFixe ?? "",
    // Une fiche sans portable ni fixe saisi garde tous ses numéros dans « Autres téléphones » :
    // rien n'est réattribué, c'est à la personne qui édite de les placer.
    phones: otherPhones(client),
    emails: [client?.email ?? "", ...(client?.emails ?? [])].filter((v, i) => i === 0 || v),
    raisonSociale: client?.raisonSociale ?? "",
    siret: client?.siret ?? "",
    secteurActivite: client?.secteurActivite ?? "",
    adresse: client?.adresse ?? "",
    codePostal: client?.codePostal ?? "",
    ville: client?.ville ?? "",
    pays: client?.pays ?? "",
    nationalite: client?.nationalite ?? "",
    dateNaissance: dateInput(client?.dateNaissance),
    paysNaissance: client?.paysNaissance ?? "",
    paysResidence: client?.paysResidence ?? "",
    territoireResidence: client?.territoireResidence ?? "",
    numeroPermis: client?.numeroPermis ?? "",
    paysPermis: client?.paysPermis ?? "",
    dateObtentionPermis: dateInput(client?.dateObtentionPermis),
    isVip: client?.isVip ?? false,
    notes: client?.notes ?? "",
    siteOrigine: client?.siteOrigine ?? "",
  }
}

// Payload pour POST/PATCH /api/clients (champs vides -> null côté CRM).
export function toClientPayload(values: ClientFormValues) {
  const phones = values.phones.map((p) => p.trim()).filter(Boolean)
  const telephoneMobile = values.telephoneMobile.trim() || null
  const telephoneFixe = values.telephoneFixe.trim() || null
  // `telephone` reste le numéro principal que lisent les écrans historiques : le portable, à défaut
  // le fixe, à défaut le premier autre numéro.
  const principal = telephoneMobile ?? telephoneFixe
  const emails = values.emails.map((e) => e.trim()).filter(Boolean)
  const rest: Partial<ClientFormValues> = { ...values }
  delete rest.phones
  delete rest.telephoneMobile
  delete rest.telephoneFixe
  delete rest.emails
  return {
    ...rest,
    telephoneMobile,
    telephoneFixe,
    telephone: principal ?? phones[0] ?? null,
    telephones: principal ? phones : phones.slice(1),
    email: emails[0] ?? null,
    emails: emails.slice(1),
    dateNaissance: values.dateNaissance || null,
    dateObtentionPermis: values.dateObtentionPermis || null,
    siteOrigine: values.siteOrigine || null,
  }
}

/** Champs de la fiche réellement modifiés, prêts pour `clientModifie` ; undefined si rien n'a changé. */
export function clientModifie(client: ClientRecord, values: ClientFormValues) {
  const avant: Record<string, unknown> = toClientPayload(toClientForm(client))
  const change = Object.entries(toClientPayload(values)).filter(([cle, v]) => JSON.stringify(v) !== JSON.stringify(avant[cle]))
  return change.length ? Object.fromEntries(change) : undefined
}

function Field({ label, children, full, lu }: { label: string; children: React.ReactNode; full?: boolean; lu?: keyof ClientFormValues }) {
  return (
    <div className={full ? "space-y-1.5 sm:col-span-full" : "space-y-1.5"}>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <Label>{label}</Label>
        <BadgeLu cle={lu} />
      </div>
      {children}
    </div>
  )
}

function MultiInput({
  label,
  values,
  onChange,
  type,
  narrow,
}: {
  label: string
  values: string[]
  onChange: (values: string[]) => void
  type: "tel" | "email"
  // Grille à 3 colonnes : une colonne suffit (sinon toute la largeur).
  narrow?: boolean
}) {
  const list = values.length ? values : [""]
  return (
    <div className={narrow ? "space-y-1.5 sm:col-span-full lg:col-span-1" : "space-y-1.5 sm:col-span-full"}>
      <Label>{label}</Label>
      <div className="space-y-2">
        {list.map((value, i) => (
          <div key={i} className="flex gap-2">
            <Input
              type={type}
              value={value}
              placeholder={i === 0 ? "Principal" : "Supplémentaire"}
              aria-label={`${label}, ${i === 0 ? "principal" : `supplémentaire ${i}`}`}
              onChange={(e) => onChange(list.map((v, j) => (j === i ? e.target.value : v)))}
            />
            {list.length > 1 ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onChange(list.filter((_, j) => j !== i))}
                aria-label="Retirer"
              >
                <Minus className="size-4" />
              </Button>
            ) : null}
            {i === list.length - 1 ? (
              <Button type="button" variant="outline" size="icon" onClick={() => onChange([...list, ""])} aria-label="Ajouter">
                <Plus className="size-4" />
              </Button>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  )
}

// Pays de l'adresse postale : texte libre (données importées d'Excel), on suggère sans imposer.
function CountryInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return <Input list="admin-countries" value={value} onChange={(e) => onChange(e.target.value)} />
}

function CountryDatalist() {
  return (
    <datalist id="admin-countries">
      {PAYS.map((p) => (
        <option key={p.code} value={p.label} />
      ))}
    </datalist>
  )
}

export function ClientFields({
  value,
  onChange,
  compact = false,
  layout = "grid",
  wide = false,
}: {
  value: ClientFormValues
  onChange: (value: ClientFormValues) => void
  // Formulaire réduit (identité + coordonnées) pour les créations rapides.
  compact?: boolean
  // "sections" : un bloc par thème (pages plein écran) ; "grid" : une seule grille.
  layout?: "grid" | "sections"
  // Grille unique sur 3 colonnes en grand écran (formulaires plein écran).
  wide?: boolean
}) {
  const narrow = layout === "sections" || wide
  const set = <K extends keyof ClientFormValues>(key: K, v: ClientFormValues[K]) => onChange({ ...value, [key]: v })
  const text = (key: keyof ClientFormValues) => ({
    value: value[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never),
  })

  const groups: { title: string; fields: React.ReactNode }[] = [
    {
      title: "Identité",
      fields: (
        <>
          <Field label="Type">
            <Select value={value.type} onValueChange={(v) => set("type", v as ClientFormValues["type"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PARTICULIER">Particulier</SelectItem>
                <SelectItem value="PROFESSIONNEL">Professionnel</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Statut">
            <Select value={value.statutRelation} onValueChange={(v) => set("statutRelation", v as ClientFormValues["statutRelation"])}>
              <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="PROSPECT">Prospect</SelectItem>
                <SelectItem value="CLIENT">Client</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Civilité">
            <Select value={value.civilite || undefined} onValueChange={(v) => set("civilite", v)}>
              <SelectTrigger className="w-full"><SelectValue placeholder="—" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="M.">M.</SelectItem>
                <SelectItem value="Mme">Mme</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <Field label="Prénom" lu="prenom"><Input {...text("prenom")} /></Field>
          <Field label="Nom" lu="nom"><Input {...text("nom")} /></Field>
          {compact ? null : <Field label="Date de naissance" lu="dateNaissance"><Input type="date" {...text("dateNaissance")} /></Field>}
          {value.type === "PROFESSIONNEL" ? (
            <>
              <Field label="Raison sociale"><Input {...text("raisonSociale")} /></Field>
              <Field label="SIRET"><Input {...text("siret")} /></Field>
              <Field label="Secteur d'activité"><Input {...text("secteurActivite")} /></Field>
            </>
          ) : null}
        </>
      ),
    },
    {
      title: "Coordonnées",
      fields: (
        <>
          <Field label="Téléphone portable"><Input type="tel" {...text("telephoneMobile")} /></Field>
          <Field label="Téléphone fixe"><Input type="tel" {...text("telephoneFixe")} /></Field>
          <MultiInput label="Autres téléphones" type="tel" narrow={narrow} values={value.phones} onChange={(v) => set("phones", v)} />
          <MultiInput label="Emails" type="email" narrow={narrow} values={value.emails} onChange={(v) => set("emails", v)} />
          <Field label="Adresse" full lu="adresse"><Input {...text("adresse")} /></Field>
          <Field label="Code postal" lu="codePostal"><Input {...text("codePostal")} /></Field>
          <Field label="Ville" lu="ville"><Input {...text("ville")} /></Field>
          {compact ? null : <Field label="Pays"><CountryInput value={value.pays} onChange={(v) => set("pays", v)} /></Field>}
        </>
      ),
    },
  ]

  if (!compact) {
    groups.push(
      {
        title: "Naissance et résidence",
        fields: (
          <>
            <Field label="Nationalité"><Input {...text("nationalite")} /></Field>
            <Field label="Pays de naissance"><PaysSelect value={value.paysNaissance} onChange={(v) => set("paysNaissance", v)} /></Field>
            <Field label="Pays de résidence"><PaysSelect value={value.paysResidence} onChange={(v) => set("paysResidence", v)} /></Field>
            <Field label="Territoire de résidence"><Input {...text("territoireResidence")} /></Field>
          </>
        ),
      },
      {
        title: "Permis de conduire",
        fields: (
          <>
            <Field label="N° de permis" lu="numeroPermis"><Input {...text("numeroPermis")} /></Field>
            <Field label="Pays du permis" lu="paysPermis"><PaysSelect value={value.paysPermis} onChange={(v) => set("paysPermis", v)} /></Field>
            <Field label="Date d'obtention du permis" lu="dateObtentionPermis"><Input type="date" {...text("dateObtentionPermis")} /></Field>
          </>
        ),
      },
      {
        title: "Suivi",
        fields: (
          <>
            <Field label="Source">
              <Select value={value.siteOrigine || "__none"} onValueChange={(v) => set("siteOrigine", v === "__none" ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Non renseignée</SelectItem>
                  <SourceSelectItems keep={[value.siteOrigine]} />
                </SelectContent>
              </Select>
            </Field>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <Checkbox checked={value.isVip} onCheckedChange={(v) => set("isVip", v === true)} /> Client VIP
            </label>
            <Field label="Notes" full><Textarea rows={4} {...text("notes")} /></Field>
          </>
        ),
      }
    )
  }

  const countries = <CountryDatalist />

  if (layout === "sections") {
    return (
      <>
        {countries}
        {groups.map((g) => (
          <FormSection key={g.title} title={g.title}>
            <FormGrid>{g.fields}</FormGrid>
          </FormSection>
        ))}
      </>
    )
  }

  return (
    <div className={wide ? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3" : "grid gap-3 sm:grid-cols-2"}>
      {countries}
      {groups.map((g) => (
        <Fragment key={g.title}>{g.fields}</Fragment>
      ))}
    </div>
  )
}

type ChampsClientProps = { value: ClientFormValues; onChange: (value: ClientFormValues) => void }

const saisieTexte = ({ value, onChange }: ChampsClientProps, key: keyof ClientFormValues) => ({
  value: value[key] as string,
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [key]: e.target.value }),
})

// Bloc « Souscripteur » du formulaire d'assurance temporaire : la fiche client, affichée et modifiable
// dans le dossier. La source, le statut et les notes de la fiche ne se changent que sur la fiche.
export function SouscripteurFields(props: ChampsClientProps) {
  const { value, onChange } = props
  const set = <K extends keyof ClientFormValues>(key: K, v: ClientFormValues[K]) => onChange({ ...value, [key]: v })
  const texte = (key: keyof ClientFormValues) => saisieTexte(props, key)
  const territoires = TERRITORY_OPTIONS.some((t) => t.value === value.territoireResidence) || !value.territoireResidence
    ? TERRITORY_OPTIONS
    : // Texte d'une fiche ancienne : il reste proposé tel quel.
      [{ value: value.territoireResidence, label: value.territoireResidence }, ...TERRITORY_OPTIONS]

  return (
    <FormGrid>
      <CountryDatalist />
      <Champ label="Souscripteur">
        {(id) => (
          <Select value={value.type} onValueChange={(v) => set("type", v as ClientFormValues["type"])}>
            <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="PARTICULIER">Particulier</SelectItem>
              <SelectItem value="PROFESSIONNEL">Société</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Champ>
      {value.type === "PROFESSIONNEL" ? (
        <>
          <Champ label="Raison sociale">{(id) => <Input id={id} {...texte("raisonSociale")} />}</Champ>
          <Champ label="SIRET">{(id) => <Input id={id} {...texte("siret")} />}</Champ>
          <Champ label="Secteur d'activité">{(id) => <Input id={id} {...texte("secteurActivite")} />}</Champ>
        </>
      ) : null}
      <Champ label="Civilité">
        {(id) => (
          <Select value={value.civilite || "__none"} onValueChange={(v) => set("civilite", v === "__none" ? "" : v)}>
            <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">—</SelectItem>
              <SelectItem value="M.">M.</SelectItem>
              <SelectItem value="Mme">Mme</SelectItem>
            </SelectContent>
          </Select>
        )}
      </Champ>
      <Champ label="Nom" requis lu="nom">{(id) => <Input id={id} {...texte("nom")} />}</Champ>
      <Champ label="Prénom" requis lu="prenom">{(id) => <Input id={id} {...texte("prenom")} />}</Champ>
      <Champ label="Date de naissance" requis lu="dateNaissance">{(id) => <Input id={id} type="date" {...texte("dateNaissance")} />}</Champ>
      <Champ label="Pays de naissance">
        {(id) => <PaysSelect id={id} value={value.paysNaissance} onChange={(v) => set("paysNaissance", v)} />}
      </Champ>
      <Champ label="Nationalité">{(id) => <Input id={id} {...texte("nationalite")} />}</Champ>
      <Champ label="Téléphone portable">{(id) => <Input id={id} type="tel" {...texte("telephoneMobile")} />}</Champ>
      <Champ label="Téléphone fixe">{(id) => <Input id={id} type="tel" {...texte("telephoneFixe")} />}</Champ>
      <MultiInput label="Autres téléphones" type="tel" narrow values={value.phones} onChange={(v) => set("phones", v)} />
      <MultiInput label="Emails" type="email" narrow values={value.emails} onChange={(v) => set("emails", v)} />
      <Champ label="Adresse" full lu="adresse">{(id) => <Input id={id} {...texte("adresse")} />}</Champ>
      <Champ label="Code postal" lu="codePostal">{(id) => <Input id={id} {...texte("codePostal")} />}</Champ>
      <Champ label="Ville" lu="ville">{(id) => <Input id={id} {...texte("ville")} />}</Champ>
      <Champ label="Pays (adresse)">{(id) => <Input id={id} list="admin-countries" {...texte("pays")} />}</Champ>
      <Champ label="Pays de résidence" requis>
        {(id) => <PaysSelect id={id} value={value.paysResidence} onChange={(v) => set("paysResidence", v)} />}
      </Champ>
      {codePays(value.paysResidence) === "FR" || value.territoireResidence ? (
        <Champ label="Territoire de résidence">
          {(id) => (
            <Select
              value={value.territoireResidence || "__none"}
              onValueChange={(v) => set("territoireResidence", v === "__none" ? "" : v)}
            >
              <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__none">—</SelectItem>
                {territoires.map((t) => (
                  <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Champ>
      ) : null}
    </FormGrid>
  )
}

/** Permis du souscripteur. `requis` : faux quand le conducteur est une autre personne. */
export function PermisFields({ requis, ...props }: ChampsClientProps & { requis: boolean }) {
  return (
    <FormGrid>
      <Champ label="N° de permis" requis={requis} lu="numeroPermis">{(id) => <Input id={id} {...saisieTexte(props, "numeroPermis")} />}</Champ>
      <Champ label="Date d'obtention du permis" requis={requis} lu="dateObtentionPermis">
        {(id) => <Input id={id} type="date" {...saisieTexte(props, "dateObtentionPermis")} />}
      </Champ>
      <Champ label="Pays du permis" requis={requis} lu="paysPermis">
        {(id) => (
          <PaysSelect id={id} value={props.value.paysPermis} onChange={(v) => props.onChange({ ...props.value, paysPermis: v })} />
        )}
      </Champ>
    </FormGrid>
  )
}
