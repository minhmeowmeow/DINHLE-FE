"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"
import { WorkspaceSidebar, workspaceNavigationId } from "@/components/ui/workspace-sidebar"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { NotificationBell } from "@/components/shared"
import {
  LayoutDashboard, Package, Repeat, Scale,
  ChevronLeft, ChevronRight, Menu, LogOut, Warehouse, ShoppingCart
} from "lucide-react"
import { cn } from "@/lib/utils"
import { RouteGuard } from "@/components/route-guard"
import { useAuth } from "@/lib/auth-context"
import { AccountAvatar } from "@/components/account-avatar"
import { InventoryProvider } from "@/lib/inventory-context"

const navGroups = [
  {
    label: "Tổng quan",
    items: [
      { href: "/hub", icon: <LayoutDashboard className="h-5 w-5" />, label: "Dashboard" },
    ],
  },
  {
    label: "Kho hàng",
    items: [
      { href: "/hub/inventory", icon: <Package className="h-5 w-5" />, label: "Tồn kho Hub" },
      { href: "/hub/balance", icon: <Scale className="h-5 w-5" />, label: "Cân bằng tồn kho" },
      { href: "/hub/transfers", icon: <Repeat className="h-5 w-5" />, label: "Điều chuyển" },
    ],
  },
  {
    label: "Giao vận",
    items: [
      { href: "/hub/orders", icon: <ShoppingCart className="h-5 w-5" />, label: "Đơn hàng online" },
    ],
  },
]

function HubSidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()

  return (
    <WorkspaceSidebar open={mobileOpen} onClose={onMobileClose} className={cn("w-64", collapsed ? "lg:w-16" : "lg:w-64")}>
      {/* Logo */}
      <div className={cn("flex h-24 items-center border-b border-sidebar-border", collapsed ? "justify-center px-1" : "gap-3 px-3")}>
        <BrandLogo className={collapsed ? "h-12 w-12" : "h-16 w-16"} />
        {!collapsed && <div className="min-w-0"><BrandWordmark className="h-10 w-auto max-w-full text-primary" /><p className="mt-1.5 text-xs text-muted-foreground">Quản lý kho</p></div>}
      </div>

      {/* User chip */}
      {!collapsed && user && (
        <div className="px-4 py-3 border-b border-sidebar-border">
          <div className="flex items-center gap-2">
            <AccountAvatar />
            <div className="min-w-0 break-words">
              <p className="text-sm font-medium text-foreground">{user.fullName}</p>
              <p className="text-xs text-muted-foreground">{user.email}</p>
            </div>
          </div>
          <div className="mt-2 flex items-center gap-1.5 px-2 py-1 bg-accent rounded text-xs text-primary">
            <Warehouse className="h-3 w-3" />
            <span>Kho Hub — Trung tâm phân phối</span>
          </div>
        </div>
      )}

      {/* Nav Groups */}
      <nav aria-label="Điều hướng kho" className="flex-1 overflow-y-auto overscroll-contain px-2 py-4">
        {navGroups.map(group => (
          <div key={group.label} className="mb-4">
            {!collapsed && <p className="mb-2 px-3 text-xs font-bold text-muted-foreground">{group.label}</p>}
            <div className="flex flex-col gap-0.5">
              {group.items.map(item => {
                const isActive = pathname === item.href || (item.href !== '/hub' && pathname.startsWith(item.href))
                return (
                  <Link key={item.href} href={item.href}
                    onClick={onMobileClose}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className="flex items-center gap-3 rounded-md px-2.5 py-2 text-sm font-semibold leading-snug transition-colors [&>svg]:shrink-0"
                  >
                    {item.icon}
                    <span className={collapsed ? "lg:sr-only" : undefined}>{item.label}</span>
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Collapse Toggle + Logout */}
      <div className="px-2 pb-4 flex flex-col gap-1">
        <button
          aria-label="Đăng xuất"
          onClick={() => { logout(); router.push("/") }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-primary hover:bg-accent hover:text-primary-hover transition-colors w-full"
        >
          {collapsed ? <LogOut className="h-5 w-5" /> : <><LogOut className="h-5 w-5" /> <span>Đăng xuất</span></>}
        </button>
        <button
          aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          onClick={onToggle}
          className="hidden lg:flex items-center gap-3 px-3 py-2.5 rounded-md text-sm text-primary hover:bg-accent hover:text-primary transition-colors w-full"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <><ChevronLeft className="h-5 w-5" /> <span>Thu gọn</span></>}
        </button>
      </div>
    </WorkspaceSidebar>
  )
}

function HubTopbar({ collapsed, mobileOpen, onMobileMenu }: { collapsed: boolean; mobileOpen: boolean; onMobileMenu: () => void }) {
  const pathname = usePathname()

  const breadcrumbMap: Record<string, string> = {
    '/hub': 'Dashboard',
    '/hub/inventory': 'Tồn kho Hub',
    '/hub/balance': 'Cân bằng tồn kho',
    '/hub/transfers': 'Điều chuyển',
  }

  return (
    <header className={cn(
      "workspace-topbar fixed top-0 right-0 left-0 z-30 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-2 border-b bg-card px-3 pt-[env(safe-area-inset-top)] transition-[left] duration-200 sm:px-4",
      collapsed ? "lg:left-16" : "lg:left-64"
    )}>
      <div className="flex min-w-0 items-center gap-2">
        <button type="button" aria-label="Mở menu" aria-controls={workspaceNavigationId} aria-expanded={mobileOpen} className="grid size-11 shrink-0 place-items-center rounded-md hover:bg-accent lg:hidden" onClick={onMobileMenu}>
          <Menu aria-hidden className="h-5 w-5" />
        </button>
        <nav aria-label="Vị trí hiện tại" className="min-w-0 break-words text-xs text-muted-foreground sm:text-sm">
          <span>Kho Hub</span>
          <span className="mx-2">/</span>
          <span className="text-foreground font-medium">{breadcrumbMap[pathname] || 'Dashboard'}</span>
        </nav>
      </div>
      <div className="flex items-center gap-2">
        <NotificationBell />
        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
          <Warehouse className="h-4 w-4" />
        </div>
      </div>
    </header>
  )
}

export default function HubLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <RouteGuard requiredRole="employee">
      <InventoryProvider>
        <div className="min-h-screen bg-background">
          <HubSidebar 
            collapsed={collapsed} 
            onToggle={() => setCollapsed(!collapsed)} 
            mobileOpen={mobileOpen}
            onMobileClose={() => setMobileOpen(false)}
          />
          <HubTopbar collapsed={collapsed} mobileOpen={mobileOpen} onMobileMenu={() => setMobileOpen(true)} />
          <main id="main-content" className={cn(
            "min-h-screen min-w-0 pt-[calc(4rem+env(safe-area-inset-top))] transition-[margin-left] duration-200",
            collapsed ? "ml-0 lg:ml-16" : "ml-0 lg:ml-64"
          )}>
            <div className="min-w-0 p-3 sm:p-6">
              {children}
            </div>
          </main>
        </div>
      </InventoryProvider>
    </RouteGuard>
  )
}
