"use client"

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Mic, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { FormActions, FormField as Field, FormGrid, FormPage, FormSection as Section } from "@/components/admin/form-page"
import { ClientPicker } from "@/components/admin/client-picker"
import { ClientFields, toClientForm, toClientPayload, type ClientFormValues } from "@/components/admin/client-fields"
import { CategoryFields } from "@/components/admin/dossier-fields"
import { ProduitsPicker } from "@/components/admin/produits-picker"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { oversizedFiles, oversizedMessage, uploadAdminDocuments } from "@/lib/admin/upload-documents"
import {
  CATEGORIES,
  NATURE_REMUNERATION_OPTIONS,
  type Categorie,
  type FieldDef,
} from "@/lib/admin/categories"
import { DEVIS_PIPELINE_LABELS, currencyFmt } from "@/lib/admin/labels"
import {
  BRANCHE_OPTIONS,
  SOUS_CATEGORIES_PAR_BRANCHE,
  brancheLabel,
  formulairePourBranche,
  isAutre,
  typeVehiculePourProduit,
  type Branche,
} from "@/lib/admin/branches"
import { SOURCE_AUTRE } from "@/lib/admin/sites"
import { SourceSelectItems } from "@/components/admin/source-select-items"
import { generateContratNumero } from "@/lib/admin/contrat-numero"
import { dateInputValue } from "@/lib/admin/date-input"
import type { ClientRecord, ContratRecord, DevisRecord, Reference } from "@/lib/admin/crm-types"

type Kind = "devis" | "contrat"
type Dossier = DevisRecord | ContratRecord

const dateInput = dateInputValue
const numStr = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v))
const toNum = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")))

// Champs du contrat qui sont de vraies colonnes (et non des clés de details).
type ColumnKey = "marque" | "modele" | "immatriculation"

interface FormState {
  numero: string
  numeroDemande: string
  // Branche : classement métier. `categorie` (formulaire de détails) s'en déduit.
  branche: Branche | ""
  brancheAutre: string
  categorie: Categorie | ""
  sousCategorie: string
  details: Record<string, unknown>
  columns: Record<ColumnKey, string>
  statut: string
  produitIds: string[]
  produitAutre: string
  produitDistributeur: string
  distributeurId: string
  distributeurAutre: string
  encaissement: string
  prime: string
  natureRemuneration: string
  note: string
  siteOrigine: string
  sourceAutre: string
  // devis
  montantEstime: string
  probabilite: string
  dateRelance: string
  motifPerte: string
  // contrat
  dateSouscription: string
  dateEffet: string
  dureeJours: string
  dateDebut: string
  dateFin: string
  dateResiliation: string
  motifResiliation: string
  dateRappel: string
}

function initialState(kind: Kind, record?: Dossier | null, defaultClient?: ClientRecord | null): FormState {
  const c = kind === "contrat" ? (record as ContratRecord | undefined) : undefined
  const d = kind === "devis" ? (record as DevisRecord | undefined) : undefined
  return {
    numero: record?.numero ?? "",
    numeroDemande: c?.numeroDemande ?? "",
    branche: (record?.branche as Branche | null | undefined) ?? "",
    brancheAutre: record?.brancheAutre ?? "",
    categorie: record?.categorie ?? "",
    sousCategorie: record?.sousCategorie ?? "",
    details: { ...(record?.details ?? {}) },
    columns: { marque: c?.marque ?? "", modele: c?.modele ?? "", immatriculation: c?.immatriculation ?? "" },
    statut: kind === "devis" ? d?.statutPipeline ?? "NOUVEAU" : c?.statutRefId ?? "",
    // Dossier antérieur à la sélection multiple : son produit unique devient le premier de la liste.
    produitIds: record?.produitIds?.length ? record.produitIds : record?.produitId ? [record.produitId] : [],
    produitAutre: record?.produitAutre ?? "",
    produitDistributeur: record?.produitDistributeur ?? "",
    distributeurId: record?.distributeurId ?? "",
    distributeurAutre: record?.distributeurAutre ?? "",
    encaissement: numStr(record?.encaissement),
    prime: numStr(record?.prime),
    natureRemuneration: record?.natureRemuneration ?? "",
    note: (kind === "devis" ? d?.notes : c?.notesInternes) ?? "",
    siteOrigine: (record ? record.siteOrigine : defaultClient?.siteOrigine) ?? "",
    sourceAutre: record?.sourceAutre ?? "",
    montantEstime: numStr(d?.montantEstime),
    probabilite: numStr(d?.probabilite),
    dateRelance: dateInput(d?.dateRelance),
    motifPerte: d?.motifPerte ?? "",
    dateSouscription: dateInput(c?.dateSouscription),
    dateEffet: dateInput(c?.dateEffet),
    dureeJours: numStr(c?.dureeJours),
    dateDebut: dateInput(c?.dateDebut),
    dateFin: dateInput(c?.dateFin),
    dateResiliation: dateInput(c?.dateResiliation),
    motifResiliation: c?.motifResiliation ?? "",
    dateRappel: dateInput(c?.dateRappel),
  }
}

// Duplication : le nouveau dossier reprend toutes les informations de l'original
// (client, statut, dates, montants, détails, note…) sauf son numéro, attribué à
// nouveau à l'enregistrement. Il est créé sans aucun lien avec l'original.
function duplicateState(kind: Kind, source: Dossier): FormState {
  const state = initialState(kind, source)
  // Copie d'un devis gagné : elle repart de « Nouveau », sinon l'enregistrer créerait un contrat.
  const statut = kind === "devis" && state.statut === "GAGNE" ? "NOUVEAU" : state.statut
  return { ...state, statut, numero: "" }
}

function RefSelect({ value, onChange, options, placeholder = "Aucun" }: { value: string; onChange: (v: string) => void; options: Reference[]; placeholder?: string }) {
  return (
    <Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
      <SelectTrigger className="w-full"><SelectValue placeholder={placeholder} /></SelectTrigger>
      <SelectContent>
        <SelectItem value="__none">{placeholder}</SelectItem>
        {options.map((o) => (
          <SelectItem key={o.id} value={o.id}>{o.nom}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

// Création / modification d'un devis ou d'un contrat, en plein écran. Tous les
// champs sont optionnels ; chaque catégorie a son propre formulaire (catalogue
// lib/admin/categories.ts) ; un nouveau client saisi ici est créé par le CRM
// avec le dossier. Après enregistrement : `retour` ou la fiche du dossier.
export function DossierForm({
  kind,
  record,
  defaultClient,
  duplicateFrom,
  retour,
}: {
  kind: Kind
  record?: Dossier | null
  defaultClient?: ClientRecord | null
  // Dossier copié dans un nouveau formulaire de création (aucun lien conservé).
  duplicateFrom?: Dossier | null
  retour?: string
}) {
  const router = useRouter()
  const isEdit = !!record
  const [state, setState] = useState<FormState>(() =>
    duplicateFrom && !record ? duplicateState(kind, duplicateFrom) : initialState(kind, record, defaultClient)
  )
  const [client, setClient] = useState<ClientRecord | null>(record?.client ?? duplicateFrom?.client ?? defaultClient ?? null)
  const [newClient, setNewClient] = useState<ClientFormValues | null>(null)
  const [audioFiles, setAudioFiles] = useState<File[]>([])
  const [refs, setRefs] = useState<{ statuts: Reference[]; produits: Reference[]; distributeurs: Reference[] }>({
    statuts: [],
    produits: [],
    distributeurs: [],
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmStatut, setConfirmStatut] = useState(false)
  const [notifierClient, setNotifierClient] = useState(true)

  useEffect(() => {
    fetch("/api/admin/crm/contrats?full=1&page=1")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setRefs({ statuts: data.statuts ?? [], produits: data.produits ?? [], distributeurs: data.distributeurs ?? [] })
      })
      .catch(() => {})
  }, [])

  const listHref = kind === "devis" ? "/admin-panel/quotes" : "/admin-panel/contracts"
  const cancelHref = retour ?? (record ? `${listHref}/${record.id}` : duplicateFrom ? `${listHref}/${duplicateFrom.id}` : listHref)

  // Client choisi dans la liste : sa source pré-remplit celle du dossier si elle est vide.
  function pickClient(c: ClientRecord | null) {
    setClient(c)
    if (c?.siteOrigine) setState((s) => (s.siteOrigine ? s : { ...s, siteOrigine: c.siteOrigine ?? "" }))
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setState((s) => ({ ...s, [key]: value }))
  const text = (key: keyof FormState) => ({
    value: state[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never),
  })

  const encaissement = toNum(state.encaissement)
  const prime = toNum(state.prime)
  const honoraires = encaissement === null ? null : Math.round((encaissement - (prime ?? 0)) * 100) / 100

  const categorieDef = state.categorie ? CATEGORIES[state.categorie] : null

  // « Autre » choisi dans une liste : un champ de précision libre apparaît en dessous.
  const produitAutreChoisi = state.produitIds.some((id) => isAutre(refs.produits.find((p) => p.id === id)))
  const distributeurAutreChoisi = isAutre(refs.distributeurs.find((d) => d.id === state.distributeurId))
  // Sous-catégories proposées : celles de la branche quand elle les restreint (Professionnel).
  const sousCategoriesProposees = categorieDef?.sousCategories?.filter((o) => {
    const limite = state.branche ? SOUS_CATEGORIES_PAR_BRANCHE[state.branche] : undefined
    return !limite || limite.includes(o.value) || o.value === state.sousCategorie
  })

  // Branche choisie : le formulaire de détails correspondant s'affiche. Les détails déjà saisis sont conservés.
  function pickBranche(value: string) {
    const branche = value === "__none" ? "" : (value as Branche)
    setState((s) => {
      if (!branche) return { ...s, branche: "", brancheAutre: "" }
      const f = formulairePourBranche(branche)
      const memeFormulaire = f.categorie === s.categorie && (!f.sousCategorie || f.sousCategorie === s.sousCategorie)
      return {
        ...s,
        branche,
        brancheAutre: branche === "AUTRE" ? s.brancheAutre : "",
        categorie: f.categorie,
        sousCategorie: memeFormulaire ? s.sousCategorie : f.sousCategorie ?? "",
      }
    })
  }

  // Produits choisis. En assurance temporaire, le premier produit renseigne le type de véhicule s'il est vide.
  function pickProduits(ids: string[]) {
    setState((s) => {
      let sousCategorie = s.sousCategorie
      if (s.categorie === "TEMPASSUR" && !sousCategorie) {
        const premier = ids.map((id) => typeVehiculePourProduit(refs.produits.find((p) => p.id === id)?.nom)).find(Boolean)
        if (premier) sousCategorie = premier
      }
      return { ...s, produitIds: ids, sousCategorie }
    })
  }

  // Contrat : marque/modèle/immatriculation -> colonnes ; date d'effet/durée
  // -> section Dates (évite de les saisir deux fois).
  const hiddenKeys = kind === "contrat" ? ["dateEffet", "duree"] : []
  const getValue = (f: FieldDef) =>
    kind === "contrat" && f.contratColumn && f.contratColumn in state.columns
      ? state.columns[f.contratColumn as ColumnKey]
      : state.details[f.key]
  const setValue = (f: FieldDef, value: unknown) => {
    if (kind === "contrat" && f.contratColumn && f.contratColumn in state.columns) {
      setState((s) => ({ ...s, columns: { ...s.columns, [f.contratColumn as ColumnKey]: String(value ?? "") } }))
    } else {
      setState((s) => ({ ...s, details: { ...s.details, [f.key]: value } }))
    }
  }

  const statutChanged = useMemo(
    () => kind === "contrat" && isEdit && state.statut !== ((record as ContratRecord | undefined)?.statutRefId ?? ""),
    [kind, isEdit, state.statut, record]
  )

  function buildPayload(notify: boolean) {
    // Détails vides retirés pour ne stocker que ce qui a été saisi.
    const details = Object.fromEntries(Object.entries(state.details).filter(([, v]) => v !== "" && v !== null && v !== undefined))
    const clientPart = newClient
      ? { client: toClientPayload(newClient) }
      : client
        ? { clientId: client.id }
        : isEdit
          ? {}
          : { client: {} }
    const common = {
      ...clientPart,
      branche: state.branche || null,
      brancheAutre: state.branche === "AUTRE" ? state.brancheAutre.trim() || null : null,
      categorie: state.categorie || null,
      sousCategorie: state.sousCategorie || null,
      details,
      // `produitId` garde le premier produit pour les écrans, filtres et exports existants.
      produitIds: state.produitIds,
      produitId: state.produitIds[0] ?? null,
      produitAutre: produitAutreChoisi ? state.produitAutre.trim() || null : null,
      produitDistributeur: state.produitDistributeur.trim() || null,
      distributeurId: state.distributeurId || null,
      distributeurAutre: distributeurAutreChoisi ? state.distributeurAutre.trim() || null : null,
      encaissement,
      prime,
      natureRemuneration: state.natureRemuneration || null,
      siteOrigine: state.siteOrigine || null,
      sourceAutre: state.siteOrigine === SOURCE_AUTRE ? state.sourceAutre.trim() || null : null,
    }
    if (kind === "devis") {
      return {
        ...common,
        numero: state.numero.trim() || undefined,
        statutPipeline: state.statut || "NOUVEAU",
        montantEstime: toNum(state.montantEstime),
        probabilite: state.probabilite ? Math.round(Number(state.probabilite)) : null,
        dateRelance: state.dateRelance || null,
        motifPerte: state.motifPerte || null,
        notes: state.note || null,
      }
    }
    return {
      ...common,
      // Numéro vide à la création -> WN-<année>-<8 caractères>, comme les contrats du site ;
      // en modification il reste inchangé.
      numero: state.numero.trim() || (isEdit ? undefined : generateContratNumero()),
      numeroDemande: state.numeroDemande || null,
      statutRefId: state.statut || null,
      notifierClient: notify,
      marque: state.columns.marque || null,
      modele: state.columns.modele || null,
      immatriculation: state.columns.immatriculation || null,
      dateSouscription: state.dateSouscription || null,
      dateEffet: state.dateEffet || null,
      dureeJours: state.dureeJours ? Math.round(Number(state.dureeJours)) : null,
      // Vide à la création -> date d'effet (règle du CRM) ; vide en modification -> inchangée.
      dateDebut: state.dateDebut || undefined,
      dateFin: state.dateFin || undefined,
      dateResiliation: state.dateResiliation || null,
      motifResiliation: state.motifResiliation || null,
      dateRappel: state.dateRappel || null,
      notesInternes: state.note || null,
    }
  }

  async function uploadAudio(saved: Dossier) {
    if (audioFiles.length === 0) return
    const formData = new FormData()
    formData.append(kind === "devis" ? "devisId" : "contratId", saved.id)
    formData.append("libelleAutre", "Audio")
    for (const f of audioFiles) formData.append("file", f)
    const res = await uploadAdminDocuments(formData)
    await ensureOk(res, "Dossier enregistré, mais l'envoi de l'audio a échoué.")
  }

  async function save(notify: boolean) {
    setSaving(true)
    setError(null)
    try {
      const base = kind === "devis" ? "/api/admin/crm/devis" : "/api/admin/crm/contrats"
      const res = await fetch(isEdit ? `${base}/${record!.id}` : base, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildPayload(notify)),
      })
      await ensureOk(res, "Échec de l'enregistrement.")
      const saved = (await res.json()) as Dossier & {
        notification?: { sent: boolean; reason?: string } | null
        // Devis enregistré « Gagné / Transformé » : le CRM a créé son contrat.
        contratCree?: { id: string; numero: string } | null
        contratErreur?: string | null
      }
      await uploadAudio(saved)
      if (saved.notification && !saved.notification.sent) {
        window.alert(`Statut enregistré, mais l'email au client n'a pas été envoyé : ${saved.notification.reason ?? ""}`)
      }
      if (saved.contratErreur) window.alert(saved.contratErreur)
      // Le contrat vient d'être créé : on l'ouvre pour vérifier ses dates et ses montants.
      router.push(saved.contratCree ? `/admin-panel/contracts/${saved.contratCree.id}?cree=devis` : retour ?? `${listHref}/${saved.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
      setSaving(false)
      throw err
    }
  }

  // Devis passé à « Gagné / Transformé » alors qu'il n'a pas encore de contrat : le CRM le crée.
  const devisRecord = kind === "devis" ? (record as DevisRecord | undefined) : undefined
  const creeraContrat =
    kind === "devis" && state.statut === "GAGNE" && !devisRecord?.contratId && devisRecord?.statutPipeline !== "GAGNE"

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault()
    if (statutChanged) {
      setConfirmStatut(true)
      return
    }
    save(false).catch(() => {})
  }

  const label = kind === "devis" ? "devis" : "contrat"
  const nouveauStatutNom = refs.statuts.find((s) => s.id === state.statut)?.nom ?? "Aucun"

  return (
    <FormPage
      title={
        isEdit
          ? `Modifier le ${label}${record?.numero ? ` ${record.numero}` : ""}`
          : duplicateFrom
            ? `Nouveau ${label} (copie${duplicateFrom.numero ? ` de ${duplicateFrom.numero}` : ""})`
            : `Nouveau ${label}`
      }
      description={
        duplicateFrom && !isEdit
          ? `Copie du ${label}${duplicateFrom.numero ? ` ${duplicateFrom.numero}` : ""} : tout est repris sauf le numéro. Modifiez ce qu'il faut, puis créez-le ; il n'aura aucun lien avec l'original.`
          : "Tous les champs sont optionnels."
      }
      backHref={cancelHref}
      backLabel="Retour"
    >
      <form
        onSubmit={handleSubmit}
        // Entrée dans un champ (recherche de client…) ne doit pas enregistrer le dossier.
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault()
        }}
        className="space-y-4"
      >
        <Section title="Général">
          <FormGrid>
            <Field label="Numéro">
              <Input {...text("numero")} placeholder={isEdit ? "" : "Attribué automatiquement si vide"} />
            </Field>
            {kind === "contrat" ? (
              <Field label="N° de demande"><Input {...text("numeroDemande")} /></Field>
            ) : (
              <Field label="Statut">
                <Select value={state.statut} onValueChange={(v) => set("statut", v)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Object.entries(DEVIS_PIPELINE_LABELS).map(([v, l]) => (
                      <SelectItem key={v} value={v}>{l}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {creeraContrat ? (
                  <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-400">
                    Le contrat sera créé à l&apos;enregistrement, avec les informations de ce devis.
                  </p>
                ) : null}
              </Field>
            )}
            {kind === "contrat" ? (
              <Field label="Statut">
                <RefSelect value={state.statut} onChange={(v) => set("statut", v)} options={refs.statuts} />
              </Field>
            ) : null}
            <Field label="Branche">
              <Select value={state.branche || "__none"} onValueChange={pickBranche}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Aucune</SelectItem>
                  {BRANCHE_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            {state.branche === "AUTRE" ? (
              <Field label="Précisez la branche">
                <Input maxLength={200} {...text("brancheAutre")} />
              </Field>
            ) : null}
            {categorieDef && sousCategoriesProposees ? (
              <Field label={state.categorie === "TEMPASSUR" ? categorieDef.sousCategorieLabel : "Type de dossier (détails à saisir)"}>
                <Select value={state.sousCategorie || "__none"} onValueChange={(v) => set("sousCategorie", v === "__none" ? "" : v)}>
                  <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="__none">—</SelectItem>
                    {sousCategoriesProposees.map((o) => (
                      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : categorieDef && !state.branche ? (
              // Dossier antérieur sans branche, de catégorie « Autre » : son type d'assurance libre reste modifiable.
              <Field label={categorieDef.sousCategorieLabel}>
                <Input {...text("sousCategorie")} />
              </Field>
            ) : null}
            <Field label="Produit">
              <ProduitsPicker value={state.produitIds} onChange={pickProduits} options={refs.produits} branche={state.branche} />
            </Field>
            {produitAutreChoisi ? (
              <Field label="Précisez le produit">
                <Input maxLength={200} {...text("produitAutre")} />
              </Field>
            ) : null}
            <Field label="Produit distributeur">
              <Input maxLength={200} placeholder="Nom exact sur l’extranet du distributeur" {...text("produitDistributeur")} />
            </Field>
            <Field label="Distributeur">
              <RefSelect value={state.distributeurId} onChange={(v) => set("distributeurId", v)} options={refs.distributeurs} />
            </Field>
            {distributeurAutreChoisi ? (
              <Field label="Précisez le distributeur">
                <Input maxLength={200} {...text("distributeurAutre")} />
              </Field>
            ) : null}
            <Field label="Source">
              <Select value={state.siteOrigine || "__none"} onValueChange={(v) => set("siteOrigine", v === "__none" ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">Non renseignée</SelectItem>
                  {/* La valeur déjà enregistrée reste proposée, même si elle n'est plus dans la liste. */}
                  <SourceSelectItems keep={[record?.siteOrigine, state.siteOrigine]} />
                </SelectContent>
              </Select>
            </Field>
            {state.siteOrigine === SOURCE_AUTRE ? (
              <Field label="Précisez la source">
                <Input maxLength={200} {...text("sourceAutre")} />
              </Field>
            ) : null}
            {kind === "devis" ? (
              <>
                <Field label="Montant estimé (€)"><Input type="number" step="0.01" {...text("montantEstime")} /></Field>
                <Field label="Probabilité (%)"><Input type="number" min={0} max={100} {...text("probabilite")} /></Field>
                <Field label="Date de relance"><Input type="date" {...text("dateRelance")} /></Field>
                <Field label="Motif de perte"><Input {...text("motifPerte")} /></Field>
              </>
            ) : null}
          </FormGrid>
        </Section>

        <Section title="Client">
          {newClient ? (
            <div className="space-y-3">
              <ClientFields value={newClient} onChange={setNewClient} wide />
              <Button type="button" variant="outline" size="sm" onClick={() => setNewClient(null)}>
                Choisir un client existant
              </Button>
            </div>
          ) : (
            <ClientPicker
              selected={client}
              onChange={pickClient}
              onCreateNew={() => {
                setClient(null)
                setNewClient({ ...toClientForm(null), statutRelation: kind === "contrat" ? "CLIENT" : "PROSPECT" })
              }}
            />
          )}
          {!client && !newClient && !isEdit ? (
            <p className="text-xs text-muted-foreground">Sans client choisi, une fiche client vide sera créée.</p>
          ) : null}
        </Section>

        {categorieDef ? (
          <Section title={state.branche ? `Détails — ${brancheLabel(state.branche, state.brancheAutre)}` : `Détails ${categorieDef.label}`}>
            <CategoryFields
              categorie={categorieDef.value}
              sousCategorie={state.sousCategorie}
              details={state.details}
              getValue={getValue}
              setValue={setValue}
              hiddenKeys={hiddenKeys}
            />
          </Section>
        ) : null}

        {kind === "contrat" ? (
          <Section title="Dates">
            <FormGrid>
              <Field label="Date de souscription"><Input type="date" {...text("dateSouscription")} /></Field>
              <Field label="Date d'effet"><Input type="date" {...text("dateEffet")} /></Field>
              <Field label="Durée (jours)"><Input type="number" {...text("dureeJours")} /></Field>
              <Field label="Date de début"><Input type="date" {...text("dateDebut")} /></Field>
              <Field label="Date de fin"><Input type="date" {...text("dateFin")} /></Field>
              <Field label="Date de rappel"><Input type="date" {...text("dateRappel")} /></Field>
              <Field label="Date de résiliation"><Input type="date" {...text("dateResiliation")} /></Field>
              <Field label="Motif de résiliation" full><Input {...text("motifResiliation")} /></Field>
            </FormGrid>
          </Section>
        ) : null}

        <Section title="Rémunération">
          <FormGrid className="lg:grid-cols-4">
            <Field label="Encaissement (€)"><Input type="number" step="0.01" {...text("encaissement")} /></Field>
            <Field label="Prime (€)"><Input type="number" step="0.01" {...text("prime")} /></Field>
            <Field label="Honoraires (encaissement − prime)">
              <Input readOnly value={honoraires === null ? "—" : currencyFmt(honoraires)} className="bg-muted" />
            </Field>
            <Field label="Nature de rémunération">
              <Select value={state.natureRemuneration || "__none"} onValueChange={(v) => set("natureRemuneration", v === "__none" ? "" : v)}>
                <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none">—</SelectItem>
                  {NATURE_REMUNERATION_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </FormGrid>
        </Section>

        <Section title="Note & audio">
          <Field label="Note"><Textarea rows={5} {...text("note")} /></Field>
          <div className="space-y-1.5">
            <Label className="flex items-center gap-1.5"><Mic className="size-4" /> Fichiers audio</Label>
            <Input
              type="file"
              accept="audio/*"
              multiple
              onChange={(e) => {
                const picked = Array.from(e.target.files ?? [])
                const tooBig = oversizedFiles(picked)
                if (tooBig.length > 0) window.alert(oversizedMessage(tooBig))
                setAudioFiles((prev) => [...prev, ...picked.filter((f) => !tooBig.includes(f))])
                e.target.value = ""
              }}
            />
            {audioFiles.map((f, i) => (
              <div key={`${f.name}-${i}`} className="flex items-center justify-between rounded-md border border-border px-2 py-1 text-xs">
                <span className="truncate">{f.name}</span>
                <Button type="button" variant="ghost" size="icon-sm" onClick={() => setAudioFiles((p) => p.filter((_, j) => j !== i))}>
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            ))}
            {isEdit ? <p className="text-xs text-muted-foreground">Les audios déjà enregistrés sont gérés depuis la fiche.</p> : null}
          </div>
        </Section>

        <FormActions error={error}>
          <Button type="button" variant="outline" asChild>
            <Link href={cancelHref}>Annuler</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Enregistrement..." : isEdit ? "Enregistrer les modifications" : `Créer le ${label}`}
          </Button>
        </FormActions>
      </form>

      <ConfirmDialog
        open={confirmStatut}
        onOpenChange={setConfirmStatut}
        title="Changer le statut du contrat"
        description={`Le statut passera à « ${nouveauStatutNom} ».`}
        confirmLabel="Confirmer et enregistrer"
        onConfirm={() => save(notifierClient)}
      >
        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={notifierClient} onCheckedChange={(v) => setNotifierClient(v === true)} />
          Notifier le client par email
        </label>
      </ConfirmDialog>
    </FormPage>
  )
}
