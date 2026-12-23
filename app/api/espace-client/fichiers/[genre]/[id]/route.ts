import { NextRequest, NextResponse } from "next/server"

import { ESPACE_COOKIE } from "@/lib/espace-client"

const TRANSMIS = ["content-type", "content-disposition", "x-content-type-options"]

// Téléchargement d'un fichier partagé : le CRM vérifie qu'il appartient bien au client connecté.
export async function GET(req: NextRequest, { params }: { params: Promise<{ genre: string; id: string }> }) {
  const jeton = req.cookies.get(ESPACE_COOKIE)?.value
  if (!jeton) return NextResponse.json({ error: "unauthorized" }, { status: 401 })
  const { genre, id } = await params
  try {
    const res = await fetch(
      `${process.env.CRM_API_URL}/api/espace-client/fichiers/${encodeURIComponent(genre)}/${encodeURIComponent(id)}`,
      { headers: { Authorization: `Bearer ${jeton}` }, cache: "no-store" }
    )
    if (!res.ok) return NextResponse.json({ error: "not_found" }, { status: res.status === 401 ? 401 : 404 })
    const headers = new Headers({ "Cache-Control": "private, no-store" })
    for (const nom of TRANSMIS) {
      const valeur = res.headers.get(nom)
      if (valeur) headers.set(nom, valeur)
    }
    return new NextResponse(res.body, { headers })
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 502 })
  }
}
