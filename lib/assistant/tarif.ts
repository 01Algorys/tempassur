// Outil « calculer_tarif » de l'assistant : les prix viennent toujours de la grille officielle
// (lib/pricing.ts), jamais du modèle.
import { z } from "zod"

import messages from "@/messages/fr.json"
import type { Outil } from "@/lib/assistant/mistral"
import type { LienAssistant } from "@/lib/assistant/types"
import { PRODUCT_ROUTES } from "@/lib/constants"
import {
  areOptionsEligible,
  calculatePrice,
  getAvailableDurations,
  getPricingConfig,
  type FormulaSelection,
} from "@/lib/pricing"
import { CV_TIER_OPTIONS, PTAC_TIER_OPTIONS, QUAD_SUBTYPE_OPTIONS } from "@/lib/pricing-data"
import { VEHICLE_SLUGS } from "@/types"

const PUISSANCES = ["moins-16cv", "moins-30cv", "plus-30cv"] as const
const POIDS = ["moins-3500kg", "plus-3500kg"] as const
const QUADS = ["voiturette-sans-permis", "buggy", "quad-avec-permis"] as const
const OPTIONS = ["assistance", "garantie_conducteur", "extension_pays"] as const

const LIBELLES: Record<string, string> = {
  "moins-16cv": "moins de 16 CV",
  "moins-30cv": "de 16 à 29 CV",
  "plus-30cv": "30 CV et plus",
  "moins-3500kg": "PTAC jusqu'à 3,5 t",
  "plus-3500kg": "PTAC de plus de 3,5 t",
  "voiturette-sans-permis": "voiturette sans permis",
  buggy: "buggy",
  "quad-avec-permis": "quad avec permis",
  optionAssistance: "assistance",
  optionGarantieConducteur: "garantie du conducteur",
  optionExtensionTn: "extension de pays",
}

export const OUTIL_TARIF: Outil = {
  type: "function",
  function: {
    name: "calculer_tarif",
    description:
      "Donne le prix exact d'une assurance TempAssur selon la grille officielle. À appeler pour toute question de prix ou de durée disponible. Ne renseigner que ce que le visiteur a précisé : sans la puissance ou le type, l'outil renvoie un prix par cas.",
    parameters: {
      type: "object",
      properties: {
        categorie: {
          type: "string",
          enum: [...VEHICLE_SLUGS],
          description:
            "automobiles = voitures et utilitaires de moins de 3,5 t ; assurance-frontiere = véhicule immatriculé hors des 35 pays couverts",
        },
        duree_jours: { type: "integer", minimum: 1, description: "1 semaine = 8 jours, 1 mois = 30 jours, 3 mois = 90 jours" },
        puissance: { type: "string", enum: [...PUISSANCES], description: "Puissance fiscale : moins de 16 CV, 16 à 29 CV, 30 CV et plus" },
        poids: { type: "string", enum: [...POIDS], description: "Camping-car uniquement" },
        type_quad: { type: "string", enum: [...QUADS], description: "Quadricycle uniquement" },
        dom_tom: { type: "boolean", description: "true si résidence ou immatriculation en outre-mer (DOM-TOM)" },
        options: { type: "array", items: { type: "string", enum: [...OPTIONS] }, description: "Automobiles en métropole uniquement" },
      },
      required: ["categorie", "duree_jours"],
    },
  },
}

// Les modèles renvoient parfois null pour un champ facultatif.
const facultatif = <T extends z.ZodType>(schema: T) => schema.nullish().transform((v) => v ?? undefined)

// Strict : une précision mal nommée doit être signalée, pas ignorée en donnant un autre prix.
const parametres = z.strictObject({
  categorie: z.enum(VEHICLE_SLUGS),
  duree_jours: z.coerce.number().int().min(1).max(3650),
  puissance: facultatif(z.enum(PUISSANCES)),
  poids: facultatif(z.enum(POIDS)),
  type_quad: facultatif(z.enum(QUADS)),
  dom_tom: facultatif(z.boolean()),
  options: facultatif(z.array(z.enum(OPTIONS))),
})

export function calculerTarif(arguments_: string): { resultat: Record<string, unknown>; lien?: LienAssistant } {
  let brut: unknown
  try {
    brut = JSON.parse(arguments_)
  } catch {
    return { resultat: { erreur: "Paramètres illisibles." } }
  }
  const lus = parametres.safeParse(brut)
  if (!lus.success) return { resultat: { erreur: `Paramètres invalides (${lus.error.issues.map((i) => i.path.join(".") || i.message).join(", ")}). Corriger, ou demander la catégorie du véhicule et la durée.` } }

  const { categorie, duree_jours: duree, puissance, poids, type_quad, dom_tom: isDomTom = false, options = [] } = lus.data
  const config = getPricingConfig(categorie)
  const optionsPossibles = areOptionsEligible(categorie, isDomTom)

  // Un cas par sous-catégorie non précisée.
  const liste = <T extends string>(utile: boolean, choisi: T | undefined, toutes: { value: T }[]): (T | undefined)[] =>
    !utile ? [undefined] : choisi ? [choisi] : toutes.map((o) => o.value)
  const cas = liste(config.needsPtacTier, poids, PTAC_TIER_OPTIONS).flatMap((ptacTier) =>
    // Au-delà de 3,5 t, le prix d'un camping-car ne dépend pas de la puissance.
    liste(config.needsCvTier && ptacTier !== "plus-3500kg", puissance, CV_TIER_OPTIONS).flatMap((cvTier) =>
      liste(config.needsQuadSubtype, type_quad, QUAD_SUBTYPE_OPTIONS).map((quadSubtype) => ({ ptacTier, cvTier, quadSubtype }))
    )
  )

  const prix = cas.map((c) => {
    const selection: FormulaSelection = {
      ...c,
      duree,
      isDomTom,
      optionAssistance: options.includes("assistance"),
      optionGarantieConducteur: options.includes("garantie_conducteur"),
      optionExtensionTn: options.includes("extension_pays"),
    }
    const nom = [c.ptacTier, c.cvTier, c.quadSubtype].filter(Boolean).map((v) => LIBELLES[v as string]).join(", ")
    const calcul = calculatePrice(categorie, selection)
    if (!calcul) {
      const durees = getAvailableDurations(categorie, selection)
      const superieure = durees.find((d) => d > duree)
      return {
        ...(nom ? { cas: nom } : {}),
        indisponible: `Pas de contrat de ${duree} jours.`,
        duree_superieure_la_plus_proche: superieure
          ? { jours: superieure, total_euros: calculatePrice(categorie, { ...selection, duree: superieure })?.total }
          : null,
        durees_disponibles_en_jours: durees,
      }
    }
    const demandees = { assistance: "optionAssistance", garantie_conducteur: "optionGarantieConducteur", extension_pays: "optionExtensionTn" } as const
    const absentes = options.filter((o) => !calcul.lines.some((l) => l.key === demandees[o])).map((o) => LIBELLES[demandees[o]])
    return {
      ...(nom ? { cas: nom } : {}),
      total_euros: calcul.total,
      ...(calcul.lines.length
        ? {
            dont_base_euros: calcul.basePrice,
            dont_options_euros: Object.fromEntries(calcul.lines.map((l) => [LIBELLES[l.key], l.amount])),
          }
        : {}),
      ...(absentes.length ? { options_non_disponibles: absentes } : {}),
    }
  })

  const label = (messages.vehicleTypes as Record<string, { label: string }>)[categorie].label
  const disponible = prix.some((p) => "total_euros" in p)
  return {
    resultat: {
      categorie: label,
      duree_jours: duree,
      zone: isDomTom ? "DOM-TOM" : "France métropolitaine",
      prix,
      ...(options.length && !optionsPossibles ? { remarque: "Les options n'existent que pour l'automobile, en métropole." } : {}),
    },
    lien: { label, href: `${PRODUCT_ROUTES[categorie]}${disponible ? `?duree=${duree}` : ""}` },
  }
}
