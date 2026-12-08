import type { MetadataRoute } from "next"

import { PRODUCT_ROUTES } from "@/lib/constants"
import { BLOG_ARTICLES } from "@/lib/blog-content"
import { LANDING_PAGES } from "@/lib/landing-content"
import { USE_CASE_PAGES } from "@/lib/use-case-content"
import { routing } from "@/i18n/routing"
import { localizedLanguages, localizedUrl } from "@/lib/seo-urls"

const STATIC_ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"] }[] = [
  { path: "", priority: 1, changeFrequency: "weekly" },
  { path: "/tarifs", priority: 0.8, changeFrequency: "monthly" },
  { path: "/pays-couverts", priority: 0.8, changeFrequency: "monthly" },
  { path: "/pays-couverts-frontiere", priority: 0.8, changeFrequency: "monthly" },
  { path: "/qui-sommes-nous", priority: 0.6, changeFrequency: "monthly" },
  { path: "/faq", priority: 0.6, changeFrequency: "monthly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.6, changeFrequency: "weekly" },
  { path: "/mentions-legales", priority: 0.3, changeFrequency: "yearly" },
  { path: "/cgv", priority: 0.3, changeFrequency: "yearly" },
  { path: "/politique-de-confidentialite", priority: 0.3, changeFrequency: "yearly" },
  { path: "/reclamation", priority: 0.3, changeFrequency: "yearly" },
]

export default function sitemap(): MetadataRoute.Sitemap {
  const productRoutes = Object.values(PRODUCT_ROUTES).map((path) => ({
    path,
    priority: 0.9,
    changeFrequency: "monthly" as const,
  }))

  const blogRoutes = BLOG_ARTICLES.map((article) => ({
    path: `/blog/${article.slug}`,
    priority: 0.5,
    changeFrequency: "monthly" as const,
    lastModified: article.date,
  }))

  const allRoutes: {
    path: string
    priority: number
    changeFrequency: MetadataRoute.Sitemap[number]["changeFrequency"]
    lastModified?: string
  }[] = [...STATIC_ROUTES, ...productRoutes, ...blogRoutes]

  const localizedEntries = allRoutes.flatMap(({ path, priority, changeFrequency, lastModified }) =>
    routing.locales.map((locale) => ({
      url: localizedUrl(path, locale),
      ...(lastModified ? { lastModified } : {}),
      changeFrequency,
      priority,
      alternates: { languages: localizedLanguages(path) },
    }))
  )

  // Duration and country landing pages exist in French only: no alternates.
  const landingEntries = Object.values(LANDING_PAGES).map((page) => ({
    url: localizedUrl(page.route, routing.defaultLocale),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }))

  // Pages cas d'usage (sortie de fourrière, plaque WW…) : français uniquement elles aussi.
  const useCaseEntries = Object.values(USE_CASE_PAGES).map((page) => ({
    url: localizedUrl(page.route, routing.defaultLocale),
    changeFrequency: "monthly" as const,
    priority: 0.8,
  }))

  return [...localizedEntries, ...landingEntries, ...useCaseEntries]
}
