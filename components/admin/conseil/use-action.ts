import { useState } from "react"

/** Une action à la fois, avec son attente et son message d'erreur. */
export function useAction() {
  const [occupe, setOccupe] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)

  async function lancer(action: () => Promise<void>) {
    setOccupe(true)
    setErreur(null)
    try {
      await action()
    } catch (err) {
      setErreur(err instanceof Error ? err.message : "Une erreur est survenue. Réessayez.")
    } finally {
      setOccupe(false)
    }
  }

  return { occupe, erreur, setErreur, lancer }
}
