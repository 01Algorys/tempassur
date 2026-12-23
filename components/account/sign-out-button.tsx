"use client"

import { useState } from "react"
import { LogOut } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/components/ui/button"
import { useRouter } from "@/i18n/navigation"

export function SignOutButton() {
  const t = useTranslations("pages.monCompte")
  const router = useRouter()
  const [occupe, setOccupe] = useState(false)

  return (
    <Button
      type="button"
      variant="outline"
      disabled={occupe}
      onClick={async () => {
        setOccupe(true)
        const res = await fetch("/api/espace-client/deconnexion", { method: "POST" }).catch(() => null)
        if (!res?.ok) return setOccupe(false)
        router.replace("/login")
        router.refresh()
      }}
    >
      <LogOut className="size-4 rtl:rotate-180" />
      {t("signOut")}
    </Button>
  )
}
