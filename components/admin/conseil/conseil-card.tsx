"use client"

import { useCallback, useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { ExternalLink, FileCheck, PenLine, RefreshCw, Send } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { SIGNATURES_CHANGEES } from "@/components/admin/signature/signatures-card"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { proxiedFileUrl } from "@/lib/admin/crm-types"
import { currencyFmt, dateHeureContratFmt } from "@/lib/admin/labels"
import { Controles } from "./controles"
import { EnvoiDevisDialog } from "./envoi-devis-dialog"
import { EnvoiSignatureDialog } from "./envoi-signature-dialog"
import { Motivation } from "./motivation"
import type { Agir, Etat, EtatDisponible, Genre, Reponse, Version } from "./types"
import { useAction } from "./use-action"
import { LigneVersion, StatutVersion } from "./versions"

const ECARTS: Record<EtatDisponible["ecarts"][number], string> = {
  DONNEES: "le dossier a changé",
  TEXTES: "les textes du document ont changé",
  ANNEXES: "les pièces jointes ont changé",
}
const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`

// Devoir de conseil du dossier : contrôles, motivation, PDF, envoi et signature.
export function ConseilCard({ genre, id }: { genre: Genre; id: string }) {
  const router = useRouter()
  const url = `/api/admin/crm/conseil/${genre}/${id}`
  const [etat, setEtat] = useState<Etat | null>(null)
  const [echec, setEchec] = useState<string | null>(null)
  // null : ouvert seulement si la préparation a commencé.
  const [ouvert, setOuvert] = useState<boolean | null>(null)
  // Motivation en cours de saisie (null : celle du CRM), gardée ici pour survivre à « Réduire ».
  const [saisie, setSaisie] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await ensureOk(await fetch(url), "Le devoir de conseil n'a pas pu être chargé.")
      setEtat(await res.json())
      setEchec(null)
    } catch (err) {
      setEchec(err instanceof Error ? err.message : "Le devoir de conseil n'a pas pu être chargé.")
    }
  }, [url])

  useEffect(() => {
    void charger()
    window.addEventListener(SIGNATURES_CHANGEES, charger)
    return () => window.removeEventListener(SIGNATURES_CHANGEES, charger)
  }, [charger])

  const agir: Agir = async (corps) => {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) })
    // Refus : le dossier a pu changer entre-temps, l'écran montre son état actuel à côté du message.
    if (!res.ok) void charger()
    await ensureOk(res, "L'action n'a pas abouti. Réessayez.")
    const retour: Reponse = await res.json()
    setEtat(retour.etat)
    return retour
  }

  // Autre branche d'assurance, ou devis devenu contrat sans document : rien à montrer ici.
  if (!etat && !echec) return null
  if (etat && !etat.disponible && etat.versions.length === 0) return null

  const courante = etat?.versions.find((v) => v.courante)
  const commence = etat?.disponible ? etat.versions.length > 0 || etat.motivation.source !== "AUTOMATIQUE" || etat.motivation.valide : true
  const deplie = ouvert ?? commence
  const bloquants = etat?.disponible ? etat.controles.filter((c) => c.niveau === "BLOQUANT").length : 0

  return (
    <Card id="conseil">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex flex-wrap items-center gap-2">
          <FileCheck className="size-4.5 text-muted-foreground" />
          Devis et devoir de conseil
          {courante ? <StatutVersion version={courante} /> : null}
        </CardTitle>
        <div className="flex gap-2">
          {deplie ? (
            <Button variant="ghost" size="icon-sm" aria-label="Actualiser le devoir de conseil" onClick={() => void charger()}>
              <RefreshCw />
            </Button>
          ) : null}
          {etat?.disponible ? (
            <Button variant="outline" size="sm" aria-expanded={deplie} onClick={() => setOuvert(!deplie)}>
              {deplie ? "Réduire" : commence ? "Afficher" : "Préparer le document"}
            </Button>
          ) : null}
        </div>
      </CardHeader>
      <CardContent className="space-y-5">
        {etat?.contratBloque ? <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-400">{etat.contratBloque}</p> : null}
        {echec ? <p role="alert" className="text-sm text-destructive">{echec} Utilisez le bouton Actualiser pour réessayer.</p> : null}
        {etat && !etat.disponible ? (
          <>
            <p className="text-sm text-muted-foreground">{etat.raison}</p>
            <ul className="space-y-4">{etat.versions.map((v) => <li key={v.id}><LigneVersion version={v} /></li>)}</ul>
          </>
        ) : null}
        {etat?.disponible && !deplie ? (
          <p className="text-sm text-muted-foreground">
            {courante ? `Version ${courante.version}.` : `Pas encore établi.${bloquants ? ` ${pluriel(bloquants, "point")} à corriger dans le dossier avant de l'établir.` : ""}`}
          </p>
        ) : null}
        {etat?.disponible && deplie ? (
          <Preparation etat={etat} courante={courante} genre={genre} id={id} url={url} agir={agir} charger={charger} saisie={saisie} onSaisie={setSaisie} onDocuments={() => router.refresh()} />
        ) : null}
      </CardContent>
    </Card>
  )
}

function Etape({ titre, children }: { titre: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h3 className="text-sm font-semibold">{titre}</h3>
      {children}
    </section>
  )
}

function Preparation({
  etat,
  courante,
  genre,
  id,
  url,
  agir,
  charger,
  saisie,
  onSaisie,
  onDocuments,
}: {
  etat: EtatDisponible
  courante: Version | undefined
  genre: Genre
  id: string
  url: string
  agir: Agir
  charger: () => Promise<void>
  saisie: string | null
  onSaisie: (texte: string | null) => void
  // Un document est apparu ou a changé : la carte Documents se relit.
  onDocuments: () => void
}) {
  const [refaire, setRefaire] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const { occupe, erreur, lancer } = useAction()

  const { donnees: d, cas, motivation } = etat
  const texteModifie = saisie !== null && saisie !== motivation.texte
  const enSignature = courante?.statut === "EN_SIGNATURE"
  // Signé pour les données actuelles : plus rien à préparer, même si la date d'effet est passée depuis.
  const termine = courante?.statut === "SIGNE" && !etat.ecarts.includes("DONNEES")
  const aPreparer = !enSignature && (!termine || refaire)
  const bloque = etat.controles.some((c) => c.niveau === "BLOQUANT")
  const nouvelle = !courante || etat.ecarts.length > 0 || motivation.texte !== courante.motivation
  const resume = [
    cas ? `${cas.distributeur}, assureur ${cas.assureurRc}${cas.assureurDefense === cas.assureurRc ? "" : ` et ${cas.assureurDefense}`}` : null,
    d.total === null ? null : currencyFmt(d.total),
    d.dureeJours === null ? null : pluriel(d.dureeJours, "jour"),
    d.effet ? `à partir du ${dateHeureContratFmt(`${d.effet}:00Z`)}` : null,
  ].filter(Boolean)

  const generer = () =>
    lancer(async () => {
      setInfo(null)
      const { version } = await agir({ action: "generer", empreinte: etat.empreinte, version: etat.prochaineVersion })
      setInfo(`Version ${version?.version} établie.`)
      setRefaire(false)
      onDocuments()
    })

  return (
    <div className="space-y-6">
      {courante ? (
        <Etape titre="Document actuel">
          <LigneVersion version={courante} />
          {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
          {enSignature ? (
            <p className="text-sm text-muted-foreground">
              Le client n&apos;a pas encore signé. Pour modifier le document, annulez d&apos;abord la demande dans <a href="#signatures" className="underline underline-offset-2">Signatures électroniques</a>.
            </p>
          ) : null}
          {courante.statut === "SIGNE" ? (
            <p className="text-sm text-muted-foreground">Le PDF signé et son certificat sont dans <a href="#signatures" className="underline underline-offset-2">Signatures électroniques</a>.</p>
          ) : null}
          {etat.ecarts.length > 0 && !termine ? (
            <p className="text-sm text-amber-700 dark:text-amber-400">
              Cette version n&apos;est plus à jour : {etat.ecarts.map((e) => ECARTS[e]).join(", ")}. {enSignature ? "Annulez la demande, puis établissez" : "Établissez"} une nouvelle version avant de l&apos;envoyer.
            </p>
          ) : null}
          {aPreparer && etat.ecarts.length === 0 && motivation.texte !== courante.motivation ? (
            <p className="text-sm text-amber-700 dark:text-amber-400">La motivation a été modifiée depuis. Générez une nouvelle version pour que le client la reçoive.</p>
          ) : null}
          <Envois
            etat={etat}
            version={courante}
            agir={agir}
            onInfo={setInfo}
            onPartage={onDocuments}
            onSignature={() => window.dispatchEvent(new Event(SIGNATURES_CHANGEES))}
            onEchecSignature={() => void charger()}
          />
          {termine && !refaire ? (
            <Button variant="ghost" size="sm" onClick={() => setRefaire(true)}>Préparer une nouvelle version</Button>
          ) : null}
        </Etape>
      ) : null}

      {aPreparer ? (
        <>
          <Etape titre="1. Vérifier le dossier">
            {resume.length > 0 ? <p className="text-sm break-words text-muted-foreground">{resume.join(" · ")}</p> : null}
            <Controles controles={etat.controles} genre={genre} id={id} clientId={etat.dossier.clientId} />
          </Etape>
          {bloque ? (
            <p className="text-sm text-muted-foreground">La motivation et le document se préparent une fois les points bloquants corrigés.</p>
          ) : (
            <>
              <Etape titre="2. Relire la motivation">
                <Motivation etat={etat} agir={agir} saisie={saisie} onSaisie={onSaisie} />
              </Etape>
              <Etape titre="3. Documents joints">
                <PiecesJointes etat={etat} />
              </Etape>
              <Etape titre="4. Établir le document">
                {nouvelle || texteModifie ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <Button disabled={occupe || texteModifie || !motivation.valide} onClick={generer}>
                        <FileCheck /> {occupe ? "Préparation..." : "Générer le document"}
                      </Button>
                      {texteModifie ? null : (
                        <Button variant="outline" asChild>
                          <a href={`${url}?apercu=1`} target="_blank" rel="noopener noreferrer"><ExternalLink /> Voir un aperçu</a>
                        </Button>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {texteModifie || !motivation.valide
                        ? "Relisez et validez d'abord la motivation."
                        : `Ce sera la version ${etat.prochaineVersion}. Une fois établie, elle ne change plus${courante ? ", et les versions précédentes restent consultables" : ""}.`}
                    </p>
                    {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">La version {courante.version} correspond au dossier : rien à refaire.</p>
                )}
              </Etape>
            </>
          )}
        </>
      ) : null}

      {etat.versions.length > 1 ? (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Versions précédentes ({etat.versions.length - 1})</summary>
          <ul className="mt-3 space-y-4">
            {etat.versions.filter((v) => !v.courante).map((v) => <li key={v.id}><LigneVersion version={v} /></li>)}
          </ul>
        </details>
      ) : null}
    </div>
  )
}

function PiecesJointes({ etat }: { etat: EtatDisponible }) {
  return (
    <ul className="space-y-1 text-sm">
      {etat.annexes.map((a) => (
        <li key={a.cle} className="break-words">
          {a.url ? (
            <a href={proxiedFileUrl(a.url)} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{a.titre}</a>
          ) : (
            a.titre
          )}{" "}
          <span className="text-muted-foreground">(version {a.version})</span>
        </li>
      ))}
      {etat.annexesManquantes.map((a) => (
        <li key={a.cle} className="break-words text-amber-700 dark:text-amber-400">{a.titre} : fichier à déposer dans les paramètres</li>
      ))}
    </ul>
  )
}

// Pourquoi le document ne peut pas partir en signature, ou null.
function refusSignature(etat: EtatDisponible): string | null {
  if (!etat.signatureConfiguree) return "La signature électronique n'est pas encore configurée."
  if (etat.envoi.adresses.length === 0) return "Aucune adresse d'envoi n'est configurée sur le serveur."
  if (etat.peutSigner) return null
  return "Signature impossible tant que les points à corriger ci-dessous ne sont pas réglés."
}

function Envois({
  etat,
  version,
  agir,
  onInfo,
  onPartage,
  onSignature,
  onEchecSignature,
}: {
  etat: EtatDisponible
  version: Version
  agir: Agir
  onInfo: (info: string | null) => void
  onPartage: () => void
  onSignature: () => void
  onEchecSignature: () => void
}) {
  const [dialogue, setDialogue] = useState<"devis" | "signature" | null>(null)
  const aSigner = ["GENERE", "REFUSE", "ANNULE"].includes(version.statut) && etat.ecarts.length === 0
  const refus = aSigner ? refusSignature(etat) : null
  if (!etat.peutEnvoyer && !aSigner) return null

  const ouvrir = (quoi: "devis" | "signature") => {
    onInfo(null)
    setDialogue(quoi)
  }
  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        {etat.peutEnvoyer ? (
          <Button variant="outline" size="sm" onClick={() => ouvrir("devis")}><Send /> Envoyer le devis au client</Button>
        ) : null}
        {aSigner ? (
          <Button size="sm" disabled={!!refus} aria-describedby={refus ? "conseil-refus-signature" : undefined} onClick={() => ouvrir("signature")}>
            <PenLine /> Envoyer pour signature
          </Button>
        ) : null}
      </div>
      {refus ? <p id="conseil-refus-signature" className="text-sm text-muted-foreground">{refus}</p> : null}
      {dialogue === "devis" ? (
        <EnvoiDevisDialog
          etat={etat}
          version={version}
          agir={agir}
          onFermer={() => setDialogue(null)}
          onEnvoye={(texte) => {
            onInfo(texte)
            onPartage()
          }}
        />
      ) : null}
      {dialogue === "signature" ? (
        <EnvoiSignatureDialog
          etat={etat}
          version={version}
          onFermer={() => setDialogue(null)}
          onEnvoye={(texte) => {
            onInfo(texte)
            onSignature()
          }}
          onEchec={onEchecSignature}
        />
      ) : null}
    </>
  )
}
