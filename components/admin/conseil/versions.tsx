import { ExternalLink } from "lucide-react"

import { StatusBadge } from "@/components/admin/status-badge"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import { dateTimeFmt } from "@/lib/admin/labels"
import type { Envoi, Version } from "./types"

const GRIS = "bg-muted text-muted-foreground"
const ROUGE = "bg-destructive/10 text-destructive"
const STATUTS: Record<string, { label: string; classe: string }> = {
  GENERE: { label: "Établi", classe: "bg-blue-500/15 text-blue-700 dark:text-blue-400" },
  EN_SIGNATURE: { label: "En attente de signature", classe: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
  SIGNE: { label: "Signé", classe: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400" },
  REFUSE: { label: "Signature refusée", classe: ROUGE },
  ANNULE: { label: "Demande de signature close", classe: GRIS },
  REMPLACE: { label: "Remplacé", classe: GRIS },
}
const CANAUX: Record<Envoi["canal"], string> = { EMAIL: "Email", ESPACE: "Espace client", WHATSAPP: "WhatsApp" }

export function StatutVersion({ version: v }: { version: Version }) {
  const s = STATUTS[v.statut] ?? { label: v.statut, classe: GRIS }
  return <StatusBadge label={v.statut === "REMPLACE" && v.signeLe ? "Signé, puis remplacé" : s.label} className={s.classe} />
}

/** Une version du document : son état, son PDF, ses envois et ce qu'elle contient. */
export function LigneVersion({ version: v }: { version: Version }) {
  return (
    <div className="space-y-1.5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <p className="font-medium">Version {v.version}</p>
        <StatutVersion version={v} />
        {v.url ? (
          <a href={proxiedFileUrl(v.url)} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir le PDF de la version ${v.version}`} className="inline-flex items-center gap-1 underline underline-offset-2">
            <ExternalLink className="size-3.5" /> Ouvrir le PDF
          </a>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Établie le {dateTimeFmt(v.etabliLe)}
        {v.auteurNom ? ` par ${v.auteurNom}` : ""}.{v.signeLe ? ` Signée le ${dateTimeFmt(v.signeLe)}.` : ""}
      </p>
      <details className="text-xs text-muted-foreground">
        <summary className="cursor-pointer">Historique ({v.envois.length === 0 ? "aucun envoi" : v.envois.length === 1 ? "1 envoi" : `${v.envois.length} envois`})</summary>
        <div className="mt-1.5 space-y-2 break-words">
          {v.envois.length > 0 ? (
            <ul className="space-y-1">
              {v.envois.map((e) => (
                <li key={e.id} className={e.statut === "ECHEC" ? "text-destructive" : undefined}>
                  {dateTimeFmt(e.createdAt)} : {CANAUX[e.canal]}
                  {e.destinataire ? ` à ${e.destinataire}` : ""}
                  {e.adresseExpedition ? `, depuis ${e.adresseExpedition}` : ""}
                  {e.auteurNom ? `, par ${e.auteurNom}` : ""}
                  {e.statut === "ECHEC" ? `. Non envoyé. ${e.erreur ?? ""}` : ""}
                </li>
              ))}
            </ul>
          ) : null}
          <p>{v.annexes.length > 0 ? `Documents joints : ${v.annexes.map((a) => `${a.titre} (version ${a.version})`).join(", ")}.` : "Aucun document joint."}</p>
          {v.motivation ? (
            <p className="whitespace-pre-line">
              Motivation validée par {v.motivationValideePar ?? "l'équipe"} le {dateTimeFmt(v.motivationValideeLe)} : {v.motivation}
            </p>
          ) : null}
        </div>
      </details>
    </div>
  )
}
