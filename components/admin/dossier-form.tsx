"use client"

import { useEffect, useRef, useState } from "react"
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
import { Champ } from "@/components/admin/champ"
import { ClientPicker } from "@/components/admin/client-picker"
import { ClientFields, clientModifie, toClientForm, toClientPayload, type ClientFormValues } from "@/components/admin/client-fields"
import { CategoryFields } from "@/components/admin/dossier-fields"
import { DossierTemporaire } from "@/components/admin/dossier-temporaire"
import { ImportDocuments, useImportDocuments } from "@/components/admin/import-documents"
import { ChampsLusContext } from "@/components/admin/import-documents-badge"
import { CLES_CLIENT, CLES_CONDUCTEUR, CLES_VEHICULE, champDossier, type ValeursFormulaire } from "@/components/admin/import-documents-propositions"
import { ProduitsPicker } from "@/components/admin/produits-picker"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { oversizedFiles, oversizedMessage, uploadAdminDocuments } from "@/lib/admin/upload-documents"
import {
  ASSURE_DIFFERENT,
  CATEGORIES,
  CLES_ASSURE,
  NATURE_REMUNERATION_OPTIONS,
  type Categorie,
  type FieldDef,
} from "@/lib/admin/categories"
import { DEVIS_PIPELINE_LABELS, currencyFmt } from "@/lib/admin/labels"
import {
  BRANCHE_OPTIONS,
  SOUS_CATEGORIES_PAR_BRANCHE,
  brancheLabel,
  demandeAssureur,
  formulairePourBranche,
  isAutre,
  typeVehiculePourProduit,
  type Branche,
} from "@/lib/admin/branches"
import { CHAMPS_ANCIENS } from "@/lib/admin/anciennes-valeurs"
import { SOURCE_AUTRE } from "@/lib/admin/sites"
import { SourceSelectItems } from "@/components/admin/source-select-items"
import { generateContratNumero } from "@/lib/admin/contrat-numero"
import { dateContratInput, dateInputValue } from "@/lib/admin/date-input"
import { clientFullName, type ClientRecord, type ContratRecord, type DevisRecord, type Reference } from "@/lib/admin/crm-types"

type Kind = "devis" | "contrat"
type Dossier = DevisRecord | ContratRecord

const dateInput = dateInputValue
const numStr = (v: number | null | undefined) => (v === null || v === undefined ? "" : String(v))
const toNum = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")))

/** Fichier joint dans le formulaire, envoyé après l'enregistrement du dossier. */
export interface FichierJoint {
  file: File
  // Type de document du référentiel (« Permis de conduire »…) ; null : seulement le libellé libre.
  typeDocument: string | null
  libelleAutre: string | null
}

type Details = Record<string, unknown>
const estVide = (v: unknown) => v === "" || v === null || v === undefined

/** Détails à enregistrer : sans les clés vides, ni celles d'un autre conducteur si c'est le souscripteur. */
function detailsSaisis(details: Details): Details {
  const autreConducteur = details[ASSURE_DIFFERENT] === true
  return Object.fromEntries(
    Object.entries(details).filter(([cle, v]) => !estVide(v) && (autreConducteur || !CLES_ASSURE.includes(cle))),
  )
}

/** Clés changées depuis `avant` ; null efface la clé. Les autres, même invisibles ici, ne bougent pas. */
function detailsModifies(avant: Details, apres: Details): Details {
  const cles = new Set([...Object.keys(avant), ...Object.keys(apres)])
  return Object.fromEntries(
    [...cles]
      .filter((c) => !(estVide(avant[c]) && estVide(apres[c])) && JSON.stringify(avant[c]) !== JSON.stringify(apres[c]))
      .map((c) => [c, apres[c] ?? null]),
  )
}

// Champs du contrat qui sont de vraies colonnes (et non des clés de details).
type ColumnKey = "marque" | "modele" | "immatriculation"

export interface FormState {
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
  assureur: string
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
  heureEffet: string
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
  const effet = dateContratInput(c?.dateEffet)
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
    assureur: record?.assureur ?? "",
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
    dateEffet: effet.jour,
    heureEffet: effet.heure,
    dureeJours: numStr(c?.dureeJours),
    dateDebut: dateContratInput(c?.dateDebut).jour,
    dateFin: dateContratInput(c?.dateFin).jour,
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
  // Anciens champs en double : la fiche client a la bonne valeur, la copie ne les recrée pas.
  const details = { ...state.details }
  if (state.categorie === "TEMPASSUR") for (const f of CHAMPS_ANCIENS) delete details[f.key]
  return { ...state, statut, numero: "", details }
}

function RefSelect({ id, value, onChange, options, placeholder = "Aucun" }: { id?: string; value: string; onChange: (v: string) => void; options: Reference[]; placeholder?: string }) {
  return (
    <Select value={value || "__none"} onValueChange={(v) => onChange(v === "__none" ? "" : v)}>
      <SelectTrigger id={id} className="w-full"><SelectValue placeholder={placeholder} /></SelectTrigger>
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
  // Dossier déjà en base : celui qu'on modifie, ou celui qui vient d'être créé quand un fichier n'est pas
  // passé. Enregistrer à nouveau le met à jour au lieu d'en créer un second.
  const [enregistre, setEnregistre] = useState<Dossier | null>(record ?? null)
  const isEdit = !!enregistre
  const [state, setState] = useState<FormState>(() =>
    duplicateFrom && !record ? duplicateState(kind, duplicateFrom) : initialState(kind, record, defaultClient)
  )
  const premierClient = record?.client ?? duplicateFrom?.client ?? defaultClient ?? null
  const [client, setClient] = useState<ClientRecord | null>(premierClient)
  // Champs de la fiche du client choisi, modifiables dans le formulaire d'assurance temporaire.
  const [clientValues, setClientValues] = useState<ClientFormValues>(() => toClientForm(premierClient))
  const [newClient, setNewClient] = useState<ClientFormValues | null>(null)
  const [fichiers, setFichiers] = useState<FichierJoint[]>([])
  // Contrat créé avec un devis gagné : on l'ouvre à la fin, même si l'envoi des fichiers a demandé deux essais.
  const contratCree = useRef<string | null>(null)
  // null tant que les listes ne sont pas chargées.
  const [refsChargees, setRefs] = useState<{ statuts: Reference[]; produits: Reference[]; distributeurs: Reference[] } | null>(null)
  const refs = refsChargees ?? { statuts: [], produits: [], distributeurs: [] }
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirmStatut, setConfirmStatut] = useState(false)
  const [notifierClient, setNotifierClient] = useState(true)

  useEffect(() => {
    // Chaque écran lit sa propre rubrique : un compte limité aux devis n'a pas accès aux contrats.
    fetch(`/api/admin/crm/${kind === "devis" ? "devis?full=1&page=1&pageSize=1" : "contrats?full=1&page=1"}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setRefs({ statuts: data.statuts ?? [], produits: data.produits ?? [], distributeurs: data.distributeurs ?? [] })
      })
      .catch(() => {})
  }, [kind])

  const label = kind === "devis" ? "devis" : "contrat"
  const listHref = kind === "devis" ? "/admin-panel/quotes" : "/admin-panel/contracts"
  const cancelHref = retour ?? (enregistre ? `${listHref}/${enregistre.id}` : duplicateFrom ? `${listHref}/${duplicateFrom.id}` : listHref)

  // Client choisi dans la liste : sa source pré-remplit celle du dossier si elle est vide.
  function pickClient(c: ClientRecord | null) {
    setClient(c)
    setClientValues(toClientForm(c))
    if (c?.siteOrigine) setState((s) => (s.siteOrigine ? s : { ...s, siteOrigine: c.siteOrigine ?? "" }))
  }

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setState((s) => ({ ...s, [key]: value }))
  const text = (key: keyof FormState) => ({
    value: state[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set(key, e.target.value as never),
  })

  const encaissement = toNum(state.encaissement)
  const prime = toNum(state.prime)
  // Montants inchangés : les honoraires enregistrés (contrat importé…) restent tels quels.
  const montantsInchanges = enregistre && encaissement === enregistre.encaissement && prime === enregistre.prime
  const honoraires = montantsInchanges
    ? enregistre.honoraires
    : encaissement === null ? null : Math.round((encaissement - (prime ?? 0)) * 100) / 100

  const categorieDef = state.categorie ? CATEGORIES[state.categorie] : null

  // « Autre » choisi dans une liste : un champ de précision libre apparaît en dessous.
  const produitAutreChoisi = state.produitIds.some((id) => isAutre(refs.produits.find((p) => p.id === id)))
  const distributeur =
    refs.distributeurs.find((d) => d.id === state.distributeurId) ??
    [enregistre, duplicateFrom].find((d) => d?.distributeur?.id === state.distributeurId)?.distributeur
  const distributeurAutreChoisi = isAutre(distributeur)
  // Sous-catégories proposées : celles de la branche quand elle les restreint (Professionnel).
  const sousCategoriesProposees = categorieDef?.sousCategories?.filter((o) => {
    const limite = state.branche ? SOUS_CATEGORIES_PAR_BRANCHE[state.branche] : undefined
    return !limite || limite.includes(o.value) || o.value === state.sousCategorie
  })

  // Nouveau dossier d'assurance temporaire : « Encaissement frais courtier » est présélectionné.
  function natureParDefaut(s: FormState, categorie: Categorie) {
    if (categorie === s.categorie) return s.natureRemuneration
    if (categorie === "TEMPASSUR") return s.natureRemuneration || "FRAIS_COURTIER"
    return s.categorie === "TEMPASSUR" && s.natureRemuneration === "FRAIS_COURTIER" ? "" : s.natureRemuneration
  }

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
        natureRemuneration: isEdit ? s.natureRemuneration : natureParDefaut(s, f.categorie),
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

  // Contrat : marque, modèle et immatriculation vont dans ses colonnes.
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

  const temporaire = state.categorie === "TEMPASSUR"

  // Import de documents : il ne remplit que des champs visibles. La fiche d'un client existant ne se modifie
  // ici qu'en assurance temporaire, seul formulaire qui a aussi les champs du véhicule.
  const autreConducteur = temporaire && state.details[ASSURE_DIFFERENT] === true
  const fiche = newClient ?? clientValues
  const valeursImport: ValeursFormulaire = { sousCategorie: state.sousCategorie }
  for (const cle of CLES_CLIENT) valeursImport[cle] = String(fiche[cle as keyof ClientFormValues])
  const champsVisibles: string[] = newClient || (client && temporaire) ? [...CLES_CLIENT] : []
  if (temporaire) champsVisibles.push("sousCategorie")
  for (const champ of [...CLES_VEHICULE, ...CLES_CONDUCTEUR].map(champDossier)) {
    if (!champ) continue
    valeursImport[champ.key] = String(getValue(champ) ?? "")
    if (temporaire && (!champ.showIf || champ.showIf(state.details, state.sousCategorie))) champsVisibles.push(champ.key)
  }
  const imports = useImportDocuments({
    formulaire: valeursImport,
    visibles: champsVisibles,
    ecrire: (valeurs) => {
      for (const [cle, v] of Object.entries(valeurs)) {
        const champ = champDossier(cle)
        if (CLES_CLIENT.includes(cle)) {
          if (newClient) setNewClient((c) => c && { ...c, [cle]: v })
          else setClientValues((c) => ({ ...c, [cle]: v }))
        } else if (cle === "sousCategorie") set("sousCategorie", v)
        else if (champ) setValue(champ, v)
      }
    },
    client,
    autreConducteur,
    fichiers,
    setFichiers,
  })
  const audios = fichiers.filter((f) => f.libelleAutre === "Audio")

  const statutChanged =
    kind === "contrat" && !!enregistre && state.statut !== ((enregistre as ContratRecord).statutRefId ?? "")
  // Date d'effet et durée telles qu'elles sont enregistrées.
  const avant = initialState(kind, enregistre ?? duplicateFrom)
  const effetChange = state.dateEffet !== avant.dateEffet || state.heureEffet !== avant.heureEffet
  // Date de fin à garder telle quelle : celle du contrat tant que ses dates ne changent pas, et celle de
  // l'original pour la copie d'un contrat sans durée. Sinon elle se calcule.
  const contratDeBase = kind === "contrat" ? ((enregistre ?? (state.dureeJours ? null : duplicateFrom)) as ContratRecord | null | undefined) : null
  const finEnregistree = !effetChange && state.dureeJours === avant.dureeJours ? contratDeBase?.dateFin ?? null : null

  // Assurance temporaire : seule la date d'effet est saisie, le CRM calcule le début et la fin. Elle n'est
  // envoyée que si elle a changé, pour que l'heure enregistrée ne bouge jamais d'elle-même.
  function datesTemporaire() {
    const effet = state.dateEffet ? `${state.dateEffet}T${state.heureEffet || "00:00"}` : null
    if (enregistre) return effetChange ? { dateEffet: effet } : {}
    return { dateEffet: effet, dateFin: finEnregistree ?? undefined }
  }
  const datesSaisies = () => ({
    dateEffet: state.dateEffet || null,
    // Vide à la création -> date d'effet (règle du CRM) ; vide en modification -> inchangée.
    dateDebut: state.dateDebut || undefined,
    dateFin: state.dateFin || undefined,
  })

  function buildPayload(notify: boolean) {
    const details = detailsSaisis(state.details)
    const clientPart = newClient
      ? { client: toClientPayload(newClient) }
      : client
        ? { clientId: client.id, clientModifie: clientModifie(client, clientValues) }
        : isEdit
          ? {}
          : { client: {} }
    const common = {
      ...clientPart,
      branche: state.branche || null,
      brancheAutre: state.branche === "AUTRE" ? state.brancheAutre.trim() || null : null,
      categorie: state.categorie || null,
      sousCategorie: state.sousCategorie || null,
      ...(enregistre ? { detailsModifies: detailsModifies(enregistre.details ?? {}, details) } : { details }),
      // `produitId` garde le premier produit pour les écrans, filtres et exports existants.
      produitIds: state.produitIds,
      produitId: state.produitIds[0] ?? null,
      // Listes non chargées : on ne sait pas si « Autre » est choisi, la précision enregistrée ne bouge pas.
      produitAutre: !refsChargees ? undefined : produitAutreChoisi ? state.produitAutre.trim() || null : null,
      produitDistributeur: state.produitDistributeur.trim() || null,
      distributeurId: state.distributeurId || null,
      distributeurAutre: !distributeur && state.distributeurId
        ? undefined
        : distributeurAutreChoisi ? state.distributeurAutre.trim() || null : null,
      // Propre à +Simple : effacé quand le distributeur change.
      assureur: !distributeur && state.distributeurId ? undefined : demandeAssureur(distributeur) ? state.assureur || null : null,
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
      dureeJours: state.dureeJours ? Math.round(Number(state.dureeJours)) : null,
      ...(temporaire ? datesTemporaire() : datesSaisies()),
      dateResiliation: temporaire && !isEdit ? null : state.dateResiliation || null,
      motifResiliation: temporaire && !isEdit ? null : state.motifResiliation || null,
      dateRappel: temporaire && !isEdit ? null : state.dateRappel || null,
      notesInternes: state.note || null,
    }
  }

  // Un envoi par fichier : ceux qui sont passés sortent de la liste, un nouvel essai ne renvoie que les autres.
  async function envoyerFichiers(dossierId: string) {
    for (const f of fichiers) {
      const formData = new FormData()
      formData.append(kind === "devis" ? "devisId" : "contratId", dossierId)
      if (f.typeDocument) formData.append("typeDocumentLabel", f.typeDocument)
      if (f.libelleAutre) formData.append("libelleAutre", f.libelleAutre)
      formData.append("file", f.file)
      try {
        await ensureOk(await uploadAdminDocuments(formData), "")
      } catch (err) {
        const raison = err instanceof Error && err.message ? ` ${err.message}` : ""
        throw new Error(
          `Le ${label} est enregistré, mais le fichier « ${f.file.name} » n'a pas été envoyé.${raison} Enregistrez à nouveau pour reprendre l'envoi, ou retirez le fichier.`,
        )
      }
      setFichiers((liste) => liste.filter((x) => x !== f))
    }
  }

  async function save(notify: boolean) {
    setSaving(true)
    setError(null)
    try {
      const base = kind === "devis" ? "/api/admin/crm/devis" : "/api/admin/crm/contrats"
      // Une ancienne version du CRM ignore une partie de cette modification sans le dire : rien ne lui est envoyé.
      if (enregistre) {
        const actuel = await (await ensureOk(await fetch(`${base}/${enregistre.id}`), "Échec de l'enregistrement.")).json()
        if (!("assureur" in actuel)) {
          throw new Error("Le CRM est en cours de mise à jour : vos modifications ne sont pas encore enregistrées. Gardez cette page ouverte et enregistrez à nouveau dans quelques minutes.")
        }
      }
      const res = await fetch(enregistre ? `${base}/${enregistre.id}` : base, {
        method: enregistre ? "PATCH" : "POST",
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
      // À partir d'ici le dossier existe : si la suite échoue, on repart de ce qui est enregistré.
      const aJour = { ...enregistre, ...saved } as Dossier
      setEnregistre(aJour)
      setState(initialState(kind, aJour))
      setClient(saved.client)
      setClientValues(toClientForm(saved.client))
      setNewClient(null)
      if (saved.contratCree) contratCree.current = saved.contratCree.id
      if (saved.notification && !saved.notification.sent) {
        window.alert(`Statut enregistré, mais l'email au client n'a pas été envoyé : ${saved.notification.reason ?? ""}`)
      }
      if (saved.contratErreur) window.alert(saved.contratErreur)
      await envoyerFichiers(saved.id)
      // Le contrat vient d'être créé : on l'ouvre pour vérifier ses dates et ses montants.
      router.push(contratCree.current ? `/admin-panel/contracts/${contratCree.current}?cree=devis` : retour ?? `${listHref}/${saved.id}`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
      setSaving(false)
      throw err
    }
  }

  // Devis passé à « Gagné / Transformé » alors qu'il n'a pas encore de contrat : le CRM le crée.
  const devisRecord = kind === "devis" ? (enregistre as DevisRecord | null) : null
  const creeraContrat =
    kind === "devis" && state.statut === "GAGNE" && !devisRecord?.contratId && devisRecord?.statutPipeline !== "GAGNE"

  function handleSubmit(e?: React.FormEvent) {
    e?.preventDefault()
    if (imports.blocage) {
      setError(imports.blocage)
      return
    }
    if (statutChanged) {
      setConfirmStatut(true)
      return
    }
    save(false).catch(() => {})
  }

  const nouveauStatutNom = refs.statuts.find((s) => s.id === state.statut)?.nom ?? "Aucun"

  // Champs présents dans les deux mises en page (assurance temporaire, autres branches).
  const champNumero = (
    <>
      <Champ label="Numéro">
        {(id) => <Input id={id} {...text("numero")} placeholder={isEdit ? "" : "Attribué automatiquement si vide"} />}
      </Champ>
      {kind === "contrat" ? <Champ label="N° de demande">{(id) => <Input id={id} {...text("numeroDemande")} />}</Champ> : null}
    </>
  )
  const champStatut =
    kind === "contrat" ? (
      <Champ label="Statut">
        {(id) => <RefSelect id={id} value={state.statut} onChange={(v) => set("statut", v)} options={refs.statuts} />}
      </Champ>
    ) : (
      <Champ
        label="Statut"
        aide={creeraContrat ? "Le contrat sera créé à l’enregistrement, avec les informations de ce devis." : undefined}
      >
        {(id) => (
          <Select value={state.statut} onValueChange={(v) => set("statut", v)}>
            <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(DEVIS_PIPELINE_LABELS).map(([v, l]) => (
                <SelectItem key={v} value={v}>{l}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Champ>
    )
  const champsBranche = (
    <>
      <Champ label="Branche">
        {(id) => (
          <Select value={state.branche || "__none"} onValueChange={pickBranche}>
            <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">Aucune</SelectItem>
              {BRANCHE_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Champ>
      {state.branche === "AUTRE" ? (
        <Champ label="Précisez la branche">
          {(id) => <Input id={id} maxLength={200} {...text("brancheAutre")} />}
        </Champ>
      ) : null}
    </>
  )
  const champsSource = (
    <>
      <Champ label="Source">
        {(id) => (
          <Select value={state.siteOrigine || "__none"} onValueChange={(v) => set("siteOrigine", v === "__none" ? "" : v)}>
            <SelectTrigger id={id} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="__none">Non renseignée</SelectItem>
              {/* La valeur déjà enregistrée reste proposée, même si elle n'est plus dans la liste. */}
              <SourceSelectItems keep={[record?.siteOrigine, state.siteOrigine]} />
            </SelectContent>
          </Select>
        )}
      </Champ>
      {state.siteOrigine === SOURCE_AUTRE ? (
        <Champ label="Précisez la source">
          {(id) => <Input id={id} maxLength={200} {...text("sourceAutre")} />}
        </Champ>
      ) : null}
    </>
  )
  const champsDevis =
    kind === "devis" ? (
      <>
        <Champ label="Montant estimé (€)">{(id) => <Input id={id} type="number" step="0.01" {...text("montantEstime")} />}</Champ>
        <Champ label="Probabilité (%)">{(id) => <Input id={id} type="number" min={0} max={100} {...text("probabilite")} />}</Champ>
        <Champ label="Date de relance">{(id) => <Input id={id} type="date" {...text("dateRelance")} />}</Champ>
        <Champ label="Motif de perte">{(id) => <Input id={id} {...text("motifPerte")} />}</Champ>
      </>
    ) : null
  const champsFinDeContrat = (
    <>
      <Champ label="Date de rappel">{(id) => <Input id={id} type="date" {...text("dateRappel")} />}</Champ>
      <Champ label="Date de résiliation">{(id) => <Input id={id} type="date" {...text("dateResiliation")} />}</Champ>
      <Champ label="Motif de résiliation" full>{(id) => <Input id={id} {...text("motifResiliation")} />}</Champ>
    </>
  )
  function ouvrirNouveauClient() {
    setClient(null)
    setNewClient({ ...toClientForm(null), statutRelation: kind === "contrat" ? "CLIENT" : "PROSPECT" })
  }
  const choixClient = (
    <>
      {newClient ? (
        <Button type="button" variant="outline" size="sm" onClick={() => setNewClient(null)}>
          Choisir un client existant
        </Button>
      ) : (
        <ClientPicker
          selected={client}
          onChange={pickClient}
          onCreateNew={ouvrirNouveauClient}
        />
      )}
      {!client && !newClient && !isEdit ? (
        <p className="text-xs text-muted-foreground">Sans client choisi, une fiche client vide sera créée.</p>
      ) : null}
    </>
  )
  const noteEtFichiers = (
    <>
      <Champ label="Note">{(id) => <Textarea id={id} rows={5} {...text("note")} />}</Champ>
      <div className="space-y-1.5">
        <Label htmlFor="dossier-audio" className="flex items-center gap-1.5"><Mic className="size-4" /> Fichiers audio</Label>
        <Input
          id="dossier-audio"
          type="file"
          accept="audio/*"
          multiple
          onChange={(e) => {
            const picked = Array.from(e.target.files ?? [])
            const tooBig = oversizedFiles(picked)
            if (tooBig.length > 0) window.alert(oversizedMessage(tooBig))
            const ajouts = picked.filter((f) => !tooBig.includes(f)).map((file) => ({ file, typeDocument: null, libelleAutre: "Audio" }))
            setFichiers((prev) => [...prev, ...ajouts])
            e.target.value = ""
          }}
        />
        {audios.map((f, i) => (
          <div key={`${f.file.name}-${i}`} className="flex items-center justify-between rounded-md border border-border px-2 py-1 text-xs">
            <span className="truncate">{f.file.name}</span>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label={`Retirer ${f.file.name}`}
              onClick={() => setFichiers((p) => p.filter((x) => x !== f))}
            >
              <Trash2 className="size-3.5" />
            </Button>
          </div>
        ))}
        {isEdit ? <p className="text-xs text-muted-foreground">Les audios déjà enregistrés sont gérés depuis la fiche.</p> : null}
      </div>
    </>
  )

  return (
    <FormPage
      title={
        isEdit
          ? `Modifier le ${label}${enregistre.numero ? ` ${enregistre.numero}` : ""}`
          : duplicateFrom
            ? `Nouveau ${label} (copie${duplicateFrom.numero ? ` de ${duplicateFrom.numero}` : ""})`
            : `Nouveau ${label}`
      }
      description={
        duplicateFrom && !isEdit
          ? `Copie du ${label}${duplicateFrom.numero ? ` ${duplicateFrom.numero}` : ""} : tout est repris sauf le numéro. Modifiez ce qu'il faut, puis créez-le ; il n'aura aucun lien avec l'original.`
          : temporaire
            ? "Les champs marqués d'un astérisque sont nécessaires pour envoyer le devoir de conseil. Le dossier s'enregistre aussi sans eux."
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
        {error ? <p role="alert" className="sr-only">{error}</p> : null}
        <ImportDocuments
          imports={imports}
          clientNom={client ? clientFullName(client) || null : null}
          precision={
            temporaire
              ? null
              : state.branche
                ? "Pour cette branche, le véhicule et la fiche d’un client existant ne se remplissent pas ici : les fichiers sont joints au dossier."
                : "Choisissez la branche « Assurance temporaire » pour reporter toutes les informations lues."
          }
          onNouveauClient={client || newClient || isEdit ? null : ouvrirNouveauClient}
        />
        <ChampsLusContext.Provider value={imports.sources}>
          {temporaire ? (
            <>
              <Section title="Dossier">
                <FormGrid>
                  {champNumero}
                  {champsBranche}
                </FormGrid>
              </Section>
              <DossierTemporaire
                kind={kind}
                creation={!isEdit}
                state={state}
                set={set}
                getValue={getValue}
                setValue={setValue}
                produits={refs.produits}
                distributeurs={refs.distributeurs}
                distributeur={distributeur}
                pickProduits={pickProduits}
                produitAutreChoisi={produitAutreChoisi}
                honoraires={honoraires}
                finEnregistree={finEnregistree}
                choixClient={choixClient}
                client={newClient ?? (client ? clientValues : null)}
                clientExistant={!newClient}
                onClientChange={newClient ? setNewClient : setClientValues}
                suivi={
                  <>
                    <FormGrid>
                      {champsSource}
                      {champStatut}
                      {champsDevis}
                      {kind === "contrat" ? (
                        <Champ label="Date de souscription">{(id) => <Input id={id} type="date" {...text("dateSouscription")} />}</Champ>
                      ) : null}
                      {kind === "contrat" && isEdit ? champsFinDeContrat : null}
                    </FormGrid>
                    {noteEtFichiers}
                  </>
                }
              />
            </>
          ) : (
            <>
              <Section title="Général">
                <FormGrid>
                  {champNumero}
                  {champStatut}
                  {champsBranche}
                  {categorieDef && sousCategoriesProposees ? (
                    <Field label="Type de dossier (détails à saisir)">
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
                  {champsSource}
                  {champsDevis}
                </FormGrid>
              </Section>

              <Section title="Client">
                {newClient ? <ClientFields value={newClient} onChange={setNewClient} wide /> : null}
                {choixClient}
              </Section>

              {categorieDef ? (
                <Section title={state.branche ? `Détails — ${brancheLabel(state.branche, state.brancheAutre)}` : `Détails ${categorieDef.label}`}>
                  <CategoryFields
                    categorie={categorieDef.value}
                    sousCategorie={state.sousCategorie}
                    details={state.details}
                    getValue={getValue}
                    setValue={setValue}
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
                    {champsFinDeContrat}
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
                {noteEtFichiers}
              </Section>
            </>
          )}
        </ChampsLusContext.Provider>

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
