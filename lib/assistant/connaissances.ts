// Base de connaissances de l'assistant : le contenu déjà publié sur le site, découpé en
// passages. Rien n'est recopié à la main : une FAQ, un prix ou une page modifiés sur le site
// changent aussi les réponses au déploiement suivant. Serveur uniquement (messages complets).
import messages from "@/messages/fr.json"
import { BLOG_ARTICLES, type BlogBlock } from "@/lib/blog-content"
import { PRODUCT_ROUTES } from "@/lib/constants"
import { getCountryLabel } from "@/lib/countries"
import {
  COVERED_COUNTRY_CODES,
  EXTENSION_COUNTRY_CODES,
  NEVER_COVERED_COUNTRY_CODES,
} from "@/lib/covered-countries"
import { HOME_GUIDE } from "@/lib/home-guide-content"
import { LANDING_PAGES, type LandingSection } from "@/lib/landing-content"
import { fillPricePlaceholders, getMinPrice, getMinPricePerDay } from "@/lib/pricing"
import { siteConfig } from "@/lib/site"
import { USE_CASE_PAGES } from "@/lib/use-case-content"
import { VEHICLE_SLUGS, type VehicleSlug } from "@/types"

export interface Passage {
  id: string
  /** Titre de la page d'origine, affiché dans le lien proposé au visiteur. */
  page: string
  href: string
  texte: string
}

interface QuestionReponse {
  question: string
  answer: string
}

const LONGUEUR_MAX = 1200

const euro = (n: number) => `${n.toFixed(2).replace(".", ",").replace(",00", "")} €`
const pays = (codes: string[]) => codes.map((c) => getCountryLabel(c, "fr", c)).join(", ")

function nettoyer(texte: string): string {
  return (
    texte
      .replace(/<[^>]+>/g, "")
      // Plusieurs textes du site disent « en France et dans 35 pays » ; la liste officielle
      // (lib/covered-countries.ts) compte 35 pays, France comprise.
      .replace(/en France et dans 35 pays( européens| d['’]Europe et du pourtour méditerranéen)?/gi, "dans 35 pays$1, France comprise")
      .replace(/\s+/g, " ")
      .trim()
  )
}

function construire(): Passage[] {
  const passages: Passage[] = []
  const ajouter = (page: string, href: string, morceaux: (string | undefined | null)[]) => {
    const propres = morceaux.filter((m): m is string => Boolean(m)).map(nettoyer).filter((m) => m && !/\{\w+\}/.test(m))
    let courant = ""
    const pousser = () => {
      if (courant) passages.push({ id: `${href}#${passages.length}`, page, href, texte: courant })
      courant = ""
    }
    for (const morceau of propres) {
      if (courant && courant.length + morceau.length > LONGUEUR_MAX) pousser()
      courant = courant ? `${courant}\n${morceau}` : morceau
    }
    pousser()
  }
  const faq = (page: string, href: string, items: QuestionReponse[]) => {
    for (const { question, answer } of items) ajouter(page, href, [`${question} ${answer}`])
  }

  // Questions fréquentes.
  for (const categorie of messages.faq.categories) faq(messages.faq.heading, "/faq", categorie.items)
  faq(messages.faq.heading, "/faq", [
    {
      question: "Comment souscrire ? Quelles sont les étapes ?",
      answer: messages.home.howItWorks.steps.map((e, i) => `${i + 1}. ${e.title} : ${e.description}`).join(" "),
    },
  ])

  // Une fiche par catégorie de véhicule.
  const libelles = messages.vehicleTypes as Record<VehicleSlug, { label: string; description: string }>
  for (const slug of VEHICLE_SLUGS) {
    const produit = messages.product[slug] as {
      h1: string
      intro: string
      vehiclesParagraph?: string
      guaranteesIncluded: string
      options?: { label: string; description: string }[]
      whereCovered: string
      useCases: string[]
      eligibility: string
      faq: QuestionReponse[]
    }
    const prix = (t: string) => fillPricePlaceholders(t, slug)
    const href = PRODUCT_ROUTES[slug]
    ajouter(produit.h1, href, [
      `${produit.h1} (${libelles[slug].label}). ${prix(produit.intro)}`,
      produit.vehiclesParagraph && `Véhicules concernés : ${prix(produit.vehiclesParagraph)}`,
      `Garanties. ${prix(produit.guaranteesIncluded)}`,
      produit.options
        ? `Options : ${produit.options.map((o) => (o.description ? `${o.label} (${o.description})` : o.label)).join(" ; ")}`
        : "Aucune option n'est proposée pour cette catégorie.",
      `Où êtes-vous couvert ? ${prix(produit.whereCovered)}`,
      `Situations courantes : ${produit.useCases.join(", ")}.`,
      `Conditions : ${prix(produit.eligibility)}`,
      `Prix de départ en métropole, hors options : ${euro(getMinPrice(slug))} pour le contrat le moins cher, à partir de ${euro(getMinPricePerDay(slug))} par jour sur la durée la plus avantageuse.`,
    ])
    faq(produit.h1, href, produit.faq.map((q) => ({ question: `${libelles[slug].label} : ${q.question}`, answer: prix(q.answer) })))
  }

  // Situations (plaque WW, fourrière…) et pages durée / pays.
  for (const page of [...Object.values(USE_CASE_PAGES), ...Object.values(LANDING_PAGES)]) {
    ajouter(page.h1, page.route, [`${page.h1}. ${page.intro}`])
    for (const section of page.sections as LandingSection[]) {
      const { table } = section
      ajouter(page.h1, page.route, [
        `${page.label} : ${section.heading}`,
        ...section.paragraphs,
        ...(section.items ?? []).map((i) => `- ${i}`),
        ...(table?.rows ?? []).map((r) => r.map((v, i) => `${table?.columns[i]} : ${v}`).join(" ; ")),
        table?.note,
      ])
    }
    faq(page.h1, page.route, page.faq)
  }

  // Pays couverts, depuis les listes de référence.
  const pc = messages.pages.paysCouverts
  ajouter("Pays couverts", "/pays-couverts", [
    `Pays couverts par l'assurance temporaire : ${COVERED_COUNTRY_CODES.length} pays, France comprise : ${pays(COVERED_COUNTRY_CODES)}.`,
    pc.partialNote,
    `Avec l'option extension de circulation (automobiles de moins de 3,5 tonnes uniquement, hors DOM-TOM) : ${pays(EXTENSION_COUNTRY_CODES)}, soit ${COVERED_COUNTRY_CODES.length + EXTENSION_COUNTRY_CODES.length} pays au total.`,
    pc.azerbaijanNote,
    `Pays jamais couverts, même avec l'extension : ${pays(NEVER_COVERED_COUNTRY_CODES)}. L'Algérie n'est pas couverte non plus.`,
  ])
  ajouter("Pays couverts", "/pays-couverts", [pc.introCard, pc.cardHeading, pc.cardIntro, pc.cardNotCrossed, pc.cardCrossed, pc.cardLocalRules, pc.adviceHeading, pc.adviceBody])
  const pf = messages.pages.paysCouvertsFrontiere
  ajouter("Pays couverts par l'assurance frontière", "/pays-couverts-frontiere", [
    pf.intro, pf.introCard, pf.vehiclesHeading, pf.vehiclesIntro, pf.vehiclesMaghreb, pf.vehiclesBalkans, pf.vehiclesAfrica, pf.vehiclesWorld, pf.europeHeading, pf.europeBody,
  ])
  ajouter("Pays couverts par l'assurance frontière", "/pays-couverts-frontiere", [
    pf.notCoveredHeading, pf.notCoveredIntro, pf.notCoveredLocal, pf.whenHeading, pf.whenBody, pf.whenExample,
  ])

  // Guide de l'accueil.
  for (const bloc of [HOME_GUIDE.definition, HOME_GUIDE.eligibility, HOME_GUIDE.versus]) {
    ajouter("Assurance temporaire : l'essentiel", "/tarifs", [bloc.heading, ...("paragraphs" in bloc ? bloc.paragraphs : [bloc.paragraph])])
  }

  faq("Assurance temporaire : l'essentiel", "/tarifs", [
    { question: "Quels documents faut-il fournir pour souscrire ?", answer: HOME_GUIDE.eligibility.paragraphs[1] },
  ])

  // Articles du blog.
  const articles = messages.blog.articles as unknown as Record<string, { title: string; body: BlogBlock[] }>
  for (const { slug } of BLOG_ARTICLES) {
    const article = articles[slug]
    if (!article) continue
    ajouter(article.title, `/blog/${slug}`, [
      article.title,
      ...article.body.map((b) => (b.type === "ul" ? b.items.map((i) => `- ${i}`).join("\n") : b.text)),
    ])
  }

  // Aide au paiement, contact, informations légales.
  const horaires = `Contact TempAssur, 7j/7 : téléphone et WhatsApp ${siteConfig.phone}, téléphone fixe ${siteConfig.phoneSecondary}, e-mail ${siteConfig.email}, adresse ${siteConfig.address}.`
  ajouter("Contact", "/contact", [horaires, messages.paymentHelp.heading, messages.paymentHelp.bodyHome])
  ajouter("Contact", "/contact", [
    "Après le paiement : que se passe-t-il ?",
    messages.pages.merci.checkEmail,
    messages.pages.merci.nextStep,
    messages.pages.merci.urgentBody,
    siteConfig.phone,
  ])
  ajouter("Qui sommes-nous ?", "/qui-sommes-nous", [
    messages.pages.quiSommesNous.intro.replace("{orias}", siteConfig.orias),
    ...messages.pages.quiSommesNous.promises.map((p) => `${p.title} : ${p.description}`),
  ])
  for (const [cle, href] of [
    ["cgv", "/cgv"],
    ["mentionsLegales", "/mentions-legales"],
    ["politiqueConfidentialite", "/politique-de-confidentialite"],
    ["reclamation", "/reclamation"],
  ] as const) {
    const page = messages.legal[cle]
    for (const section of page.sections) ajouter(page.pageTitle, href, [`${page.pageTitle}, ${section.title}`, section.body])
  }

  // Un même texte revient sur plusieurs pages (conditions, étapes…) : on garde le premier.
  const vus = new Set<string>()
  return passages.filter((p) => {
    const cle = p.texte.slice(p.texte.indexOf(" : ") + 1).toLowerCase()
    if (vus.has(cle)) return false
    vus.add(cle)
    return true
  })
}

let memo: Passage[] | null = null
export const passages = () => (memo ??= construire())
