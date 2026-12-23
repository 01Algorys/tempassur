import { getLocale } from "next-intl/server"

import type { Locale } from "@/i18n/routing"
import { redirect } from "@/i18n/navigation"

// Plus d'inscription : l'espace client s'ouvre avec l'e-mail utilisé pour la demande.
export default async function RegisterPage() {
  redirect({ href: "/login", locale: (await getLocale()) as Locale })
}
