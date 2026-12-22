import type { Metadata, Viewport } from "next"
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google"
import { NextIntlClientProvider, hasLocale } from "next-intl"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { SpeedInsights } from "@vercel/speed-insights/next"

import { Header } from "@/components/layout/header"
import { Footer } from "@/components/layout/footer"
import { CookieConsentBanner } from "@/components/shared/cookie-consent-banner"
import { FloatingWhatsappButton } from "@/components/shared/floating-whatsapp-button"
import { AssistantLauncher } from "@/components/assistant/assistant-launcher"
import { assistantVisible } from "@/lib/assistant/types"
import { getMinPricePerDay } from "@/lib/pricing"
import { isPreprodEnv, siteConfig } from "@/lib/site"
import { routing, RTL_LOCALES, type Locale } from "@/i18n/routing"

// Placeholder en attente du token de vérification Search Console existant du client
// (dossier §8 : "réutiliser le token google-site-verification existant").
const GOOGLE_SITE_VERIFICATION = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION

import "../globals.css"
import SiteStats from "@/components/SiteStats"
import WebOriginCapture from "@/components/WebOriginCapture"

const fontSans = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
})

const fontMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
})

export const viewport: Viewport = {
  themeColor: "#2f6fed",
  width: "device-width",
  initialScale: 1,
}

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }))
}

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: {
    default: `${siteConfig.name} — ${siteConfig.tagline}`,
    template: `%s | ${siteConfig.name}`,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  authors: [{ name: siteConfig.name, url: siteConfig.url }],
  creator: siteConfig.name,
  applicationName: siteConfig.name,
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: siteConfig.url,
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [{ url: siteConfig.ogImage, width: 1200, height: 630, alt: siteConfig.name }],
  },
  twitter: {
    card: "summary_large_image",
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [siteConfig.ogImage],
  },
  robots: isPreprodEnv
    ? { index: false, follow: false }
    : {
        index: true,
        follow: true,
        googleBot: {
          index: true,
          follow: true,
          "max-image-preview": "large",
          "max-snippet": -1,
        },
      },
  verification: GOOGLE_SITE_VERIFICATION ? { google: GOOGLE_SITE_VERIFICATION } : undefined,
}

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "InsuranceAgency",
  "@id": siteConfig.entityId,
  name: siteConfig.name,
  legalName: siteConfig.legalName,
  url: siteConfig.url,
  logo: `${siteConfig.url}/tempassur-logo.png`,
  image: `${siteConfig.url}/tempassur-logo.png`,
  identifier: { "@type": "PropertyValue", name: "ORIAS", value: siteConfig.orias },
  description: siteConfig.description,
  email: siteConfig.email,
  telephone: siteConfig.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Bureau 3, 6 Rue des Bateliers",
    postalCode: "92110",
    addressLocality: "Clichy",
    addressCountry: "FR",
  },
  sameAs: [siteConfig.googleMapsUrl],
  // TempAssur est une marque de WN Conseil, courtier immatriculé à l'ORIAS.
  parentOrganization: { "@type": "Organization", name: siteConfig.legalName, url: siteConfig.parentUrl },
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: siteConfig.phone,
      email: siteConfig.email,
      areaServed: "FR",
      availableLanguage: ["French"],
    },
  ],
  knowsAbout: [
    "assurance temporaire",
    "assurance auto temporaire",
    "assurance provisoire",
    "assurance frontière",
    "assurance temporaire poids lourd",
    "assurance temporaire camping-car",
  ],
  areaServed: "FR",
  priceRange: "€€",
}

// Conteneur GTM du client (dossier §8, point 9).
const GTM_CONTAINER_ID = process.env.NEXT_PUBLIC_GTM_ID

interface RootLayoutProps {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}

export default async function RootLayout({ children, params }: RootLayoutProps) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) {
    notFound()
  }

  const dir = RTL_LOCALES.includes(locale as Locale) ? "rtl" : "ltr"
  // The agency description follows the page language (siteConfig.description is French only).
  const tMeta = await getTranslations({ locale, namespace: "home.meta" })
  const localizedJsonLd = {
    ...jsonLd,
    description: tMeta("description", { price: Math.round(getMinPricePerDay("automobiles")) }),
    inLanguage: locale,
  }

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${fontSans.variable} ${fontMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="flex min-h-full flex-col">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(localizedJsonLd) }}
        />
        <NextIntlClientProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <FloatingWhatsappButton />
          {assistantVisible(locale) ? <AssistantLauncher /> : null}
          <CookieConsentBanner gtmId={GTM_CONTAINER_ID} />
        </NextIntlClientProvider>
        {/* Vercel Speed Insights : mesure des performances réelles (Core Web Vitals), sans cookie. */}
        <SpeedInsights />
        {/* Mesure d'audience sans cookie (panneau admin › Statistiques web). */}
        <SiteStats />
        {/* Origine web de la visite (référent, UTM, clic publicitaire), transmise au CRM à la souscription. */}
        <WebOriginCapture />
      </body>
    </html>
  )
}
