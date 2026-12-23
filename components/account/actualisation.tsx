"use client"

import { useEffect } from "react"

import { useRouter } from "@/i18n/navigation"

const INTERVALLE_MS = 60_000
const RETOUR_MS = 10_000

/** Statut et messages à jour sans recharger la page : chaque minute, et au retour sur l'onglet. */
export function Actualisation() {
  const router = useRouter()
  useEffect(() => {
    let derniere = Date.now()
    const actualiser = (delai: number) => {
      if (document.visibilityState !== "visible" || Date.now() - derniere < delai) return
      derniere = Date.now()
      router.refresh()
    }
    const auRetour = () => actualiser(RETOUR_MS)
    const minuterie = setInterval(() => actualiser(0), INTERVALLE_MS)
    document.addEventListener("visibilitychange", auRetour)
    return () => {
      clearInterval(minuterie)
      document.removeEventListener("visibilitychange", auRetour)
    }
  }, [router])
  return null
}
