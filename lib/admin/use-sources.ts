"use client"

import { useEffect, useSyncExternalStore } from "react"

import { FALLBACK_SOURCES, currentSources, setLoadedSources, type SourceRecord } from "@/lib/admin/sites"

// Liste des sources du CRM : chargée une fois par session du panneau, partagée par tous les
// écrans (formulaires, filtres, pastilles, exports). Rechargée après une modification dans
// Paramètres → Sources.
const listeners = new Set<() => void>()
let pending: Promise<SourceRecord[]> | null = null

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function loadSources(force = false): Promise<SourceRecord[]> {
  if (pending && !force) return pending
  pending = fetch("/api/admin/crm/sources")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error("sources"))))
    .then((data: unknown) => {
      if (!Array.isArray(data)) throw new Error("sources")
      setLoadedSources(data as SourceRecord[])
      listeners.forEach((l) => l())
      return data as SourceRecord[]
    })
    .catch(() => {
      // Liste injoignable : on garde la liste de départ et on réessaiera au prochain écran.
      pending = null
      return currentSources()
    })
  return pending
}

/** Sources du CRM (actives et désactivées). Renvoie la liste de départ en attendant. */
export function useSources(): SourceRecord[] {
  const sources = useSyncExternalStore(subscribe, currentSources, () => FALLBACK_SOURCES)
  useEffect(() => {
    void loadSources()
  }, [])
  return sources
}
