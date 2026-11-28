// Source d'un devis / contrat / client (champ `siteOrigine` côté CRM) : un site web ou un
// canal hors site (appel entrant, WhatsApp…). Pour un site partenaire, le CRM la renseigne
// automatiquement à partir de la clé API du site. La liste se gère dans Paramètres → Sources.

export type SourceGroupe = "SITE" | "HORS_SITE"

export interface SourceRecord {
  id: string
  /** Valeur enregistrée dans `siteOrigine` ; ne change jamais. */
  code: string
  nom: string
  groupe: SourceGroupe
  ordre: number
  actif: boolean
}

/** La source « Autre » ouvre un champ libre (`sourceAutre`). */
export const SOURCE_AUTRE = "autre"

export const SOURCE_GROUPE_LABELS: Record<SourceGroupe, string> = { SITE: "Sites", HORS_SITE: "Hors site" }

const fallback = (groupe: SourceGroupe, actif: boolean, rows: [string, string][]): SourceRecord[] =>
  rows.map(([code, nom], i) => ({ id: `fallback-${code}`, code, nom, groupe, ordre: (i + 1) * 10, actif }))

// Liste de départ, utilisée tant que celle du CRM n'est pas chargée (ou si elle est injoignable).
export const FALLBACK_SOURCES: SourceRecord[] = [
  ...fallback("SITE", true, [
    ["tempassur", "tempassur.com"],
    ["wnconseil", "wnconseil.com"],
    ["outremer-assur", "assurance-domtom.fr"],
    ["chauffeur-assur", "assurancevtctaxi.com"],
    ["decennalefrance", "decennalefrance.fr"],
    ["pretsur", "pretsur.com"],
  ]),
  ...fallback("HORS_SITE", true, [
    ["appel-entrant", "Appel entrant"],
    ["whatsapp", "WhatsApp"],
    ["email", "Email"],
    ["recommandation-client", "Recommandation client"],
    ["apporteur-partenaire", "Apporteur / partenaire"],
    ["reseaux-sociaux", "Réseaux sociaux"],
    ["publicite-google-meta", "Publicité Google ou Meta"],
    [SOURCE_AUTRE, "Autre"],
  ]),
  // Sites déjà présents dans des dossiers : affichés, mais plus proposés dans la liste.
  ...fallback("SITE", false, [
    ["assurtempo", "AssurTempo"],
    ["assurance-eclair", "ExpressAssur"],
    ["transitauto", "TransitAuto"],
    ["minitempo", "MiniTempo"],
    ["escapade-assur", "Escapade Assur"],
    ["convoipro", "ConvoiPro"],
    ["traversee-assur", "Traversée Assur"],
    ["passeport-auto", "GreenPass Insurance"],
    ["cap-frontiere", "EuroBorder Cover"],
  ]),
]

// Liste chargée depuis le CRM (voir lib/admin/use-sources.ts) ; partagée par tout le panneau.
let loaded: SourceRecord[] | null = null

export function setLoadedSources(sources: SourceRecord[]) {
  loaded = sources
}

export function currentSources(): SourceRecord[] {
  return loaded ?? FALLBACK_SOURCES
}

// Couleur de la pastille par site (classes Tailwind), gris pour les autres sources.
export const SITE_BADGE_CLASSES: Record<string, string> = {
  tempassur: "bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300",
  assurtempo: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  "assurance-eclair": "bg-orange-100 text-orange-800 dark:bg-orange-950 dark:text-orange-300",
  transitauto: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300",
}

/** Nom affiché d'une source ; un code inconnu de la liste est affiché tel quel. */
export function siteLabel(code: string | null | undefined, sources: SourceRecord[] = currentSources()): string {
  if (!code) return "Non renseignée"
  return sources.find((s) => s.code === code)?.nom ?? FALLBACK_SOURCES.find((s) => s.code === code)?.nom ?? code
}

/** Nom affiché, avec la précision saisie quand la source est « Autre ». */
export function sourceAffiche(
  record: { siteOrigine?: string | null; sourceAutre?: string | null },
  sources: SourceRecord[] = currentSources()
): string {
  if (!record.siteOrigine) return ""
  const label = siteLabel(record.siteOrigine, sources)
  return record.siteOrigine === SOURCE_AUTRE && record.sourceAutre ? `${label} : ${record.sourceAutre}` : label
}

export interface SiteStat {
  site: string | null
  count: number
  encaissement: number
}

export interface SourceOptionGroup {
  label: string
  options: { value: string; label: string }[]
}

/**
 * Options du champ et du filtre « Source », par groupe : les sources actives, puis les
 * valeurs à conserver (`keep`) qui n'y figurent pas — source désactivée ou ancien code déjà
 * enregistré dans un dossier : elle reste sélectionnable, on n'écrase rien.
 */
export function sourceOptionGroups(
  sources: SourceRecord[] = currentSources(),
  keep: (string | null | undefined)[] = []
): SourceOptionGroup[] {
  const actives = sources.filter((s) => s.actif)
  const groups: SourceOptionGroup[] = (["SITE", "HORS_SITE"] as const)
    .map((groupe) => ({
      label: SOURCE_GROUPE_LABELS[groupe],
      options: actives.filter((s) => s.groupe === groupe).map((s) => ({ value: s.code, label: s.nom })),
    }))
    .filter((g) => g.options.length > 0)
  const known = new Set(actives.map((s) => s.code))
  const autres = [...new Set(keep.filter((c): c is string => !!c && !known.has(c)))]
  if (autres.length > 0) {
    groups.push({
      label: "Autres valeurs enregistrées",
      options: autres
        .map((code) => ({ value: code, label: siteLabel(code, sources) }))
        .sort((a, b) => a.label.localeCompare(b.label, "fr", { sensitivity: "base" })),
    })
  }
  return groups
}
