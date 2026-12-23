"use client"

import { useState, type FormEvent } from "react"
import { useLocale, useTranslations } from "next-intl"
import { ArrowRight, Loader2 } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRouter } from "@/i18n/navigation"

const ERREURS = ["invalidEmail", "invalidCode", "tooMany", "unavailable"] as const
type Erreur = (typeof ERREURS)[number]

async function envoyer(chemin: "code" | "connexion", corps: Record<string, string>): Promise<Erreur | null> {
  try {
    const res = await fetch(`/api/espace-client/${chemin}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(corps),
    })
    if (res.ok) return null
    const { error } = (await res.json()) as { error?: Erreur }
    return error && ERREURS.includes(error) ? error : "unavailable"
  } catch {
    return "unavailable"
  }
}

// Connexion sans mot de passe : e-mail, puis code à 6 chiffres reçu par e-mail.
export function LoginForm() {
  const t = useTranslations("forms.login")
  const langue = useLocale()
  const router = useRouter()
  const [email, setEmail] = useState("")
  const [code, setCode] = useState("")
  const [etape, setEtape] = useState<"email" | "code">("email")
  const [erreur, setErreur] = useState<Erreur | null>(null)
  const [occupe, setOccupe] = useState(false)

  async function demanderCode() {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErreur("invalidEmail")
    setOccupe(true)
    setErreur(null)
    const echec = await envoyer("code", { email: email.trim(), langue })
    setOccupe(false)
    if (echec) return setErreur(echec)
    setCode("")
    setEtape("code")
  }

  async function seConnecter() {
    if (!/^\d{6}$/.test(code)) return setErreur("invalidCode")
    setOccupe(true)
    setErreur(null)
    const echec = await envoyer("connexion", { email: email.trim(), code, langue })
    if (echec) {
      setOccupe(false)
      return setErreur(echec)
    }
    router.replace("/mon-compte")
    router.refresh()
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (occupe) return
    void (etape === "email" ? demanderCode() : seConnecter())
  }

  const champ = etape === "email" ? "espace-email" : "espace-code"

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-5" noValidate>
      {etape === "email" ? (
        <div className="flex flex-col gap-2">
          <Label htmlFor="espace-email">{t("emailLabel")}</Label>
          <Input
            id="espace-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            dir="ltr"
            className="h-11"
            placeholder={t("emailPlaceholder")}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={!!erreur}
            aria-describedby={erreur ? `${champ}-erreur` : undefined}
          />
        </div>
      ) : (
        <>
          <p role="status" className="text-sm leading-relaxed text-muted-foreground">
            {t.rich("codeSent", { email: () => <strong dir="ltr" className="break-all text-navy">{email.trim()}</strong> })}
          </p>
          <div className="flex flex-col gap-2">
            <Label htmlFor="espace-code">{t("codeLabel")}</Label>
            <Input
              id="espace-code"
              type="text"
              autoFocus
              autoComplete="one-time-code"
              inputMode="numeric"
              dir="ltr"
              maxLength={6}
              className="h-12 text-center font-mono text-xl tracking-[0.4em] md:text-xl"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              aria-invalid={!!erreur}
              aria-describedby={erreur ? `${champ}-erreur` : undefined}
            />
          </div>
        </>
      )}

      {erreur ? (
        <p id={`${champ}-erreur`} role="alert" className="text-sm font-medium text-destructive">
          {t(erreur)}
        </p>
      ) : null}

      <Button type="submit" size="lg" variant="cta" disabled={occupe} className="w-full">
        {etape === "email" ? t("sendCode") : t("submit")}
        {occupe ? <Loader2 className="size-4 animate-spin" /> : <ArrowRight className="size-4 rtl:rotate-180" />}
      </Button>

      {etape === "code" ? (
        <div className="flex flex-wrap justify-between gap-3 text-sm font-semibold text-primary">
          <button type="button" className="py-1 hover:underline disabled:opacity-50" disabled={occupe} onClick={() => void demanderCode()}>
            {t("resend")}
          </button>
          <button
            type="button"
            className="py-1 hover:underline"
            onClick={() => {
              setEtape("email")
              setErreur(null)
            }}
          >
            {t("changeEmail")}
          </button>
        </div>
      ) : null}
    </form>
  )
}
