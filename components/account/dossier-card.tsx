import { AlertTriangle, Download, FileText } from "lucide-react"
import { useLocale, useTranslations } from "next-intl"

import { Conversation, EnvoyerDocument } from "@/components/account/conversation"
import type { DossierClient, StatutClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

const COULEURS: Record<StatutClient, string> = {
  RECUE: "bg-primary/10 text-[#1f55c4]",
  EN_TRAITEMENT: "bg-primary/10 text-[#1f55c4]",
  INFO_MANQUANTE: "bg-amber-100 text-amber-900",
  PAIEMENT: "bg-amber-100 text-amber-900",
  PRET: "bg-emerald-100 text-emerald-900",
  EXPIRE: "bg-secondary text-foreground/70",
  RESILIE: "bg-secondary text-foreground/70",
  NON_FINALISEE: "bg-secondary text-foreground/70",
}

export function DossierCard({ dossier }: { dossier: DossierClient }) {
  const t = useTranslations("pages.monCompte")
  const langue = useLocale()
  // Dates seules, en UTC : c'est ainsi que le CRM enregistre le jour choisi par le client.
  const jour = (v: string) => new Intl.DateTimeFormat(langue, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(v))
  const montant = (v: number) => new Intl.NumberFormat(langue, { style: "currency", currency: "EUR" }).format(v)

  const details: [string, string][] = []
  if (dossier.immatriculation) details.push([t("plate"), dossier.immatriculation])
  if (dossier.dateDebut && dossier.dateFin) details.push([t("period"), `${jour(dossier.dateDebut)} – ${jour(dossier.dateFin)}`])
  if (dossier.montant !== null) details.push([t("amount"), montant(dossier.montant)])

  const attendContrat = ["RECUE", "EN_TRAITEMENT", "PRET"].includes(dossier.statut)

  return (
    <article className="rounded-2xl border border-border bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-lg font-bold text-navy">
            {dossier.vehicule ?? t(dossier.genre === "contrat" ? "contract" : "request")}
          </h2>
          <p className="mt-0.5 text-sm text-muted-foreground">
            {dossier.numero ? <bdi className="font-mono">{dossier.numero}</bdi> : null}
            {dossier.numero ? " · " : null}
            {t("createdOn", { date: jour(dossier.creeLe) })}
          </p>
        </div>
        <span className={cn("rounded-full px-3 py-1 text-sm font-semibold", COULEURS[dossier.statut])}>
          {t(`statut.${dossier.statut}.label`)}
        </span>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-foreground/80">{t(`statut.${dossier.statut}.description`)}</p>

      {dossier.aFournir.length > 0 ? (
        <div className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
          <p className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="size-4 shrink-0" /> {t("toProvide")}
          </p>
          <ul className="mt-3 space-y-3">
            {dossier.aFournir.map((p, i) => (
              <li key={p.id ?? i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
                <span className="font-medium">
                  <bdi>{p.nom}</bdi>
                  {p.refuse ? ` (${t("refused")})` : ""}
                </span>
                <EnvoyerDocument dossier={dossier} demandeId={p.id} libelle={t("conversation.sendThis")} nomDocument={p.nom} />
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs">{t("conversation.formats")}</p>
        </div>
      ) : null}

      {details.length > 0 ? (
        <dl className="mt-4 grid gap-x-6 gap-y-3 border-t border-border pt-4 sm:grid-cols-3">
          {details.map(([nom, valeur]) => (
            <div key={nom}>
              <dt className="text-xs text-muted-foreground">{nom}</dt>
              <dd className="mt-0.5 text-sm font-semibold text-navy">
                <bdi>{valeur}</bdi>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {dossier.fichiers.length > 0 ? (
        <div className="mt-4 border-t border-border pt-4">
          <h3 className="text-sm font-semibold text-navy">{t("files")}</h3>
          <ul className="mt-2 space-y-2">
            {dossier.fichiers.map((f) => {
              const nom = f.genre === "facture" ? t("invoice", { numero: f.nom }) : f.nom
              return (
                <li key={`${f.genre}-${f.id}`}>
                  <a
                    href={`/api/espace-client/fichiers/${f.genre}/${f.id}`}
                    download
                    aria-label={`${t("download")} : ${nom}`}
                    className="flex items-center gap-3 rounded-lg border border-border px-3 py-2.5 text-sm hover:bg-secondary"
                  >
                    <FileText className="size-4 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate font-medium text-navy">{nom}</span>
                    <span className="hidden text-xs text-muted-foreground sm:inline">{jour(f.date)}</span>
                    <Download className="size-4 shrink-0 text-primary" />
                  </a>
                </li>
              )
            })}
          </ul>
        </div>
      ) : attendContrat && dossier.genre === "contrat" ? (
        <p className="mt-4 border-t border-border pt-4 text-sm text-muted-foreground">{t("noFiles")}</p>
      ) : null}

      <Conversation dossier={dossier} />
    </article>
  )
}
