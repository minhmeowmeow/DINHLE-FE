"use client"

import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Star, MapPin, ChevronRight, Award, ArrowRight } from "lucide-react"
import Link from "next/link"
import Image from "next/image"
import { formatVND } from "@/lib/utils"
import { courtApi, productApi, type ApiCourt, type ApiProduct } from "@/lib/api"
import { useState, useEffect, useCallback, useRef } from "react"
import { cn } from "@/lib/utils"
import heroOne from "@/public/ANH1.webp"
import heroTwo from "@/public/ANH2.webp"
import heroThree from "@/public/ANH3.webp"
import heroFour from "@/public/ANH4.webp"
import heroFive from "@/public/ANH5.webp"
import featuredBackdrop from "@/public/ANHBIA1.webp"
import heroOneMobile from "@/assets/home/court-1-mobile.webp"
import heroTwoMobile from "@/assets/home/court-2-mobile.webp"
import heroThreeMobile from "@/assets/home/court-3-mobile.webp"
import heroFourMobile from "@/assets/home/court-4-mobile.webp"
import heroFiveMobile from "@/assets/home/court-5-mobile.webp"
import court8717 from "@/assets/home/court-8717.webp"
import court8717Mobile from "@/assets/home/court-8717-mobile.webp"
import courtGreen from "@/assets/home/court-green.webp"
import courtGreenMobile from "@/assets/home/court-green-mobile.webp"
import courtBlueOverview from "@/assets/home/court-blue-overview.webp"
import courtBlueOverviewMobile from "@/assets/home/court-blue-overview-mobile.webp"
import courtBlueFront from "@/assets/home/court-blue-front.webp"
import courtBlueFrontMobile from "@/assets/home/court-blue-front-mobile.webp"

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
const heroImages = [
  { desktop: court8717, mobile: court8717Mobile },
  { desktop: courtGreen, mobile: courtGreenMobile },
  { desktop: courtBlueOverview, mobile: courtBlueOverviewMobile },
  { desktop: courtBlueFront, mobile: courtBlueFrontMobile },
  { desktop: heroOne, mobile: heroOneMobile },
  { desktop: heroTwo, mobile: heroTwoMobile },
  { desktop: heroThree, mobile: heroThreeMobile },
  { desktop: heroFour, mobile: heroFourMobile },
  { desktop: heroFive, mobile: heroFiveMobile },
]

function HeroSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [inView, setInView] = useState(false)
  const [slides, setSlides] = useState<{ current: number; pending: number | null; previous: number | null }>({
    current: 0, pending: null, previous: null,
  })
  const { current, pending, previous } = slides
  const selectSlide = useCallback((index?: number) => {
    setSlides((state) => {
      const target = index ?? (state.current + 1) % heroImages.length
      if (target === state.previous) {
        return { current: target, pending: null, previous: state.current }
      }
      return { ...state, pending: target === state.current ? null : target }
    })
  }, [])

  useEffect(() => {
    const section = sectionRef.current
    if (!section) return
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.intersectionRatio >= 0.15),
      { threshold: 0.15 },
    )
    observer.observe(section)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    if (!inView || pending !== null) return
    let timer: number | undefined
    const schedule = () => {
      window.clearTimeout(timer)
      if (!document.hidden) {
        timer = window.setTimeout(selectSlide, 4500)
      }
    }
    schedule()
    document.addEventListener("visibilitychange", schedule)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener("visibilitychange", schedule)
    }
  }, [current, inView, pending, selectSlide])

  return (
    <section ref={sectionRef} className="relative w-full min-h-[600px] sm:min-h-[660px] lg:min-h-[760px] bg-brand-surface overflow-hidden">
      <h1 className="sr-only">Trung tâm cầu lông Đĩnh Lê — Sân Cầu Lông Đẳng Cấp Hà Nội</h1>

      {/* Slideshow */}
      {heroImages.map(({ desktop, mobile }, idx) => (idx === current || idx === pending || idx === previous) && (
        <picture
          key={desktop.src}
          className="absolute inset-0 transition-opacity duration-1000 ease-in-out"
          style={{ opacity: idx === current ? 1 : 0 }}
          aria-hidden={idx !== current}
        >
          <source media="(max-width: 639px)" srcSet={mobile.src} />
          <Image
            src={desktop} alt={`Sân ${idx + 1}`} fill unoptimized loading="eager"
            className="object-cover"
            style={{ transform: idx === current ? "scale(1)" : "scale(1.05)", transition: "transform 8000ms" }}
            fetchPriority={idx === 0 ? "high" : "auto"}
            onLoad={() => setSlides((state) => state.pending === idx
              ? { current: idx, pending: null, previous: state.current }
              : state)}
            onError={() => setSlides((state) => state.pending === idx ? { ...state, pending: null } : state)}
          />
        </picture>
      ))}

      {/* Subtle bottom gradient for slide indicators */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />

      {/* Indicators */}
      <div className="absolute bottom-8 left-1/2 z-10 flex -translate-x-1/2 gap-0 min-[380px]:gap-1 sm:gap-2">
        {heroImages.map((_, idx) => (
          <button key={idx} type="button" onClick={() => selectSlide(idx)}
            aria-label={`Xem ảnh sân ${idx + 1}`}
            aria-pressed={idx === current}
            className="flex h-11 w-8 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white min-[380px]:w-9 sm:w-11"
          >
            <span className={cn(
              "h-2 rounded-full transition-all duration-500",
              idx === current ? "w-6 bg-primary sm:w-10" : "w-2 bg-white/60"
            )} />
          </button>
        ))}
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
        <Image src={featuredBackdrop} alt="" fill className="object-cover" />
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
                    {/* Court art */}
                    <div className="relative aspect-[4/3] overflow-hidden bg-gradient-to-br from-brand-surface via-brand-surface to-primary">
                      <div className="absolute inset-0 flex items-center justify-center opacity-20">
                        <div className="w-4/5 h-4/5 border-2 border-white/60 relative">
                          <div className="absolute inset-x-0 top-1/2 h-px bg-white/60" />
                          <div className="absolute inset-y-0 left-1/2 w-px bg-white/30" />
                          <div className="absolute top-1/4 left-0 right-0 h-px bg-white/30" />
                          <div className="absolute bottom-1/4 left-0 right-0 h-px bg-white/30" />
                          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-10 h-10 rounded-full border border-white/40" />
                        </div>
                      </div>
                      <div className="absolute inset-0 flex items-center justify-center">
                        <p className="text-white/80 font-serif font-bold text-2xl text-center px-4 drop-shadow-lg group-hover:scale-110 transition-transform duration-500">
                          {court.name.split(' - ')[0]}
                        </p>
                      </div>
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
    if (visible) void productApi.getAll({ limit: 4 }).then(res => setProducts(res.products))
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
      <main className="flex-1">
        <HeroSection />
        <FeaturedCourts />
        <ShopPreview />
      </main>
      <Footer />
    </div>
  )
}
