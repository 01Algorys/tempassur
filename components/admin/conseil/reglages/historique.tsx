"use client"

import { useEffect, useState } from "react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { dateTimeFmt } from "@/lib/admin/labels"
import { enLignes } from "./champs"
import type { Modele } from "./types"

/** Toutes les versions d'un texte : qui, quand, ce qui a changé, et le texte complet. */
export function Historique({ modele, titre, nomDe, onFermer }: { modele: Modele; titre: string; nomDe: (cle: string) => string; onFermer: () => void }) {
  const [versions, setVersions] = useState<Modele[] | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    fetch(`/api/admin/crm/modeles-conseil?${new URLSearchParams({ couche: modele.couche, cle: modele.cle })}`)
      .then((res) => ensureOk(res, "L'historique n'a pas pu être chargé."))
      .then((res) => res.json())
      .then((data: { versions: Modele[] }) => setVersions(data.versions))
      .catch((err) => setErreur(err instanceof Error ? err.message : "L'historique n'a pas pu être chargé."))
  }, [modele])

  return (
    <Dialog open onOpenChange={(o) => !o && onFermer()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-foreground">Historique</DialogTitle>
          <DialogDescription>{titre}</DialogDescription>
        </DialogHeader>
        {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
        {!versions && !erreur ? <p role="status" className="text-sm text-muted-foreground">Chargement...</p> : null}
        <ol className="min-w-0 space-y-4">
          {versions?.map((v, i) => <LigneVersion key={v.version} version={v} precedente={versions[i + 1]} nomDe={nomDe} />)}
        </ol>
      </DialogContent>
    </Dialog>
  )
}

function LigneVersion({ version: v, precedente, nomDe }: { version: Modele; precedente: Modele | undefined; nomDe: (cle: string) => string }) {
  const lignes = enLignes(v.contenu, nomDe)
  const avant = precedente ? enLignes(precedente.contenu, nomDe) : null
  const changes = avant ? [...new Set([...avant.keys(), ...lignes.keys()])].filter((nom) => avant.get(nom) !== lignes.get(nom)) : []
  return (
    <li className="space-y-2 rounded-lg border border-border px-3 py-3 text-sm">
      <p className="font-medium">
        Version {v.version}
        <span className="font-normal text-muted-foreground">
          {v.auteurNom ? `, par ${v.auteurNom} le ${dateTimeFmt(v.createdAt)}` : ", version d'origine"}
        </span>
      </p>
      {avant && changes.length === 0 ? <p className="text-muted-foreground">Aucun texte modifié.</p> : null}
      {changes.map((nom) => (
        <div key={nom} className="space-y-1 break-words">
          <p className="text-xs font-medium text-muted-foreground">{nom}</p>
          <p className="whitespace-pre-line text-muted-foreground"><span className="font-medium">Avant : </span>{avant?.get(nom) ?? "vide"}</p>
          <p className="whitespace-pre-line"><span className="font-medium">Après : </span>{lignes.get(nom) ?? "vide"}</p>
        </div>
      ))}
      <details>
        <summary className="cursor-pointer text-muted-foreground">Texte complet</summary>
        <dl className="mt-2 space-y-2">
          {[...lignes].map(([nom, texte]) => (
            <div key={nom} className="break-words">
              <dt className="text-xs font-medium text-muted-foreground">{nom}</dt>
              <dd className="whitespace-pre-line">{texte}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  )
}
