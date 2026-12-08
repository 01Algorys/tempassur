import { useLocale, useTranslations } from "next-intl"

import { Link } from "@/i18n/navigation"
import { SectionHeading } from "@/components/shared/section-heading"
import { Stagger, StaggerItem } from "@/components/shared/reveal"
import { USE_CASE_ROUTE_BY_HOME_CARD } from "@/lib/use-case-content"

const card =
  "flex h-full items-center rounded-2xl border border-border bg-surface p-5 text-sm font-medium text-foreground/80"

export function UseCases() {
  const t = useTranslations("home.useCases")
  const locale = useLocale()
  const items = t.raw("items") as string[]

  return (
    <section className="section-y bg-white">
      <div className="mx-auto max-w-7xl container-px">
        <SectionHeading eyebrow={t("eyebrow")} title={t("title")} />

        <Stagger className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {items.map((useCase, index) => {
            // Les pages cas d'usage n'existent qu'en français ; l'assurance frontière existe partout.
            const route = USE_CASE_ROUTE_BY_HOME_CARD[index] ?? null
            const href = route && (locale === "fr" || route === "/assurance-frontiere") ? route : null
            return (
              <StaggerItem key={useCase} className="h-full">
                {href ? (
                  <Link href={href} className={`${card} transition-colors hover:border-primary hover:text-primary`}>
                    {useCase}
                  </Link>
                ) : (
                  <div className={card}>{useCase}</div>
                )}
              </StaggerItem>
            )
          })}
        </Stagger>
      </div>
    </section>
  )
}
