"use client"

import { useEffect, useState } from "react"

import { Champ } from "@/components/admin/champ"
import { ensureOk } from "@/components/admin/confirm-dialog"
import { ADRESSES, type Adresse } from "@/components/admin/courrier/conversation-equipe"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"

interface Signature {
  nom: string
  fonction: string
  telephone: string
  site: string
  mentions: string
  logo: string
}
type Signatures = Record<Adresse, Signature>

const LOGO_TEMPASSUR = "https://www.tempassur.com/tempassur-logo-email.png"
const LARGEUR_LOGO: Record<Adresse, number> = { "contact@tempassur.com": 220, "contact@wnconseil.com": 160 }

// Même limite que le CRM (lib/reglages.ts).
const MENTIONS_MAX = 2000

/** Signature placée au bas des emails envoyés depuis chaque adresse, avec son aperçu. */
export function SignaturesEmailSettings() {
  const [signatures, setSignatures] = useState<Signatures | null>(null)
  const [occupe, setOccupe] = useState(false)
  const [info, setInfo] = useState<string | null>(null)
  const [erreur, setErreur] = useState<string | null>(null)

  useEffect(() => {
    fetch("/api/admin/crm/settings")
      .then((res) => ensureOk(res, "Impossible de charger les signatures."))
      .then((res) => res.json())
      .then((data: { signatures: Signatures }) => setSignatures(data.signatures))
      .catch((err) => setErreur(err instanceof Error ? err.message : "Impossible de charger les signatures."))
  }, [])

  async function enregistrer() {
    setOccupe(true)
    setInfo(null)
    setErreur(null)
    try {
      const res = await fetch("/api/admin/crm/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: "signatures", value: signatures }),
      })
      if (res.status === 422) throw new Error("Non enregistré. Le logo doit être une image PNG ou JPG de www.tempassur.com ou www.wnconseil.com.")
      await ensureOk(res, "L'enregistrement a échoué.")
      setInfo("Signatures enregistrées. Elles s'appliquent dès le prochain email.")
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "L'enregistrement a échoué.")
    } finally {
      setOccupe(false)
    }
  }

  return (
    <div className="space-y-4">
      {signatures
        ? ADRESSES.map((adresse) => (
            <SignatureAdresse
              key={adresse}
              adresse={adresse}
              signature={signatures[adresse]}
              onChange={(s) => {
                setInfo(null)
                setSignatures({ ...signatures, [adresse]: s })
              }}
            />
          ))
        : null}
      {erreur ? <p role="alert" className="text-sm text-destructive">{erreur}</p> : null}
      {info ? <p role="status" className="text-sm text-emerald-700 dark:text-emerald-400">{info}</p> : null}
      {signatures ? (
        <Button disabled={occupe} onClick={enregistrer}>{occupe ? "Enregistrement..." : "Enregistrer les signatures"}</Button>
      ) : null}
    </div>
  )
}

function SignatureAdresse({ adresse, signature: s, onChange }: { adresse: Adresse; signature: Signature; onChange: (s: Signature) => void }) {
  const ligne = (cle: keyof Signature, label: string, max: number, aide?: React.ReactNode) => (
    <Champ label={label} aide={aide}>
      {(id) => <Input id={id} maxLength={max} value={s[cle]} onChange={(e) => onChange({ ...s, [cle]: e.target.value })} />}
    </Champ>
  )
  return (
    <Card>
      <CardHeader><CardTitle>{adresse}</CardTitle></CardHeader>
      <CardContent className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          {ligne("nom", "Nom", 80)}
          {ligne("fonction", "Première ligne", 80, "Par exemple : Société de courtage en assurance")}
          {ligne("telephone", "Téléphone", 40)}
          {ligne("site", "Site", 80, "Laissez vide pour ne pas afficher cette ligne.")}
          {ligne("logo", "Adresse du logo", 200, "Image PNG ou JPG en ligne sur www.tempassur.com ou www.wnconseil.com.")}
          {adresse === "contact@tempassur.com" && s.logo !== LOGO_TEMPASSUR ? (
            <Button variant="outline" size="sm" onClick={() => onChange({ ...s, logo: LOGO_TEMPASSUR })}>Utiliser le logo du site</Button>
          ) : null}
          <Champ label="Mentions légales et confidentialité" aide={`Une ligne par paragraphe. ${s.mentions.length} caractères sur ${MENTIONS_MAX}.`}>
            {(id) => <Textarea id={id} rows={6} maxLength={MENTIONS_MAX} value={s.mentions} onChange={(e) => onChange({ ...s, mentions: e.target.value })} />}
          </Champ>
        </div>
        <div className="min-w-0 space-y-1.5">
          <p className="text-sm font-medium">Aperçu</p>
          <Apercu adresse={adresse} s={s} />
        </div>
      </CardContent>
    </Card>
  )
}

// Même présentation que l'email (lib/courrier/signature-html.ts du CRM), toujours sur fond blanc.
function Apercu({ adresse, s }: { adresse: Adresse; s: Signature }) {
  const lien = { color: "#2b6cb0", textDecoration: "underline" }
  return (
    <div className="overflow-x-auto rounded-lg border border-border bg-white p-4 break-words" style={{ fontFamily: "Arial, Helvetica, sans-serif", fontSize: 14, color: "#222222" }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- même image que dans l'email, sans optimisation */}
      {s.logo ? <img src={s.logo} alt={s.nom} width={LARGEUR_LOGO[adresse]} style={{ paddingBottom: 18 }} /> : null}
      {s.fonction ? <p style={{ color: "#b3261e", fontSize: 17 }}>{s.fonction}</p> : null}
      {s.nom ? <p style={{ color: "#2b6cb0", fontSize: 17, fontWeight: "bold" }}>{s.nom}</p> : null}
      {s.telephone ? <p style={{ paddingTop: 4 }}>Téléphone : <span style={lien}>{s.telephone}</span></p> : null}
      <p>Mail : <span style={lien}>{adresse}</span></p>
      {s.site ? <p>Site : <span style={lien}>{s.site}</span></p> : null}
      {s.mentions.split(/\n+/).filter((p) => p.trim()).map((p, i) => (
        <p key={i} style={{ paddingTop: 14, fontSize: 11, lineHeight: 1.6, color: "#444444" }}>{p}</p>
      ))}
    </div>
  )
}
