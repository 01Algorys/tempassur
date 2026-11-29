import { Lock } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { DetailField } from "@/components/admin/detail-field"
import { dateTimeFmt } from "@/lib/admin/labels"
import { ORIGINE_WEB_FIELDS, origineCanalBadgeClass, origineCanalLabel, origineDetail, type OrigineWeb } from "@/lib/admin/origine-web"
import { cn } from "@/lib/utils"

/** Pastille du canal d'origine web ; « — » si l'origine n'a pas été captée. */
export function OrigineCanalBadge({
  canal,
  detail,
  className,
}: {
  canal: string | null | undefined
  detail?: string
  className?: string
}) {
  if (!canal) return <span className={cn("text-muted-foreground", className)}>—</span>
  const label = origineCanalLabel(canal)
  return (
    <span className={cn("inline-flex max-w-56 flex-col", className)} title={detail ? `${label} — ${detail}` : label}>
      <span className={cn("inline-flex w-fit items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap", origineCanalBadgeClass(canal))}>
        {label}
      </span>
      {detail ? <span className="mt-0.5 truncate text-xs text-muted-foreground">{detail}</span> : null}
    </span>
  )
}

// Bloc « Origine web » d'un devis / contrat : ce que le site a capté à l'arrivée du visiteur.
// Lecture seule — aucune de ces valeurs ne se saisit ni ne se corrige à la main.
export function OrigineWebCard({ record }: { record: { origineCanal?: string | null; origineWeb?: OrigineWeb | null } }) {
  const o = record.origineWeb
  const capte = !!record.origineCanal
  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          Origine web
          <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-normal text-muted-foreground">
            <Lock className="size-3" /> Lecture seule
          </span>
        </CardTitle>
        <CardDescription>
          Enregistrée automatiquement par le site au moment de la souscription. À ne pas confondre avec la « Source », choisie à la main.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-4 text-sm">
        {capte ? (
          <>
            <DetailField label="Canal" value={<OrigineCanalBadge canal={record.origineCanal} detail={origineDetail(record)} className="max-w-full" />} />
            <DetailField label="Captée le" value={o?.capturedAt ? dateTimeFmt(o.capturedAt) : "—"} />
            {ORIGINE_WEB_FIELDS.map((f) => (
              <DetailField key={f.key} label={f.label} value={<span className="break-all">{o?.[f.key] || "—"}</span>} />
            ))}
            {record.origineCanal === "direct" ? (
              <p className="col-span-2 text-xs text-muted-foreground">
                « Direct » : le visiteur est arrivé sans référent ni paramètre de campagne (adresse tapée, lien dans une
                application ou un email…). L&apos;origine réelle n&apos;est pas connue.
              </p>
            ) : null}
          </>
        ) : (
          <p className="col-span-2 text-muted-foreground">
            Non captée : dossier créé dans le CRM, ou souscrit avant la mise en place du suivi.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
