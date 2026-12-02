"use client"

import { Button } from "@/components/ui/button"
import { CourtPhoto } from "@/components/court-photo"
import { BrandLogo } from "@/components/brand"
import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Checkbox } from "@/components/ui/checkbox"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Slider } from "@/components/ui/slider"
import { Star, MapPin, Grid3X3, List, Filter, X, Sun, Home, ChevronRight } from "lucide-react"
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
  open,
  onClose,
  filters,
  onFiltersChange,
}: {
  open: boolean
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

  return (
    <>
      {/* Overlay mobile */}
      {open && (
        <div
          className="fixed inset-0 z-40 modal-backdrop lg:hidden"
          onClick={onClose}
        />
      )}

      <aside className={cn(
        "w-72 max-w-[90vw] shrink-0 space-y-6",
        "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-50 max-lg:bg-card max-lg:p-6 max-lg:shadow-xl max-lg:overflow-y-auto max-lg:transition-transform max-lg:duration-300",
        open ? "max-lg:translate-x-0" : "max-lg:invisible max-lg:-translate-x-full"
      )}>
        <div className="flex items-center justify-between lg:hidden">
          <h3 className="font-serif font-bold text-lg">Bộ lọc</h3>
          <button type="button" aria-label="Đóng bộ lọc" className="inline-flex size-11 items-center justify-center" onClick={onClose}><X className="h-5 w-5" /></button>
        </div>

        {/* Loại sân */}
        <div>
          <h4 className="font-semibold text-sm mb-3">Loại sân</h4>
          <RadioGroup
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
              <label key={t.value} className="flex items-center gap-2 text-sm cursor-pointer">
                <RadioGroupItem value={t.value} /> {t.label}
              </label>
            ))}
          </RadioGroup>
        </div>

        {/* Trong nhà / Ngoài trời */}
        <div>
          <h4 className="font-semibold text-sm mb-3">Trong nhà / Ngoài trời</h4>
          <RadioGroup
            value={localFilters.indoorFilter}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, indoorFilter: v }))}
            className="flex flex-col gap-2"
          >
            {[
              { value: "all", label: "Tất cả" },
              { value: "indoor", label: "Trong nhà" },
              { value: "outdoor", label: "Ngoài trời" },
            ].map(t => (
              <label key={t.value} className="flex items-center gap-2 text-sm cursor-pointer">
                <RadioGroupItem value={t.value} /> {t.label}
              </label>
            ))}
          </RadioGroup>
        </div>

        {/* Giá */}
        <div>
          <h4 className="font-semibold text-sm mb-3">Giá (VND/h)</h4>
          <Slider
            value={localFilters.priceRange}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, priceRange: v as [number, number] }))}
            min={50000}
            max={500000}
            step={10000}
            className="mb-2"
          />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{formatVND(localFilters.priceRange[0])}</span>
            <span>{formatVND(localFilters.priceRange[1])}</span>
          </div>
        </div>

        {/* Tiện ích */}
        <div>
          <h4 className="font-semibold text-sm mb-3">Tiện ích</h4>
          <div className="flex flex-col gap-2">
            {["Điều hòa", "Sàn gỗ", "Wi-Fi", "Phòng thay đồ", "Camera"].map(a => (
              <label key={a} className="flex items-center gap-2 text-sm cursor-pointer">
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
          <h4 className="font-semibold text-sm mb-3">Đánh giá</h4>
          <RadioGroup
            value={localFilters.minRating.toString()}
            onValueChange={(v) => setLocalFilters(prev => ({ ...prev, minRating: parseInt(v) }))}
            className="flex flex-col gap-2"
          >
            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <RadioGroupItem value="0" /> Tất cả
            </label>
            {[4, 3, 2].map(r => (
              <label key={r} className="flex items-center gap-2 text-sm cursor-pointer">
                <RadioGroupItem value={r.toString()} />
                <span className="flex items-center gap-0.5">
                  {Array.from({ length: r }).map((_, i) => (
                    <Star key={i} className="h-3 w-3 fill-red-400 text-red-400" />
                  ))}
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
      </aside>
    </>
  )
}

function CourtCard({ court, sizes }: { court: ApiCourt; sizes: string }) {
  if (!court.available) {
    return (
      <Card className="px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-3">
            <span aria-hidden>
              <BrandLogo className="h-8 w-8" sizes="32px" />
            </span>
            <h3 className="font-semibold">{court.name}</h3>
          </div>
          <span className="text-xs text-muted-foreground">Chưa mở đặt sân</span>
        </div>
      </Card>
    )
  }

  return (
    <Link href={`/courts/${court.id}`} prefetch={false} className="block min-w-0">
      <Card className="group gap-0 overflow-hidden py-0 hover:-translate-y-1.5 transition-all duration-300 hover:shadow-xl cursor-pointer">
        <div className="relative aspect-video overflow-hidden bg-gradient-to-br from-brand-surface via-brand-surface to-primary">
          <CourtPhoto court={court} sizes={sizes} />
          {/* Hover overlay */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors duration-300 flex items-center justify-center">
            <span className="flex items-center gap-2 text-white font-semibold opacity-0 group-hover:opacity-100 transition-all duration-300 translate-y-2 group-hover:translate-y-0 bg-primary/80 px-4 py-2 rounded-full text-sm">
              Xem lịch <ChevronRight className="h-4 w-4" />
            </span>
          </div>
          {/* Badges */}
          <div className="absolute top-3 left-3 flex gap-1.5">
            <span className="inline-flex items-center rounded-md bg-card/90 backdrop-blur-sm px-2 py-1 text-xs font-medium capitalize">
              {court.type}
            </span>
            <span className={cn(
              "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium backdrop-blur-sm",
              court.indoor
                ? "bg-red-100/90 text-red-700 dark:bg-red-900/60 dark:text-red-300"
                : "bg-red-100/90 text-red-700 dark:bg-red-900/60 dark:text-red-300"
            )}>
              {court.indoor ? <Home className="h-3 w-3" /> : <Sun className="h-3 w-3" />}
              {court.indoor ? "Trong nhà" : "Ngoài trời"}
            </span>
          </div>
        </div>
        <CardContent className="p-4">
          <div className="flex items-start justify-between">
            <div className="min-w-0 flex-1 pr-2">
              <h3 className="font-serif font-bold text-foreground truncate">{court.name}</h3>
              <p className="mt-1 flex items-start gap-1 text-sm text-muted-foreground">
                <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span className="min-w-0 break-words">{court.address || court.branch}</span>
              </p>
            </div>
            <div className="flex items-center gap-1 text-sm shrink-0">
              <Star className="h-3.5 w-3.5 fill-red-400 text-red-400" />
              <span className="font-semibold">{court.rating}</span>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between">
            <span className="font-serif font-bold text-primary">
              {formatVND(court.price)}<span className="text-xs text-muted-foreground font-normal">/h</span>
            </span>
          </div>
          <div className="mt-3">
            <span className="inline-flex min-h-11 items-center w-full justify-center rounded-lg bg-primary/5 border border-primary/20 text-primary text-sm font-semibold py-1.5 group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-200">
              Xem lịch &amp; đặt sân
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
    <div className="flex gap-6">
      <FilterSidebar
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        filters={filters}
        onFiltersChange={setFilters}
      />

      <section aria-label="Danh sách sân" className="min-w-0 flex-1">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" className="h-11 gap-1.5 lg:hidden" onClick={() => setFilterOpen(true)}>
              <Filter className="h-4 w-4" /> Bộ lọc
              {activeFilterCount > 0 && <span className="text-primary">({activeFilterCount})</span>}
            </Button>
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
                sizes={viewMode === "grid" ? "(min-width: 1024px) 37vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 75vw, 100vw"}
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
  )
}
