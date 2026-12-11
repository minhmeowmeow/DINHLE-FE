"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { LogOut, Shield } from "lucide-react"
import { AccountAvatar } from "@/components/account-avatar"
import { Button } from "@/components/ui/button"
import { RouteGuard } from "@/components/route-guard"
import { TrainingNotificationBell } from "@/components/training/training-notification-bell"
import { useAuth } from "@/lib/auth-context"

export default function CoachLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth()
  const router = useRouter()

  return (
    <RouteGuard requiredRole="coach">
      <div className="min-h-screen bg-background">
        <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-surface pt-[env(safe-area-inset-top)] text-white shadow-md">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:h-20 sm:px-6">
            <Link href="/coach" className="flex min-w-0 items-center gap-2 sm:gap-3">
              <BrandLogo className="size-10 sm:size-14" sizes="(max-width: 639px) 40px, 56px" />
              <div className="min-w-0">
                <span className="font-serif text-lg font-extrabold tracking-tight">
                  <BrandWordmark className="h-auto w-[6.5rem] max-w-full sm:h-11 sm:w-auto" />
                </span>
                <span className="ml-2 hidden md:inline-flex rounded-md bg-red-500/20 border border-red-400/30 px-2 py-0.5 text-xs font-bold text-red-100">
                  Cổng Huấn luyện viên
                </span>
              </div>
            </Link>

            <div className="flex min-w-0 items-center gap-1 sm:gap-3">
              <TrainingNotificationBell darkTrigger />
              {user?.role === "admin" && (
                <Button asChild size="sm" variant="outline" className="size-11 shrink-0 border-white/20 bg-white/10 px-0 text-white hover:bg-white/20 sm:w-auto sm:px-3">
                  <Link href="/admin/training/classes" aria-label="Về trang Admin">
                    <Shield className="size-4" aria-hidden />
                    <span className="hidden sm:inline">Về trang Admin</span>
                  </Link>
                </Button>
              )}
              <div className="flex min-w-0 items-center gap-2 text-sm">
                <AccountAvatar />
                <span className="hidden min-w-0 truncate font-semibold sm:block">{user?.fullName}</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  logout()
                  router.push("/login?portal=training")
                }}
                aria-label="Đăng xuất"
                className="size-11 shrink-0 px-0 text-red-300 hover:bg-red-500/20 hover:text-white sm:w-auto sm:px-3"
              >
                <LogOut className="size-4" aria-hidden />
                <span className="hidden sm:inline">Đăng xuất</span>
              </Button>
            </div>
          </div>
        </header>

        <main id="main-content" className="mx-auto min-w-0 max-w-6xl px-4 py-6 sm:px-6">{children}</main>
      </div>
    </RouteGuard>
  )
}
