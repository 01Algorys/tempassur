import { NextRequest, NextResponse } from "next/server"

import { ESPACE_COOKIE, appelerEspace, ipVisiteur } from "@/lib/espace-client"

export async function POST(req: NextRequest) {
  const corps = (await req.json().catch(() => null)) as { email?: unknown; code?: unknown; langue?: unknown } | null
  if (typeof corps?.email !== "string" || typeof corps.code !== "string") {
    return NextResponse.json({ error: "invalidCode" }, { status: 422 })
  }
  try {
    const res = await appelerEspace("connexion", {
      email: corps.email,
      code: corps.code,
      // Langue des emails envoyés ensuite au client.
      langue: typeof corps.langue === "string" ? corps.langue.slice(0, 5) : undefined,
      ip: ipVisiteur(req),
    })
    if (!res.ok) {
      const error = res.status === 429 ? "tooMany" : res.status === 401 || res.status === 422 ? "invalidCode" : "unavailable"
      return NextResponse.json({ error }, { status: error === "unavailable" ? 502 : res.status })
    }
    const { token, dureeS } = (await res.json()) as { token: string; dureeS: number }
    const reponse = NextResponse.json({ ok: true })
    reponse.cookies.set(ESPACE_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: dureeS,
    })
    return reponse
  } catch (err) {
    console.error("[espace-client] connexion", err instanceof Error ? err.message : err)
    return NextResponse.json({ error: "unavailable" }, { status: 502 })
  }
}
