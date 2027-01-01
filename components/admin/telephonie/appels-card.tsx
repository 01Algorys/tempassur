"use client"

import { useCallback, useEffect, useState } from "react"
import { Phone } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { LigneAppel } from "@/components/admin/telephonie/ligne-appel"
import { pageDeRepli, type AppelRecord } from "@/components/admin/telephonie/types"

interface Page {
  appels: AppelRecord[]
  total: number
  parPage: number
}

async function charger(parametres: string): Promise<Page | null> {
  const res = await fetch(`/api/admin/crm/appels?${parametres}`)
  // Compte sans accès aux appels : la carte n'apparaît pas.
  if (res.status === 401 || res.status === 403) return null
  if (!res.ok) throw new Error()
  return res.json()
}

// Appels échangés avec ce client, et ceux de ses numéros qui n'ont pas encore de fiche.
export function AppelsCard({ clientId }: { clientId: string }) {
  const [page, setPage] = useState(1)
  const [appels, setAppels] = useState<Page | null>(null)
  const [aRattacher, setARattacher] = useState<Page | null>(null)
  const [erreur, setErreur] = useState(false)

  const recharger = useCallback(async () => {
    try {
      const [liste, orphelins] = await Promise.all([charger(`clientId=${clientId}&page=${page}`), charger(`clientId=${clientId}&vue=a-rattacher`)])
      const repli = liste && pageDeRepli(liste, page)
      if (repli) return setPage(repli)
      setAppels(liste)
      setARattacher(orphelins)
      setErreur(false)
    } catch {
      setErreur(true)
    }
  }, [clientId, page])
  useEffect(() => {
    void recharger()
  }, [recharger])

  if (!appels && !erreur) return null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Phone className="size-4.5 text-muted-foreground" /> Appels{appels ? ` (${appels.total})` : ""}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {erreur ? <p role="alert" className="text-sm text-destructive">Les appels n&apos;ont pas pu être chargés. Actualisez la page.</p> : null}
        {appels?.total === 0 ? <p className="text-sm text-muted-foreground">Aucun appel avec ce client.</p> : null}
        {appels?.appels.length ? (
          <ul className="space-y-2">
            {appels.appels.map((a) => <LigneAppel key={a.id} appel={a} onModifie={recharger} />)}
          </ul>
        ) : null}
        {appels && appels.total > appels.parPage ? <PaginationBar page={page} pageSize={appels.parPage} total={appels.total} onPageChange={setPage} /> : null}
        {aRattacher?.appels.length ? (
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Appels d&apos;un numéro de ce client, pas encore rattachés</p>
            <ul className="space-y-2">
              {aRattacher.appels.map((a) => <LigneAppel key={a.id} appel={a} avecFiche onModifie={recharger} />)}
            </ul>
          </div>
        ) : null}
      </CardContent>
    </Card>
  )
}
