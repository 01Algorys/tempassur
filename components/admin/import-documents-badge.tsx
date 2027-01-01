"use client"

import { createContext, useContext } from "react"
import { ScanLine } from "lucide-react"

import { Badge } from "@/components/ui/badge"

/** Champs remplis depuis un document importé, et le document d'où vient chaque valeur. */
export const ChampsLusContext = createContext<Record<string, string>>({})

/** « Lu sur la carte grise », à côté du libellé, tant que la valeur lue n'a pas été modifiée. */
export function BadgeLu({ cle }: { cle?: string }) {
  const source = useContext(ChampsLusContext)[cle ?? ""]
  if (!source) return null
  return (
    <Badge variant="outline" className="-my-1">
      <ScanLine aria-hidden /> Lu sur {source}
    </Badge>
  )
}
