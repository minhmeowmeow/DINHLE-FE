"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import { NotificationBell } from "@/components/shared"
import {
  LayoutDashboard, Package, ShoppingCart,
  ChevronLeft, ChevronRight, Menu, LogOut,
  ArrowDownToLine, ArrowUpFromLine, ClipboardList,
  ClipboardCheck, Repeat, Building2,
  QrCode, CalendarCheck, Wrench, FolderSearch, ShieldCheck,
  BarChart3, GraduationCap
} from "lucide-react"
import { cn } from "@/lib/utils"
import { RouteGuard } from "@/components/route-guard"
import { useAuth } from "@/lib/auth-context"
import { InventoryProvider } from "@/lib/inventory-context"

const navGroups = [
  {
    label: "Đào tạo",
    items: [
      { href: "/employee/training", icon: <GraduationCap className="h-5 w-5" />, label: "Lớp tại cơ sở" },
    ],
  },
  {
    label: "Tổng quan",
    items: [
      { href: "/employee", icon: <LayoutDashboard className="h-5 w-5" />, label: "Dashboard" },
      { href: "/employee/reports", icon: <BarChart3 className="h-5 w-5" />, label: "Báo cáo" },
    ],
  },
  {
    label: "Đặt sân",
    items: [
      { href: "/employee/bookings", icon: <CalendarCheck className="h-5 w-5" />, label: "Quản lý đặt sân" },
      { href: "/employee/bookings/fixed-schedules", icon: <Repeat className="h-5 w-5" />, label: "Lịch cố định" },
      { href: "/employee/checkin", icon: <QrCode className="h-5 w-5" />, label: "Check-in QR" },
      { href: "/employee/courts", icon: <Building2 className="h-5 w-5" />, label: "Quản lý sân" },
      { href: "/employee/court-services", icon: <Wrench className="h-5 w-5" />, label: "Dịch vụ sân" },
    ],
  },
  {
    label: "Bán hàng",
    items: [
      { href: "/employee/sales", icon: <ShoppingCart className="h-5 w-5" />, label: "Bán hàng" },
      { href: "/employee/approval", icon: <ClipboardCheck className="h-5 w-5" />, label: "Duyệt đơn" },
      { href: "/employee/orders", icon: <ClipboardList className="h-5 w-5" />, label: "Đơn hàng online" },
      { href: "/employee/warranty", icon: <ShieldCheck className="h-5 w-5" />, label: "Bảo hành" },
    ],
  },
  {
    label: "Kho hàng",
    items: [
      { href: "/employee/inventory", icon: <Package className="h-5 w-5" />, label: "Tồn kho" },
      { href: "/employee/document-audit", icon: <FolderSearch className="h-5 w-5" />, label: "Rà soát chứng từ" },
    ],
  },
]

function EmployeeSidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"
  const perms = user?.permissions

  const isGroupAllowed = (label: string): boolean => {
    if (label === "Tổng quan") return isAdmin
    if (isAdmin) return true
    if (!perms) return ["Đặt sân", "Bán hàng", "Kho hàng"].includes(label)
    if (label === "Đặt sân") return perms.bookings
    if (label === "Bán hàng") return perms.sales
    if (label === "Kho hàng") return perms.inventory
    if (label === "Đào tạo") return perms.training
    return false
  }

  const visibleGroups = navGroups
    .filter((group) => isGroupAllowed(group.label))
    .map((group) => ({
      ...group,
      items:
        !isAdmin && group.label === "Kho hàng"
          ? group.items.filter((item) => item.href === "/employee/inventory")
          : group.items,
    }))
    .filter((group) => group.items.length > 0)
  const activeHref = visibleGroups
    .flatMap(group => group.items)
    .map(item => item.href)
    .sort((a, b) => b.length - a.length)
    .find(href => pathname === href || (href !== "/employee" && pathname.startsWith(`${href}/`)))

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileOpen && (
        <div 
          className="fixed inset-0 z-40 modal-backdrop lg:hidden"
          onClick={onMobileClose}
        />
      )}

      <aside className={cn(
        "fixed inset-y-0 left-0 z-50 max-w-[85vw] bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] border-r border-sidebar-border text-sidebar-foreground flex flex-col shadow-2xl shadow-red-950/5 transition-all duration-300",
        collapsed ? "lg:w-16" : "lg:w-64",
        mobileOpen ? "translate-x-0 w-64" : "-translate-x-full max-lg:invisible lg:translate-x-0"
      )}>
      {/* Logo */}
      <div className={cn("flex h-24 items-center border-b border-border", collapsed ? "justify-center px-1" : "gap-3 px-3")}>
        <BrandLogo className={collapsed ? "h-12 w-12" : "h-16 w-16"} />
        {!collapsed && <div className="min-w-0"><BrandWordmark className="h-10 w-auto max-w-full text-primary" /><p className="mt-1.5 text-xs text-muted-foreground">Nhân viên</p></div>}
      </div>

      {/* User chip */}
      {!collapsed && user && (
        <div className="px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 rounded-full bg-accent ring-1 ring-primary/15 flex items-center justify-center text-xs font-bold text-foreground">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{user.fullName}</p>
              <p className="text-xs text-muted-foreground truncate">@{user.username}</p>
            </div>
          </div>
          {user.warehouse && (
            <div className="mt-2 flex items-center gap-1.5 px-2 py-1 rounded bg-accent border border-border text-xs text-primary">
              <Package className="h-3 w-3" />
              <span>{user.warehouse}</span>
            </div>
          )}
        </div>
      )}

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {visibleGroups.map(group => (
          <div key={group.label} className="mb-4">
            {!collapsed && <p className="px-3 mb-2 text-xs font-semibold text-muted-foreground uppercase tracking-wider">{group.label}</p>}
            <div className="flex flex-col gap-0.5">
              {group.items.map(item => {
                const isActive = activeHref === item.href
                return (
                  <Link key={item.href} href={item.href} prefetch={false}
                    onClick={onMobileClose}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm transition-all duration-200",
                      isActive
                        ? "bg-primary text-primary-foreground font-semibold shadow-md shadow-red-950/10 ring-1 ring-primary/10"
                        : "text-sidebar-foreground hover:bg-accent hover:text-primary"
                    )}
                  >
                    {item.icon}
                    {!collapsed && <span>{item.label}</span>}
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
          onClick={() => { logout(); router.push("/") }}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-primary hover:bg-red-500/10 hover:text-primary transition-colors w-full"
        >
          {collapsed ? <LogOut className="h-5 w-5" /> : <><LogOut className="h-5 w-5" /> <span>Đăng xuất</span></>}
        </button>
        <button
          onClick={onToggle}
          className="hidden lg:flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-sidebar-foreground hover:bg-accent hover:text-primary transition-colors w-full"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <><ChevronLeft className="h-5 w-5" /> <span>Thu gọn</span></>}
        </button>
      </div>
    </aside>
    </>
  )
}

function EmployeeTopbar({ collapsed, onMobileMenu }: { collapsed: boolean; onMobileMenu: () => void }) {
  const pathname = usePathname()
  const { user } = useAuth()

  const breadcrumbMap: Record<string, string> = {
    '/employee': 'Dashboard',
    '/employee/training': 'Lớp tại cơ sở',
    '/employee/reports': 'Báo cáo',
    '/employee/bookings': 'Quản lý đặt sân',
    '/employee/bookings/fixed-schedules': 'Lịch cố định',
    '/employee/checkin': 'Check-in QR',
    '/employee/courts': 'Quản lý sân',
    '/employee/court-services': 'Dịch vụ sân',
    '/employee/sales': 'Bán hàng',
    '/employee/approval': 'Duyệt đơn',
    '/employee/orders': 'Đơn hàng online',
    '/employee/warranty': 'Bảo hành',
    '/employee/inventory': 'Tồn kho',
    '/employee/document-audit': 'Rà soát chứng từ',
  }

  return (
    <header className={cn(
      "fixed top-0 right-0 left-0 z-30 h-[calc(4rem+env(safe-area-inset-top))] bg-card border-b flex items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:px-4 transition-all duration-300",
      collapsed ? "lg:left-16" : "lg:left-64"
    )}>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" aria-label="Mở menu" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-accent lg:hidden" onClick={onMobileMenu}>
          <Menu className="h-5 w-5" />
        </button>
        <nav className="min-w-0 break-words text-xs text-muted-foreground sm:text-sm">
          <span>Nhân viên</span>
          <span className="mx-2">/</span>
          <span className="text-foreground font-medium">{breadcrumbMap[pathname] || 'Dashboard'}</span>
        </nav>
      </div>
      <div className="flex items-center gap-2.5">
        <NotificationBell />
        {user && (
          <div className="hidden sm:flex flex-col items-end leading-tight">
            <span className="text-xs font-semibold text-foreground">{user.fullName}</span>
            <span className="text-[11px] text-muted-foreground">@{user.username}</span>
          </div>
        )}
        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold">
          {user?.fullName?.charAt(0)?.toUpperCase() || "N"}
        </div>
      </div>
    </header>
  )
}

export default function EmployeeLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuth()
  const router = useRouter()
  const pathname = usePathname()

  // Điều hướng nhân viên cơ sở vào trang đặt sân / bán hàng / kho và chặn báo cáo
  useEffect(() => {
    if (user?.role === "employee" && user.permissions?.staffType === "manager") {
      router.replace("/admin")
    } else if (
      user?.role === "employee" &&
      (pathname === "/employee" || pathname.startsWith("/employee/reports") || pathname.startsWith("/employee/document-audit"))
    ) {
      if (user.permissions?.bookings !== false) router.replace("/employee/bookings")
      else if (user.permissions?.sales !== false) router.replace("/employee/sales")
      else if (user.permissions?.inventory !== false) router.replace("/employee/inventory")
    }
  }, [user, router, pathname])

  return (
    <RouteGuard requiredRole="employee">
      <InventoryProvider>
        <div className="min-h-screen bg-background">
          <EmployeeSidebar 
            collapsed={collapsed} 
            onToggle={() => setCollapsed(!collapsed)} 
            mobileOpen={mobileOpen}
            onMobileClose={() => setMobileOpen(false)}
          />
          <EmployeeTopbar collapsed={collapsed} onMobileMenu={() => setMobileOpen(true)} />
          <main className={cn(
            "min-h-screen min-w-0 pt-[calc(4rem+env(safe-area-inset-top))] transition-all duration-300",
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
