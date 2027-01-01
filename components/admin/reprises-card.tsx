"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"

import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CHAMPS_ANCIENS } from "@/lib/admin/anciennes-valeurs"
import { formatDetailValue } from "@/lib/admin/categories"

interface Reprise {
  id: string
  genre: "DEVIS" | "CONTRAT"
  dossierId: string
  dossierNumero: string | null
  champ: string
  valeurGardee: string | null
  autreValeur: string | null
  statut: "DIFFERENT" | "ILLISIBLE"
}

// Date de fin d'un contrat qui ne correspond pas à l'effet plus la durée : se corrige dans le contrat.
const DATE_FIN = { label: "Date de fin du contrat", type: "date" as const, key: "dateFin", section: "" }
const champDe = (champ: string) => (champ === "dateFin" ? DATE_FIN : CHAMPS_ANCIENS.find((f) => f.ancien?.client === champ))

/**
 * Informations qui ne sont pas les mêmes dans la fiche client et dans un de ses dossiers. Le bloc
 * n'apparaît que s'il y a quelque chose à trancher et que le compte y a accès.
 */
export function ReprisesCard({ clientId, onChanged }: { clientId: string; onChanged: () => void }) {
  const [reprises, setReprises] = useState<Reprise[]>([])
  const [enCours, setEnCours] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aRemplacer, setARemplacer] = useState<Reprise | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/crm/reprises?clientId=${encodeURIComponent(clientId)}`)
      if (res.ok) setReprises((await res.json()).reprises ?? [])
    } catch {
      // Bloc secondaire : la fiche reste utilisable sans lui.
    }
  }, [clientId])

  useEffect(() => {
    void load()
  }, [load])

  async function trancher(r: Reprise, choix: "GARDER" | "REMPLACER") {
    const res = await fetch(`/api/admin/crm/reprises/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ choix }),
    })
    await ensureOk(res, "Le choix n'a pas été enregistré. Réessayez.")
    await load()
    if (choix === "REMPLACER") onChanged()
  }

  async function garder(r: Reprise) {
    setEnCours(r.id)
    setError(null)
    try {
      await trancher(r, "GARDER")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Le choix n'a pas été enregistré. Réessayez.")
    } finally {
      setEnCours(null)
    }
  }

  if (reprises.length === 0) return null
  const affiche = (r: Reprise, valeur: string | null) => formatDetailValue(champDe(r.champ), valeur) || "vide"

  return (
    <Card>
      <CardHeader>
        <CardTitle>Informations à vérifier ({reprises.length})</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-xs text-muted-foreground">
          Un devis ou un contrat contient une autre valeur que la fiche. Rien n&apos;est changé tant que vous n&apos;avez pas choisi.
        </p>
        {reprises.map((r) => (
          <div key={r.id} className="space-y-2 border-t border-border pt-3">
            <p className="font-medium text-foreground">{champDe(r.champ)?.label ?? r.champ}</p>
            <dl className="space-y-1">
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">{r.champ === "dateFin" ? "Enregistrée" : "Fiche client"}</dt>
                <dd className="text-right break-words">{affiche(r, r.valeurGardee)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">
                  {r.champ === "dateFin" ? "Effet plus durée, " : ""}
                  {r.dossierNumero ? (
                    <Link
                      href={`/admin-panel/${r.genre === "CONTRAT" ? "contracts" : "quotes"}/${r.dossierId}`}
                      className="underline underline-offset-2 hover:text-foreground"
                    >
                      {r.genre === "CONTRAT" ? "contrat" : "devis"} {r.dossierNumero}
                    </Link>
                  ) : (
                    "dossier supprimé"
                  )}
                </dt>
                <dd className="text-right break-words">{affiche(r, r.autreValeur)}</dd>
              </div>
            </dl>
            {r.statut === "ILLISIBLE" ? (
              <p className="text-xs text-muted-foreground">Cette valeur n&apos;est pas lisible. Corrigez le champ dans la fiche si besoin.</p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" disabled={enCours === r.id} onClick={() => void garder(r)}>
                Garder
              </Button>
              {r.statut === "DIFFERENT" && r.champ !== "dateFin" ? (
                <Button variant="outline" size="sm" disabled={enCours === r.id} onClick={() => setARemplacer(r)}>
                  Remplacer
                </Button>
              ) : null}
            </div>
          </div>
        ))}
        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      </CardContent>

      <ConfirmDialog
        open={!!aRemplacer}
        onOpenChange={(o) => !o && setARemplacer(null)}
        title="Remplacer la valeur de la fiche client"
        description={
          aRemplacer
            ? `${champDe(aRemplacer.champ)?.label ?? aRemplacer.champ} : « ${affiche(aRemplacer, aRemplacer.valeurGardee)} » deviendra « ${affiche(aRemplacer, aRemplacer.autreValeur)} » dans tous les dossiers de ce client.`
            : undefined
        }
        confirmLabel="Remplacer"
        onConfirm={async () => {
          if (aRemplacer) await trancher(aRemplacer, "REMPLACER")
        }}
      />
    </Card>
  )
}
