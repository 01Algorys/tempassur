import type { Metadata } from "next"
import { getLocale, getTranslations } from "next-intl/server"

import { DossierCard } from "@/components/account/dossier-card"
import { SignOutButton } from "@/components/account/sign-out-button"
import { Container } from "@/components/shared/container"
import { TelLink } from "@/components/shared/tel-link"
import { WhatsappButton } from "@/components/shared/whatsapp-button"
import { Button } from "@/components/ui/button"
import { Link, redirect } from "@/i18n/navigation"
import type { Locale } from "@/i18n/routing"
import { lireEspace } from "@/lib/espace-client"
import { pageMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

// Page propre à chaque client : jamais préparée à l'avance ni mise en cache.
export const dynamic = "force-dynamic"

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("pages.monCompte")
  return pageMetadata({
    path: "/mon-compte",
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: false, follow: true },
  })
}

export default async function MonComptePage() {
  const lecture = await lireEspace()
  if (lecture.etat === "deconnecte") return redirect({ href: "/login", locale: (await getLocale()) as Locale })

  const t = await getTranslations("pages.monCompte")
  const espace = lecture.etat === "ok" ? lecture.espace : null

  return (
    <section className="min-h-screen bg-surface pt-28 pb-16 sm:pt-32">
      <Container className="flex max-w-3xl flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              {espace?.prenom ? t("hello", { prenom: espace.prenom }) : t("title")}
            </h1>
            {espace ? <p className="mt-1 text-sm break-all text-muted-foreground"><bdi>{espace.email}</bdi></p> : null}
          </div>
          <SignOutButton />
        </div>

        {espace === null ? (
          <Message titre={t("unavailableTitle")} texte={t("unavailableBody")} />
        ) : espace.dossiers.length === 0 ? (
          <Message titre={t("emptyTitle")} texte={t("emptyBody")}>
            <Button asChild variant="cta">
              <Link href="/souscription">{t("newRequest")}</Link>
            </Button>
          </Message>
        ) : (
          espace.dossiers.map((d) => <DossierCard key={d.id} dossier={d} />)
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-white p-5 sm:p-6">
          <div>
            <h2 className="font-bold text-navy">{t("helpTitle")}</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {t("helpBody")}{" "}
              <TelLink phone={siteConfig.phone} className="font-semibold whitespace-nowrap text-primary hover:underline">
                <bdi>{siteConfig.phone}</bdi>
              </TelLink>
            </p>
          </div>
          <WhatsappButton>WhatsApp</WhatsappButton>
        </div>
      </Container>
    </section>
  )
}

function Message({ titre, texte, children }: { titre: string; texte: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-3 rounded-2xl border border-border bg-white p-6">
      <h2 className="text-lg font-bold text-navy">{titre}</h2>
      <p className="text-sm leading-relaxed text-muted-foreground">{texte}</p>
      {children}
    </div>
  )
}
