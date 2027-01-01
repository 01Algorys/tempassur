"use client"

import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"

const ACTUALISATION_MS = 60_000
// Prévient la pastille qu'une conversation vient d'être traitée dans la page.
export const MESSAGES_CHANGES = "crm:messages"

// Dans le menu : dossiers dont le client attend une réponse, et emails reçus à rattacher à la main.
export function MessagesBadge() {
  const pathname = usePathname()
  const [nombre, setNombre] = useState(0)

  useEffect(() => {
    let actif = true
    const lire = async () => {
      if (document.visibilityState !== "visible") return
      const res = await fetch("/api/admin/crm/messages?attente=1").catch(() => null)
      const data = res?.ok ? ((await res.json().catch(() => null)) as { aTraiter?: number; courriers?: number } | null) : null
      if (actif && typeof data?.aTraiter === "number") setNombre(data.aTraiter + (data.courriers ?? 0))
    }
    void lire()
    const minuterie = setInterval(lire, ACTUALISATION_MS)
    window.addEventListener(MESSAGES_CHANGES, lire)
    return () => {
      actif = false
      clearInterval(minuterie)
      window.removeEventListener(MESSAGES_CHANGES, lire)
    }
  }, [pathname])

  if (nombre === 0) return null
  return (
    <span className="ml-auto rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-orange-foreground" aria-label={`${nombre} à traiter`}>
      {nombre}
    </span>
  )
}
