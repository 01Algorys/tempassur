import { ArrowDownToLine, FileText } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Conversation } from "@/components/account/conversation"
import { DocumentsDemandes } from "@/components/account/documents-demandes"
import { FOND, StatutPanel, TON } from "@/components/account/statut-panel"
import type { DossierClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

const JOUR_MS = 24 * 60 * 60 * 1000

export function DossierCard({ dossier, rang = 0 }: { dossier: DossierClient; rang?: number }) {
  const t = useTranslations("pages.monCompte")
  const langue = useLocale()
  // Dates seules, en UTC : c'est ainsi que le CRM enregistre le jour choisi par le client.
  const jour = (v: string) => new Intl.DateTimeFormat(langue, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(v))
  const montant = (v: number) => new Intl.NumberFormat(langue, { style: "currency", currency: "EUR" }).format(v)
  const pret = dossier.statut === "PRET"

  return (
    <article
      className="espace-monte overflow-hidden rounded-2xl border border-border bg-white shadow-[0_8px_24px_-16px_rgba(16,24,40,0.18)] lg:grid lg:grid-cols-[minmax(0,1fr)_22rem]"
      style={{ animationDelay: `${Math.min(rang, 4) * 80}ms` }}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 px-5 py-4 sm:px-8">
          <h2 className="text-lg font-bold text-navy">{dossier.vehicule ?? t(dossier.genre === "contrat" ? "contract" : "request")}</h2>
          {dossier.numero ? <bdi className="font-mono text-sm text-muted-foreground">{dossier.numero}</bdi> : null}
        </div>

        <div className={cn("px-5 py-6 transition-colors duration-500 sm:px-8 sm:py-8", FOND[TON[dossier.statut]])}>
          <StatutPanel statut={dossier.statut} recueLe={jour(dossier.creeLe)} />
          <DocumentsDemandes dossier={dossier} />
          {pret ? <Fichiers dossier={dossier} jour={jour} enAvant /> : null}
        </div>

        <div className="space-y-6 px-5 py-6 sm:px-8">
          <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-3">
            {dossier.immatriculation ? <Detail nom={t("plate")}><bdi>{dossier.immatriculation}</bdi></Detail> : null}
            {dossier.dateDebut && dossier.dateFin ? (
              <Detail nom={t("period")}>
                <bdi>{`${jour(dossier.dateDebut)} – ${jour(dossier.dateFin)}`}</bdi>
                {pret ? <Periode debut={dossier.dateDebut} fin={dossier.dateFin} /> : null}
              </Detail>
            ) : null}
            {dossier.montant !== null ? <Detail nom={t("amount")}><bdi className="tabular-nums">{montant(dossier.montant)}</bdi></Detail> : null}
          </dl>
          {!pret && dossier.fichiers.length > 0 ? <Fichiers dossier={dossier} jour={jour} /> : null}
        </div>
      </div>

      <div className="border-t border-border bg-surface px-5 py-6 sm:px-8 lg:border-s lg:border-t-0 lg:px-6">
        <Conversation dossier={dossier} />
      </div>
    </article>
  )
}

function Detail({ nom, children }: { nom: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{nom}</dt>
      <dd className="mt-1 text-sm font-semibold text-navy">{children}</dd>
    </div>
  )
}

// Temps écoulé sur la période, une fois le contrat prêt.
function Periode({ debut, fin }: { debut: string; fin: string }) {
  const t = useTranslations("pages.monCompte")
  const [d, f, maintenant] = [new Date(debut).getTime(), new Date(fin).getTime(), Date.now()]
  const part = f > d ? Math.min(1, Math.max(0, (maintenant - d) / (f - d))) : 0
  const texte = maintenant < d ? t("startsIn", { n: Math.ceil((d - maintenant) / JOUR_MS) }) : t("endsIn", { n: Math.max(1, Math.ceil((f - maintenant) / JOUR_MS)) })
  return (
    <span className="mt-2 block">
      <span aria-hidden className="block h-1.5 overflow-hidden rounded-full bg-emerald-100">
        <span
          className="espace-trait block h-full origin-left rounded-full bg-emerald-600 rtl:origin-right"
          style={{ transform: `scaleX(${part})`, animationDelay: "600ms" }}
        />
      </span>
      <span className="mt-1 block text-xs font-medium text-emerald-800">{texte}</span>
    </span>
  )
}

function Fichiers({ dossier, jour, enAvant = false }: { dossier: DossierClient; jour: (v: string) => string; enAvant?: boolean }) {
  const t = useTranslations("pages.monCompte")
  if (dossier.fichiers.length === 0) {
    return <p className="mt-6 text-sm text-foreground/80">{t("noFiles")}</p>
  }
  return (
    <div className={cn(enAvant && "mt-6 rounded-xl bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.06)] sm:p-5")}>
      <h3 className="font-semibold text-navy">{t("files")}</h3>
      <ul className="mt-2 divide-y divide-border">
        {dossier.fichiers.map((f) => {
          const nom = f.genre === "facture" ? t("invoice", { numero: f.nom }) : f.nom
          return (
            <li key={`${f.genre}-${f.id}`}>
              <a
                href={`/api/espace-client/fichiers/${f.genre}/${f.id}`}
                download
                aria-label={`${t("download")} : ${nom}`}
                className="group flex items-center gap-3 rounded-md py-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <FileText className="size-5 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium break-words text-navy">{nom}</span>
                  <span className="block text-xs text-muted-foreground">{jour(f.date)}</span>
                </span>
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary transition-colors duration-300 group-hover:bg-primary group-hover:text-white">
                  <ArrowDownToLine className="size-4 transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:translate-y-0.5" />
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
