// Guide « assurance temporaire » de la page d'accueil (français uniquement, comme les pages
// d'atterrissage). Il répond aux questions que se pose un conducteur avant de souscrire :
// définition, prix, conditions, cas d'usage, pays. Les prix sont lus dans la grille tarifaire
// officielle au build : une durée retirée de la grille fait échouer le build plutôt que
// d'afficher un tarif inventé.

import { PRODUCT_ROUTES } from "@/lib/constants"
import { LANDING_PAGES, type DurationLandingSlug } from "@/lib/landing-content"
import { calculatePrice } from "@/lib/pricing"
import { USE_CASE_CONDITIONS } from "@/lib/use-case-content"

const euro = new Intl.NumberFormat("fr-FR", {
  style: "currency",
  currency: "EUR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

function autoPrice(duree: number): number {
  const price = calculatePrice("automobiles", { cvTier: "moins-16cv", duree, isDomTom: false })?.basePrice
  if (price == null) throw new Error(`No automobile tariff for moins-16cv / ${duree} days`)
  return price
}

const DURATIONS: { duree: number; label: string; slug: DurationLandingSlug }[] = [
  { duree: 1, label: "1 jour", slug: "auto-1-jour" },
  { duree: 3, label: "3 jours (week-end)", slug: "auto-week-end" },
  { duree: 8, label: "8 jours (1 semaine)", slug: "auto-1-semaine" },
  { duree: 15, label: "15 jours", slug: "auto-15-jours" },
  { duree: 30, label: "30 jours (1 mois)", slug: "auto-1-mois" },
  { duree: 90, label: "90 jours (3 mois)", slug: "auto-3-mois" },
]

export interface HomeGuideLink {
  label: string
  href: string
}

export const HOME_GUIDE = {
  eyebrow: "Guide",
  title: "Assurance auto temporaire : l’essentiel à savoir",
  description:
    "Définition, prix, conditions et démarches : ce qu’il faut savoir avant d’assurer un véhicule pour quelques jours ou quelques semaines.",

  definition: {
    heading: "Qu’est-ce qu’une assurance temporaire ?",
    paragraphs: [
      "L’assurance temporaire, aussi appelée assurance provisoire ou assurance courte durée, couvre un véhicule pour une période fixée à l’avance, de 1 à 90 jours. Elle répond à l’obligation d’assurance de tout véhicule à moteur (article L211-1 du Code des assurances), sans engagement annuel : le contrat prend fin à la date prévue, sans tacite reconduction ni résiliation à envoyer.",
      "L’assurance auto temporaire TempAssur inclut la responsabilité civile et la défense pénale et recours. Pour une voiture, la garantie du conducteur, l’assistance et une extension de pays s’ajoutent en option. L’attestation est envoyée par e-mail ou WhatsApp dès le paiement et la signature électronique.",
    ],
    links: [
      { label: "Les garanties en détail", href: "/blog/garanties-assurance-auto-provisoire" },
      { label: "Assurance temporaire voiture", href: PRODUCT_ROUTES.automobiles },
    ] satisfies HomeGuideLink[],
    // Sources officielles citées dans le texte (liens externes).
    sources: [
      {
        label: "Code des assurances, article L211-1 : l’obligation de s’assurer (Légifrance)",
        href: "https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006073984/LEGISCTA000006157480/",
      },
      { label: "Registre des intermédiaires en assurance (ORIAS), n° 24004933", href: "https://www.orias.fr" },
    ] satisfies HomeGuideLink[],
  },

  prices: {
    heading: "Combien coûte une assurance auto temporaire ?",
    paragraph: `Le prix dépend de la durée et de la puissance fiscale du véhicule. Plus la durée est longue, plus le coût par jour baisse : de ${euro.format(autoPrice(1))} pour une journée à ${euro.format(autoPrice(90) / 90)} par jour sur 90 jours, pour une voiture de moins de 16 CV.`,
    columns: ["Durée", "Prix à partir de", "Soit par jour"],
    rows: DURATIONS.map(({ duree, label, slug }) => ({
      label,
      href: LANDING_PAGES[slug].route,
      price: euro.format(autoPrice(duree)),
      perDay: euro.format(autoPrice(duree) / duree),
    })),
    note: "Tarif de base en France métropolitaine pour une voiture de moins de 16 CV, hors options. Les tarifs des autres puissances, des autres véhicules et des DOM-TOM figurent sur la page Tarifs.",
    links: [{ label: "Tous les tarifs", href: "/tarifs" }] satisfies HomeGuideLink[],
  },

  eligibility: {
    heading: "Qui peut souscrire une assurance temporaire ?",
    paragraphs: [
      `${USE_CASE_CONDITIONS}`,
      "Deux documents suffisent : le permis de conduire (recto et verso) et la carte grise du véhicule. Vous choisissez la date et l’heure de prise d’effet : tout de suite, ou plus tard si vous anticipez.",
    ],
  },

  situations: {
    heading: "Dans quels cas choisir une assurance provisoire ?",
    paragraph:
      "L’assurance temporaire sert quand un contrat annuel n’a pas de sens : le besoin est ponctuel, ou le véhicule n’a pas encore d’assurance définitive.",
    items: [
      { label: "Voiture achetée le week-end : repartir assuré le jour même", href: "/blog/voiture-achetee-week-end-assurance-jour-meme" },
      { label: "Sortie de fourrière : l’attestation à présenter", href: "/blog/assurance-sortie-fourriere" },
      { label: "Véhicule en plaques WW ou en cours d’immatriculation", href: "/blog/souscrire-assurance-temporaire-plaque-ww" },
      { label: "Véhicule immatriculé à l’étranger : l’assurance frontière", href: PRODUCT_ROUTES["assurance-frontiere"] },
      { label: "Remorque, caravane ou semi-remorque à déplacer", href: "/blog/assurance-temporaire-caravane-remorque-semi" },
    ] satisfies HomeGuideLink[],
  },

  countries: {
    heading: "Où êtes-vous couvert ?",
    paragraph:
      "En France et dans 35 pays, avec la même liste pour l’assurance temporaire et l’assurance frontière. Pour une voiture, une option étend la couverture à 7 pays supplémentaires, dont le Maroc, la Tunisie et la Turquie.",
    links: [
      { label: "Pays couverts", href: "/pays-couverts" },
      { label: LANDING_PAGES.maroc.label, href: LANDING_PAGES.maroc.route },
      { label: LANDING_PAGES.tunisie.label, href: LANDING_PAGES.tunisie.route },
      { label: LANDING_PAGES.turquie.label, href: LANDING_PAGES.turquie.route },
      { label: LANDING_PAGES.algerie.label, href: LANDING_PAGES.algerie.route },
    ] satisfies HomeGuideLink[],
  },

  versus: {
    heading: "Assurance temporaire ou assurance annuelle ?",
    paragraph:
      "L’assurance temporaire couvre un besoin limité dans le temps : quelques jours pour un trajet, quelques semaines en attendant une immatriculation ou une vente. Pour un véhicule utilisé toute l’année, un contrat annuel reste la solution adaptée. Les contrats temporaires sont à durée ferme : une fois la garantie en vigueur, ils ne peuvent être ni annulés ni remboursés.",
    links: [{ label: "Temporaire ou annuelle : comment choisir", href: "/blog/assurance-temporaire-vs-annuelle" }] satisfies HomeGuideLink[],
  },
}
