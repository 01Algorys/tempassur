"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Plus, RefreshCw, Search } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { StatusBadge } from "@/components/admin/status-badge"
import { ensureOk } from "@/components/admin/confirm-dialog"
import type { PartenaireRecord } from "@/lib/admin/crm-types"

// Partenaires = distributeurs. Créer un partenaire ici le rend disponible dans la liste
// « Distributeur » du formulaire contrat/devis.
export default function PartenairesPage() {
  const router = useRouter()
  const [partenaires, setPartenaires] = useState<PartenaireRecord[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState("")
  const [inactifs, setInactifs] = useState(false)
  const [creating, setCreating] = useState(false)
  const [nom, setNom] = useState("")
  const [saving, setSaving] = useState(false)
  const [createError, setCreateError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setError(null)
    try {
      const res = await ensureOk(await fetch(`/api/admin/crm/partenaires${inactifs ? "?inactifs=1" : ""}`), "Échec du chargement des partenaires.")
      setPartenaires(((await res.json()) as { partenaires: PartenaireRecord[] }).partenaires)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
    }
  }, [inactifs])

  useEffect(() => {
    load()
  }, [load])

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return partenaires ?? []
    return (partenaires ?? []).filter((p) =>
      [p.distributeur.nom, ...(p.contacts ?? []).flatMap((c) => [c.nom, c.email, c.telephone])].some((v) => v?.toLowerCase().includes(q))
    )
  }, [partenaires, search])

  async function create() {
    setSaving(true)
    setCreateError(null)
    try {
      const res = await fetch("/api/admin/crm/partenaires", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nom: nom.trim() }),
      })
      const data = (await res.json().catch(() => null)) as { id?: string; message?: string } | null
      // Partenaire déjà présent : on ouvre sa fiche.
      if (res.status === 409 && data?.id) return router.push(`/admin-panel/partenaires/${data.id}`)
      if (!res.ok || !data?.id) throw new Error(data?.message ?? "Échec de la création du partenaire.")
      router.push(`/admin-panel/partenaires/${data.id}`)
    } catch (err) {
      setCreateError(err instanceof Error ? err.message : "Une erreur est survenue.")
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-xl font-semibold text-foreground">Partenaires</h1>
          <p className="text-sm text-muted-foreground">
            {partenaires ? `${partenaires.length} partenaire${partenaires.length > 1 ? "s" : ""}` : "Distributeurs"} · ils alimentent la liste
            Distributeur des contrats et devis
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setNom("")
            setCreateError(null)
            setSaving(false)
            setCreating(true)
          }}
        >
          <Plus /> Nouveau partenaire
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Nom du partenaire ou d'un contact..." className="pl-8" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted-foreground">
          <Checkbox checked={inactifs} onCheckedChange={(c) => setInactifs(c === true)} /> Afficher les partenaires désactivés
        </label>
      </div>

      <Card className="p-0">
        {error ? (
          <p className="p-10 text-center text-sm text-destructive">{error}</p>
        ) : partenaires === null ? (
          <div className="flex items-center justify-center gap-2 p-10 text-sm text-muted-foreground">
            <RefreshCw className="size-4 animate-spin" /> Chargement...
          </div>
        ) : shown.length === 0 ? (
          <p className="p-10 text-center text-sm text-muted-foreground">Aucun partenaire.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border text-xs text-muted-foreground">
                  <th className="px-3 py-2.5 font-medium">Partenaire</th>
                  <th className="px-3 py-2.5 font-medium">Contact principal</th>
                  <th className="px-3 py-2.5 font-medium">Contrats</th>
                  <th className="px-3 py-2.5 font-medium">Devis</th>
                  <th className="px-3 py-2.5 font-medium">Fichiers</th>
                  <th className="px-3 py-2.5 font-medium">Extranet</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((p) => {
                  const contact = p.contacts?.[0]
                  return (
                    <tr
                      key={p.id}
                      onClick={(e) => {
                        if ((e.target as HTMLElement).closest("a, button")) return
                        router.push(`/admin-panel/partenaires/${p.id}`)
                      }}
                      className="cursor-pointer border-b border-border last:border-0 hover:bg-muted/50"
                    >
                      <td className="px-3 py-2.5">
                        <Link href={`/admin-panel/partenaires/${p.id}`} className="font-medium text-foreground hover:underline">
                          {p.distributeur.nom}
                        </Link>
                        {p.distributeur.actif ? null : <StatusBadge label="Désactivé" className="ml-2 bg-gray-500/10 text-gray-600 dark:text-gray-400" />}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {contact ? (
                          <>
                            {contact.nom}
                            {contact.role ? <span className="block text-xs">{contact.role}</span> : null}
                          </>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-muted-foreground">{p.nbContrats ?? 0}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{p.nbDevis ?? 0}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">{p._count?.fichiers ?? 0}</td>
                      <td className="px-3 py-2.5 text-muted-foreground">
                        {p.extranet.identifiantRenseigne || p.extranet.motDePasseRenseigne ? "Accès enregistré" : "—"}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Dialog open={creating} onOpenChange={setCreating}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Nouveau partenaire</DialogTitle>
            <DialogDescription>Il sera aussitôt proposé dans la liste Distributeur des contrats et devis.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="nouveau-partenaire">Nom</Label>
            <Input id="nouveau-partenaire" value={nom} maxLength={120} onChange={(e) => setNom(e.target.value)} />
            {createError ? <p className="text-sm text-destructive">{createError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreating(false)}>Annuler</Button>
            <Button onClick={create} disabled={saving || !nom.trim()}>{saving ? "Création..." : "Créer"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
