// Numéros de téléphone : même numéro, écritures différentes (06…, +33 6…, 0033…, 33…, +33 (0)6…).
// Les mêmes fonctions existent côté CRM (wane-conseil-api/lib/telephonie/numeros.ts) : les garder identiques.

// Outre-mer : les trois chiffres qui suivent le 0 donnent l'indicatif réel.
const OUTRE_MER: [RegExp, string][] = [
  [/^(590|690|691)/, "590"], // Guadeloupe, Saint-Martin, Saint-Barthélemy
  [/^(594|694)/, "594"], // Guyane
  [/^(596|696|697)/, "596"], // Martinique
  [/^(262|263|269|639|692|693)/, "262"], // La Réunion, Mayotte
]

/** Numéro français sans son 0 (9 chiffres) → forme internationale sans « + ». */
function depuisNational(national: string): string {
  if (national.startsWith("508")) return national // Saint-Pierre-et-Miquelon : 6 chiffres après l'indicatif
  const indicatif = OUTRE_MER.find(([debut]) => debut.test(national))?.[1] ?? "33"
  return indicatif + national
}

/**
 * Forme internationale (« +33601020304 »), ou null si ce n'est pas un numéro joignable (masqué, trop court,
 * numéro étranger écrit sans indicatif). Ne sert qu'à comparer et à appeler : rien n'est réécrit en base.
 */
export function normaliserTelephone(brut: string | null | undefined): string | null {
  const texte = (brut ?? "").replace(/\(0\)/g, "").trim()
  let chiffres = texte.replace(/\D/g, "")
  const international = /^\(?\+/.test(texte) || chiffres.startsWith("00")
  if (chiffres.startsWith("00")) chiffres = chiffres.slice(2)

  if (international || !chiffres.startsWith("0")) {
    const francais = chiffres.match(/^(33|590|594|596|262)0?([1-9]\d{8})$/)
    if (francais) return `+${francais[1] === "33" ? depuisNational(francais[2]) : francais[1] + francais[2]}`
    // 9 chiffres sans indicatif : numéro français dont un tableur a retiré le 0.
    if (!international && /^[1-9]\d{8}$/.test(chiffres)) return `+${depuisNational(chiffres)}`
    const minimum = international ? 8 : 10
    return chiffres.length >= minimum && chiffres.length <= 15 && !chiffres.startsWith("0") ? `+${chiffres}` : null
  }
  return /^0[1-9]\d{8}$/.test(chiffres) ? `+${depuisNational(chiffres.slice(1))}` : null
}

/** Numéro venu de Ringover : toujours international, parfois sans son « + » (352261234 n'est pas un numéro français). */
export const numeroRingover = (brut: string | null | undefined) => normaliserTelephone(brut?.trim().replace(/^[1-9]\d*$/, "+$&"))

/** « +33601020304 » → « 06 01 02 03 04 » ; un numéro étranger garde son indicatif. */
export function afficherNumero(numero: string | null | undefined): string {
  if (!numero) return "Numéro masqué"
  const national = numero.match(/^\+33(\d{9})$/)?.[1]
  return national ? `0${national}`.replace(/(\d{2})(?=\d)/g, "$1 ") : numero
}
