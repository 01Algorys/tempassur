"use client"

import { useEffect, useState } from "react"
import { Cloud, CloudAlert, CloudCheck, DatabaseBackup, Download, History, RefreshCw, Trash2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { StatusBadge } from "@/components/admin/status-badge"
import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { dateTimeFmt, formatFileSize } from "@/lib/admin/labels"

interface Sauvegarde {
  id: string
  nomFichier: string
  taille: number
  origine: "AUTO" | "MANUEL" | "AVANT_RESTAURATION"
  cloudChemin?: string | null
  cloudLe?: string | null
  cloudErreur?: string | null
  createdAt: string
}

interface CloudStatus {
  configured: boolean
  bucket: string | null
  enCours: boolean
  documents: { total: number; sauvegardes: number; enAttente: number; echecs: number; absents: number }
  derniereSauvegardeBase: { nomFichier: string; le: string; chemin: string | null } | null
  derniereErreurBase: string | null
}

const ORIGINE_LABELS: Record<string, string> = {
  AUTO: "Automatique",
  MANUEL: "Manuelle",
  AVANT_RESTAURATION: "Avant restauration",
}

const FORMATS = [
  { value: "sql", label: "SQL" },
  { value: "csv", label: "CSV" },
  { value: "xlsx", label: "XLS" },
] as const

export default function SauvegardesPage() {
  const [sauvegardes, setSauvegardes] = useState<Sauvegarde[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [restoring, setRestoring] = useState<Sauvegarde | null>(null)
  const [deleting, setDeleting] = useState<Sauvegarde | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [cloud, setCloud] = useState<CloudStatus | null>(null)
  const [startingCloud, setStartingCloud] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    fetch("/api/admin/crm/sauvegardes")
      .then(async (res) => {
        if (!res.ok) throw new Error("Échec du chargement des sauvegardes.")
        return res.json()
      })
      .then((data) => !cancelled && setSauvegardes(Array.isArray(data) ? data : []))
      .catch((err) => !cancelled && setError(err.message))
      .finally(() => !cancelled && setLoading(false))
    return () => {
      cancelled = true
    }
  }, [reloadKey])

  // État de la copie Google Cloud ; rafraîchi toutes les 3 s tant qu'un envoi est en cours.
  useEffect(() => {
    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      try {
        const res = await fetch("/api/admin/crm/sauvegardes/cloud")
        if (!res.ok) throw new Error()
        const data = (await res.json()) as CloudStatus
        if (cancelled) return
        setCloud(data)
        if (data.enCours) timer = setTimeout(load, 3000)
      } catch {
        if (!cancelled) setCloud(null)
      }
    }
    void load()
    return () => {
      cancelled = true
      if (timer) clearTimeout(timer)
    }
  }, [reloadKey])

  async function handleCloudSync() {
    setStartingCloud(true)
    setError(null)
    try {
      await ensureOk(await fetch("/api/admin/crm/sauvegardes/cloud", { method: "POST" }), "Échec du lancement de la sauvegarde des documents.")
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec du lancement de la sauvegarde des documents.")
    } finally {
      setStartingCloud(false)
    }
  }

  async function handleCreate() {
    setCreating(true)
    setMessage(null)
    setError(null)
    try {
      await ensureOk(await fetch("/api/admin/crm/sauvegardes", { method: "POST" }), "Échec de la sauvegarde.")
      setMessage("Sauvegarde créée.")
      setReloadKey((k) => k + 1)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Échec de la sauvegarde.")
    } finally {
      setCreating(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">Sauvegardes</h1>
          <p className="text-sm text-muted-foreground">Sauvegarde automatique quotidienne de la base · 30 dernières conservées</p>
        </div>
        <Button size="sm" onClick={handleCreate} disabled={creating}>
          <DatabaseBackup /> {creating ? "Sauvegarde en cours..." : "Sauvegarder maintenant"}
        </Button>
      </div>

      {message ? <p className="rounded-lg bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-400">{message}</p> : null}
      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Cloud className="size-4.5 text-muted-foreground" /> Google Cloud
          </CardTitle>
          <CardDescription>
            Copie hors du serveur : la base (une fois par jour) et les documents des clients, envoyés dès leur dépôt. Un même
            fichier n&apos;est jamais envoyé deux fois.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          {cloud === null ? (
            <p className="text-muted-foreground">État indisponible.</p>
          ) : !cloud.configured ? (
            <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-amber-700 dark:text-amber-400">
              Non configurée : aucune copie n&apos;est envoyée dans Google Cloud. Les sauvegardes ci-dessous restent sur le
              serveur seulement.
            </p>
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Documents sauvegardés</p>
                  <p className="text-lg font-semibold text-foreground">
                    {cloud.documents.sauvegardes} <span className="text-sm font-normal text-muted-foreground">/ {cloud.documents.total}</span>
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">En attente</p>
                  <p className="text-lg font-semibold text-foreground">{cloud.documents.enAttente}</p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">En échec</p>
                  <p className={`text-lg font-semibold ${cloud.documents.echecs > 0 ? "text-destructive" : "text-foreground"}`}>
                    {cloud.documents.echecs}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Dernière base envoyée</p>
                  <p className="text-sm font-medium text-foreground">
                    {cloud.derniereSauvegardeBase ? dateTimeFmt(cloud.derniereSauvegardeBase.le) : "Jamais"}
                  </p>
                </div>
              </div>
              {cloud.derniereErreurBase ? (
                <p className="text-destructive">Dernier envoi de la base en échec : {cloud.derniereErreurBase}</p>
              ) : null}
              {cloud.documents.absents > 0 ? (
                <p className="text-xs text-muted-foreground">
                  {cloud.documents.absents} document(s) enregistrés dans le CRM mais introuvables sur le serveur : rien à sauvegarder.
                </p>
              ) : null}
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCloudSync}
                  disabled={startingCloud || cloud.enCours || cloud.documents.enAttente + cloud.documents.echecs === 0}
                >
                  <Cloud /> {cloud.enCours ? "Envoi en cours..." : "Sauvegarder les documents maintenant"}
                </Button>
                <span className="text-xs text-muted-foreground">Bucket : {cloud.bucket}</span>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Historique</CardTitle>
          <CardDescription>
            Téléchargement en SQL (restaurable), CSV (un fichier par table, zippé) ou XLS (une feuille par table). La
            restauration n&apos;est possible que depuis une sauvegarde de cette liste ; une sauvegarde de l&apos;état actuel
            est prise automatiquement juste avant.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
              <RefreshCw className="size-4 animate-spin" /> Chargement...
            </div>
          ) : sauvegardes.length === 0 ? (
            <p className="p-10 text-center text-sm text-muted-foreground">Aucune sauvegarde pour le moment.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs text-muted-foreground">
                    <th className="px-4 py-2.5 font-medium">Date</th>
                    <th className="px-4 py-2.5 font-medium">Origine</th>
                    <th className="px-4 py-2.5 font-medium">Taille</th>
                    <th className="px-4 py-2.5 font-medium">Google Cloud</th>
                    <th className="px-4 py-2.5 font-medium">Télécharger</th>
                    <th className="px-4 py-2.5 font-medium"></th>
                  </tr>
                </thead>
                <tbody>
                  {sauvegardes.map((s) => (
                    <tr key={s.id} className="border-b border-border last:border-0">
                      <td className="px-4 py-2.5 text-foreground">{dateTimeFmt(s.createdAt)}</td>
                      <td className="px-4 py-2.5">
                        <StatusBadge label={ORIGINE_LABELS[s.origine] ?? s.origine} className="bg-muted" />
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">{formatFileSize(s.taille)}</td>
                      <td className="px-4 py-2.5">
                        {s.cloudLe ? (
                          <span title={s.cloudChemin ?? ""} className="inline-flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
                            <CloudCheck className="size-3.5" /> {dateTimeFmt(s.cloudLe)}
                          </span>
                        ) : s.cloudErreur ? (
                          <span title={s.cloudErreur} className="inline-flex items-center gap-1 text-xs text-destructive">
                            <CloudAlert className="size-3.5" /> Échec
                          </span>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex gap-1.5">
                          {FORMATS.map((f) => (
                            <Button key={f.value} variant="outline" size="sm" asChild>
                              <a href={`/api/admin/crm/sauvegardes/${s.id}?format=${f.value}`}>
                                <Download /> {f.label}
                              </a>
                            </Button>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="flex justify-end gap-1.5">
                          <Button variant="outline" size="sm" onClick={() => setRestoring(s)}>
                            <History /> Restaurer
                          </Button>
                          <Button variant="ghost" size="icon-sm" onClick={() => setDeleting(s)} aria-label="Supprimer">
                            <Trash2 className="text-destructive" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={!!restoring}
        onOpenChange={(o) => !o && setRestoring(null)}
        title="Restaurer cette sauvegarde"
        description={
          restoring
            ? `Toutes les données actuelles (clients, devis, contrats, documents enregistrés, tâches…) seront remplacées par celles du ${dateTimeFmt(restoring.createdAt)}. Les fichiers déposés ne sont pas concernés ; ceux qui manqueraient sur le serveur se récupèrent depuis Google Cloud.`
            : ""
        }
        confirmLabel="Restaurer"
        confirmWord="RESTAURER"
        destructive
        onConfirm={async () => {
          if (!restoring) return
          await ensureOk(
            await fetch(`/api/admin/crm/sauvegardes/${restoring.id}/restore`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ confirmation: "RESTAURER" }),
            }),
            "Échec de la restauration."
          )
          setMessage("Restauration terminée. Une sauvegarde de l'état précédent a été ajoutée à la liste.")
          setReloadKey((k) => k + 1)
        }}
      />

      <ConfirmDialog
        open={!!deleting}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Supprimer la sauvegarde"
        description={
          deleting
            ? `Supprimer la sauvegarde du ${dateTimeFmt(deleting.createdAt)} ?${deleting.cloudLe ? " La copie dans Google Cloud n'est pas supprimée." : ""}`
            : ""
        }
        confirmLabel="Supprimer"
        destructive
        onConfirm={async () => {
          if (!deleting) return
          await ensureOk(await fetch(`/api/admin/crm/sauvegardes/${deleting.id}`, { method: "DELETE" }), "Échec de la suppression.")
          setReloadKey((k) => k + 1)
        }}
      />
    </div>
  )
}
