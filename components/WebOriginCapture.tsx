"use client"

import { useEffect } from "react"

import { onCookieConsentChange } from "@/lib/cookie-consent"
import { captureWebOrigin, syncWebOriginStorage } from "@/lib/web-origin"

// Capte l'origine web de la visite à l'arrivée (lib/web-origin.ts) et suit le choix du bandeau
// cookies : acceptés → l'origine est gardée 30 jours dans le navigateur ; refusés → effacée.
export default function WebOriginCapture() {
  useEffect(() => {
    try {
      captureWebOrigin()
    } catch {
      // Sans effet sur la page.
    }
    return onCookieConsentChange(syncWebOriginStorage)
  }, [])

  return null
}
