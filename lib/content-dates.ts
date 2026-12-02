// Dates affichées sur le site pour que les lecteurs (et les moteurs de réponse) sachent de
// quand date l'information. À mettre à jour à chaque changement de la grille tarifaire
// (lib/pricing-data.ts) : c'est ce que dit la mention « Grille tarifaire en vigueur depuis le ».
export const PRICING_IN_EFFECT_SINCE = "2026-11-06"

export function formatContentDate(isoDate: string, locale: string): string {
  return new Date(`${isoDate}T12:00:00Z`).toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })
}
