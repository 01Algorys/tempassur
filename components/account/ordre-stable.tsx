"use client"

import { Fragment, useState, type ReactNode } from "react"

/**
 * Garde l'ordre du premier affichage quand la page s'actualise : une demande dont le statut change
 * sous les yeux du client reste à sa place. Une nouvelle demande arrive en tête.
 */
export function OrdreStable({ elements }: { elements: { id: string; carte: ReactNode }[] }) {
  const [ordre] = useState(() => elements.map((e) => e.id))
  const rang = (id: string) => ordre.indexOf(id)
  return [...elements].sort((a, b) => rang(a.id) - rang(b.id)).map((e) => <Fragment key={e.id}>{e.carte}</Fragment>)
}
