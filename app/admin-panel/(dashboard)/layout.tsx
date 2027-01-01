import { headers } from "next/headers"
import { redirect } from "next/navigation"

import { getAdminAccess, getAdminSession, getAdminToken } from "@/lib/admin/server-session"
import { canAccessPage } from "@/lib/admin/permissions"
import { AdminAccessDenied } from "@/components/admin/access-denied"
import { crmAdminJson } from "@/lib/admin/crm-client"
import { AdminSidebar } from "@/components/admin/sidebar"
import { AdminTopbar } from "@/components/admin/topbar"
import { Telephone } from "@/components/admin/telephonie/telephone"
import { AdminInactivityWatcher } from "@/components/admin/inactivity-watcher"

export default async function AdminDashboardLayout({ children }: { children: React.ReactNode }) {
  // Belt-and-suspenders: middleware already gates /admin-panel, but this layout
  // (and every server component under it) re-checks so a stale/tampered cookie
  // can never render protected content even if the middleware step is bypassed.
  const session = await getAdminSession()
  if (!session || (session.role !== "SUPER_ADMIN" && session.role !== "ADMIN")) {
    redirect("/admin-panel/login")
  }
  // Rôle et rubriques actuels, lus auprès du CRM : compte supprimé ou modifié = effet immédiat.
  const access = await getAdminAccess()
  if (!access || (access.role !== "SUPER_ADMIN" && access.role !== "ADMIN")) {
    redirect("/admin-panel/login")
  }
  const pathname = (await headers()).get("x-admin-path") ?? "/admin-panel"
  const allowed = canAccessPage(access, pathname)

  const token = await getAdminToken()
  let idleTimeoutMs: number | undefined
  if (token) {
    try {
      const settings = await crmAdminJson<{ security?: { sessionTimeoutMinutes?: number } }>("/api/settings", token)
      const minutes = settings.security?.sessionTimeoutMinutes
      if (typeof minutes === "number" && minutes > 0) idleTimeoutMs = minutes * 60 * 1000
    } catch {
      // fall back to the hook's default
    }
  }

  return (
    <Telephone>
      <div className="flex h-screen overflow-hidden bg-surface">
        <AdminSidebar access={access} />
        <div className="flex min-w-0 flex-1 flex-col">
          <AdminTopbar user={{ ...session, role: access.role }} access={access} />
          {/* relative : sans lui, les champs masqués (sr-only) des cartes allongent la fenêtre, qui défile dans le vide. */}
          <main className="relative flex-1 overflow-y-auto p-4 lg:p-6">
            {allowed ? children : <AdminAccessDenied access={access} firstName={session.firstName} isHome={pathname === "/admin-panel"} />}
          </main>
        </div>
        <AdminInactivityWatcher timeoutMs={idleTimeoutMs} />
      </div>
    </Telephone>
  )
}
