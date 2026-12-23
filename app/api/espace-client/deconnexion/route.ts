import { NextResponse } from "next/server"

import { ESPACE_COOKIE } from "@/lib/espace-client"

export async function POST() {
  const reponse = NextResponse.json({ ok: true })
  reponse.cookies.set(ESPACE_COOKIE, "", { httpOnly: true, path: "/", maxAge: 0 })
  return reponse
}
