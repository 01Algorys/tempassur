"use client"

import { useCallback, useEffect, useState } from "react"
import { Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { DateRangeFilter, EMPTY_RANGE, applyRange, type DateRange } from "@/components/admin/date-range-filter"
import { PaginationBar } from "@/components/admin/pagination-bar"
import { LigneAppel } from "@/components/admin/telephonie/ligne-appel"
import { dureeFmt, pageDeRepli, type AppelRecord } from "@/components/admin/telephonie/types"

interface Chiffres {
  commerciaux: { utilisateurId: string | null; nom: string; entrants: number; sortants: number; manques: number; secondes: number }[]
  aRattacher: number
  aRappeler: number
}

type Vue = "tous" | "a-rappeler" | "a-rattacher"
const TOUS = "tous"

const AIDE: Record<Vue, string> = {
  tous: "Tous les appels reçus et passés depuis Ringover.",
  "a-rappeler": "Appels manqués et messages vocaux des 30 derniers jours, quand personne n'a encore eu cette personne au téléphone depuis.",
  "a-rattacher": "Appels dont le numéro ne correspond à aucune fiche, ou à plusieurs. Choisissez le client concerné.",
}
const VIDE: Record<Vue, string> = {
  tous: "Aucun appel pour ces critères.",
  "a-rappeler": "Aucun appel à rappeler.",
  "a-rattacher": "Tous les appels ont une fiche.",
}

// Liste de tous les appels.
export function AppelsView() {
  const [vue, setVue] = useState<Vue>("tous")
  const [sens, setSens] = useState(TOUS)
  const [statut, setStatut] = useState(TOUS)
  const [commercial, setCommercial] = useState(TOUS)
  const [dates, setDates] = useState<DateRange>(EMPTY_RANGE)
  const [page, setPage] = useState(1)
  const [liste, setListe] = useState<{ appels: AppelRecord[]; total: number; parPage: number } | null>(null)
  const [chiffres, setChiffres] = useState<Chiffres | null>(null)
  const [erreur, setErreur] = useState(false)
  const [version, setVersion] = useState(0)
  const recharger = useCallback(() => setVersion((v) => v + 1), [])

  // Un filtre changé ramène à la première page.
  const filtrer = <T,>(poser: (v: T) => void) => (v: T) => {
    poser(v)
    setPage(1)
  }

  useEffect(() => {
    let annule = false
    const p = new URLSearchParams({ page: String(page) })
    if (vue !== "tous") p.set("vue", vue)
    if (sens !== TOUS) p.set("sens", sens)
    if (statut !== TOUS) p.set("statut", statut)
    if (commercial !== TOUS) p.set("utilisateurId", commercial)
    applyRange(p, dates, "du", "au")
    fetch(`/api/admin/crm/appels?${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => {
        if (annule) return
        const repli = pageDeRepli(d, page)
        if (repli) return setPage(repli)
        setListe(d)
        setErreur(false)
      })
      .catch(() => !annule && setErreur(true))
    return () => {
      annule = true
    }
  }, [vue, sens, statut, commercial, dates, page, version])

  useEffect(() => {
    let annule = false
    const p = new URLSearchParams()
    applyRange(p, dates, "du", "au")
    fetch(`/api/admin/crm/appels/statistiques?${p}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !annule && setChiffres(d))
      .catch(() => {})
    return () => {
      annule = true
    }
  }, [dates, version])

  const vues: { cle: Vue; label: string; nombre?: number }[] = [
    { cle: "tous", label: "Tous" },
    { cle: "a-rappeler", label: "À rappeler", nombre: chiffres?.aRappeler },
    { cle: "a-rattacher", label: "À rattacher", nombre: chiffres?.aRattacher },
  ]

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-semibold text-foreground">Appels</h1>
        <p className="text-sm text-muted-foreground">{AIDE[vue]}</p>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Afficher">
        {vues.map((v) => (
          <Button key={v.cle} variant={vue === v.cle ? "default" : "outline"} size="sm" aria-pressed={vue === v.cle} onClick={() => filtrer(setVue)(v.cle)}>
            {v.label}{v.nombre === undefined ? "" : ` (${v.nombre})`}
          </Button>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Filtre label="Sens" valeur={sens} onChange={filtrer(setSens)} options={[["ENTRANT", "Entrants"], ["SORTANT", "Sortants"]]} tous="Entrants et sortants" />
        <Filtre
          label="Résultat"
          valeur={statut}
          onChange={filtrer(setStatut)}
          options={[["REPONDU", "Aboutis"], ["MANQUE", "Manqués ou sans réponse"], ["MESSAGERIE", "Messages vocaux"], ["EN_COURS", "En cours"]]}
          tous="Tous les résultats"
        />
        <Filtre
          label="Commercial"
          valeur={commercial}
          onChange={filtrer(setCommercial)}
          options={(chiffres?.commerciaux ?? []).flatMap((c): [string, string][] => (c.utilisateurId ? [[c.utilisateurId, c.nom]] : []))}
          tous="Tous les commerciaux"
        />
        {/* Sur téléphone, les deux dates passent à la ligne. */}
        <div className="[&>div]:flex-wrap">
          <DateRangeFilter value={dates} onChange={filtrer(setDates)} label="Appels" />
        </div>
      </div>

      <Card className="p-0">
        <CardContent className="p-3">
          {erreur ? (
            <p role="alert" className="text-sm text-destructive">Les appels n&apos;ont pas pu être chargés. Actualisez la page.</p>
          ) : !liste ? (
            <p role="status" className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Chargement…</p>
          ) : liste.appels.length === 0 ? (
            <p role="status" className="text-sm text-muted-foreground">{VIDE[vue]}</p>
          ) : (
            <ul className="space-y-2">
              {liste.appels.map((a) => <LigneAppel key={a.id} appel={a} avecFiche onModifie={recharger} />)}
            </ul>
          )}
        </CardContent>
        {liste && !erreur ? <PaginationBar page={page} pageSize={liste.parPage} total={liste.total} onPageChange={setPage} /> : null}
      </Card>

      {chiffres?.commerciaux.length ? (
        <Card>
          <CardHeader>
            <CardTitle>{dates.from || dates.to ? "Chiffres par commercial sur la période" : "Chiffres par commercial sur 30 jours"}</CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-96 text-sm">
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1.5 pr-3 font-medium">Commercial</th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-medium">Reçus</th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-medium">Passés</th>
                  <th scope="col" className="py-1.5 pr-3 text-right font-medium">Manqués</th>
                  <th scope="col" className="py-1.5 text-right font-medium">Temps en ligne</th>
                </tr>
              </thead>
              <tbody>
                {chiffres.commerciaux.map((c) => (
                  <tr key={c.utilisateurId ?? c.nom} className="border-t border-border tabular-nums">
                    <th scope="row" className="py-2 pr-3 text-left font-normal text-foreground">{c.nom}</th>
                    <td className="py-2 pr-3 text-right">{c.entrants}</td>
                    <td className="py-2 pr-3 text-right">{c.sortants}</td>
                    <td className="py-2 pr-3 text-right">{c.manques}</td>
                    <td className="py-2 text-right">{dureeFmt(c.secondes)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      ) : null}
    </div>
  )
}

function Filtre({ label, valeur, onChange, options, tous }: { label: string; valeur: string; onChange: (v: string) => void; options: [string, string][]; tous: string }) {
  return (
    <Select value={valeur} onValueChange={onChange}>
      <SelectTrigger className="w-full sm:w-52" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={TOUS}>{tous}</SelectItem>
        {options.map(([v, l]) => <SelectItem key={v} value={v}>{l}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}
