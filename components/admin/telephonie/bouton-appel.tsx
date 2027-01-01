"use client"

import { Phone } from "lucide-react"

import { Button } from "@/components/ui/button"
import { normaliserTelephone } from "@/components/admin/telephonie/numero"
import { useTelephone } from "@/components/admin/telephonie/telephone"

// Appelle depuis le téléphone intégré ; sans lui, le lien ouvre l'application d'appel de l'appareil.
export function BoutonAppel({ numero, nom }: { numero: string; nom?: string }) {
  const { actif, appeler } = useTelephone()
  const international = normaliserTelephone(numero)
  if (!international) return null
  const aria = `Appeler ${nom ? `${nom} au ` : "le "}${numero}`
  return actif ? (
    <Button type="button" variant="outline" size="sm" onClick={() => appeler(international)} aria-label={aria}>
      <Phone /> Appeler
    </Button>
  ) : (
    <Button variant="outline" size="sm" asChild>
      <a href={`tel:${international}`} aria-label={aria}><Phone /> Appeler</a>
    </Button>
  )
}
