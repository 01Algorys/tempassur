import type { Metadata } from "next"
import Link from "next/link"

import { Card, CardContent } from "@/components/ui/card"
import { crmAdminJson } from "@/lib/admin/crm-client"
import { clientFullName, type ClientRecord } from "@/lib/admin/crm-types"
import { dateTimeFmt } from "@/lib/admin/labels"
import { pageAccessDenied } from "@/lib/admin/page-guard"
import { getAdminToken } from "@/lib/admin/server-session"

export const metadata: Metadata = { title: "Messages" }
export const dynamic = "force-dynamic"

interface ConversationResume {
  genre: "contrat" | "demande"
  id: string
  numero: string | null
  client: Pick<ClientRecord, "nom" | "prenom" | "raisonSociale">
  dernier: { deClient: boolean; auteurNom: string | null; contenu: string; piece: boolean; date: string }
  aTraiter: number
}

// Messages envoyés par les clients depuis leur espace : ceux qui attendent une réponse d'abord.
export default async function MessagesPage() {
  const denied = await pageAccessDenied()
  if (denied) return denied
  const token = await getAdminToken()
  if (!token) return null
  const { conversations, aTraiter } = await crmAdminJson<{ conversations: ConversationResume[]; aTraiter: number }>("/api/messages", token)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="font-heading text-xl font-semibold text-foreground">Messages</h1>
        <p className="text-sm text-muted-foreground">
          {aTraiter === 0 ? "Aucun message en attente." : aTraiter === 1 ? "1 dossier attend une réponse." : `${aTraiter} dossiers attendent une réponse.`}
        </p>
      </div>
      <Card>
        <CardContent className="space-y-2">
          {conversations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Les messages envoyés par les clients depuis leur espace TempAssur apparaîtront ici.</p>
          ) : (
            conversations.map((c) => (
              <Link
                key={c.id}
                href={`/admin-panel/${c.genre === "contrat" ? "contracts" : "quotes"}/${c.id}#messages`}
                className="flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-border px-3 py-2.5 text-sm hover:bg-muted"
              >
                <span className="min-w-0 flex-1 basis-64">
                  <span className="block truncate font-medium text-foreground">
                    {clientFullName(c.client) || "Client sans nom"}
                    <span className="ml-2 font-normal text-muted-foreground">{c.numero ?? (c.genre === "contrat" ? "Contrat" : "Devis")}</span>
                  </span>
                  <span className="block truncate text-muted-foreground">
                    {c.dernier.deClient ? (c.dernier.piece ? "Document reçu : " : "") : `${c.dernier.auteurNom ?? "Équipe"} : `}
                    {c.dernier.contenu}
                  </span>
                </span>
                <span className="text-xs text-muted-foreground">{dateTimeFmt(c.dernier.date)}</span>
                {c.aTraiter > 0 ? (
                  <span className="rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-orange-foreground">À traiter</span>
                ) : null}
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  )
}
