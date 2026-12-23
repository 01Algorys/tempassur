import { CalendarCheck, CirclePause, CircleAlert, CircleX, CreditCard, FileSearch, Inbox, type LucideIcon } from "lucide-react"
import { useTranslations } from "next-intl"

import type { StatutClient } from "@/lib/espace-client"
import { cn } from "@/lib/utils"

// Une couleur = un sens : bleu, notre équipe s'en occupe ; ambre, c'est au client d'agir ; vert, prêt.
type Ton = "bleu" | "ambre" | "vert" | "gris"

export const TON: Record<StatutClient, Ton> = {
  RECUE: "bleu",
  EN_TRAITEMENT: "bleu",
  INFO_MANQUANTE: "ambre",
  PAIEMENT: "ambre",
  PRET: "vert",
  EXPIRE: "gris",
  RESILIE: "gris",
  NON_FINALISEE: "gris",
}

export const FOND: Record<Ton, string> = {
  bleu: "bg-[#eff4fe]",
  ambre: "bg-amber-50",
  vert: "bg-emerald-50",
  gris: "bg-secondary",
}
const PLEIN: Record<Ton, string> = {
  bleu: "bg-primary text-white",
  ambre: "bg-amber-500 text-amber-950",
  vert: "bg-emerald-600 text-white",
  gris: "bg-foreground/60 text-white",
}
const TEXTE: Record<Ton, string> = {
  bleu: "text-[#1f55c4]",
  ambre: "text-amber-900",
  vert: "text-emerald-800",
  gris: "text-foreground/70",
}
const PISTE: Record<Ton, string> = {
  bleu: "bg-primary/20",
  ambre: "bg-amber-200",
  vert: "bg-emerald-200",
  gris: "bg-border",
}

const ICONE: Partial<Record<StatutClient, LucideIcon>> = {
  RECUE: Inbox,
  EN_TRAITEMENT: FileSearch,
  INFO_MANQUANTE: CircleAlert,
  PAIEMENT: CreditCard,
  EXPIRE: CalendarCheck,
  RESILIE: CircleX,
  NON_FINALISEE: CirclePause,
}

function Coche({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M5 12.5l4.5 4.5L19 7.5" pathLength={1} className="espace-coche" />
    </svg>
  )
}

// Avancement : étape atteinte et remplissage des deux traits entre les étapes.
const AVANCEMENT: Partial<Record<StatutClient, { etape: number; traits: [number, number] }>> = {
  RECUE: { etape: 0, traits: [0.5, 0] },
  EN_TRAITEMENT: { etape: 1, traits: [1, 0] },
  INFO_MANQUANTE: { etape: 1, traits: [1, 0] },
  PAIEMENT: { etape: 1, traits: [1, 0] },
  PRET: { etape: 2, traits: [1, 1] },
}

function Etapes({ statut, recueLe }: { statut: StatutClient; recueLe: string }) {
  const t = useTranslations("pages.monCompte.etapes")
  const avancement = AVANCEMENT[statut]
  if (!avancement) return null
  const { etape, traits } = avancement
  const ton = TON[statut]
  const Icone = ICONE[statut]

  return (
    <ol aria-label={t("titre")} className="mt-8 grid grid-cols-[1fr_1fr_auto]">
      {(["recue", "traitement", "pret"] as const).map((nom, i) => {
        // « Demande reçue » et « Contrat prêt » sont acquis dès qu'ils sont atteints.
        const faite = i < etape || (i === etape && i !== 1)
        const enCours = i === 1 && etape === 1
        const agir = enCours && ton === "ambre"
        return (
          <li key={nom} aria-current={i === etape ? "step" : undefined} className="relative min-w-0 pe-3 last:pe-0">
            {i < 2 ? (
              <span aria-hidden className={cn("absolute start-11 end-3 top-3.5 h-1 overflow-hidden rounded-full", PISTE[ton])}>
                <span
                  className={cn(
                    "espace-trait absolute inset-0 origin-left rounded-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] rtl:origin-right",
                    PLEIN[ton]
                  )}
                  style={{ transform: `scaleX(${traits[i]})`, animationDelay: `${200 + i * 400}ms` }}
                />
                {/* Mouvement continu seulement quand notre équipe travaille : immobile, on attend le client. */}
                {statut === "EN_TRAITEMENT" && i === 1 ? <span className="espace-passage absolute inset-y-0 start-0 w-1/3 rounded-full bg-primary" /> : null}
              </span>
            ) : null}
            <span className="relative flex size-8">
              {enCours ? <span aria-hidden className={cn("espace-halo absolute inset-0 rounded-full", PLEIN[ton])} /> : null}
              <span
                className={cn(
                  "relative flex size-8 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-300",
                  faite || enCours ? PLEIN[ton] : "border-2 border-foreground/15 bg-white text-muted-foreground"
                )}
              >
                {faite ? <Coche className="size-4" /> : enCours && Icone ? <Icone className="size-4" /> : i + 1}
              </span>
            </span>
            <p className={cn("mt-2 text-sm leading-5 text-balance", faite || enCours ? "font-semibold text-navy" : "text-muted-foreground")}>
              {t(nom)}
              <span className="sr-only"> : {t(faite ? "faite" : enCours ? "enCours" : "aVenir")}</span>
            </p>
            {i === 0 ? <p className="text-xs text-foreground/60">{recueLe}</p> : null}
            {enCours ? <p aria-hidden className={cn("text-xs font-medium", TEXTE[ton])}>{t(agir ? "agir" : "enCours")}</p> : null}
          </li>
        )
      })}
    </ol>
  )
}

/** Où en est la demande : statut en grand, phrase d'explication et étapes. */
export function StatutPanel({ statut, recueLe }: { statut: StatutClient; recueLe: string }) {
  const t = useTranslations("pages.monCompte")
  const ton = TON[statut]
  const Icone = ICONE[statut]
  return (
    <>
      <div className="flex items-start gap-4">
        <span className="relative flex size-12 shrink-0 items-center justify-center sm:size-14">
          {statut === "EN_TRAITEMENT" ? (
            <>
              <span aria-hidden className="absolute inset-0 rounded-full border-3 border-primary/15" />
              <span aria-hidden className="espace-orbite absolute inset-0 rounded-full border-3 border-transparent border-t-primary" />
            </>
          ) : null}
          {/* La clé relance l'apparition quand le statut change sous les yeux du client. */}
          <span key={statut} className={cn("espace-pose flex size-full items-center justify-center rounded-full", statut === "EN_TRAITEMENT" ? "scale-75 bg-primary text-white" : PLEIN[ton])}>
            {statut === "PRET" ? <Coche className="size-7" /> : Icone ? <Icone className="size-6" /> : null}
          </span>
        </span>
        <div className="min-w-0" aria-live="polite">
          <p className={cn("text-xl font-bold tracking-tight text-balance sm:text-2xl", TEXTE[ton])}>{t(`statut.${statut}.label`)}</p>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-pretty text-foreground/80 sm:text-base">{t(`statut.${statut}.description`)}</p>
        </div>
      </div>
      <Etapes statut={statut} recueLe={recueLe} />
    </>
  )
}
