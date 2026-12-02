"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import Link from "next/link"
import { useState, useEffect, useId, useRef } from "react"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Menu, X, ShoppingCart, User, Phone, MapPin, LogOut, Shield, LogIn, ChevronDown } from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { useCart } from "@/lib/cart-context"

// ═══════════════════════════════════════════════════════════════
// NAV LINKS CONFIG với Dropdown Support
// ═══════════════════════════════════════════════════════════════

const navLinks = [
  { href: "/", label: "Trang chủ" },
  { 
    label: "Đặt sân",
    submenu: [
      { href: "/courts", label: "Đặt sân đơn lẻ", description: "Đặt sân theo giờ, linh hoạt" },
      { 
        href: "/booking/fixed-schedule", 
        label: "Đặt lịch cố định", 
        badge: "Mới",
        description: "Gói tuần/tháng, giảm đến 10%"
      }
    ]
  },
  { href: "/shop", label: "Cửa hàng" },
  { href: "/training", label: "Đăng ký học" },
  { href: "/my-bookings", label: "Lịch đặt/Đơn hàng" },
  { href: "/community", label: "Cộng đồng" },
]

export function Navbar({ branchCount }: { branchCount?: number } = {}) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const mobileMenuId = useId()
  const mobileMenuTrigger = useRef<HTMLButtonElement>(null)
  const [scrolled, setScrolled] = useState(false)
  const [bookingMenuOpen, setBookingMenuOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const pathname = usePathname()
  const router = useRouter()
  const { user, logout } = useAuth()
  const { totalItems } = useCart()
  const branchLabel = branchCount ? `${branchCount} cơ sở` : "Hệ thống cơ sở"

  useEffect(() => {
    const handleScroll = () => {
      setScrolled(window.scrollY > 20)
      // Đóng dropdown khi scroll
      if (bookingMenuOpen && !mobileOpen) {
        setBookingMenuOpen(false)
      }
    }
    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [bookingMenuOpen, mobileOpen])

  useEffect(() => {
    if (!mobileOpen) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return
      setMobileOpen(false)
      setBookingMenuOpen(false)
      mobileMenuTrigger.current?.focus()
    }
    window.addEventListener("keydown", handleEscape)
    return () => window.removeEventListener("keydown", handleEscape)
  }, [mobileOpen])

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setBookingMenuOpen(false)
      }
    }

    if (bookingMenuOpen && !mobileOpen) {
      document.addEventListener("mousedown", handleClickOutside)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [bookingMenuOpen, mobileOpen])

  // Check if current path is in booking submenu
  const isBookingMenuActive = pathname.startsWith('/courts') || pathname.startsWith('/booking/fixed-schedule')

  return (
    <>
      {/* Top Bar */}
      <div className="hidden lg:block bg-brand-surface text-white/80 text-base">
        <div className="mx-auto max-w-7xl flex items-center justify-between px-6 py-2.5">
          <div className="flex items-center gap-6">
            <span className="flex items-center gap-1.5 transition-colors hover:text-white">
              <Phone className="h-3 w-3" />
              Hotline: <strong className="text-white">1900 1234</strong>
            </span>
            <span className="flex items-center gap-1.5">
              <MapPin className="h-3 w-3" />
              {branchLabel}
            </span>
          </div>
          <div className="flex items-center gap-4">
            <span>Giờ mở cửa: <strong className="text-white">06:00 – 22:00</strong></span>
          </div>
        </div>
      </div>

      {/* Main Navbar */}
      <header
        className={cn(
          "sticky top-0 z-40 overflow-visible pt-[env(safe-area-inset-top)] transition-colors duration-300",
          scrolled
            ? "bg-white/95 backdrop-blur-md shadow-sm shadow-red-950/5"
            : "bg-white border-b border-border"
        )}
      >
        <div aria-hidden="true" className="brand-nav-particles absolute inset-0 pointer-events-none" />

        <div className="relative z-10 h-16 px-3 sm:h-24 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-full gap-2 sm:gap-5">
            {/* Logo - Bên trái */}
            <Link prefetch={false} href="/" className="group flex min-w-0 items-center gap-2 sm:gap-3.5 sm:shrink-0">
              <BrandLogo className="h-10 w-10 min-[375px]:h-12 min-[375px]:w-12 sm:h-[72px] sm:w-[72px]" priority />
              <BrandWordmark className="h-9 min-w-0 w-auto min-[375px]:h-10 sm:h-[62px] text-foreground" />
            </Link>

            {/* Desktop Nav - Giữa */}
            <nav className="hidden 2xl:flex items-center gap-1 flex-1 justify-center">
            {navLinks.map(link => {
              if (link.submenu) {
                // Dropdown menu item
                return (
                  <div
                    key={link.label}
                    className="relative"
                    ref={dropdownRef}
                  >
                    <button
                      onClick={() => setBookingMenuOpen(!bookingMenuOpen)}
                      className={cn(
                        "relative flex items-center gap-1.5 min-h-12 px-3 py-3 text-base font-semibold rounded-lg transition-all duration-200 whitespace-nowrap group",
                        isBookingMenuActive
                          ? "text-primary bg-primary/10"
                          : "text-muted-foreground hover:text-primary hover:bg-accent"
                      )}
                    >
                      <span>{link.label}</span>
                      <ChevronDown className={cn(
                        "h-3.5 w-3.5 transition-transform duration-300",
                        bookingMenuOpen && "rotate-180"
                      )} />
                      {isBookingMenuActive && (
                        <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary rounded-full" />
                      )}
                    </button>

                    {/* Dropdown Content */}
                    <div 
                      className={cn(
                        "absolute top-full left-0 mt-2 w-80 bg-popover rounded-xl shadow-xl border border-border overflow-hidden transition-all duration-300 origin-top z-50",
                        bookingMenuOpen 
                          ? "opacity-100 scale-100 translate-y-0" 
                          : "opacity-0 scale-95 -translate-y-2 pointer-events-none"
                      )}
                    >
                      <div className="p-2">
                        {link.submenu.map((item) => {
                          const isActive = pathname === item.href
                          return (
                            <Link
                              prefetch={false}
                              key={item.href}
                              href={item.href}
                              onClick={() => setBookingMenuOpen(false)}
                              className={cn(
                                "flex items-start gap-3 p-3 rounded-lg transition-all duration-200 group/item relative",
                                isActive
                                  ? "bg-primary/10 text-primary"
                                  : "hover:bg-accent text-muted-foreground hover:text-primary"
                              )}
                            >
                              <div className="flex-1">
                                <div className="flex items-center gap-2">
                                  <span className="font-semibold text-base">{item.label}</span>
                                  {item.badge && (
                                    <span className="px-1.5 py-0.5 bg-primary text-primary-foreground text-xs font-bold rounded-full animate-pulse">
                                      {item.badge}
                                    </span>
                                  )}
                                </div>
                                <p className="text-sm text-muted-foreground mt-0.5">{item.description}</p>
                              </div>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                )
              } else {
                // Regular menu item
                const isActive = pathname === link.href
                return (
                  <Link
                    prefetch={false}
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "relative flex items-center gap-1.5 min-h-12 px-3 py-3 text-base font-semibold rounded-lg transition-all duration-200 whitespace-nowrap",
                      isActive
                        ? "text-primary bg-primary/10"
                        : "text-muted-foreground hover:text-primary hover:bg-accent"
                    )}
                  >
                    <span>{link.label}</span>
                    {isActive && (
                      <span className="absolute bottom-0 left-1/2 -translate-x-1/2 w-5 h-0.5 bg-primary rounded-full" />
                    )}
                  </Link>
                )
              }
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden 2xl:flex items-center justify-end gap-2 shrink-0">
            {/* Cart */}
            <Link prefetch={false} href="/shop">
              <Button variant="ghost" size="icon" className="h-12 w-12 rounded-lg text-muted-foreground hover:text-primary hover:bg-accent relative transition-all duration-200">
                <ShoppingCart className="h-5 w-5" />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 w-4 flex items-center justify-center rounded-full bg-primary text-xs text-primary-foreground font-bold">
                    {totalItems > 9 ? '9+' : totalItems}
                  </span>
                )}
              </Button>
            </Link>

            {user ? (
              user.role === "guest" ? (
                /* Guest user - show register/login options */
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 px-2 py-1 rounded-md bg-accent border border-primary/20">
                    <div className="h-6 w-6 rounded-full bg-primary/10 text-primary flex items-center justify-center text-sm font-bold">
                      K
                    </div>
                    <span className="text-sm text-primary font-medium">Khách</span>
                  </div>
                  <Link prefetch={false} href="/login" onClick={() => logout()}>
                    <Button className="h-12 px-4 text-base font-bold rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover shadow-md shadow-red-950/10 transition-all duration-200 hover:-translate-y-0.5">
                      <LogIn className="h-4 w-4 mr-1.5" />
                      Đăng nhập
                    </Button>
                  </Link>
                  <Link prefetch={false} href="/register" onClick={() => logout()}>
                    <Button variant="outline" className="h-12 px-4 border-border text-foreground bg-transparent hover:bg-accent hover:text-primary text-base font-semibold rounded-lg transition-all duration-200">
                      Đăng ký
                    </Button>
                  </Link>
                </div>
              ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    className="h-12 rounded-lg text-muted-foreground hover:text-primary hover:bg-accent gap-1.5 px-2 transition-all duration-200"
                  >
                    <div className="h-7 w-7 rounded-full bg-primary/20 text-primary flex items-center justify-center text-sm font-bold">
                      {user.fullName.charAt(0).toUpperCase()}
                    </div>
                    <span className="text-base font-semibold max-w-[100px] truncate">{user.fullName}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 bg-popover text-foreground border-border">
                  <div className="px-3 py-2">
                    <p className="text-base font-semibold">{user.fullName}</p>
                    <p className="text-sm text-muted-foreground">@{user.username}</p>
                  </div>
                  <DropdownMenuSeparator className="bg-accent" />
                  <DropdownMenuItem asChild className="hover:bg-accent focus:bg-accent cursor-pointer">
                    <Link prefetch={false} href="/my-bookings" className="cursor-pointer w-full flex items-center">
                      <User className="h-4 w-4 mr-2" /> Lịch đặt của tôi
                    </Link>
                  </DropdownMenuItem>
                  {user.role === "admin" && (
                    <DropdownMenuItem asChild className="hover:bg-accent focus:bg-accent cursor-pointer">
                      <Link prefetch={false} href="/admin" className="cursor-pointer w-full flex items-center">
                        <Shield className="h-4 w-4 mr-2" /> Quản trị
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {user.role === "employee" && (
                    <DropdownMenuItem asChild className="hover:bg-accent focus:bg-accent cursor-pointer">
                      <Link prefetch={false} href="/employee" className="cursor-pointer w-full flex items-center">
                        <Shield className="h-4 w-4 mr-2" /> Nhân viên
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {user.role === "coach" && (
                    <DropdownMenuItem asChild className="hover:bg-accent focus:bg-accent cursor-pointer">
                      <Link prefetch={false} href="/coach" className="cursor-pointer w-full flex items-center">
                        <Shield className="h-4 w-4 mr-2" /> Lớp dạy &amp; Điểm danh
                      </Link>
                    </DropdownMenuItem>
                  )}
                  {user.role === "student" && (
                    <DropdownMenuItem asChild className="hover:bg-accent focus:bg-accent cursor-pointer">
                      <Link prefetch={false} href="/student" className="cursor-pointer w-full flex items-center">
                        <Shield className="h-4 w-4 mr-2" /> Điểm danh &amp; Học phí
                      </Link>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuSeparator className="bg-accent" />
                  <DropdownMenuItem
                    onClick={() => { logout(); router.push("/") }}
                    className="text-primary hover:bg-red-500/10 focus:text-primary focus:bg-red-500/10 cursor-pointer"
                  >
                    <LogOut className="h-4 w-4 mr-2" /> Đăng xuất
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              )
            ) : (
              <div className="flex items-center gap-2">
                <Link prefetch={false} href="/login">
                  <Button
                    className="h-12 rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover gap-2 px-4 text-base font-bold shadow-md shadow-red-950/10 transition-all duration-200 hover:-translate-y-0.5"
                  >
                    <LogIn className="h-4 w-4" />
                    <span>Đăng nhập</span>
                  </Button>
                </Link>
                <Link prefetch={false} href="/register">
                  <Button variant="outline" className="h-12 rounded-lg border-border text-foreground bg-transparent hover:bg-accent hover:text-primary px-4 text-base font-semibold transition-all duration-200">
                    Đăng ký
                  </Button>
                </Link>
              </div>
            )}
          </div>

          {(!user || user.role === "guest") && (
            <Button asChild className="ml-auto h-11 min-w-11 shrink-0 rounded-xl bg-primary px-2.5 text-base font-bold text-primary-foreground shadow-md shadow-red-950/10 hover:bg-primary-hover sm:h-12 sm:px-3 2xl:hidden">
              <Link
                prefetch={false}
                href="/login"
                aria-label="Đăng nhập"
                onClick={() => {
                  if (user?.role === "guest") logout()
                }}
              >
                <LogIn className="h-5 w-5" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </Link>
            </Button>
          )}

          {/* Mobile Menu Toggle */}
          <button
            ref={mobileMenuTrigger}
            type="button"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileOpen}
            aria-controls={mobileMenuId}
            className="2xl:hidden flex shrink-0 items-center justify-center h-11 w-11 rounded-xl text-muted-foreground hover:bg-accent transition-all duration-200 active:scale-95 sm:h-12 sm:w-12"
            onClick={() => {
              setMobileOpen(!mobileOpen)
              setBookingMenuOpen(false)
            }}
          >
            {mobileOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          id={mobileMenuId}
          inert={!mobileOpen}
          className={cn(
            "absolute inset-x-0 top-full max-h-[calc(100dvh-4rem-env(safe-area-inset-top))] overflow-y-auto overscroll-contain border-t border-border bg-white pb-[env(safe-area-inset-bottom)] shadow-lg sm:max-h-[calc(100dvh-6rem-env(safe-area-inset-top))] 2xl:hidden",
            !mobileOpen && "hidden",
          )}
        >
          <div className="px-4 pb-5 pt-3">
            <nav className="flex flex-col gap-1">
              {navLinks.map(link => {
                if (link.submenu) {
                  // Mobile dropdown
                  const anySubmenuActive = link.submenu.some(item => pathname === item.href)
                  return (
                    <div key={link.label} className="space-y-1">
                      <button
                        type="button"
                        aria-expanded={bookingMenuOpen}
                        onClick={() => setBookingMenuOpen(!bookingMenuOpen)}
                        className={cn(
                          "w-full flex items-center justify-between gap-3 px-4 py-3 text-base font-semibold rounded-xl transition-all duration-200",
                          anySubmenuActive
                            ? "text-primary bg-primary/10"
                            : "text-muted-foreground hover:text-primary hover:bg-accent"
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <span>{link.label}</span>
                        </div>
                        <ChevronDown className={cn(
                          "h-4 w-4 transition-transform duration-300",
                          bookingMenuOpen && "rotate-180"
                        )} />
                      </button>
                      <div hidden={!bookingMenuOpen}>
                        <div className="pl-4 space-y-1">
                          {link.submenu.map(item => {
                            const isActive = pathname === item.href
                            return (
                              <Link
                                prefetch={false}
                                key={item.href}
                                href={item.href}
                                onClick={() => setMobileOpen(false)}
                                className={cn(
                                  "flex items-start gap-2 px-4 py-2.5 text-base font-medium rounded-lg transition-all duration-200",
                                  isActive
                                    ? "text-primary bg-primary/10"
                                    : "text-muted-foreground hover:text-primary hover:bg-accent"
                                )}
                              >
                                <div className="flex-1">
                                  <div className="flex items-center gap-1.5">
                                    <span>{item.label}</span>
                                    {item.badge && (
                                      <span className="px-1.5 py-0.5 bg-primary text-primary-foreground text-xs font-bold rounded-full">
                                        {item.badge}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </Link>
                            )
                          })}
                        </div>
                      </div>
                    </div>
                  )
                } else {
                  const isActive = pathname === link.href
                  return (
                    <Link
                      prefetch={false}
                      key={link.href}
                      href={link.href}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        "flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl transition-all duration-200",
                        isActive
                          ? "text-primary bg-primary/10"
                          : "text-muted-foreground hover:text-primary hover:bg-accent"
                      )}
                    >
                      <span>{link.label}</span>
                    </Link>
                  )
                }
              })}
              {totalItems > 0 && (
                <Link
                  href="/shop/checkout"
                  prefetch={false}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-11 items-center gap-3 rounded-xl px-4 py-3 font-semibold text-muted-foreground hover:bg-accent hover:text-primary"
                >
                  <ShoppingCart className="size-4" /> Giỏ hàng ({totalItems})
                </Link>
              )}
            </nav>
            
            {/* Mobile Auth */}
            <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border">
              {user && user.role === "guest" ? (
                /* Mobile Guest */
                <div className="space-y-3">
                  <div className="flex items-center gap-3 px-4 py-2">
                    <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-base font-bold">
                      K
                    </div>
                    <div>
                      <p className="text-base font-semibold text-primary">Khách vãng lai</p>
                      <p className="text-sm text-muted-foreground">Đăng nhập để có thêm ưu đãi</p>
                    </div>
                  </div>
                  <div className="flex gap-2 px-4">
                    <Link prefetch={false} href="/login" className="flex-1" onClick={() => { logout(); setMobileOpen(false) }}>
                      <Button className="w-full h-11 rounded-xl font-bold bg-primary text-primary-foreground hover:bg-primary-hover transition-all duration-200">
                        Đăng nhập
                      </Button>
                    </Link>
                    <Link prefetch={false} href="/register" className="flex-1" onClick={() => { logout(); setMobileOpen(false) }}>
                      <Button variant="outline" className="w-full h-11 rounded-xl font-semibold border-border text-foreground bg-transparent hover:bg-accent hover:text-primary transition-all duration-200">
                        Đăng ký
                      </Button>
                    </Link>
                  </div>
                </div>
              ) : user ? (
                <>
                  <div className="flex items-center gap-3 px-4 py-2">
                    <div className="h-8 w-8 rounded-full bg-primary/20 text-primary flex items-center justify-center text-base font-bold">
                      {user.fullName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="break-words text-base font-semibold text-foreground">{user.fullName}</p>
                      <p className="break-words text-sm text-muted-foreground">@{user.username}</p>
                    </div>
                  </div>
                  {user.role === "admin" && (
                    <Link
                      prefetch={false}
                      href="/admin"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl text-muted-foreground hover:text-primary hover:bg-accent transition-all duration-200"
                    >
                      <Shield className="h-4 w-4" /> Quản trị
                    </Link>
                  )}
                  {user.role === "employee" && (
                    <Link
                      prefetch={false}
                      href="/employee"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl text-muted-foreground hover:text-primary hover:bg-accent transition-all duration-200"
                    >
                      <Shield className="h-4 w-4" /> Nhân viên
                    </Link>
                  )}
                  {user.role === "coach" && (
                    <Link
                      prefetch={false}
                      href="/coach"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl text-muted-foreground hover:text-primary hover:bg-accent transition-all duration-200"
                    >
                      <Shield className="h-4 w-4" /> Lớp dạy &amp; Điểm danh
                    </Link>
                  )}
                  {user.role === "student" && (
                    <Link
                      prefetch={false}
                      href="/student"
                      onClick={() => setMobileOpen(false)}
                      className="flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl text-muted-foreground hover:text-primary hover:bg-accent transition-all duration-200"
                    >
                      <Shield className="h-4 w-4" /> Điểm danh &amp; Học phí
                    </Link>
                  )}
                  <button
                    onClick={() => { logout(); setMobileOpen(false); router.push("/") }}
                    className="flex items-center gap-3 px-4 py-3 text-base font-semibold rounded-xl text-primary hover:bg-red-500/10 transition-all duration-200 w-full text-left"
                  >
                    <LogOut className="h-4 w-4" /> Đăng xuất
                  </button>
                </>
              ) : (
                <div className="flex gap-2 px-4">
                  <Link prefetch={false} href="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full h-11 rounded-xl bg-primary text-primary-foreground hover:bg-primary-hover font-bold transition-all duration-200">
                      Đăng nhập
                    </Button>
                  </Link>
                  <Link prefetch={false} href="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                    <Button variant="outline" className="w-full h-11 border-border text-foreground bg-transparent hover:bg-accent hover:text-primary rounded-xl font-semibold transition-all duration-200">
                      Đăng ký
                    </Button>
                  </Link>
                </div>
              )}
            </div>
            {/* Mobile top info */}
            <div className="flex flex-col gap-2 mt-4 pt-4 border-t border-border text-sm text-muted-foreground">
              <span className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5" /> Hotline: <strong className="text-foreground">1900 1234</strong>
              </span>
              <span className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5" /> {branchLabel}
              </span>
            </div>
          </div>
        </div>
      </header>
    </>
  )
}
