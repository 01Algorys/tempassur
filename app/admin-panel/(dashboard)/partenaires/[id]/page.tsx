import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeft } from "lucide-react"

import { getAdminToken } from "@/lib/admin/server-session"
import { crmAdminJson } from "@/lib/admin/crm-client"
import type { PartenaireRecord } from "@/lib/admin/crm-types"
import { StatusBadge } from "@/components/admin/status-badge"
import {
  PartenaireActions,
  PartenaireContacts,
  PartenaireExtranet,
  PartenaireFichiers,
  PartenaireTextes,
} from "@/components/admin/partenaire-fiche"
import { pageAccessDenied } from "@/lib/admin/page-guard"

export const dynamic = "force-dynamic"

// Fiche d'un partenaire (distributeur) : contacts, conditions, accès extranet, notes, documents, audio.
export default async function PartenaireDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const denied = await pageAccessDenied()
  if (denied) return denied
  const { id } = await params
  const token = await getAdminToken()
  if (!token) return null

  let partenaire: PartenaireRecord
  try {
    partenaire = await crmAdminJson<PartenaireRecord>(`/api/partenaires/${id}`, token)
  } catch {
    notFound()
  }
  const fichiers = partenaire.fichiers ?? []

  return (
    <div className="space-y-4">
      <Link href="/admin-panel/partenaires" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Retour aux partenaires
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex flex-wrap items-center gap-2 font-heading text-xl font-semibold text-foreground">
            {partenaire.distributeur.nom}
            {partenaire.distributeur.actif ? null : <StatusBadge label="Désactivé" className="bg-gray-500/10 text-gray-600 dark:text-gray-400" />}
          </h1>
          <p className="text-sm text-muted-foreground">
            {partenaire.nbContrats ?? 0} contrat{(partenaire.nbContrats ?? 0) > 1 ? "s" : ""} · {partenaire.nbDevis ?? 0} devis ·{" "}
            {partenaire.distributeur.actif ? "proposé dans la liste Distributeur" : "retiré de la liste Distributeur"}
          </p>
        </div>
        <PartenaireActions partenaire={partenaire} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <PartenaireContacts partenaireId={partenaire.id} contacts={partenaire.contacts ?? []} />
        <PartenaireExtranet partenaire={partenaire} />
        <PartenaireTextes
          partenaireId={partenaire.id}
          title="Conditions"
          fields={[
            { key: "commissionnement", label: "Commissionnement", value: partenaire.commissionnement },
            { key: "accords", label: "Accords particuliers", value: partenaire.accords },
          ]}
        />
        <PartenaireTextes
          partenaireId={partenaire.id}
          title="Notes"
          fields={[{ key: "notes", label: "Notes libres", value: partenaire.notes, rows: 10 }]}
        />
        <PartenaireFichiers partenaireId={partenaire.id} fichiers={fichiers} genre="DOCUMENT" />
        <PartenaireFichiers partenaireId={partenaire.id} fichiers={fichiers} genre="AUDIO" />
      </div>
    </div>
  )
}
