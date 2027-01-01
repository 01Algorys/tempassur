"use client"

import { Champ } from "@/components/admin/champ"
import { PermisFields, SouscripteurFields, type ClientFormValues } from "@/components/admin/client-fields"
import { SectionFields } from "@/components/admin/dossier-fields"
import type { FormState } from "@/components/admin/dossier-form"
import { FormGrid, FormSection } from "@/components/admin/form-page"
import { ProduitsPicker } from "@/components/admin/produits-picker"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ASSUREUR_OPTIONS, demandeAssureur, isAutre } from "@/lib/admin/branches"
import {
  ASSURE_DIFFERENT,
  NATURE_REMUNERATION_OPTIONS,
  TEMPASSUR_SOUS_CATEGORIES,
  USAGE_TRANSPORT,
  type FieldDef,
} from "@/lib/admin/categories"
import type { Reference } from "@/lib/admin/crm-types"
import { finContrat } from "@/lib/admin/date-input"
import { currencyFmt, dateHeureContratFmt } from "@/lib/admin/labels"

const DUREE_MAX_JOURS = 90

interface Props {
  kind: "devis" | "contrat"
  creation: boolean
  state: FormState
  set: <K extends keyof FormState>(key: K, value: FormState[K]) => void
  getValue: (field: FieldDef) => unknown
  setValue: (field: FieldDef, value: unknown) => void
  produits: Reference[]
  distributeurs: Reference[]
  distributeur: Reference | null | undefined
  pickProduits: (ids: string[]) => void
  produitAutreChoisi: boolean
  honoraires: number | null
  // Date de fin enregistrée, tant que la date d'effet et la durée n'ont pas été modifiées.
  finEnregistree: string | null
  // Choix du client, puis ses champs une fois choisi ou créé.
  choixClient: React.ReactNode
  client: ClientFormValues | null
  clientExistant: boolean
  onClientChange: (value: ClientFormValues) => void
  // Source, statut, note, fichiers : communs à toutes les branches.
  suivi: React.ReactNode
}

// Formulaire d'assurance temporaire (devis et contrat) : chaque information n'y est demandée qu'une fois,
// dans l'ordre du devoir de conseil. Les champs marqués d'un astérisque sont ceux qu'il exige à l'envoi.
export function DossierTemporaire({
  kind,
  creation,
  state,
  set,
  getValue,
  setValue,
  produits,
  distributeurs,
  distributeur,
  pickProduits,
  produitAutreChoisi,
  honoraires,
  finEnregistree,
  choixClient,
  client,
  clientExistant,
  onClientChange,
  suivi,
}: Props) {
  const texte = (key: keyof FormState) => ({
    value: state[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value as never),
  })
  const champs = { categorie: "TEMPASSUR" as const, sousCategorie: state.sousCategorie, details: state.details, getValue, setValue }
  const setDetail = (cle: string, valeur: unknown) => set("details", { ...state.details, [cle]: valeur })

  const autreConducteur = state.details[ASSURE_DIFFERENT] === true

  // Date d'effet et durée : colonnes du contrat, détails du devis.
  const contrat = kind === "contrat"
  const jour = contrat ? state.dateEffet : String(state.details.dateEffet ?? "").slice(0, 10)
  const heure = contrat ? state.heureEffet : String(state.details.heureEffet ?? "")
  const duree = contrat ? state.dureeJours : String(state.details.duree ?? "")
  const setJour = (v: string) => (contrat ? set("dateEffet", v) : setDetail("dateEffet", v))
  const setHeure = (v: string) => (contrat ? set("heureEffet", v) : setDetail("heureEffet", v))
  const setDuree = (v: string) => (contrat ? set("dureeJours", v) : setDetail("duree", v === "" ? "" : Number(v)))
  const fin = finEnregistree ?? finContrat(jour, heure, Number(duree))

  return (
    <>
      <FormSection
        title="1. Souscripteur"
        description={
          clientExistant ? "Ces informations sont celles de la fiche client : une modification vaut pour tous ses dossiers." : undefined
        }
      >
        {choixClient}
        {client ? <SouscripteurFields value={client} onChange={onClientChange} /> : null}
      </FormSection>

      <FormSection title="2. Permis">
        {client ? (
          <PermisFields value={client} onChange={onClientChange} requis={!autreConducteur} />
        ) : (
          <p className="text-sm text-muted-foreground">Choisissez ou créez d&apos;abord le souscripteur.</p>
        )}
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={!autreConducteur} onCheckedChange={(v) => setDetail(ASSURE_DIFFERENT, v !== true)} />
          L&apos;assuré / conducteur est le souscripteur
        </label>
        {autreConducteur ? (
          <div className="space-y-3 rounded-lg border border-border p-3">
            <p className="text-sm font-medium text-foreground">Assuré / conducteur</p>
            <FormGrid>
              <SectionFields {...champs} section="Assuré / conducteur" />
            </FormGrid>
          </div>
        ) : null}
      </FormSection>

      <FormSection title="3. Véhicule">
        <FormGrid>
          <Champ label="Type de véhicule" requis lu="sousCategorie">
            {(id) => (
              <Select value={state.sousCategorie || "__none"} onValueChange={(v) => set("sousCategorie", v === "__none" ? "" : v)}>
                <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">—</SelectItem>
                  {TEMPASSUR_SOUS_CATEGORIES.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Champ>
          <SectionFields {...champs} section="Véhicule" />
        </FormGrid>
      </FormSection>

      <FormSection title="4. Contrat">
        <FormGrid>
          <div className="space-y-1.5">
            <p className="text-sm leading-none font-medium">Produit</p>
            <ProduitsPicker value={state.produitIds} onChange={pickProduits} options={produits} branche={state.branche} />
          </div>
          {produitAutreChoisi ? (
            <Champ label="Précisez le produit">{(id) => <Input id={id} maxLength={200} {...texte("produitAutre")} />}</Champ>
          ) : null}
          <Champ label="Produit distributeur">
            {(id) => <Input id={id} maxLength={200} placeholder="Nom exact sur l’extranet du distributeur" {...texte("produitDistributeur")} />}
          </Champ>
          <Champ label="Distributeur" requis>
            {(id) => (
              <Select value={state.distributeurId || "__none"} onValueChange={(v) => set("distributeurId", v === "__none" ? "" : v)}>
                <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Aucun</SelectItem>
                  {/* Distributeur du dossier retiré de la liste active : il reste affiché. */}
                  {(distributeur && !distributeurs.some((d) => d.id === distributeur.id)
                    ? [distributeur, ...distributeurs]
                    : distributeurs
                  ).map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.nom}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Champ>
          {isAutre(distributeur) ? (
            <Champ label="Précisez le distributeur">{(id) => <Input id={id} maxLength={200} {...texte("distributeurAutre")} />}</Champ>
          ) : null}
          {demandeAssureur(distributeur) ? (
            <Champ label="Assureur" requis aide="Tel qu’il est inscrit sur le devis de +Simple.">
              {(id) => (
                <Select value={state.assureur || "__none"} onValueChange={(v) => set("assureur", v === "__none" ? "" : v)}>
                  <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">À préciser</SelectItem>
                    {ASSUREUR_OPTIONS.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </Champ>
          ) : null}
          <Champ
            label="Date et heure d'effet"
            requis
            aide={jour && !heure ? "Sans heure, l’effet commence à 00 h 00." : undefined}
          >
            {(id) => (
              <div className="flex gap-2">
                <Input id={id} type="date" value={jour} onChange={(e) => setJour(e.target.value)} />
                <Input type="time" aria-label="Heure d'effet" className="w-28 shrink-0" value={heure} onChange={(e) => setHeure(e.target.value)} />
              </div>
            )}
          </Champ>
          <Champ
            label="Durée (jours)"
            requis
            aide={Number(duree) > DUREE_MAX_JOURS ? `Une assurance temporaire dure ${DUREE_MAX_JOURS} jours au maximum.` : undefined}
          >
            {(id) => <Input id={id} type="number" min={1} step={1} value={duree} onChange={(e) => setDuree(e.target.value)} />}
          </Champ>
          <Champ
            label="Date de fin (calculée)"
            aide={
              fin
                ? undefined
                : contrat && creation
                  ? "Sans date d’effet, le contrat commence maintenant. Sans durée, il finit un an après."
                  : "Indiquez la date d’effet et la durée."
            }
          >
            {(id) => <Input id={id} readOnly value={dateHeureContratFmt(fin)} className="bg-muted" />}
          </Champ>
        </FormGrid>
      </FormSection>

      <FormSection
        title="5. Besoins"
        description="La responsabilité civile et la défense pénale et recours sont toujours comprises."
      >
        <FormGrid>
          <SectionFields {...champs} section="Besoins" />
        </FormGrid>
        {state.details.usage === USAGE_TRANSPORT ? (
          <p role="status" className="text-sm text-amber-700 dark:text-amber-400">
            Cet usage n&apos;est pas couvert par l&apos;assurance temporaire : le devoir de conseil ne pourra pas être envoyé.
          </p>
        ) : null}
      </FormSection>

      <FormSection title="6. Paiement">
        <FormGrid className="lg:grid-cols-4">
          <Champ label="Montant total (€)" requis>
            {(id) => <Input id={id} type="number" step="0.01" {...texte("encaissement")} />}
          </Champ>
          <Champ label="Prime (€)" requis>{(id) => <Input id={id} type="number" step="0.01" {...texte("prime")} />}</Champ>
          <Champ label="Honoraires (montant total − prime)">
            {(id) => <Input id={id} readOnly value={honoraires === null ? "—" : currencyFmt(honoraires)} className="bg-muted" />}
          </Champ>
          <Champ label="Nature de rémunération">
            {(id) => (
              <Select value={state.natureRemuneration || "__none"} onValueChange={(v) => set("natureRemuneration", v === "__none" ? "" : v)}>
                <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">—</SelectItem>
                  {NATURE_REMUNERATION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </Champ>
        </FormGrid>
        {honoraires !== null && honoraires < 0 ? (
          <p role="status" className="text-sm text-destructive">
            La prime dépasse le montant total : vérifiez ces deux montants avant d&apos;enregistrer.
          </p>
        ) : null}
      </FormSection>

      <FormSection title="7. Suivi">{suivi}</FormSection>
    </>
  )
}
