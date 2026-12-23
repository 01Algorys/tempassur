import { NextRequest, NextResponse } from "next/server"

import { relayerEspace } from "@/lib/espace-client"

// Le client connecté écrit à l'équipe sur un de ses dossiers.
export async function POST(req: NextRequest) {
  const { statut } = await relayerEspace(req, "messages")
  return NextResponse.json({ ok: statut < 300 }, { status: statut })
}
