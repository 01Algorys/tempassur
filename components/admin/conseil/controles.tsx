import Link from "next/link"

import { cn } from "@/lib/utils"
import type { Controle, Genre } from "./types"

const GROUPES: { niveau: Controle["niveau"]; titre: string; classe: string }[] = [
  { niveau: "BLOQUANT", titre: "À corriger avant d'établir le document", classe: "border-destructive/30 bg-destructive/5" },
  { niveau: "BLOQUANT_SIGNATURE", titre: "À corriger avant la signature", classe: "border-amber-500/40 bg-amber-500/5" },
  { niveau: "ALERTE", titre: "À vérifier", classe: "border-border" },
]

// Où corriger ce point, ou null s'il n'y a rien à modifier.
function correction(c: Controle, genre: Genre, id: string, clientId: string): { href: string; texte: string } | null {
  if (c.code.startsWith("INTERVENANT_")) return { href: "/admin-panel/settings?tab=conseil&section=organismes", texte: "Ouvrir les paramètres" }
  if (c.code === "ANNEXE_MANQUANTE") return { href: "/admin-panel/settings?tab=conseil&section=pieces", texte: "Déposer la pièce" }
  if (c.code === "VALEURS_DIFFERENTES") return { href: `/admin-panel/clients/${clientId}`, texte: "Ouvrir la fiche client" }
  if (c.niveau === "ALERTE" && !c.champ) return null
  return { href: `/admin-panel/${genre === "contrat" ? "contracts" : "quotes"}/${id}/edit`, texte: c.niveau === "ALERTE" ? "Modifier" : "Corriger" }
}

/** Ce qui manque ou bloque, ce qui empêche la signature, puis les simples alertes. */
export function Controles({ controles, genre, id, clientId }: { controles: Controle[]; genre: Genre; id: string; clientId: string }) {
  if (controles.length === 0) return <p className="text-sm text-muted-foreground">Rien à corriger.</p>
  return (
    <div className="space-y-3">
      {GROUPES.map((g) => {
        const points = controles.filter((c) => c.niveau === g.niveau)
        if (points.length === 0) return null
        return (
          <div key={g.niveau} className={cn("rounded-lg border px-3 py-2.5", g.classe)}>
            <p className="text-sm font-medium">
              {g.titre} ({points.length})
            </p>
            <ul className="mt-1.5 space-y-1.5 text-sm">
              {points.map((c) => {
                const lien = correction(c, genre, id, clientId)
                return (
                  <li key={`${c.code}-${c.champ ?? c.message}`} className="break-words">
                    {c.message}{" "}
                    {lien ? (
                      <Link href={lien.href} aria-label={`${lien.texte} : ${c.message}`} className="whitespace-nowrap underline underline-offset-2">
                        {lien.texte}
                      </Link>
                    ) : null}
                  </li>
                )
              })}
            </ul>
          </div>
        )
      })}
    </div>
  )
}
