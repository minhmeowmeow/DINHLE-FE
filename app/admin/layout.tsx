"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useEffect, useState } from "react"
import { NotificationBell } from "@/components/shared"
import { AccountAvatar } from "@/components/account-avatar"
import { Button } from "@/components/ui/button"
import {
  LayoutDashboard, CalendarCheck, Package, FileText, BarChart3,
  ChevronLeft, ChevronRight, Menu, Truck, Settings, LogOut, User, FlaskConical,
  Building2, ClipboardList, Users, QrCode, FolderSearch, PackagePlus, Repeat,
  GraduationCap, UserCheck, CalendarPlus, Receipt, Award, Phone
} from "lucide-react"
import { cn } from "@/lib/utils"
import { RouteGuard } from "@/components/route-guard"
import { useAuth } from "@/lib/auth-context"
import { InventoryProvider } from '@/lib/inventory-context'

const navGroups = [
  {
    label: "Tổng quan",
    items: [
      { href: "/admin", icon: <LayoutDashboard className="h-5 w-5" />, label: "Dashboard" },
    ],
  },
  {
    label: "Đặt sân",
    items: [
      { href: "/admin/bookings", icon: <CalendarCheck className="h-5 w-5" />, label: "Đặt sân" },
      { href: "/admin/bookings/fixed-schedules", icon: <Repeat className="h-5 w-5" />, label: "Lịch cố định" },
      { href: "/admin/checkin", icon: <QrCode className="h-5 w-5" />, label: "QR Check-in" },
    ],
  },
  {
    label: "Đào tạo & Điểm danh",
    items: [
      { href: "/admin/training/classes", icon: <UserCheck className="h-5 w-5" />, label: "Lớp học & Xếp lịch" },
      { href: "/admin/training/trial-lessons", icon: <CalendarPlus className="h-5 w-5" />, label: "Lịch học thử" },
      { href: "/admin/training/leave-requests", icon: <FileText className="h-5 w-5" />, label: "Phiếu xin nghỉ phép" },
      { href: "/admin/training/students", icon: <GraduationCap className="h-5 w-5" />, label: "Học viên" },
      { href: "/admin/training/coaches", icon: <Award className="h-5 w-5" />, label: "Huấn luyện viên" },
      { href: "/admin/training/billing", icon: <Receipt className="h-5 w-5" />, label: "Tính & Chốt học phí" },
      { href: "/admin/training/consultations", icon: <Phone className="h-5 w-5" />, label: "Tư vấn tuyển sinh" },
    ],
  },
  {
    label: "Quản lý",
    items: [
      { href: "/admin/courts", icon: <Building2 className="h-5 w-5" />, label: "Quản lý sân" },
      { href: "/admin/accounts", icon: <Users className="h-5 w-5" />, label: "Tài khoản" },
      { href: "/admin/inventory", icon: <Package className="h-5 w-5" />, label: "Tồn kho" },
      { href: "/admin/products/import", icon: <PackagePlus className="h-5 w-5" />, label: "Import SP" },
      { href: "/admin/purchase-orders", icon: <Truck className="h-5 w-5" />, label: "Gửi Nhập Kho" },
      { href: "/admin/orders", icon: <ClipboardList className="h-5 w-5" />, label: "Quản lý đơn" },
    ],
  },
  {
    label: "Báo cáo",
    items: [
      { href: "/admin/reports", icon: <BarChart3 className="h-5 w-5" />, label: "Báo cáo" },
      { href: "/admin/document-audit", icon: <FolderSearch className="h-5 w-5" />, label: "Rà soát chứng từ" },
    ],
  },
  {
    label: "Công cụ",
    items: [
      { href: "/admin/api-test", icon: <FlaskConical className="h-5 w-5" />, label: "Test API" },
    ],
  },
]

function AdminSidebar({ collapsed, onToggle, mobileOpen, onMobileClose }: { collapsed: boolean; onToggle: () => void; mobileOpen: boolean; onMobileClose: () => void }) {
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"
  const perms = user?.permissions

  const canSeeAdminItem = (href: string): boolean => {
    // Chỉ duy nhất Admin mới thấy phần Báo cáo & Rà soát chứng từ
    if (href === "/admin/reports" || href === "/admin/document-audit" || href === "/admin/accounts") return isAdmin
    if (isAdmin || !perms) return true
    if (href === "/admin") return perms.canView !== false
    if (href.startsWith("/admin/bookings") || href === "/admin/checkin") return perms.bookings
    if (href.startsWith("/admin/training")) return perms.training
    if (href === "/admin/courts") return perms.courts
    if (href === "/admin/inventory" || href === "/admin/purchase-orders") return perms.inventory
    if (href === "/admin/products/import" || href === "/admin/orders") return perms.sales
    if (href === "/admin/api-test") return false
    return true
  }

  const visibleNavGroups = navGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => canSeeAdminItem(i.href)) }))
    .filter((g) => g.items.length > 0)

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
        collapsed ? "lg:w-16" : "lg:w-72",
        mobileOpen ? "translate-x-0 w-72" : "-translate-x-full max-lg:invisible lg:translate-x-0"
      )}>
      {/* Logo */}
      <div className={cn("flex h-24 items-center border-b border-border", collapsed ? "justify-center px-1" : "gap-3 px-3")}>
        <BrandLogo className={collapsed ? "h-12 w-12" : "h-16 w-16"} />
        {!collapsed && <BrandWordmark className="h-11 w-auto min-w-0 max-w-full text-primary" />}
      </div>

      {/* User chip */}
      {!collapsed && user && (
        <div className="px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 shrink-0 rounded-full bg-accent ring-1 ring-primary/15 flex items-center justify-center text-sm font-bold text-foreground">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="break-words text-base font-bold text-foreground">{user.fullName}</p>
              <p className="break-words text-xs text-muted-foreground">
                @{user.username} · {user.role === "admin" ? "Admin" : "Nhân viên quản lý"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Nav Groups */}
      <nav className="flex-1 overflow-y-auto px-2 py-4">
        {(() => {
          const activeHref = visibleNavGroups
            .flatMap(g => g.items.map(i => i.href))
            .sort((a, b) => b.length - a.length)
            .find(href => pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)))
          return visibleNavGroups.map(group => (
          <div key={group.label} className="mb-4">
            {!collapsed && <p className="px-3 mb-2 text-sm font-extrabold text-sidebar-foreground uppercase tracking-wide">{group.label}</p>}
            <div className="flex flex-col gap-0.5">
              {group.items.map(item => {
                const isActive = activeHref === item.href
                return (
                  <Link key={item.href} href={item.href} prefetch={false}
                    onClick={onMobileClose}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      "flex min-h-11 items-center gap-3 px-3 py-2.5 rounded-lg text-base font-bold leading-snug transition-all duration-200 [&>svg]:shrink-0",
                      isActive
                        ? "bg-primary text-primary-foreground shadow-md shadow-red-950/10 ring-1 ring-primary/10"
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
          ))
        })()}
      </nav>

      {/* Collapse Toggle + Logout */}
      <div className="px-2 pb-4 flex flex-col gap-1">
        <button
          onClick={() => { logout(); router.push("/") }}
          aria-label="Đăng xuất"
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-bold text-primary hover:bg-red-500/10 hover:text-primary transition-colors w-full"
        >
          {collapsed ? <LogOut className="h-5 w-5" /> : <><LogOut className="h-5 w-5" /> <span>Đăng xuất</span></>}
        </button>
        <button
          onClick={onToggle}
          aria-label={collapsed ? "Mở rộng menu" : "Thu gọn menu"}
          className="hidden lg:flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-bold text-sidebar-foreground hover:bg-accent hover:text-primary transition-colors w-full"
        >
          {collapsed ? <ChevronRight className="h-5 w-5" /> : <><ChevronLeft className="h-5 w-5" /> <span>Thu gọn</span></>}
        </button>
      </div>
    </aside>
    </>
  )
}

function AdminTopbar({ collapsed, onMobileMenu }: { collapsed: boolean; onMobileMenu: () => void }) {
  const pathname = usePathname()
  const { user } = useAuth()

  const breadcrumbMap: Record<string, string> = {
    '/admin': 'Dashboard',
    '/admin/bookings': 'Đặt sân',
    '/admin/bookings/fixed-schedules': 'Lịch cố định',
    '/admin/checkin': 'QR Check-in',
    '/admin/training/packages': 'Gói học & Giá',
    '/admin/training/consultations': 'Tư vấn tuyển sinh',
    '/admin/training/students': 'Quản lý Học viên',
    '/admin/training/coaches': 'Huấn luyện viên',
    '/admin/training/classes': 'Phân lớp & Điểm danh',
    '/admin/training/trial-lessons': 'Lịch học thử',
    '/admin/training/leave-requests': 'Phiếu xin nghỉ phép',
    '/admin/training/billing': 'Chốt học phí tháng',
    '/admin/courts': 'Quản lý sân',
    '/admin/accounts': 'Tài khoản',
    '/admin/inventory': 'Tồn kho',
    '/admin/products/import': 'Import Sản phẩm',
    '/admin/purchase-orders': 'Gửi Nhập Kho',
    '/admin/orders': 'Quản lý đơn',
    '/admin/reports': 'Báo cáo',
    '/admin/document-audit': 'Rà soát chứng từ',
    '/admin/api-test': 'Test API',
  }

  return (
    <header className={cn(
      "fixed top-0 right-0 left-0 z-30 h-[calc(4rem+env(safe-area-inset-top))] bg-card border-b flex items-center justify-between gap-2 px-3 pt-[env(safe-area-inset-top)] sm:px-4 transition-all duration-300",
      collapsed ? "lg:left-16" : "lg:left-72"
    )}>
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        <button type="button" aria-label="Mở menu" className="grid size-11 shrink-0 place-items-center rounded-xl hover:bg-accent lg:hidden" onClick={onMobileMenu}>
          <Menu className="h-5 w-5" />
        </button>
        {user && (
          <div className="flex min-w-0 items-center gap-2 pr-2 sm:border-r">
            <AccountAvatar />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-xs font-semibold">{user.fullName}</p>
              <p className="hidden truncate text-[11px] text-muted-foreground sm:block">@{user.username}</p>
            </div>
          </div>
        )}
        <nav className="hidden min-w-0 break-words text-xs text-muted-foreground sm:block sm:text-sm">
          <span>Admin</span>
          <span className="mx-2">/</span>
          <span className="text-foreground font-medium">{breadcrumbMap[pathname] || 'Dashboard'}</span>
        </nav>
      </div>
      <div className="flex items-center gap-2.5">
        <NotificationBell />
      </div>
    </header>
  )
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuth()
  const pathname = usePathname()
  const router = useRouter()

  const adminOnlyPage = /^\/admin\/(accounts|reports|document-audit)(\/|$)/.test(pathname)
  const blocked = Boolean(user && user.role !== "admin" && adminOnlyPage)
  useEffect(() => {
    if (blocked) router.replace("/admin")
  }, [blocked, router])

  return (
    <RouteGuard requiredRole="admin">
      <InventoryProvider>  {/* ← bọc toàn bộ bên trong */}
        <div className="min-h-screen bg-background">
          <AdminSidebar 
            collapsed={collapsed} 
            onToggle={() => setCollapsed(!collapsed)} 
            mobileOpen={mobileOpen}
            onMobileClose={() => setMobileOpen(false)}
          />
          <AdminTopbar collapsed={collapsed} onMobileMenu={() => setMobileOpen(true)} />
          <main className={cn(
            "min-h-screen min-w-0 pt-[calc(4rem+env(safe-area-inset-top))] transition-all duration-300",
            collapsed ? "ml-0 lg:ml-16" : "ml-0 lg:ml-72"
          )}>
            <div className="min-w-0 p-3 sm:p-6">
              {!blocked && children}
            </div>
          </main>
        </div>
      </InventoryProvider>
    </RouteGuard>
  )
}
