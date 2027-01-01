import { getCountryLabel, getCountryOptions } from "@/lib/countries"

// Pays dans le panel : enregistrés en code ISO. Les fiches plus anciennes contiennent aussi des noms
// français ou du texte libre : ils se lisent et se comparent ici, sans être réécrits.

/** Texte comparable : sans accent, sans majuscule, sans ponctuation. */
export const texteSimple = (v: string) =>
  v
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()

/** France en tête, puis les autres pays. */
export const PAYS = getCountryOptions("fr").map(({ code }) => {
  const label = getCountryLabel(code, "fr", code)
  return { code, label, recherche: texteSimple(label) }
})

const CODE_PAR_NOM = new Map([...PAYS.map((p): [string, string] => [p.recherche, p.code]), ["tchequie", "CZ"], ["france metropolitaine", "FR"]])

/** Code ISO d'un pays écrit en code ou en nom français ; null si on ne le reconnaît pas. */
export function codePays(valeur: string | null | undefined): string | null {
  const v = valeur?.trim() ?? ""
  const code = v.toUpperCase()
  return PAYS.some((p) => p.code === code) ? code : CODE_PAR_NOM.get(texteSimple(v)) ?? null
}

/** Nom à afficher ; un texte non reconnu ressort tel quel. */
export function paysLabel(valeur: string | null | undefined): string {
  if (valeur === "OTHER") return "Autre pays (ancienne valeur)"
  const code = codePays(valeur)
  return PAYS.find((p) => p.code === code)?.label ?? valeur ?? ""
}
