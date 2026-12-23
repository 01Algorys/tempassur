import { NextRequest, NextResponse } from "next/server"

import { appelerEspace, ipVisiteur } from "@/lib/espace-client"

// Demande d'un code de connexion. Même réponse que l'adresse soit connue ou non.
export async function POST(req: NextRequest) {
  const corps = (await req.json().catch(() => null)) as { email?: unknown; langue?: unknown } | null
  if (typeof corps?.email !== "string") return NextResponse.json({ error: "invalidEmail" }, { status: 422 })
  try {
    const res = await appelerEspace("code", {
      email: corps.email,
      langue: typeof corps.langue === "string" ? corps.langue.slice(0, 5) : "fr",
      ip: ipVisiteur(req),
    })
    if (res.ok) return NextResponse.json({ ok: true })
    const error = res.status === 429 ? "tooMany" : res.status === 422 ? "invalidEmail" : "unavailable"
    return NextResponse.json({ error }, { status: error === "unavailable" ? 502 : res.status })
  } catch (err) {
    console.error("[espace-client] code", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "unavailable" }, { status: 502 })
  }
}
