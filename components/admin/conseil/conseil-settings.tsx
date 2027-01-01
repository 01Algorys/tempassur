"use client"

import { useCallback, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"
import { History, Pencil, Plus } from "lucide-react"

import { ensureOk } from "@/components/admin/confirm-dialog"
import { StatusBadge } from "@/components/admin/status-badge"
import { Button } from "@/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { dateTimeFmt } from "@/lib/admin/labels"
import { Editeur } from "./reglages/editeur"
import { Historique } from "./reglages/historique"
import { NOUVEAU_DISTRIBUTEUR, NOUVEAU_PRODUIT } from "./reglages/nouveaux"
import { Pieces } from "./reglages/pieces"
import { deCouche, type Cas, type Intervenant, type Modele, type Produit, type Reglages } from "./reglages/types"

const SECTIONS = ["organismes", "distributeurs", "pieces", "textes"]

const NOUVEL_ORGANISME: Modele = {
  couche: "INTERVENANT",
  cle: "",
  version: 0,
  contenu: { nom: "", identite: "", orias: null, garantie: null, controle: null, association: null, participations: null, statut: null, partenaires: [], reclamation: null, dpo: null, aCompleter: [], aVerifier: [] },
  auteurNom: null,
  createdAt: "",
}

function titreDe(m: Modele): string {
  if (m.couche === "COMMUN") return "Textes communs à tous les documents"
  if (m.couche === "PRODUIT") return m.version ? `Produit : assurance ${(m.contenu as Produit).libelle}` : "Nouveau produit"
  if (m.couche === "CAS") return (m.contenu as Cas).titre || "Nouveau distributeur"
  return (m.contenu as Intervenant).nom || "Nouvel organisme"
}

// Textes, intervenants et pièces jointes du devoir de conseil.
export function ConseilSettings() {
  const demandee = useSearchParams().get("section")
  const [section, setSection] = useState(demandee && SECTIONS.includes(demandee) ? demandee : "organismes")
  const [reglages, setReglages] = useState<Reglages | null>(null)
  const [edite, setEdite] = useState<Modele | null>(null)
  const [historique, setHistorique] = useState<Modele | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  const charger = useCallback(async () => {
    try {
      const res = await ensureOk(await fetch("/api/admin/crm/modeles-conseil"), "Les textes n'ont pas pu être chargés. Actualisez la page.")
      setReglages(await res.json())
      setErreur(null)
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Les textes n'ont pas pu être chargés. Actualisez la page.")
    }
  }, [])
  useEffect(() => void charger(), [charger])

  const messageErreur = erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null
  if (!reglages) return messageErreur ?? <p role="status" className="p-4 text-sm text-muted-foreground">Chargement...</p>

  if (edite) {
    return (
      <Editeur
        modele={edite}
        titre={titreDe(edite)}
        reglages={reglages}
        onFermer={() => setEdite(null)}
        onEnregistre={async () => {
          await charger()
          setEdite(null)
          setInfo("Nouvelle version enregistrée. Elle sert dès le prochain document.")
        }}
      />
    )
  }

  const { modeles, annexes, peutModifier } = reglages
  const organismes = deCouche<Intervenant>(modeles, "INTERVENANT")
  const aCompleter = organismes.filter((o) => o.contenu.aCompleter.length > 0)
  const manquantes = annexes.filter((a) => !a.fichiers.some((f) => f.enVigueur)).length
  const compte = (n: number) => (n > 0 ? ` (${n} à compléter)` : "")
  const liste = (lignes: Modele[]) => (
    <ul className="space-y-3">
      {lignes.map((m) => (
        <LigneModele
          key={`${m.couche}/${m.cle}`}
          modele={m}
          peutModifier={peutModifier}
          onModifier={() => {
            setInfo(null)
            setEdite(m)
          }}
          onHistorique={() => setHistorique(m)}
        />
      ))}
    </ul>
  )

  const ajouter = (libelle: string, modele: Modele) =>
    peutModifier ? (
      <Button
        variant="outline"
        onClick={() => {
          setInfo(null)
          setEdite(modele)
        }}
      >
        <Plus /> {libelle}
      </Button>
    ) : null
  const nomDe = (cle: string) =>
    organismes.find((o) => o.cle === cle)?.contenu.nom ?? reglages.distributeurs.find((d) => d.code === cle)?.nom ?? deCouche<Produit>(modeles, "PRODUIT").find((p) => p.cle === cle)?.contenu.libelle ?? cle

  return (
    <div className="space-y-4">
      <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
        Chaque modification crée une nouvelle version et garde l&apos;ancienne. Les documents déjà établis ne changent pas.
        {peutModifier ? "" : " Votre compte peut lire ces réglages, pas les modifier."}
      </p>
      {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
      {messageErreur}
      <Tabs value={section} onValueChange={setSection}>
        <div className="max-w-full overflow-x-auto">
          <TabsList>
            <TabsTrigger value="organismes">Organismes{compte(aCompleter.length)}</TabsTrigger>
            <TabsTrigger value="distributeurs">Distributeurs</TabsTrigger>
            <TabsTrigger value="pieces">Pièces jointes{compte(manquantes)}</TabsTrigger>
            <TabsTrigger value="textes">Textes</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="organismes" className="space-y-3">
          {liste([...aCompleter, ...organismes.filter((o) => !aCompleter.includes(o))])}
          {ajouter("Ajouter un organisme", NOUVEL_ORGANISME)}
        </TabsContent>
        <TabsContent value="distributeurs" className="space-y-3">
          {liste(deCouche(modeles, "CAS"))}
          {ajouter("Ajouter un distributeur", NOUVEAU_DISTRIBUTEUR)}
        </TabsContent>
        <TabsContent value="pieces"><Pieces pieces={annexes} peutModifier={peutModifier} recharger={charger} /></TabsContent>
        <TabsContent value="textes" className="space-y-3">
          {liste([...deCouche(modeles, "COMMUN"), ...deCouche(modeles, "PRODUIT")])}
          {ajouter("Ajouter un produit", NOUVEAU_PRODUIT)}
        </TabsContent>
      </Tabs>
      {historique ? (
        <Historique
          modele={historique}
          titre={titreDe(historique)}
          nomDe={nomDe}
          onFermer={() => setHistorique(null)}
        />
      ) : null}
    </div>
  )
}

function LigneModele({ modele: m, peutModifier, onModifier, onHistorique }: { modele: Modele; peutModifier: boolean; onModifier: () => void; onHistorique: () => void }) {
  const titre = titreDe(m)
  const { aCompleter = [], aVerifier = [] } = m.couche === "INTERVENANT" ? (m.contenu as Intervenant) : {}
  return (
    <li className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="min-w-0 flex-1 basis-60 space-y-1">
        <p className="flex flex-wrap items-center gap-2 font-medium break-words">
          {titre}
          {aCompleter.length > 0 ? <StatusBadge label="À compléter" className="bg-destructive/10 text-destructive" /> : null}
          {aVerifier.length > 0 ? <StatusBadge label="À vérifier" className="bg-amber-500/15 text-amber-700 dark:text-amber-400" /> : null}
        </p>
        {aCompleter.map((a) => <p key={a.champ} className="text-destructive">Manque : {a.description}</p>)}
        <p className="text-xs text-muted-foreground">
          {m.auteurNom ? `Version ${m.version}, modifiée par ${m.auteurNom} le ${dateTimeFmt(m.createdAt)}` : "Version d'origine"}
        </p>
      </div>
      <div className="flex gap-1">
        <Button variant="ghost" size="sm" aria-label={`Historique : ${titre}`} onClick={onHistorique}><History /> Historique</Button>
        {peutModifier ? (
          <Button variant="outline" size="sm" aria-label={`Modifier : ${titre}`} onClick={onModifier}><Pencil /> Modifier</Button>
        ) : null}
      </div>
    </li>
  )
}
