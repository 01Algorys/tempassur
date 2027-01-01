"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Loader2, PhoneIncoming, UserPlus, X } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { ensureOk } from "@/components/admin/confirm-dialog"
import { afficherNumero } from "@/components/admin/telephonie/numero"
import { chercherFiches, pluriel, type FicheTrouvee } from "@/components/admin/telephonie/types"
import { phoneKind } from "@/lib/admin/crm-types"
import { dateContratFmt, dateFmt } from "@/lib/admin/labels"
import { cn } from "@/lib/utils"

export interface AppelEntrant {
  id: string
  /** Forme internationale ; null si le numéro est masqué. */
  numero: string | null
  termine: boolean
}

// Qui appelle. La fiche ne s'ouvre jamais toute seule : un formulaire en cours de saisie serait perdu.
export function PanneauAppel({ appel, onFermer }: { appel: AppelEntrant; onFermer: () => void }) {
  const { numero } = appel
  const [fiches, setFiches] = useState<FicheTrouvee[] | null>(numero ? null : [])
  const [erreur, setErreur] = useState<string | null>(null)
  const [creation, setCreation] = useState(false)

  useEffect(() => {
    if (!numero) return
    let annule = false
    chercherFiches(numero)
      .then((f) => !annule && setFiches(f))
      .catch((err) => !annule && setErreur(err.message))
    return () => {
      annule = true
    }
  }, [numero])

  return (
    <section
      aria-label="Appel entrant"
      className={cn("rounded-xl border border-border bg-white p-4 text-sm shadow-xl dark:bg-card", creation && "hidden")}
    >
      <div className="flex items-start gap-3">
        <PhoneIncoming className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        <div className="min-w-0 flex-1" role="status">
          <p className="text-xs text-muted-foreground">{appel.termine ? "Appel terminé" : "Appel entrant"}</p>
          <p className="font-medium text-foreground">{afficherNumero(numero)}</p>
          {erreur ? (
            <p className="mt-1 text-destructive">{erreur}</p>
          ) : fiches === null ? (
            <p className="mt-1 flex items-center gap-1.5 text-muted-foreground"><Loader2 className="size-3.5 animate-spin" /> Recherche de la fiche…</p>
          ) : !numero ? (
            <p className="mt-1 text-muted-foreground">Le numéro est masqué : la fiche ne peut pas être retrouvée.</p>
          ) : fiches.length === 0 ? (
            <p className="mt-1 text-muted-foreground">Aucune fiche ne porte ce numéro.</p>
          ) : fiches.length > 1 ? (
            <p className="mt-1 text-muted-foreground">{fiches.length} fiches portent ce numéro. Vérifiez l&apos;identité de la personne.</p>
          ) : null}
        </div>
        <Button variant="ghost" size="icon-sm" onClick={onFermer} aria-label="Fermer">
          <X className="size-4" />
        </Button>
      </div>

      {fiches?.length ? (
        <ul className="mt-3 space-y-2">
          {fiches.map((f) => (
            <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <div className="min-w-0">
                <p className="truncate font-medium text-foreground">{f.nom}</p>
                <p className="text-xs text-muted-foreground">
                  {f.genre === "prospect"
                    ? "Ancienne demande, sans fiche client"
                    : [
                        f.statutRelation === "PROSPECT" ? "Prospect" : "Client",
                        pluriel(f.contratsEnCours, "contrat en cours", "contrats en cours"),
                        pluriel(f.tachesOuvertes, "tâche ouverte", "tâches ouvertes"),
                      ].join(" · ")}
                </p>
              </div>
              {f.genre === "client" ? (
                <Button size="sm" variant="outline" asChild>
                  <Link href={`/admin-panel/clients/${f.id}`}>Ouvrir la fiche</Link>
                </Button>
              ) : null}
              <Liens
                titre="Contrats en cours"
                suite="sur la fiche"
                total={f.contratsEnCours}
                liens={f.contrats.map((c) => ({ href: `/admin-panel/contracts/${c.id}`, texte: [c.numero, c.produit].filter(Boolean).join(" · "), date: `jusqu'au ${dateContratFmt(c.dateFin)}` }))}
              />
              <Liens
                titre="Tâches ouvertes"
                suite="dans la rubrique Tâches"
                total={f.tachesOuvertes}
                liens={f.taches.map((t) => ({ href: `/admin-panel/taches/${t.id}`, texte: t.titre, date: t.echeance ? `pour le ${dateFmt(t.echeance)}` : null }))}
              />
            </li>
          ))}
        </ul>
      ) : null}
      {fiches?.some((f) => f.genre === "client") ? (
        <p className="mt-2 text-xs text-muted-foreground">Si vous remplissez un formulaire, enregistrez-le avant d&apos;ouvrir un lien.</p>
      ) : null}

      {numero && fiches && !fiches.some((f) => f.genre === "client") ? (
        <Button size="sm" className="mt-3" onClick={() => setCreation(true)}>
          <UserPlus /> Créer un client
        </Button>
      ) : null}
      {/* Dans sa propre fenêtre : la saisie ne peut pas partir dans un formulaire déjà ouvert derrière. */}
      {creation && numero ? (
        <CreationClient numero={numero} onFermer={() => setCreation(false)} onCree={(f) => { setFiches([f]); setCreation(false) }} />
      ) : null}
    </section>
  )
}

function Liens({ titre, suite, total, liens }: { titre: string; suite: string; total: number; liens: { href: string; texte: string; date: string | null }[] }) {
  if (!liens.length) return null
  return (
    <div className="w-full text-xs">
      <p className="text-muted-foreground">{titre}</p>
      <ul>
        {liens.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="flex items-baseline justify-between gap-2 py-1 text-foreground underline-offset-2 hover:underline">
              <span className="truncate">{l.texte}</span>
              {l.date ? <span className="shrink-0 text-muted-foreground">{l.date}</span> : null}
            </Link>
          </li>
        ))}
      </ul>
      {total > liens.length ? <p className="text-muted-foreground">Et {total - liens.length} de plus {suite}.</p> : null}
    </div>
  )
}

function CreationClient({ numero, onFermer, onCree }: { numero: string; onFermer: () => void; onCree: (f: FicheTrouvee) => void }) {
  const [prenom, setPrenom] = useState("")
  const [nom, setNom] = useState("")
  const [erreur, setErreur] = useState<string | null>(null)
  const [envoi, setEnvoi] = useState(false)

  async function creer(e: React.FormEvent) {
    e.preventDefault()
    if (!prenom.trim() && !nom.trim()) return setErreur("Indiquez au moins le nom ou le prénom.")
    setEnvoi(true)
    setErreur(null)
    try {
      const genre = phoneKind(numero)
      const champ = genre === "Mobile" ? "telephoneMobile" : genre === "Fixe" ? "telephoneFixe" : "telephone"
      const res = await ensureOk(
        await fetch("/api/admin/crm/clients", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ prenom: prenom.trim(), nom: nom.trim(), [champ]: numero, statutRelation: "PROSPECT" }),
        }),
        "La fiche n'a pas pu être créée. Réessayez.",
      )
      const client = (await res.json()) as { id: string }
      onCree({ genre: "client", id: client.id, nom: [prenom.trim(), nom.trim()].filter(Boolean).join(" "), statutRelation: "PROSPECT", contratsEnCours: 0, tachesOuvertes: 0, contrats: [], taches: [] })
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "La fiche n'a pas pu être créée. Réessayez.")
      setEnvoi(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !envoi && onFermer()}>
      <DialogContent className="max-w-md">
        <form onSubmit={creer} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Créer un client</DialogTitle>
            <DialogDescription>Nouvelle fiche prospect avec le {afficherNumero(numero)}.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="appel-prenom">Prénom</Label>
              <Input id="appel-prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="appel-nom">Nom</Label>
              <Input id="appel-nom" value={nom} onChange={(e) => setNom(e.target.value)} />
            </div>
          </div>
          {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onFermer} disabled={envoi}>Annuler</Button>
            <Button type="submit" disabled={envoi}>{envoi ? "Création…" : "Créer la fiche"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
