"use client"

import { useState } from "react"
import { CircleCheck, FileText } from "lucide-react"
import { useTranslations } from "next-intl"

import { EnvoyerDocument } from "@/components/account/envoyer-document"
import type { DossierClient } from "@/lib/espace-client"

/** Documents demandés par l'équipe ; ceux que le client vient d'envoyer restent affichés comme reçus. */
export function DocumentsDemandes({ dossier }: { dossier: Pick<DossierClient, "id" | "genre" | "aFournir"> }) {
  const t = useTranslations("pages.monCompte")
  const [envoyes, setEnvoyes] = useState<{ id: string; nom: string }[]>([])
  const restants = dossier.aFournir.filter((p) => !envoyes.some((e) => e.id === p.id))
  if (restants.length === 0 && envoyes.length === 0) return null

  return (
    <div className="mt-6 rounded-xl bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.06)] sm:p-5">
      {restants.length > 0 ? <h3 className="font-semibold text-navy">{t("toProvide")}</h3> : null}
      <ul className="divide-y divide-border">
        {envoyes.map((e) => (
          <li key={e.id} role="status" className="espace-monte flex items-center gap-3 py-3 text-sm font-medium text-emerald-800">
            <CircleCheck className="size-5 shrink-0" />
            <span>
              <bdi>{e.nom}</bdi> : {t("received")}
            </span>
          </li>
        ))}
        {restants.map((p, i) => (
          <li key={p.id ?? i} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 py-3">
            <span className="flex min-w-0 items-center gap-3 text-sm font-medium text-navy sm:text-base">
              <FileText className="size-5 shrink-0 text-amber-600" />
              <span>
                <bdi>{p.nom}</bdi>
                {p.refuse ? <span className="block text-sm font-normal text-destructive">{t("refused")}</span> : null}
              </span>
            </span>
            <EnvoyerDocument
              dossier={dossier}
              demandeId={p.id}
              libelle={t("conversation.sendThis")}
              nomDocument={p.nom}
              principal
              onEnvoye={() => p.id && setEnvoyes((l) => [...l, { id: p.id as string, nom: p.nom }])}
            />
          </li>
        ))}
      </ul>
      {restants.length > 0 ? <p className="text-xs text-muted-foreground">{t("conversation.formats")}</p> : null}
    </div>
  )
}
