"use client"

import { cn } from "@/lib/utils"
import { SITE_BADGE_CLASSES, sourceAffiche } from "@/lib/admin/sites"
import { useSources } from "@/lib/admin/use-sources"

/** Pastille de la source (site web ou canal hors site) ; `autre` = précision saisie pour « Autre ». */
export function SiteBadge({
  site,
  autre,
  className,
}: {
  site: string | null | undefined
  autre?: string | null
  className?: string
}) {
  const sources = useSources()
  if (!site) return <span className={cn("text-muted-foreground", className)}>—</span>
  const label = sourceAffiche({ siteOrigine: site, sourceAutre: autre }, sources)
  return (
    <span
      title={label}
      className={cn(
        "inline-flex max-w-56 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap",
        SITE_BADGE_CLASSES[site] ?? "bg-muted text-foreground",
        className
      )}
    >
      <span className="truncate">{label}</span>
    </span>
  )
}
