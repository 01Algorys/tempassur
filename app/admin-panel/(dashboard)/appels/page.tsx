import { notFound } from "next/navigation"

import { AppelsView } from "@/components/admin/telephonie/appels-view"
import { pageAccessDenied } from "@/lib/admin/page-guard"
import { TELEPHONIE_ACTIVE } from "@/lib/admin/permissions"

export const dynamic = "force-dynamic"

export default async function AppelsPage() {
  if (!TELEPHONIE_ACTIVE) notFound()
  const denied = await pageAccessDenied()
  if (denied) return denied
  return <AppelsView />
}
