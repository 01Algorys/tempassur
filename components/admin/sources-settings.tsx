"use client"

import { useState } from "react"
import { Check, Loader2, Pencil, Plus, X } from "lucide-react"

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { SOURCE_AUTRE, SOURCE_GROUPE_LABELS, type SourceGroupe, type SourceRecord } from "@/lib/admin/sites"
import { loadSources, useSources } from "@/lib/admin/use-sources"

async function send(url: string, method: "POST" | "PATCH", body: unknown): Promise<string | null> {
  try {
    const res = await fetch(url, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) })
    if (res.ok) return null
    const data = await res.json().catch(() => null)
    if (res.status === 401) return "Votre compte n'a pas le droit de modifier les paramètres."
    return typeof data?.message === "string" ? data.message : "Échec de l'enregistrement."
  } catch {
    return "Échec de l'enregistrement."
  }
}

/** Paramètres → Sources : ajouter, renommer, désactiver ou réactiver une source. */
export function SourcesSettings() {
  const sources = useSources()
  const [nom, setNom] = useState("")
  const [groupe, setGroupe] = useState<SourceGroupe>("HORS_SITE")
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [editing, setEditing] = useState<{ id: string; nom: string } | null>(null)

  async function run(key: string, action: () => Promise<string | null>, after?: () => void) {
    setBusy(key)
    setError(null)
    const failure = await action()
    if (failure) setError(failure)
    else {
      await loadSources(true)
      after?.()
    }
    setBusy(null)
  }

  function add(e: React.FormEvent) {
    e.preventDefault()
    if (!nom.trim()) return
    void run("add", () => send("/api/admin/crm/sources", "POST", { nom: nom.trim(), groupe }), () => setNom(""))
  }

  function rename(source: SourceRecord) {
    const next = editing?.nom.trim()
    if (!next || next === source.nom) return setEditing(null)
    void run(source.id, () => send(`/api/admin/crm/sources/${source.id}`, "PATCH", { nom: next }), () => setEditing(null))
  }

  function toggle(source: SourceRecord) {
    void run(source.id, () => send(`/api/admin/crm/sources/${source.id}`, "PATCH", { actif: !source.actif }))
  }

  // Tant que la liste du CRM n'est pas chargée, les lignes de départ ne sont pas modifiables.
  const ready = sources.length > 0 && !sources[0].id.startsWith("fallback-")

  return (
    <Card>
      <CardHeader>
        <CardTitle>Sources</CardTitle>
        <CardDescription>
          Liste proposée dans le champ « Source » des devis, contrats et clients, et dans les filtres. Renommer une source
          change son nom partout ; la désactiver la retire de la liste sans toucher aux dossiers qui la portent déjà.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form onSubmit={add} className="flex flex-wrap items-end gap-2">
          <div className="min-w-56 flex-1 space-y-1.5">
            <label htmlFor="source-nom" className="text-sm font-medium">Nouvelle source</label>
            <Input id="source-nom" value={nom} maxLength={80} placeholder="Ex. Salon professionnel" onChange={(e) => setNom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <span className="block text-sm font-medium">Groupe</span>
            <Select value={groupe} onValueChange={(v) => setGroupe(v as SourceGroupe)}>
              <SelectTrigger className="w-36" aria-label="Groupe"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="SITE">Site</SelectItem>
                <SelectItem value="HORS_SITE">Hors site</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <Button type="submit" disabled={!ready || busy === "add" || !nom.trim()}>
            {busy === "add" ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />} Ajouter
          </Button>
        </form>

        {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}

        {(["SITE", "HORS_SITE"] as const).map((g) => {
          const rows = sources.filter((s) => s.groupe === g)
          return (
            <section key={g} className="space-y-2">
              <h3 className="text-sm font-semibold text-foreground">{SOURCE_GROUPE_LABELS[g]}</h3>
              {rows.length === 0 ? <p className="text-sm text-muted-foreground">Aucune source.</p> : null}
              <ul className="divide-y divide-border rounded-lg border border-border">
                {rows.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-2 px-3 py-2">
                    {editing?.id === s.id ? (
                      <form
                        className="flex min-w-0 flex-1 items-center gap-2"
                        onSubmit={(e) => {
                          e.preventDefault()
                          rename(s)
                        }}
                      >
                        <Input
                          autoFocus
                          aria-label={`Nouveau nom de ${s.nom}`}
                          value={editing.nom}
                          maxLength={80}
                          onChange={(e) => setEditing({ id: s.id, nom: e.target.value })}
                          className="h-8"
                        />
                        <Button type="submit" size="sm" disabled={busy === s.id}>
                          {busy === s.id ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Enregistrer
                        </Button>
                        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
                          <X className="size-4" /> Annuler
                        </Button>
                      </form>
                    ) : (
                      <>
                        <span className={`min-w-0 flex-1 truncate text-sm ${s.actif ? "text-foreground" : "text-muted-foreground"}`}>
                          {s.nom}
                          {s.code === SOURCE_AUTRE ? <span className="ml-2 text-xs text-muted-foreground">ouvre un champ libre</span> : null}
                        </span>
                        {s.actif ? null : <Badge variant="secondary">Désactivée</Badge>}
                        <Button type="button" size="sm" variant="ghost" disabled={!ready} onClick={() => setEditing({ id: s.id, nom: s.nom })}>
                          <Pencil className="size-4" /> Renommer
                        </Button>
                        <Button type="button" size="sm" variant="outline" disabled={!ready || busy === s.id} onClick={() => toggle(s)}>
                          {busy === s.id ? <Loader2 className="size-4 animate-spin" /> : null}
                          {s.actif ? "Désactiver" : "Réactiver"}
                        </Button>
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </CardContent>
    </Card>
  )
}
