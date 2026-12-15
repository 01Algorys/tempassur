"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Mail, MessageCircle, Star } from "lucide-react"

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { ensureOk } from "@/components/admin/confirm-dialog"
import { dateTimeFmt } from "@/lib/admin/labels"
import { phoneLines, type ClientRecord, type ContratRecord } from "@/lib/admin/crm-types"

// Numéro au format international pour wa.me : chiffres seuls, 0X… français devient 33X….
function whatsappNumber(value: string): string | null {
  let digits = value.replace(/[^\d+]/g, "")
  if (digits.startsWith("+")) digits = digits.slice(1)
  else if (digits.startsWith("00")) digits = digits.slice(2)
  else if (/^0[1-9]\d{8}$/.test(digits)) digits = `33${digits.slice(1)}`
  return digits.length >= 8 ? digits : null
}

// Bloc « Avis Google » de la fiche contrat : une seule demande par contrat, à la demande
// uniquement, par email (envoyé par le CRM) ou par WhatsApp (message préparé, envoyé par l'équipe).
export function AvisGoogleCard({
  contrat,
  client,
}: {
  contrat: Pick<ContratRecord, "id" | "numero" | "avisDemandeLe" | "avisDemandeCanal">
  client: ClientRecord | null | undefined
}) {
  const router = useRouter()
  const [reviewUrl, setReviewUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/admin/crm/contrats/${contrat.id}/avis`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.reviewUrl && setReviewUrl(d.reviewUrl))
      .catch(() => {})
  }, [contrat.id])

  const email = client?.email || client?.emails?.[0] || null
  const mobile = phoneLines(client).find((l) => l.label === "Téléphone portable")?.value ?? phoneLines(client)[0]?.value
  const waNumber = mobile ? whatsappNumber(mobile) : null

  async function mark(canal: "EMAIL" | "WHATSAPP") {
    setSaving(true)
    setError(null)
    try {
      await ensureOk(
        await fetch(`/api/admin/crm/contrats/${contrat.id}/avis`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ canal }),
        }),
        canal === "EMAIL" ? "Échec de l'envoi de la demande d'avis." : "Échec de l'enregistrement."
      )
      router.refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Une erreur est survenue.")
    } finally {
      setSaving(false)
    }
  }

  function openWhatsapp() {
    if (!waNumber || !reviewUrl) return
    const prenom = client?.prenom ? ` ${client.prenom}` : ""
    const text = `Bonjour${prenom}, merci d'avoir choisi TempAssur pour votre assurance temporaire (contrat ${contrat.numero}). Si vous avez une minute, votre avis sur Google nous aide beaucoup, qu'il soit positif ou non : ${reviewUrl}`
    window.open(`https://wa.me/${waNumber}?text=${encodeURIComponent(text)}`, "_blank", "noopener,noreferrer")
    void mark("WHATSAPP")
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Star className="size-4.5 text-muted-foreground" /> Avis Google
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {contrat.avisDemandeLe ? (
          <p className="text-emerald-700 dark:text-emerald-400">
            Avis demandé le {dateTimeFmt(contrat.avisDemandeLe)} par {contrat.avisDemandeCanal === "WHATSAPP" ? "WhatsApp" : "email"}.
          </p>
        ) : (
          <>
            {contrat.avisDemandeCanal === "ECHEC_EMAIL" ? (
              <p className="text-destructive">L&apos;email automatique n&apos;a pas pu partir. Vous pouvez relancer ou passer par WhatsApp.</p>
            ) : (
              <p className="text-muted-foreground">
                Pas encore demandé. Aucune demande n&apos;est envoyée automatiquement : elle part seulement si vous
                utilisez l&apos;un des boutons ci-dessous.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => mark("EMAIL")} disabled={saving || !email}>
                <Mail /> Envoyer par email
              </Button>
              <Button variant="outline" size="sm" onClick={openWhatsapp} disabled={saving || !waNumber || !reviewUrl}>
                <MessageCircle /> Préparer sur WhatsApp
              </Button>
            </div>
            {!email && !waNumber ? <p className="text-xs text-muted-foreground">Ni email ni téléphone pour ce client.</p> : null}
          </>
        )}
        {error ? <p className="text-destructive">{error}</p> : null}
      </CardContent>
    </Card>
  )
}
