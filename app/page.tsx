"use client"

import { Navbar } from "@/components/navbar"
import { CatalogProductImage } from "@/components/catalog-product-image"
import { CourtPhoto } from "@/components/court-photo"
import { Footer } from "@/components/footer"
import { Star, MapPin, ChevronRight, Award, ArrowRight } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { formatVND } from "@/lib/utils"
import { courtApi, productApi, type ApiCourt, type ApiProduct } from "@/lib/api"
import { useState, useEffect, useRef } from "react"
import { cn } from "@/lib/utils"
import featuredBackdrop from "@/public/ANHBIA1.webp"
import court8717 from "@/assets/home/court-8717.webp"
import court8717Mobile from "@/assets/home/court-8717-mobile.webp"
import court8717DesktopAvif from "@/assets/home/court-8717-desktop.avif"
import court8717TabletAvif from "@/assets/home/court-8717-tablet.avif"
import court8717MobileAvif from "@/assets/home/court-8717-mobile.avif"

// ─── Scroll reveal hook ───────────────────────────────────────────────────────
function useReveal(threshold = 0.15) {
  const ref  = useRef<HTMLDivElement>(null)
  const [visible, setVisible] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const obs = new IntersectionObserver(
      ([entry]) => { if (entry.isIntersecting) { setVisible(true); obs.disconnect() } },
      { threshold }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [threshold])
  return { ref, visible }
}

// ─── Hero ─────────────────────────────────────────────────────────────────────
function HeroSection() {
  return (
    <section className="relative min-h-[clamp(22rem,64svh,32rem)] w-full overflow-hidden bg-brand-surface sm:min-h-[660px] lg:min-h-[760px]">
      <h1 className="sr-only">Trung tâm cầu lông Đĩnh Lê — Sân Cầu Lông Đẳng Cấp Hà Nội</h1>

      <picture className="absolute inset-0">
        <source media="(max-width: 639px)" type="image/avif" srcSet={court8717MobileAvif.src} />
        <source media="(max-width: 639px)" srcSet={court8717Mobile.src} />
        <source
          type="image/avif"
          srcSet={`${court8717TabletAvif.src} ${court8717TabletAvif.width}w, ${court8717DesktopAvif.src} ${court8717DesktopAvif.width}w`}
          sizes="100vw"
        />
        <Image
          src={court8717}
          alt="Sân cầu lông trong nhà tại Trung tâm Đĩnh Lê"
          fill
          unoptimized
          loading="eager"
          fetchPriority="high"
          className="object-cover"
        />
      </picture>

      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent sm:from-black/45" />

      <div className="absolute inset-x-0 bottom-16 z-10 mx-auto grid max-w-sm grid-cols-2 gap-2 px-4 sm:hidden">
        <Link href="/courts" prefetch={false} className="flex min-h-11 items-center justify-center gap-1 rounded-xl bg-primary px-2 py-2 text-sm font-bold text-white">
          Đặt sân <ArrowRight className="size-4" aria-hidden />
        </Link>
        <Link href="/training" prefetch={false} className="flex min-h-11 items-center justify-center rounded-xl bg-white px-2 py-2 text-sm font-bold text-primary">
          Đăng ký học
        </Link>
      </div>
    </section>
  )
}

// ─── Featured Courts ──────────────────────────────────────────────────────────
function FeaturedCourts() {
  const [courts, setCourts] = useState<ApiCourt[]>([])
  const { ref, visible } = useReveal(0.1)

  useEffect(() => {
    if (visible) void courtApi.getAll().then(data => setCourts(data.slice(0, 3)))
  }, [visible])

  return (
    <section className="relative py-20 overflow-hidden" ref={ref}>
      <div className="absolute inset-0 z-0">
        <Image src={featuredBackdrop} alt="" fill unoptimized className="object-cover" />
        <div className="absolute inset-0 bg-background/95 backdrop-blur-[2px]" />
      </div>
      <div className="relative z-10 mx-auto max-w-[1440px] px-5 sm:px-8">
        <div
          className="flex flex-col items-start justify-between gap-5 mb-10 sm:flex-row sm:items-end transition-all duration-600"
          style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(20px)" }}
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 mb-2">
              <Star className="h-3 w-3 text-primary fill-primary" />
              <span className="text-sm font-bold text-primary uppercase tracking-widest">Được yêu thích nhất</span>
            </div>
            <h2 className="font-serif text-3xl lg:text-4xl font-extrabold text-foreground">Sân nổi bật</h2>
          </div>
          <Link href="/courts" prefetch={false}>
            <button className="inline-flex items-center min-h-12 gap-2 rounded-xl border border-primary/20 bg-primary/5 px-5 py-3 text-base font-bold text-primary hover:bg-primary/10 transition-all duration-200">
              Xem tất cả <ChevronRight className="h-4 w-4" />
            </button>
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 xl:grid-cols-3">
          {courts.length === 0
            ? [0,1,2].map(i => (
                <div key={i} className="h-[440px] rounded-3xl bg-gray-200 animate-pulse" />
              ))
            : courts.map((court, i) => (
              <Link key={court.id} href={`/courts/${court.id}`} prefetch={false}>
                <div
                  className="transition-all duration-500"
                  style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(30px)", transitionDelay: `${i * 120}ms` }}
                >
                  <div className="group h-full overflow-hidden rounded-3xl border border-gray-100 bg-white shadow-sm hover:-translate-y-2 hover:shadow-xl transition-all duration-300 cursor-pointer">
                    <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-surface via-brand-surface to-primary">
                      <CourtPhoto court={court} sizes="(min-width: 1440px) 438px, (min-width: 1280px) 33vw, (min-width: 768px) 50vw, 100vw" />
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors duration-300 flex items-center justify-center">
                        <span className="inline-flex items-center gap-1.5 text-white text-base font-bold opacity-0 group-hover:opacity-100 transition-all duration-300 bg-primary/90 px-4 py-2 rounded-full">
                          Xem lịch &amp; đặt <ArrowRight className="h-3.5 w-3.5" />
                        </span>
                      </div>
                      <div className="absolute top-3 left-3">
                        <span className="inline-flex items-center rounded-lg bg-white/90 px-2.5 py-1 text-sm font-semibold text-gray-700 backdrop-blur-sm capitalize shadow-sm">
                          {court.type}
                        </span>
                      </div>
                      {court.available && (
                        <div className="absolute top-3 right-3">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-red-700/90 px-2.5 py-1 text-sm font-semibold text-white backdrop-blur-sm">
                            <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                            Còn trống
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="p-6">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="font-serif text-xl font-bold leading-snug text-foreground line-clamp-2">{court.name}</h3>
                          <p className="text-base text-gray-600 flex items-center gap-1 mt-0.5">
                            <MapPin className="h-4 w-4 shrink-0" />{court.branch}
                          </p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Star className="h-5 w-5 fill-red-400 text-red-400" />
                          <span className="text-base font-bold text-gray-700">{court.rating}</span>
                        </div>
                      </div>
                      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                        <span className="font-serif text-2xl font-extrabold text-primary">
                          {formatVND(court.price)}<span className="text-sm text-gray-600 font-normal">/h</span>
                        </span>
                        <span className="inline-flex items-center rounded-lg bg-primary/5 border border-primary/20 min-h-12 px-5 py-3 text-base font-bold text-primary group-hover:bg-primary group-hover:text-white transition-colors duration-200">
                          Đặt ngay
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
        </div>
      </div>
    </section>
  )
}

// ─── Shop Preview ─────────────────────────────────────────────────────────────
function ShopPreview() {
  const [products, setProducts] = useState<ApiProduct[]>([])
  const { ref, visible } = useReveal(0.1)

  useEffect(() => {
    if (visible) void productApi.getAll({ limit: 4, view: "card" }).then(res => setProducts(res.products))
  }, [visible])

  return (
    <section className="relative py-20 overflow-hidden bg-background" ref={ref}>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <div
          className="flex flex-col items-start justify-between gap-5 mb-10 sm:flex-row sm:items-end transition-all duration-500"
          style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(20px)" }}
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 border border-primary/20 px-3 py-1 mb-2">
              <Award className="h-3 w-3 text-primary" />
              <span className="text-sm font-bold text-primary uppercase tracking-widest">Thương hiệu uy tín</span>
            </div>
            <h2 className="font-serif text-3xl lg:text-4xl font-extrabold text-foreground">Phụ kiện thể thao</h2>
          </div>
          <Link href="/shop" prefetch={false}>
            <button className="inline-flex items-center min-h-12 gap-2 rounded-xl border border-primary/20 bg-primary/5 px-5 py-3 text-base font-bold text-primary hover:bg-primary/10 transition-all duration-200">
              Vào cửa hàng <ChevronRight className="h-4 w-4" />
            </button>
          </Link>
        </div>

        <div className="flex gap-6 overflow-x-auto pb-6 -mx-5 px-5 sm:-mx-8 sm:px-8 snap-x snap-mandatory scrollbar-hide">
          {(products.length === 0 ? Array(4).fill(null) : products).map((p, i) => (
            <div
              key={p?.id ?? i}
              className="snap-start shrink-0 transition-all duration-500"
              style={{ opacity: visible ? 1 : 0, transform: visible ? "translateY(0)" : "translateY(30px)", transitionDelay: `${i * 100}ms` }}
            >
              {p === null ? (
                <div className="w-72 h-[440px] rounded-3xl sm:w-80 bg-gray-100 animate-pulse" />
              ) : (
                <Link href="/shop" prefetch={false}>
                  <div className="group w-72 overflow-hidden rounded-3xl sm:w-80 border border-gray-100 bg-white shadow-sm hover:-translate-y-2 hover:shadow-xl transition-all duration-300 cursor-pointer">
                    <div className="aspect-square bg-gradient-to-br from-muted to-gray-100 flex items-center justify-center relative overflow-hidden">
                      <span className="text-6xl text-gray-200 font-serif font-bold group-hover:scale-125 transition-transform duration-500 select-none">
                        {p.brand[0]}
                      </span>
                      <CatalogProductImage
                        product={p}
                        sizes="(max-width: 640px) 288px, 320px"
                        className="object-contain p-5 transition-transform duration-500 group-hover:scale-105"
                      />
                      {p.badges[0] && (
                        <span className={cn(
                          "absolute top-2.5 left-2.5 text-sm font-bold px-2.5 py-1 rounded-full",
                          p.badges[0] === 'Bán chạy' ? 'bg-primary text-white' :
                          p.badges[0] === 'Mới'       ? 'bg-primary text-white' :
                                                        'bg-red-500 text-white'
                        )}>
                          {p.badges[0]}
                        </span>
                      )}
                    </div>
                    <div className="p-6">
                      <p className="text-sm text-gray-600 font-semibold">{p.brand}</p>
                      <h3 className="min-h-14 text-xl font-bold text-foreground line-clamp-2 mt-2 leading-snug">{p.name}</h3>
                      <div className="flex items-center gap-1 mt-1.5">
                        <Star className="h-4 w-4 fill-red-400 text-red-400" />
                        <span className="text-sm text-gray-600">{p.rating}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span className="font-serif text-2xl font-extrabold text-primary">{formatVND(p.price)}</span>
                        {p.originalPrice && (
                          <span className="text-sm text-gray-500 line-through">{formatVND(p.originalPrice)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                </Link>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main id="main-content" className="flex-1">
        <HeroSection />
        <FeaturedCourts />
        <ShopPreview />
      </main>
      <Footer />
    </div>
  )
}
