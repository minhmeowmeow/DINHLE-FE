"use client"

import { Button } from "@/components/ui/button"
import { CourtPhoto } from "@/components/court-photo"
import { BrandLogo } from "@/components/brand"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { Slider } from "@/components/ui/slider"
import { Star, MapPin, Grid3X3, List, Filter, Sun, Home, ChevronRight } from "lucide-react"
import Link from "next/link"
import { useState, useMemo, useEffect } from "react"
import { formatVND } from "@/lib/utils"
import type { ApiCourt } from "@/lib/api"
import { cn } from "@/lib/utils"

interface FilterState {
  courtType: string
  indoorFilter: string
  priceRange: [number, number]
  amenities: string[]
  minRating: number
}

const DEFAULT_FILTERS: FilterState = {
  courtType: "all",
  indoorFilter: "all",
  priceRange: [50000, 500000],
  amenities: [],
  minRating: 0,
}

function FilterSidebar({
  onClose,
  filters,
  onFiltersChange,
}: {
  onClose: () => void
  filters: FilterState
  onFiltersChange: (f: FilterState) => void
}) {
  const [localFilters, setLocalFilters] = useState<FilterState>(filters)

  // Sync khi filters bên ngoài thay đổi
  useEffect(() => { setLocalFilters(filters) }, [filters])

  const toggleAmenity = (amenity: string) => {
    setLocalFilters((previous) => ({
      ...previous,
      amenities: previous.amenities.includes(amenity)
        ? previous.amenities.filter((item) => item !== amenity)
        : [...previous.amenities, amenity],
    }))
  }

  const handleApply = () => {
    onFiltersChange(localFilters)
    onClose()
  }

  const handleReset = () => {
    setLocalFilters(DEFAULT_FILTERS)
    onFiltersChange(DEFAULT_FILTERS)
  }

  const fields = (
    <>
        {/* Loại sân */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">Loại sân</h3>
          <RadioGroup
            aria-label="Loại sân"
            value={localFilters.courtType}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, courtType: v }))}
            className="flex flex-col gap-2"
          >
            {[
              { value: "all", label: "Tất cả" },
              { value: "standard", label: "Standard" },
              { value: "premium", label: "Premium" },
              { value: "vip", label: "VIP" },
            ].map(t => (
              <label key={t.value} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-7">
                <RadioGroupItem value={t.value} /> {t.label}
              </label>
            ))}
          </RadioGroup>
        </div>

        {/* Trong nhà / Ngoài trời */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">Vị trí sân</h3>
          <RadioGroup
            aria-label="Vị trí sân"
            value={localFilters.indoorFilter}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, indoorFilter: v }))}
            className="flex flex-col gap-2"
          >
            {[
              { value: "all", label: "Tất cả" },
              { value: "indoor", label: "Trong nhà" },
              { value: "outdoor", label: "Ngoài trời" },
            ].map(t => (
              <label key={t.value} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-7">
                <RadioGroupItem value={t.value} /> {t.label}
              </label>
            ))}
          </RadioGroup>
        </div>

        {/* Giá */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">Giá mỗi giờ</h3>
          <Slider
            aria-label="Khoảng giá mỗi giờ"
            value={localFilters.priceRange}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, priceRange: v as [number, number] }))}
            min={50000}
            max={500000}
            step={10000}
            className="mb-2"
          />
          <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
            <span>{formatVND(localFilters.priceRange[0])}</span>
            <span>{formatVND(localFilters.priceRange[1])}</span>
          </div>
        </div>

        {/* Tiện ích */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">Tiện ích</h3>
          <div className="flex flex-col gap-2">
            {["Điều hòa", "Sàn gỗ", "Wi-Fi", "Phòng thay đồ", "Camera"].map(a => (
              <label key={a} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-7">
                <Checkbox
                  checked={localFilters.amenities.includes(a)}
                  onCheckedChange={() => toggleAmenity(a)}
                />
                {a}
              </label>
            ))}
          </div>
        </div>

        {/* Đánh giá */}
        <div>
          <h3 className="mb-2 text-sm font-semibold">Đánh giá</h3>
          <RadioGroup
            aria-label="Đánh giá"
            value={localFilters.minRating.toString()}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, minRating: parseInt(v) }))}
            className="flex flex-col gap-2"
          >
            <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-7">
              <RadioGroupItem value="0" /> Tất cả
            </label>
            {[4, 3, 2].map(r => (
              <label key={r} className="flex min-h-11 cursor-pointer items-center gap-2 text-sm lg:min-h-7">
                <RadioGroupItem value={r.toString()} />
                <span className="flex items-center gap-0.5">
                  {Array.from({ length: r }).map((_, i) => (
                    <Star key={i} className="size-3 fill-amber-300 text-amber-700" aria-hidden />
                  ))}
                  <span className="sr-only">{r} sao</span>
                  <span className="ml-1">trở lên</span>
                </span>
              </label>
            ))}
          </RadioGroup>
        </div>

        <div className="flex flex-col gap-2">
          <Button onClick={handleApply} className="w-full bg-primary text-primary-foreground hover:bg-primary/90 font-semibold">
            Áp dụng
          </Button>
          <Button onClick={handleReset} variant="outline" className="w-full">
            Xóa bộ lọc
          </Button>
        </div>
    </>
  )

  return (
    <>
      <aside aria-label="Bộ lọc sân" className="hidden w-64 shrink-0 space-y-6 self-start rounded-xl border bg-card p-4 lg:block">
        <h2 className="font-heading text-base font-bold">Bộ lọc</h2>
        {fields}
      </aside>
      <SheetContent side="left" className="w-80 max-w-[90vw] overflow-y-auto overscroll-contain bg-card p-4 pt-5 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <SheetTitle className="mr-11 font-heading text-base font-bold">Bộ lọc sân</SheetTitle>
        <SheetDescription className="sr-only">Chọn tiêu chí để lọc danh sách sân.</SheetDescription>
        <div className="mt-3 space-y-4">{fields}</div>
      </SheetContent>
    </>
  )
}

function CourtCard({ court, list }: { court: ApiCourt; list: boolean }) {
  if (!court.available) {
    return (
      <Card className="px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden>
              <BrandLogo className="h-8 w-8" sizes="32px" />
            </span>
            <h2 className="break-words font-semibold">{court.name}</h2>
          </div>
          <span className="text-xs text-muted-foreground">Chưa mở đặt sân</span>
        </div>
      </Card>
    )
  }

  return (
    <Link href={`/courts/${court.id}`} prefetch={false} className="group block h-full min-w-0 rounded-xl">
      <Card className={cn("h-full gap-0 overflow-hidden py-0 transition-colors group-hover:border-primary", list && "sm:grid sm:grid-cols-[minmax(0,0.65fr)_minmax(0,1fr)]")}>
        <div className={cn("relative aspect-video overflow-hidden bg-muted", list && "sm:aspect-auto sm:min-h-44")}>
          <CourtPhoto court={court} sizes="(min-width: 1024px) 36vw, (min-width: 640px) 50vw, 100vw" />
        </div>
        <CardContent className="flex min-w-0 flex-1 flex-col gap-3 p-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline" className="capitalize">{court.type}</Badge>
            <Badge variant="outline">
              {court.indoor ? <Home className="size-3" aria-hidden /> : <Sun className="size-3" aria-hidden />}
              {court.indoor ? "Trong nhà" : "Ngoài trời"}
            </Badge>
          </div>
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-heading text-base font-bold">{court.name}</h2>
              <p className="mt-1 flex items-start gap-1.5 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span className="min-w-0 break-words">{court.address || court.branch}</span>
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="size-3.5 fill-amber-300 text-amber-700" aria-hidden />
              <span className="font-semibold tabular-nums">{court.rating}<span className="sr-only"> sao</span></span>
            </div>
          </div>
          <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 border-t pt-3">
            <span className="font-heading font-bold text-foreground tabular-nums">
              {formatVND(court.price)}<span className="font-sans text-xs font-normal text-muted-foreground">/giờ</span>
            </span>
            <span className="inline-flex items-center gap-1 text-sm font-semibold text-primary group-hover:underline">
              Xem lịch &amp; đặt sân
              <ChevronRight className="size-4 shrink-0" aria-hidden />
            </span>
          </div>
        </CardContent>
      </Card>
    </Link>
  )
}

const SORT_OPTIONS = [
  { value: "rating", label: "Đánh giá cao" },
  { value: "price-asc", label: "Giá tăng" },
  { value: "price-desc", label: "Giá giảm" },
] as const

export default function CourtList({ courts }: { courts: ApiCourt[] }) {
  const [filterOpen, setFilterOpen] = useState(false)
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid")
  const [sortBy, setSortBy] = useState<(typeof SORT_OPTIONS)[number]["value"]>("rating")
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS)
  const hasPriceFilter = filters.priceRange.some((price, index) => price !== DEFAULT_FILTERS.priceRange[index])

  useEffect(() => {
    if (!filterOpen) return
    const desktop = window.matchMedia("(min-width: 1024px)")
    const closeOnDesktop = (event: MediaQueryListEvent) => {
      if (event.matches) setFilterOpen(false)
    }
    desktop.addEventListener("change", closeOnDesktop)
    return () => desktop.removeEventListener("change", closeOnDesktop)
  }, [filterOpen])

  const filteredCourts = useMemo(() => {
    const result = courts.filter((court) => {
      if (filters.courtType !== "all" && court.type.toLowerCase() !== filters.courtType) return false
      if (filters.indoorFilter === "indoor" && !court.indoor) return false
      if (filters.indoorFilter === "outdoor" && court.indoor) return false
      if (hasPriceFilter && (
        !court.available || court.price < filters.priceRange[0] || court.price > filters.priceRange[1]
      )) return false
      return court.rating >= filters.minRating && filters.amenities.every((amenity) => court.amenities.includes(amenity))
    })

    switch (sortBy) {
      case "price-asc": return result.sort((a, b) => a.price - b.price)
      case "price-desc": return result.sort((a, b) => b.price - a.price)
      default: return result.sort((a, b) => b.rating - a.rating)
    }
  }, [courts, filters, hasPriceFilter, sortBy])

  const activeFilterCount = [
    filters.courtType !== "all",
    filters.indoorFilter !== "all",
    hasPriceFilter,
    filters.amenities.length > 0,
    filters.minRating > 0,
  ].filter(Boolean).length

  if (courts.length === 0) {
    return <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">Cơ sở này chưa có sân.</p>
  }

  return (
    <Sheet open={filterOpen} onOpenChange={setFilterOpen}>
    <div className="flex gap-6">
      <FilterSidebar
        onClose={() => setFilterOpen(false)}
        filters={filters}
        onFiltersChange={setFilters}
      />

      <section aria-label="Danh sách sân" className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <SheetTrigger asChild>
              <Button variant="outline" size="sm" className="h-11 gap-1.5 lg:hidden">
                <Filter className="size-4" aria-hidden /> Bộ lọc
                {activeFilterCount > 0 && <span className="text-primary">({activeFilterCount})</span>}
              </Button>
            </SheetTrigger>
            <span role="status" className="text-sm text-muted-foreground">{filteredCourts.length} sân</span>
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setFilters(DEFAULT_FILTERS)}>Xóa bộ lọc</Button>
            )}
          </div>
          <div role="group" aria-label="Kiểu hiển thị" className="flex overflow-hidden rounded-lg border">
            <button
              type="button"
              aria-label="Dạng lưới"
              aria-pressed={viewMode === "grid"}
              onClick={() => setViewMode("grid")}
              className={cn("grid size-11 place-items-center transition-colors", viewMode === "grid" ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              <Grid3X3 className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Dạng danh sách"
              aria-pressed={viewMode === "list"}
              onClick={() => setViewMode("list")}
              className={cn("grid size-11 place-items-center transition-colors", viewMode === "list" ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div role="group" aria-label="Sắp xếp sân" className="mb-5 flex flex-wrap gap-2">
          {SORT_OPTIONS.map(({ value, label }) => (
            <Button
              key={value}
              type="button"
              size="sm"
              variant={sortBy === value ? "secondary" : "outline"}
              aria-pressed={sortBy === value}
              onClick={() => setSortBy(value)}
            >
              {label}
            </Button>
          ))}
        </div>

        {filteredCourts.length > 0 ? (
          <div className={cn("grid grid-cols-1 gap-4", viewMode === "grid" && "sm:grid-cols-2")}>
            {filteredCourts.map((court) => (
              <CourtCard
                key={court.id}
                court={court}
                list={viewMode === "list"}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-xl border bg-card p-8 text-center">
            <h2 className="font-semibold">Không tìm thấy sân phù hợp</h2>
            <p className="mt-1 text-sm text-muted-foreground">Thử thay đổi bộ lọc để xem thêm sân.</p>
          </div>
        )}
      </section>
    </div>
    </Sheet>
  )
}
