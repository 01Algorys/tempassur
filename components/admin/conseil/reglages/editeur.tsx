"use client"

import { useState } from "react"
import { ArrowLeft } from "lucide-react"

import { ConfirmDialog, ensureOk } from "@/components/admin/confirm-dialog"
import { Button } from "@/components/ui/button"
import { texteSimple } from "@/lib/admin/pays"
import { useAction } from "../use-action"
import { libelle, messageLisible } from "./champs"
import { FormulaireCas } from "./formulaire-cas"
import { FormulaireIntervenant } from "./formulaire-intervenant"
import { FormulaireProduit } from "./formulaire-produit"
import { ChampsTexte } from "./saisies"
import type { Cas, Contenu, Couche, Intervenant, Modele, Produit, Reglages } from "./types"

/** Repère interne tiré d'un titre : « CG Covéa 2027 » → « cg-covea-2027 ». */
const repere = (titre: string) => texteSimple(titre).replace(/[^a-z0-9]+/g, "-").slice(0, 60).replace(/^-|-$/g, "")

// Nom dont se tire le repère d'un nouveau texte, et ce qu'il désigne.
const NOUVEAUX: Partial<Record<Couche, { champ: string; quoi: string }>> = {
  INTERVENANT: { champ: "nom", quoi: "Un organisme" },
  PRODUIT: { champ: "libelle", quoi: "Un produit" },
  CAS: { champ: "titre", quoi: "Un distributeur" },
}

// Ce que la saisie laisse en trop, et les repères des pièces ajoutées.
function aEnregistrer({ couche, contenu }: Pick<Modele, "couche" | "contenu">): Contenu {
  if (couche === "INTERVENANT") return { ...contenu, partenaires: (contenu as Intervenant).partenaires.map((p) => p.trim()).filter(Boolean) }
  if (couche === "CAS") return { ...contenu, annexes: (contenu as Cas).annexes.map((a) => (a.cle ? a : { ...a, cle: repere(a.titre) })) }
  return contenu
}

/** Modification d'un texte. L'enregistrement ajoute une version, l'ancienne reste lisible. */
export function Editeur({ modele, titre, reglages, onFermer, onEnregistre }: { modele: Modele; titre: string; reglages: Reglages; onFermer: () => void; onEnregistre: () => Promise<void> }) {
  const [contenu, setContenu] = useState<Contenu>(modele.contenu)
  const [abandon, setAbandon] = useState(false)
  const { occupe, erreur, lancer } = useAction()
  const modifie = contenu !== modele.contenu
  const nouveau = modele.version === 0

  const enregistrer = () =>
    lancer(async () => {
      const { champ, quoi } = NOUVEAUX[modele.couche] ?? { champ: "", quoi: "" }
      const cle = modele.cle || repere(String(contenu[champ]))
      if (!cle) throw new Error(`${libelle(champ)} : à renseigner avant d'enregistrer.`)
      if (nouveau && reglages.modeles.some((m) => m.couche === modele.couche && m.cle === cle)) throw new Error(`${quoi} porte déjà ce nom. Modifiez-le, ou choisissez un autre nom.`)
      const res = await fetch("/api/admin/crm/modeles-conseil", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ couche: modele.couche, cle, version: modele.version, contenu: aEnregistrer({ couche: modele.couche, contenu }) }),
      })
      await ensureOk(res, "L'enregistrement a échoué. Réessayez.").catch((err: Error) => {
        throw new Error(messageLisible(err.message))
      })
      await onEnregistre()
    })

  return (
    <div className="space-y-4">
      <Button variant="ghost" size="sm" disabled={occupe} onClick={() => (modifie ? setAbandon(true) : onFermer())}>
        <ArrowLeft /> Retour
      </Button>
      <div>
        <h2 className="font-heading text-lg font-semibold break-words">{titre}</h2>
        <p className="text-sm text-muted-foreground">
          L&apos;enregistrement crée une nouvelle version. Les documents déjà établis gardent la leur ; ceux qui n&apos;ont pas encore été signés devront être établis à nouveau avant leur envoi.
        </p>
      </div>
      {modele.couche === "INTERVENANT" ? (
        <FormulaireIntervenant initial={modele.contenu as Intervenant} contenu={contenu as Intervenant} onChange={setContenu} />
      ) : modele.couche === "CAS" ? (
        <FormulaireCas contenu={contenu as Cas} onChange={setContenu} reglages={reglages} />
      ) : modele.couche === "PRODUIT" ? (
        <FormulaireProduit cle={modele.cle} contenu={contenu as Produit} onChange={setContenu} modeles={reglages.modeles} />
      ) : (
        <ChampsTexte couche="COMMUN" contenu={contenu} onChange={setContenu} />
      )}
      <div className="sticky bottom-0 z-10 flex flex-wrap items-center justify-end gap-2 border-t border-border bg-background/95 py-3 backdrop-blur">
        {erreur ? <p role="alert" className="mr-auto text-sm text-destructive">{erreur}</p> : null}
        <Button variant="outline" disabled={occupe} onClick={() => (modifie ? setAbandon(true) : onFermer())}>Annuler</Button>
        <Button disabled={occupe || !modifie} onClick={enregistrer}>{occupe ? "Enregistrement..." : "Enregistrer"}</Button>
      </div>
      <ConfirmDialog
        open={abandon}
        onOpenChange={setAbandon}
        title="Abandonner les modifications"
        description="Ce que vous avez saisi ne sera pas enregistré."
        confirmLabel="Abandonner"
        onConfirm={onFermer}
      />
    </div>
  )
}
