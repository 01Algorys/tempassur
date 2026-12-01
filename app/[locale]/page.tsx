import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"

import { Hero } from "@/components/sections/hero"
import { ReassuranceBanner } from "@/components/sections/reassurance-banner"
import { VehicleVignettes } from "@/components/sections/vehicle-vignettes"
import { UseCases } from "@/components/sections/use-cases"
import { HowItWorks } from "@/components/sections/how-it-works"
import { HomeGuide } from "@/components/sections/home-guide"
import { CoveredCountriesSummary } from "@/components/sections/covered-countries-summary"
import { Reviews } from "@/components/sections/reviews"
import { Faq } from "@/components/sections/faq"
import { getMinPricePerDay } from "@/lib/pricing"
import { pageMetadata } from "@/lib/seo"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("home.meta")
  return pageMetadata({
    path: "",
    title: { absolute: t("title") },
    description: t("description", { price: Math.round(getMinPricePerDay("automobiles")) }),
  })
}

export default async function Home() {
  // Le guide (définition, prix par durée, conditions, liens vers les pages durée et pays)
  // n'existe qu'en français, comme les pages d'atterrissage vers lesquelles il renvoie.
  const locale = await getLocale()

  return (
    <>
      <Hero />
      <ReassuranceBanner />
      <VehicleVignettes />
      <UseCases />
      <HowItWorks />
      {locale === "fr" ? <HomeGuide /> : null}
      <CoveredCountriesSummary />
      <Reviews />
      <Faq />
    </>
  )
}
