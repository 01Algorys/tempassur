"use client"

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react"
import { Phone, X } from "lucide-react"
import type RingoverSDK from "ringover-sdk"

import { Button } from "@/components/ui/button"
import { numeroRingover } from "@/components/admin/telephonie/numero"
import { PanneauAppel, type AppelEntrant } from "@/components/admin/telephonie/panneau-appel"
import type { EtatTelephonie } from "@/components/admin/telephonie/types"
import { TELEPHONIE_ACTIVE } from "@/lib/admin/permissions"

const ORIGINE_RINGOVER = "https://app.ringover.com"
// Si la fin d'un appel n'est jamais signalée, la déconnexion automatique reprend quand même.
const DUREE_MAX_APPEL_MS = 3 * 3_600_000

interface EtatTelephone {
  /** Le téléphone intégré est chargé pour ce compte. */
  actif: boolean
  /** Un appel sonne ou est en cours. */
  enAppel: boolean
  appeler: (numero: string) => void
}

const Contexte = createContext<EtatTelephone>({ actif: false, enAppel: false, appeler: () => {} })
export const useTelephone = () => useContext(Contexte)

// Les événements des fenêtres ouvertes depuis un panneau d'appel remontent aussi jusqu'ici : elles gèrent les leurs.
const garderIci = (e: React.SyntheticEvent<HTMLElement>) => {
  if (e.currentTarget.contains(e.target as Node)) e.stopPropagation()
}

// Téléphone Ringover intégré au panneau. Monté une seule fois dans la mise en page : changer de page ne coupe pas l'appel.
// Les événements reçus de Ringover ne sont que des indications d'affichage : rien n'est enregistré à partir d'eux,
// l'historique vient des notifications signées reçues par le CRM.
export function Telephone({ children }: { children: React.ReactNode }) {
  const sdkRef = useRef<RingoverSDK | null>(null)
  const pretRef = useRef(false)
  const [actif, setActif] = useState(false)
  const [visible, setVisible] = useState(false)
  // Un second appel peut sonner puis raccrocher pendant le premier : chacun est suivi.
  const [appelsEnCours, setAppelsEnCours] = useState<ReadonlySet<string>>(() => new Set())
  const enAppel = appelsEnCours.size > 0
  const [entrants, setEntrants] = useState<AppelEntrant[]>([])
  const [aConnecter, setAConnecter] = useState<string | null>(null)

  const afficher = useCallback((v: boolean) => {
    const sdk = sdkRef.current
    if (!sdk) return
    sdk.toggle(v)
    // Fenêtre masquée : on ne doit pas pouvoir y entrer au clavier.
    sdk.iframeContainer.inert = !v
    setVisible(v)
  }, [])

  useEffect(() => {
    if (!TELEPHONIE_ACTIVE) return
    let annule = false
    let nettoyer = () => {}

    async function charger() {
      const res = await fetch("/api/admin/crm/appels/telephonie")
      // Compte sans la rubrique « Appels téléphoniques » : pas de téléphone.
      const etat = res.ok ? ((await res.json()) as EtatTelephonie) : null
      if (annule || !etat?.actif) return
      const { default: Sdk } = await import("ringover-sdk")
      if (annule) return

      // Le SDK prend la place de window.onmessage et ne vérifie pas qui lui parle : on lui rend la main seulement
      // pour les messages de sa propre fenêtre, et l'ancien écouteur est remis en place.
      const precedent = window.onmessage
      const sdk = new Sdk({ type: "fixed", size: "small", position: { right: "12px", bottom: "128px" }, trayicon: false })
      const traiter = window.onmessage
      window.onmessage = precedent
      const cadre = sdk.generate()
      if (!cadre) return
      cadre.title = "Téléphone Ringover"
      // Utilisable même quand une fenêtre de dialogue du panneau est ouverte.
      sdk.iframeContainer.style.pointerEvents = "auto"
      // Petit écran : le haut du téléphone reste visible.
      sdk.iframeContainer.style.height = "min(500px, calc(100dvh - 140px))"
      sdkRef.current = sdk
      afficher(false)

      const ecouter = (e: MessageEvent) => {
        if (e.origin !== ORIGINE_RINGOVER || e.source !== cadre.contentWindow) return
        traiter?.call(window, e)
      }
      window.addEventListener("message", ecouter)

      sdk.on("dialerReady", () => {
        pretRef.current = true
        setAConnecter(null)
      })
      sdk.on("logout", () => {
        pretRef.current = false
      })
      const suivre = (id: unknown) => setAppelsEnCours((ids) => new Set(ids).add(String(id)))
      sdk.on("ringingCall", ({ data }) => {
        afficher(true)
        suivre(data?.call_id)
        if (data?.direction !== "in" || data.internal) return
        const appel = { id: String(data.call_id), numero: numeroRingover(typeof data.from_number === "string" ? data.from_number : null), termine: false }
        setEntrants((liste) => (liste.some((a) => a.id === appel.id) ? liste : [...liste, appel]))
      })
      sdk.on("answeredCall", ({ data }) => suivre(data?.call_id))
      sdk.on("hangupCall", ({ data }) => {
        // Sans identifiant, on ne sait pas lequel est fini : la déconnexion automatique reprend.
        setAppelsEnCours((ids) => new Set(data?.call_id == null ? [] : [...ids].filter((id) => id !== String(data.call_id))))
        setEntrants((liste) => liste.map((a) => (a.id === String(data?.call_id) ? { ...a, termine: true } : a)))
      })
      setActif(true)

      nettoyer = () => {
        window.removeEventListener("message", ecouter)
        sdk.off()
        sdk.destroy()
        sdkRef.current = null
        pretRef.current = false
      }
    }

    charger().catch(() => {
      // Ringover injoignable : les boutons d'appel gardent leur lien habituel.
    })
    return () => {
      annule = true
      nettoyer()
    }
  }, [afficher])

  useEffect(() => {
    if (!appelsEnCours.size) return
    const t = setTimeout(() => setAppelsEnCours(new Set()), DUREE_MAX_APPEL_MS)
    return () => clearTimeout(t)
  }, [appelsEnCours])

  const appeler = useCallback(
    (numero: string) => {
      afficher(true)
      if (pretRef.current) sdkRef.current?.dial(numero)
      else setAConnecter(numero)
    },
    [afficher],
  )

  const valeur = useMemo(() => ({ actif, enAppel, appeler }), [actif, enAppel, appeler])

  return (
    <Contexte.Provider value={valeur}>
      {children}
      {entrants.length > 0 ? (
        // Au-dessus de tout, à côté du téléphone. Un clic ici ne doit pas fermer la fenêtre de dialogue en cours de saisie.
        <div
          className="pointer-events-auto fixed top-3 right-3 left-3 z-[10000] max-h-[45vh] space-y-2 overflow-y-auto sm:left-auto sm:w-96 lg:right-[376px] lg:max-h-[85vh]"
          onPointerDown={garderIci}
          onFocus={garderIci}
        >
          {entrants.map((a) => (
            <PanneauAppel key={a.id} appel={a} onFermer={() => setEntrants((liste) => liste.filter((x) => x.id !== a.id))} />
          ))}
        </div>
      ) : null}
      {actif ? (
        // Au-dessus de la barre « Enregistrer » des formulaires.
        <div className="fixed right-3 bottom-20 z-40 flex items-center gap-2">
          {aConnecter ? (
            <p role="status" className="max-w-64 rounded-lg border border-border bg-white px-3 py-2 text-xs text-foreground shadow-lg dark:bg-card">
              Connectez-vous à Ringover dans la fenêtre du téléphone, puis relancez l&apos;appel. Si la fenêtre reste vide,{" "}
              <a href={`tel:${aConnecter}`} className="underline">appelez avec votre téléphone</a>.
            </p>
          ) : null}
          <Button
            size="icon-lg"
            className="rounded-full shadow-lg"
            onClick={() => afficher(!visible)}
            aria-expanded={visible}
            aria-label={visible ? "Masquer le téléphone" : "Afficher le téléphone"}
          >
            {visible ? <X /> : <Phone />}
          </Button>
        </div>
      ) : null}
    </Contexte.Provider>
  )
}
