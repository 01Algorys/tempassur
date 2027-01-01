"use client"

import { useTelephone } from "@/components/admin/telephonie/telephone"
import { useInactivityLogout } from "@/lib/admin/hooks/use-inactivity-logout"

// Pendant un appel, personne ne touche à la page : la déconnexion automatique attend qu'il se termine.
export function AdminInactivityWatcher({ timeoutMs }: { timeoutMs?: number }) {
  const { enAppel } = useTelephone()
  useInactivityLogout(timeoutMs, enAppel)
  return null
}
