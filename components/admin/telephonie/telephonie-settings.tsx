"use client"

import { useEffect, useState } from "react"
import { Loader2, Save } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ensureOk } from "@/components/admin/confirm-dialog"
import { StatusBadge } from "@/components/admin/status-badge"
import type { EtatTelephonie } from "@/components/admin/telephonie/types"

interface Reglages {
  enregistrement: boolean
  conservationJours: number | null
  informationAppelants: boolean
}
interface Compte {
  id: string
  firstName: string
  lastName: string
  email: string
  ringoverId: string | null
}
interface UtilisateurRingover {
  id: string
  nom: string
  email: string | null
}

// Postes Ringover et enregistrement des appels.
export function TelephonieSettings() {
  const [etat, setEtat] = useState<EtatTelephonie | null>(null)
  const [reglages, setReglages] = useState<Reglages | null>(null)
  const [postes, setPostes] = useState<{ comptes: Compte[]; ringover: UtilisateurRingover[] | null } | null>(null)
  const [chargement, setChargement] = useState(true)

  useEffect(() => {
    const lire = (chemin: string) => fetch(`/api/admin/crm/${chemin}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    Promise.all([lire("appels/telephonie"), lire("settings"), lire("appels/postes")]).then(([e, s, p]) => {
      setEtat(e)
      if (s) setReglages({ enregistrement: false, conservationJours: null, informationAppelants: false, ...s.telephonie })
      setPostes(p)
      setChargement(false)
    })
  }, [])

  if (chargement) {
    return <p role="status" className="flex items-center gap-2 p-4 text-sm text-muted-foreground"><Loader2 className="size-4 animate-spin" /> Chargement…</p>
  }
  if (!etat) {
    return <p role="alert" className="p-4 text-sm text-destructive">La téléphonie n&apos;a pas pu être chargée. Actualisez la page, ou demandez la rubrique « Appels téléphoniques » pour votre compte.</p>
  }
  return (
    <div className="space-y-4">
      <Configuration etat={etat} />
      {postes ? <Postes {...postes} /> : (
        <Card>
          <CardHeader>
            <CardTitle>Postes</CardTitle>
            <CardDescription>Seul un compte à accès complet peut associer les commerciaux à leur ligne Ringover.</CardDescription>
          </CardHeader>
        </Card>
      )}
      {reglages ? <Enregistrement initial={reglages} etat={etat} /> : null}
    </div>
  )
}

function Configuration({ etat }: { etat: EtatTelephonie }) {
  const { notifications, api, chiffrement } = etat.configuration
  const lignes = [
    { nom: "Notifications d'appels", pret: notifications, role: "Ajoutent chaque appel à l'historique dès qu'il se termine.", variable: "RINGOVER_WEBHOOK_KEY" },
    { nom: "Accès à Ringover", pret: api, role: "Rattrape les appels oubliés, récupère les enregistrements et la liste des utilisateurs.", variable: "RINGOVER_API_KEY" },
    { nom: "Protection des enregistrements", pret: chiffrement, role: "Chiffre les enregistrements gardés par le CRM.", variable: "RINGOVER_ENREGISTREMENTS_CLE" },
  ]
  return (
    <Card>
      <CardHeader>
        <CardTitle>État de la téléphonie</CardTitle>
        <CardDescription>Les clés s&apos;ajoutent dans les variables du serveur du CRM, jamais dans cette page.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y divide-border text-sm">
          {lignes.map((l) => (
            <li key={l.variable} className="flex flex-wrap items-start justify-between gap-2 py-2.5">
              <div className="min-w-0">
                <p className="font-medium text-foreground">{l.nom}</p>
                <p className="text-xs text-muted-foreground">{l.role}</p>
                {l.pret ? null : <p className="text-xs break-all text-muted-foreground">Variable à ajouter : {l.variable}</p>}
              </div>
              <StatusBadge
                label={l.pret ? "Clé présente" : "À configurer"}
                className={l.pret ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-amber-500/10 text-amber-600 dark:text-amber-400"}
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function Postes({ comptes, ringover }: { comptes: Compte[]; ringover: UtilisateurRingover[] | null }) {
  const [associes, setAssocies] = useState(() => Object.fromEntries(comptes.map((c) => [c.id, c.ringoverId])))
  return (
    <Card>
      <CardHeader>
        <CardTitle>Postes</CardTitle>
        <CardDescription>
          Associez chaque commercial à son utilisateur Ringover. Ses appels lui sont attribués et le téléphone s&apos;affiche dans son CRM.
          {ringover ? "" : " La liste Ringover n'est pas disponible. Saisissez l'identifiant à la main."}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {comptes.map((c) => (
          <Poste
            key={c.id}
            compte={c}
            actuel={associes[c.id]}
            ringover={ringover}
            pris={Object.entries(associes).flatMap(([id, r]) => (r && id !== c.id ? [r] : []))}
            onEnregistre={(id) => setAssocies((a) => ({ ...a, [c.id]: id }))}
          />
        ))}
      </CardContent>
    </Card>
  )
}

const AUCUN = "aucun"

function Poste({ compte, actuel, ringover, pris, onEnregistre }: { compte: Compte; actuel: string | null; ringover: UtilisateurRingover[] | null; pris: string[]; onEnregistre: (id: string | null) => void }) {
  const libres = ringover?.filter((u) => !pris.includes(u.id)) ?? []
  const propose = actuel ? undefined : libres.find((u) => u.email && u.email.toLowerCase() === compte.email.toLowerCase())
  const [choix, setChoix] = useState(actuel ?? propose?.id ?? "")
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)
  const change = choix !== (actuel ?? "")
  const champ = `poste-${compte.id}`

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault()
    setEnvoi(true)
    setMessage(null)
    try {
      await ensureOk(
        await fetch("/api/admin/crm/appels/postes", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ utilisateurId: compte.id, ringoverId: choix.trim() || null }),
        }),
        "L'association n'a pas pu être enregistrée. Réessayez.",
      )
      onEnregistre(choix.trim() || null)
      setMessage({ ok: true, texte: choix ? "Association enregistrée." : "Association retirée." })
    } catch (err) {
      setMessage({ ok: false, texte: err instanceof Error ? err.message : "L'association n'a pas pu être enregistrée. Réessayez." })
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <form onSubmit={enregistrer} className="flex flex-wrap items-end gap-2 rounded-lg border border-border px-3 py-2.5">
      <div className="min-w-0 flex-1 basis-60 space-y-1.5">
        <Label htmlFor={champ}>{compte.firstName} {compte.lastName}</Label>
        {ringover ? (
          <Select value={choix || AUCUN} onValueChange={(v) => setChoix(v === AUCUN ? "" : v)}>
            <SelectTrigger id={champ} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={AUCUN}>Pas de ligne Ringover</SelectItem>
              {libres.map((u) => <SelectItem key={u.id} value={u.id}>{u.nom}{u.email ? ` (${u.email})` : ""}</SelectItem>)}
              {actuel && !libres.some((u) => u.id === actuel) ? <SelectItem value={actuel}>Utilisateur {actuel}</SelectItem> : null}
            </SelectContent>
          </Select>
        ) : (
          <Input id={champ} inputMode="numeric" placeholder="Identifiant Ringover" value={choix} onChange={(e) => setChoix(e.target.value)} />
        )}
      </div>
      <Button type="submit" size="sm" variant={change ? "default" : "outline"} disabled={envoi || !change} aria-label={`Enregistrer le poste de ${compte.firstName} ${compte.lastName}`}>
        <Save /> Enregistrer
      </Button>
      {message ? (
        <p role={message.ok ? "status" : "alert"} className={`w-full text-xs ${message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{message.texte}</p>
      ) : propose && change ? (
        <p className="w-full text-xs text-muted-foreground">Proposé car l&apos;adresse email est la même. Enregistrez pour confirmer.</p>
      ) : null}
    </form>
  )
}

function Enregistrement({ initial, etat }: { initial: Reglages; etat: EtatTelephonie }) {
  const [v, setV] = useState(initial)
  const [jours, setJours] = useState(initial.conservationJours ? String(initial.conservationJours) : "")
  const [envoi, setEnvoi] = useState(false)
  const [message, setMessage] = useState<{ ok: boolean; texte: string } | null>(null)

  const nombre = /^\d+$/.test(jours) ? Number(jours) : null
  const dureeValable = nombre !== null && nombre >= 1 && nombre <= 730
  const serveurPret = etat.configuration.api && etat.configuration.chiffrement
  const activable = serveurPret && dureeValable && v.informationAppelants

  async function enregistrer(e: React.FormEvent) {
    e.preventDefault()
    setMessage(null)
    if (jours && !dureeValable) return setMessage({ ok: false, texte: "La durée de conservation va de 1 à 730 jours." })
    setEnvoi(true)
    try {
      // Une condition retirée coupe l'enregistrement : il ne reste jamais actif sans elles.
      const value: Reglages = { enregistrement: v.enregistrement && activable, conservationJours: nombre, informationAppelants: v.informationAppelants }
      await ensureOk(
        await fetch("/api/admin/crm/settings", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ key: "telephonie", value }) }),
        "Le réglage n'a pas pu être enregistré. Réessayez.",
      )
      setV(value)
      setMessage({ ok: true, texte: value.enregistrement ? "Réglage enregistré. Les prochains appels enregistrés par Ringover seront copiés dans le CRM." : "Réglage enregistré. Aucun nouvel enregistrement ne sera copié dans le CRM." })
    } catch (err) {
      setMessage({ ok: false, texte: err instanceof Error ? err.message : "Le réglage n'a pas pu être enregistré. Réessayez." })
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Enregistrement des appels</CardTitle>
        <CardDescription>
          {initial.enregistrement ? "" : "Coupé par défaut. "}Le CRM copie les enregistrements faits par Ringover, les chiffre et les supprime à la date prévue. L&apos;historique des appels reste.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="font-medium text-foreground">Avant d&apos;activer</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-muted-foreground">
            <li>Dites au début de chaque appel qu&apos;il est enregistré, pourquoi, et comment s&apos;y opposer. Cette annonce se règle dans Ringover.</li>
            <li>N&apos;enregistrez pas tous les appels sans raison. Choisissez les lignes concernées et un but précis, par exemple prouver l&apos;accord d&apos;un client ou former l&apos;équipe.</li>
            <li>Informez par écrit chaque membre de l&apos;équipe, et gardez une ligne pour les appels personnels.</li>
            <li>Coupez l&apos;enregistrement quand un client donne son numéro de carte.</li>
            <li>Fixez une durée courte. Pour la formation et la qualité, la CNIL indique 6 mois au plus. Le démarchage en assurance peut imposer une durée plus longue.</li>
            <li>Réglez aussi la durée de conservation dans Ringover. Supprimer la copie du CRM ne supprime pas l&apos;original.</li>
          </ul>
          <p className="mt-2 text-xs text-muted-foreground">Ces rappels ne remplacent pas l&apos;avis d&apos;un juriste. Faites valider le but, l&apos;annonce et la durée.</p>
        </div>

        <form onSubmit={enregistrer} className="space-y-4">
          <div className="max-w-xs space-y-1.5">
            <Label htmlFor="conservation-jours">Durée de conservation en jours</Label>
            <Input id="conservation-jours" inputMode="numeric" value={jours} onChange={(e) => setJours(e.target.value.trim())} aria-describedby="conservation-aide" />
            <p id="conservation-aide" className="text-xs text-muted-foreground">Comptée depuis la date de l&apos;appel. Un changement concerne les prochains enregistrements.</p>
          </div>
          <Label htmlFor="information-appelants" className="flex items-start gap-2 font-normal">
            <Checkbox id="information-appelants" className="mt-0.5" checked={v.informationAppelants} onCheckedChange={(c) => setV({ ...v, informationAppelants: c === true })} />
            Je confirme que les correspondants et l&apos;équipe sont informés de l&apos;enregistrement.
          </Label>
          <Label htmlFor="enregistrement-actif" className="flex items-start gap-2 font-normal">
            <Checkbox
              id="enregistrement-actif"
              className="mt-0.5"
              checked={v.enregistrement && activable}
              disabled={!activable}
              onCheckedChange={(c) => setV({ ...v, enregistrement: c === true })}
            />
            Copier les enregistrements dans le CRM
          </Label>
          {activable ? null : (
            <p className="text-xs text-muted-foreground">
              {serveurPret
                ? "Indiquez la durée de conservation et confirmez l'information des correspondants pour pouvoir activer l'enregistrement."
                : "L'accès à Ringover et la protection des enregistrements doivent d'abord être configurés sur le serveur."}
            </p>
          )}
          {message ? <p role={message.ok ? "status" : "alert"} className={message.ok ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}>{message.texte}</p> : null}
          <Button type="submit" disabled={envoi}><Save /> {envoi ? "Enregistrement…" : "Enregistrer"}</Button>
        </form>
      </CardContent>
    </Card>
  )
}
