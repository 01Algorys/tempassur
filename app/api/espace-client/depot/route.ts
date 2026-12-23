import { NextRequest, NextResponse } from "next/server"

import { crmUploadBaseUrl } from "@/lib/crm"
import { relayerEspace } from "@/lib/espace-client"

// Jeton de 15 minutes pour envoyer un fichier directement au CRM (Vercel limite les requêtes à 4,5 Mo).
export async function POST(req: NextRequest) {
  const { statut, corps } = await relayerEspace(req, "depot")
  if (statut >= 300) return NextResponse.json({ ok: false }, { status: statut })
  return NextResponse.json({ token: (corps as { token: string }).token, url: `${crmUploadBaseUrl()}/api/espace-client/documents` })
}
