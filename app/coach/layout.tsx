"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { Award, LogOut, Shield } from "lucide-react"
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
        <header className="sticky top-0 z-40 bg-brand-surface text-white border-b border-white/10 shadow-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 h-20 flex items-center justify-between gap-2">
            <Link href="/coach" className="flex items-center gap-3">
              <BrandLogo className="h-14 w-14" />
              <div>
                <span className="font-serif text-lg font-extrabold tracking-tight">
                  <BrandWordmark />
                </span>
                <span className="ml-2 hidden md:inline-flex rounded-md bg-red-500/20 border border-red-400/30 px-2 py-0.5 text-xs font-bold text-red-100">
                  Cổng Huấn luyện viên
                </span>
              </div>
            </Link>

            <div className="flex items-center gap-3">
              <TrainingNotificationBell darkTrigger />
              {user?.role === "admin" && (
                <Link href="/admin/training/classes">
                  <Button size="sm" variant="outline" className="border-white/20 bg-white/10 text-white hover:bg-white/20">
                    <Shield className="h-4 w-4 mr-1.5" />
                    Về trang Admin
                  </Button>
                </Link>
              )}
              <div className="hidden sm:flex items-center gap-2 text-sm">
                <Award className="h-4 w-4 text-brand-highlight" />
                <span className="font-semibold">{user?.fullName}</span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  logout()
                  router.push("/login?portal=training")
                }}
                className="text-red-300 hover:text-white hover:bg-red-500/20"
              >
                <LogOut className="h-4 w-4 mr-1.5" />
                Đăng xuất
              </Button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6">{children}</main>
      </div>
    </RouteGuard>
  )
}
