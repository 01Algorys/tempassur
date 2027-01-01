"use client"

import { useCallback, useEffect, useState } from "react"
import { Mail } from "lucide-react"
import { useRouter } from "next/navigation"

import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import type { GenreDossier } from "@/components/admin/courrier/conversation-equipe"
import { MESSAGES_CHANGES } from "@/components/admin/messages-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { clientFullName, type ClientRecord } from "@/lib/admin/crm-types"
import { dateTimeFmt } from "@/lib/admin/labels"

interface Dossier {
  genre: GenreDossier
  id: string
  numero: string | null
  client: Pick<ClientRecord, "nom" | "prenom" | "raisonSociale">
}

interface Courrier {
  id: string
  boite: string
  expediteur: string | null
  sujet: string | null
  motif: string | null
  recuLe: string
  dossier: Dossier | null
}

interface Courriers {
  // « actif » : les réponses sont importées ; « journal » : comptées seulement ; null : relève arrêtée.
  mode: "actif" | "journal" | null
  boites: { boite: string; releveLe: string | null; erreur: string | null }[]
  courriers: Courrier[]
}

const nomDossier = (d: Dossier) => [d.numero ?? (d.genre === "contrat" ? "Contrat" : "Devis"), clientFullName(d.client)].filter(Boolean).join(", ")

/** Réponses reçues par email que le CRM n'a pas pu rattacher avec certitude à un dossier. */
export function EmailsAVerifier() {
  const router = useRouter()
  const [data, setData] = useState<Courriers | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [action, setAction] = useState<{ courrier: Courrier; type: "rattacher" | "ignorer" } | null>(null)
  const [dossier, setDossier] = useState<Dossier | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await ensureOk(await fetch("/api/admin/crm/courrier"), "Impossible de charger les emails reçus.")
      setData(await res.json())
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible de charger les emails reçus.")
    }
  }, [])
  useEffect(() => void charger(), [charger])

  async function traiter(corps: Record<string, string>) {
    const res = await fetch(`/api/admin/crm/courrier/${action?.courrier.id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    })
    await ensureOk(res, "L'enregistrement a échoué.")
    await charger()
    window.dispatchEvent(new Event(MESSAGES_CHANGES))
    router.refresh()
  }

  if (erreur) return <p role="alert" className="text-sm text-destructive">{erreur}</p>
  const pannes = data?.mode ? data.boites.filter((b) => b.erreur) : []
  if (!data || (data.courriers.length === 0 && pannes.length === 0)) return null

  const ouvrir = (courrier: Courrier, type: "rattacher" | "ignorer") => {
    setDossier(courrier.dossier)
    setAction({ courrier, type })
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Mail className="size-4.5 text-muted-foreground" /> Emails à vérifier
        </CardTitle>
        {data.courriers.length > 0 ? (
          <p className="text-sm text-muted-foreground">Ces réponses n&apos;ont pas pu être rattachées automatiquement. Vérifiez l&apos;adresse de l&apos;expéditeur avant de les ajouter à un dossier.</p>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-3">
        {pannes.map((b) => (
          <p key={b.boite} role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {b.boite} : {b.erreur}
          </p>
        ))}
        <ul className="space-y-2">
          {data.courriers.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-border px-3 py-2.5 text-sm">
              <div className="min-w-0 flex-1 basis-64">
                <p className="font-medium break-words text-foreground">{c.sujet || "Sans objet"}</p>
                <p className="break-words text-muted-foreground">De {c.expediteur ?? "expéditeur illisible"}, reçu sur {c.boite} le {dateTimeFmt(c.recuLe)}</p>
                <p className="text-muted-foreground">{c.motif}{c.dossier ? ` Conversation citée : ${nomDossier(c.dossier)}.` : ""}</p>
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => ouvrir(c, "rattacher")}>Rattacher</Button>
                <Button size="sm" variant="ghost" onClick={() => ouvrir(c, "ignorer")}>Ignorer</Button>
              </div>
            </li>
          ))}
        </ul>
      </CardContent>

      <ConfirmDialog
        open={action?.type === "rattacher"}
        onOpenChange={(o) => !o && setAction(null)}
        title="Rattacher cet email"
        description={`L'email de ${action?.courrier.expediteur ?? "cet expéditeur"} et ses fichiers seront ajoutés à la conversation du dossier choisi. Le client les verra aussi dans son compte.`}
        confirmLabel="Rattacher"
        onConfirm={async () => {
          if (!dossier) throw new Error("Choisissez un dossier.")
          await traiter({ action: "rattacher", genre: dossier.genre, dossierId: dossier.id })
        }}
      >
        <ChoisirDossier choisi={dossier} onChoisir={setDossier} />
      </ConfirmDialog>
      <ConfirmDialog
        open={action?.type === "ignorer"}
        onOpenChange={(o) => !o && setAction(null)}
        title="Ignorer cet email"
        description="Il ne sera ajouté à aucun dossier. Il reste dans la boîte de réception."
        confirmLabel="Ignorer"
        onConfirm={() => traiter({ action: "ignorer" })}
      />
    </Card>
  )
}

function ChoisirDossier({ choisi, onChoisir }: { choisi: Dossier | null; onChoisir: (dossier: Dossier | null) => void }) {
  const [recherche, setRecherche] = useState("")
  const [resultats, setResultats] = useState<Dossier[]>([])

  useEffect(() => {
    const q = encodeURIComponent(recherche.trim())
    if (!q) return setResultats([])
    let actif = true
    // Une rubrique non autorisée pour ce compte ne renvoie rien.
    const lire = async (genre: GenreDossier, chemin: string) => {
      const res = await fetch(`/api/admin/crm/${chemin}?full=1&page=1&q=${q}`).catch(() => null)
      const corps = res?.ok ? await res.json().catch(() => null) : null
      return ((corps?.[chemin] ?? []) as Omit<Dossier, "genre">[]).slice(0, 8).map((d) => ({ ...d, genre }))
    }
    const minuterie = setTimeout(async () => {
      const trouves = await Promise.all([lire("contrat", "contrats"), lire("demande", "devis")])
      if (actif) setResultats(trouves.flat())
    }, 300)
    return () => {
      actif = false
      clearTimeout(minuterie)
    }
  }, [recherche])

  if (choisi) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2 text-sm">
        <span className="min-w-0 break-words">{nomDossier(choisi)}</span>
        <Button size="sm" variant="ghost" onClick={() => onChoisir(null)}>Changer</Button>
      </div>
    )
  }
  return (
    <div className="space-y-1.5">
      <Label htmlFor="courrier-dossier">Dossier</Label>
      <Input id="courrier-dossier" placeholder="Nom du client ou numéro" value={recherche} onChange={(e) => setRecherche(e.target.value)} />
      <ul className="max-h-56 overflow-y-auto">
        {resultats.map((d) => (
          <li key={d.id}>
            <button type="button" className="w-full rounded-lg px-2 py-1.5 text-left text-sm break-words hover:bg-muted" onClick={() => onChoisir(d)}>
              {nomDossier(d)}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
