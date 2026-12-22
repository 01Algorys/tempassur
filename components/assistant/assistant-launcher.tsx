"use client"

import { useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { useTranslations } from "next-intl"
import { Bot } from "lucide-react"

import { cn } from "@/lib/utils"

// La fenêtre de discussion n'est téléchargée qu'à la première ouverture.
const AssistantPanel = dynamic(() => import("@/components/assistant/assistant-panel"), { ssr: false })

export function AssistantLauncher() {
  const t = useTranslations("assistant")
  const [charge, setCharge] = useState(false)
  const [ouvert, setOuvert] = useState(false)
  const bouton = useRef<HTMLButtonElement>(null)

  // À la fermeture, le focus clavier revient sur le bouton.
  useEffect(() => {
    if (charge && !ouvert) bouton.current?.focus({ preventScroll: true })
  }, [charge, ouvert])

  return (
    <>
      <button
        ref={bouton}
        type="button"
        onClick={() => {
          setOuvert(true)
          setCharge(true)
        }}
        aria-label={t("open")}
        aria-haspopup="dialog"
        aria-expanded={ouvert}
        className={cn(
          // Mobile : au-dessus du bouton WhatsApp flottant, qui n'existe pas sur grand écran.
          "fixed right-5 bottom-[5.5rem] z-50 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_8px_24px_-6px_rgba(0,0,0,0.35)] transition-transform hover:scale-105 lg:bottom-5",
          ouvert && "invisible"
        )}
      >
        <Bot className="size-7" strokeWidth={2} />
      </button>
      {charge ? <AssistantPanel ouvert={ouvert} surFermeture={() => setOuvert(false)} /> : null}
    </>
  )
}
