import type { Metadata } from "next"
import { ChevronRight } from "lucide-react"
import { getLocale, getTranslations } from "next-intl/server"

import { Actualisation } from "@/components/account/actualisation"
import { DossierCard } from "@/components/account/dossier-card"
import { OrdreStable } from "@/components/account/ordre-stable"
import { SignOutButton } from "@/components/account/sign-out-button"
import { Container } from "@/components/shared/container"
import { TelLink } from "@/components/shared/tel-link"
import { WhatsappButton } from "@/components/shared/whatsapp-button"
import { Button } from "@/components/ui/button"
import { Link, redirect } from "@/i18n/navigation"
import type { Locale } from "@/i18n/routing"
import { lireEspace, type StatutClient } from "@/lib/espace-client"
import { pageMetadata } from "@/lib/seo"
import { siteConfig } from "@/lib/site"

const PASSES: StatutClient[] = ["EXPIRE", "RESILIE", "NON_FINALISEE"]
const A_AGIR: StatutClient[] = ["INFO_MANQUANTE", "PAIEMENT"]
const TRANQUILLES: StatutClient[] = ["EN_TRAITEMENT", "PRET"]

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
  const dossiers = espace?.dossiers ?? []
  // Ce qui attend le client d'abord ; le CRM donne déjà les plus récents en premier.
  const enCours = dossiers
    .filter((d) => !PASSES.includes(d.statut))
    .sort((a, b) => Number(A_AGIR.includes(b.statut)) - Number(A_AGIR.includes(a.statut)))
  const passes = dossiers.filter((d) => PASSES.includes(d.statut))
  const aAgir = enCours.filter((d) => A_AGIR.includes(d.statut)).length
  const rienAFaire = enCours.length > 0 && enCours.every((d) => TRANQUILLES.includes(d.statut))

  return (
    <section className="min-h-screen bg-surface pt-28 pb-16 sm:pt-32">
      <Container className="flex max-w-6xl flex-col gap-6">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              {espace?.prenom ? t("hello", { prenom: espace.prenom }) : t("title")}
            </h1>
            {espace ? <p className="mt-1 text-sm break-all text-muted-foreground"><bdi>{espace.email}</bdi></p> : null}
            {aAgir > 0 || rienAFaire ? (
              <p className="mt-4 flex items-center gap-2 font-medium text-navy">
                <span aria-hidden className={`size-2.5 shrink-0 rounded-full ${aAgir > 0 ? "bg-amber-500" : "bg-emerald-600"}`} />
                {aAgir > 0 ? t("actionNeeded", { n: aAgir }) : t("nothingToDo")}
              </p>
            ) : null}
          </div>
          <SignOutButton />
        </div>

        {espace === null ? (
          <Message titre={t("unavailableTitle")} texte={t("unavailableBody")} />
        ) : dossiers.length === 0 ? (
          <Message titre={t("emptyTitle")} texte={t("emptyBody")}>
            <Button asChild variant="cta">
              <Link href="/souscription">{t("newRequest")}</Link>
            </Button>
          </Message>
        ) : (
          <>
            <Actualisation />
            <OrdreStable elements={enCours.map((d, i) => ({ id: d.id, carte: <DossierCard dossier={d} rang={i} /> }))} />
            {passes.length > 0 ? (
              // Ouvert d'office s'il n'y a rien d'autre, ou si l'équipe a écrit en dernier sur l'un d'eux.
              <details open={enCours.length === 0 || passes.some((d) => d.messages.at(-1)?.deClient === false)} className="group">
                <summary className="flex cursor-pointer list-none items-center gap-2 rounded-md py-2 font-semibold text-navy outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
                  <ChevronRight className="size-5 transition-transform duration-300 group-open:rotate-90 rtl:rotate-180 rtl:group-open:rotate-90" />
                  {t("past", { n: passes.length })}
                </summary>
                <div className="mt-4 flex flex-col gap-6">
                  {passes.map((d) => (
                    <DossierCard key={d.id} dossier={d} />
                  ))}
                </div>
              </details>
            ) : null}
          </>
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
