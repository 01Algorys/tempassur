"use client"

import { useCallback, useEffect, useState } from "react"
import { Check, MessageSquare } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import type { Adresse, ConversationEquipe, GenreDossier, RetourEnvoi } from "@/components/admin/courrier/conversation-equipe"
import { EcrireAuClient } from "@/components/admin/courrier/ecrire-au-client"
import { MessageDansConversation } from "@/components/admin/courrier/message-equipe"
import { MESSAGES_CHANGES } from "@/components/admin/messages-badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { dateTimeFmt } from "@/lib/admin/labels"

// Échange avec le client, dans son espace TempAssur ou par email : messages, fichiers et documents demandés.
export function MessagesClientCard({ genre, id }: { genre: GenreDossier; id: string }) {
  const url = `/api/admin/crm/messages/${genre}/${id}`
  const [data, setData] = useState<ConversationEquipe | null>(null)
  const [choisie, setChoisie] = useState<Adresse | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await fetch(url)
      await ensureOk(res, "Impossible de charger les messages.")
      setData(await res.json())
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Impossible de charger les messages.")
    }
  }, [url])

  useEffect(() => void charger(), [charger])

  // Adresse du dossier, tant que personne n'en a choisi une autre. Non configurée : rien n'est présélectionné.
  const adresse = choisie ?? (data?.adresses.includes(data.adresseProposee) ? data.adresseProposee : null)

  async function agir(
    method: "POST" | "PATCH",
    preparer: () => Promise<Record<string, unknown>>,
    succes: (retour: RetourEnvoi) => string = () => "",
    cible = url
  ): Promise<boolean> {
    setOccupe(true)
    setErreur(null)
    setInfo(null)
    try {
      const corps = await preparer()
      const res = await fetch(cible, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
      await ensureOk(res, "L'enregistrement a échoué.")
      const retour = (await res.json()) as RetourEnvoi
      setInfo(succes(retour) || null)
      if (retour.erreurEmail) setErreur(`L'email n'est pas parti. ${retour.erreurEmail}`)
      await charger()
      window.dispatchEvent(new Event(MESSAGES_CHANGES))
      return true
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue.")
      return false
    } finally {
      setOccupe(false)
    }
  }

  const relancer = () =>
    agir(
      "POST",
      async () => ({ relancerDemandes: true, canal: "EMAIL", adresseExpedition: adresse ?? undefined }),
      (r) => (r.emailEnvoye ? "La liste des documents attendus est repartie par email." : "")
    )

  const aTraiter = data?.messages.filter((m) => m.auteur === "CLIENT" && !m.traiteLe).length ?? 0

  return (
    <Card id="messages">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <MessageSquare className="size-4.5 text-muted-foreground" />
          Messages avec le client
          {aTraiter > 0 ? (
            <span className="rounded-full bg-orange px-2 py-0.5 text-xs font-semibold text-orange-foreground">{aTraiter} à traiter</span>
          ) : null}
        </CardTitle>
        {aTraiter > 0 ? (
          <Button variant="outline" size="sm" disabled={occupe} onClick={() => agir("PATCH", async () => ({ traite: true }))}>
            <Check /> Marquer comme traité
          </Button>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        {data ? (
          <p className="text-xs text-muted-foreground">
            {!data.visible
              ? data.raison
              : data.derniereVisite
                ? `Le client a ouvert son espace pour la dernière fois le ${dateTimeFmt(data.derniereVisite)}.`
                : "Le client n'a pas encore ouvert son espace."}
          </p>
        ) : null}

        {data && data.messages.length > 0 ? (
          <ol className="max-h-[32rem] space-y-3 overflow-y-auto" tabIndex={0} aria-label="Messages échangés">
            {data.messages.map((m) => (
              <MessageDansConversation
                key={m.id}
                message={m}
                url={`${url}/${m.id}`}
                occupe={occupe}
                onReessayer={() => agir("POST", async () => ({}), (r) => (r.emailEnvoye ? "L'email est parti." : ""), `${url}/${m.id}`)}
                onFermerLien={(lienId) => agir("PATCH", async () => ({ revoquerLien: lienId }), () => "Le lien est désactivé.")}
              />
            ))}
          </ol>
        ) : null}

        {data && data.demandes.length > 0 ? (
          <div className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm">
            <p className="font-medium text-amber-700 dark:text-amber-400">Documents attendus du client</p>
            <ul className="mt-1 space-y-1">
              {data.demandes.map((d) => (
                <li key={d.id} className="flex flex-wrap items-center justify-between gap-x-3">
                  <span>{d.libelle}</span>
                  <Button variant="ghost" size="sm" disabled={occupe} onClick={() => agir("PATCH", async () => ({ annulerDemande: d.id }))}>
                    Ne plus demander
                  </Button>
                </li>
              ))}
            </ul>
            {data.destinataire && (adresse || data.adresses.length === 0) ? (
              <Button variant="outline" size="sm" className="mt-2" disabled={occupe} onClick={relancer}>
                Renvoyer la liste par email
              </Button>
            ) : null}
          </div>
        ) : null}

        {data && !data.destinataire ? (
          <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
            Le client n&apos;a pas d&apos;adresse email valide. Complétez sa fiche pour lui écrire.
          </p>
        ) : null}
        {data?.destinataire ? (
          <EcrireAuClient
            genre={genre}
            id={id}
            data={data}
            adresse={adresse}
            onAdresse={setChoisie}
            occupe={occupe}
            onEnvoyer={(preparer, succes) => agir("POST", preparer, succes)}
          />
        ) : null}
        {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      </CardContent>
    </Card>
  )
}
