"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { FilePlus2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { ensureOk } from "@/components/admin/confirm-dialog"

// Devis « Gagné / Transformé » resté sans contrat (gagné avant la création automatique, ou
// création échouée) : crée son contrat à partir des informations du devis, puis l'ouvre.
export function CreerContratButton({ devisId }: { devisId: string }) {
  const router = useRouter()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function creer() {
    setSaving(true)
    setError(null)
    try {
      const res = await fetch(`/api/admin/crm/devis/${devisId}/transform`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      })
      await ensureOk(res, "Échec de la création du contrat.")
      const contrat = (await res.json()) as { id: string }
      router.push(`/admin-panel/contracts/${contrat.id}?cree=devis`)
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
      setSaving(false)
    }
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <Button size="sm" onClick={creer} disabled={saving}>
        <FilePlus2 /> {saving ? "Création..." : "Créer le contrat"}
      </Button>
      {error ? <span className="text-sm text-destructive">{error}</span> : null}
    </span>
  )
}
