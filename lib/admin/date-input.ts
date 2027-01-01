// Valeur d'un <input type="date"> (AAAA-MM-JJ) à partir d'une date renvoyée par le CRM.
// Une date « pure » (naissance, début…) est stockée à minuit UTC : on garde ce jour-là.
// Un horodatage (souscription à 00:18 heure de Paris = 23:18 UTC la veille) est lu en
// heure de Paris, comme par le CRM, même depuis un ordinateur réglé sur un autre fuseau.
export function dateInputValue(value: string | null | undefined): string {
  if (!value) return ""
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return ""
  const utcMidnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 && d.getUTCMilliseconds() === 0
  if (utcMidnight) return d.toISOString().slice(0, 10)
  return d.toLocaleDateString("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" })
}

// Dates d'effet, de début et de fin : heure de Paris rangée telle quelle (voir dateContratFmt).
export function dateContratInput(value: string | null | undefined): { jour: string; heure: string } {
  const d = value ? new Date(value) : null
  if (!d || Number.isNaN(d.getTime())) return { jour: "", heure: "" }
  return { jour: d.toISOString().slice(0, 10), heure: d.toISOString().slice(11, 16) }
}

/** Fin d'un contrat : effet + durée, à la même heure affichée (même calcul que le CRM, qui fait foi). */
export function finContrat(jour: string, heure: string, dureeJours: number): string | null {
  const d = new Date(`${jour}T${heure || "00:00"}:00Z`)
  if (Number.isNaN(d.getTime()) || !Number.isInteger(dureeJours) || dureeJours <= 0) return null
  d.setUTCDate(d.getUTCDate() + dureeJours)
  return d.toISOString()
}
