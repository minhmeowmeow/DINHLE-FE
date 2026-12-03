"use client"

import { useState } from "react"
import { BrandLogo } from "@/components/brand"
import type { ApiCourt } from "@/lib/api"
import blueCourt from "@/assets/courts/blue.webp"
import blueCourtSmall from "@/assets/courts/blue-480.webp"
import blueCourtMedium from "@/assets/courts/blue-800.webp"
import greenCourt from "@/assets/courts/green.webp"
import greenCourtSmall from "@/assets/courts/green-480.webp"
import greenCourtMedium from "@/assets/courts/green-800.webp"
import outdoorCourt from "@/assets/courts/outdoor.webp"
import outdoorCourtSmall from "@/assets/courts/outdoor-480.webp"
import outdoorCourtMedium from "@/assets/courts/outdoor-800.webp"
import woodCourt from "@/assets/courts/wood.webp"
import woodCourtSmall from "@/assets/courts/wood-480.webp"
import woodCourtMedium from "@/assets/courts/wood-800.webp"

const indoorIllustrations = [
  [greenCourtSmall, greenCourtMedium, greenCourt],
  [blueCourtSmall, blueCourtMedium, blueCourt],
  [woodCourtSmall, woodCourtMedium, woodCourt],
] as const
const outdoorIllustration = [outdoorCourtSmall, outdoorCourtMedium, outdoorCourt] as const

// Stock photos assigned by the original development seed.
const seedPhotos = new Set([
  "https://images.unsplash.com/photo-1626224583764-f87db24ac4ea",
  "https://images.unsplash.com/photo-1599474924187-334a4ae5bd3c",
  "https://images.unsplash.com/photo-1613918431703-aa50889e3be7",
  "https://images.unsplash.com/photo-1574629810360-7efbbe195018",
  "https://images.unsplash.com/photo-1544117519-31a4b719223d",
  "https://images.unsplash.com/photo-1521537634581-0dced2fee2ef",
  "https://images.unsplash.com/photo-1587280501635-68a0e82cd5ff",
])

export function CourtPhoto({
  court,
  eager = false,
  sizes,
}: {
  court: Pick<ApiCourt, "id" | "name" | "image" | "indoor">
  eager?: boolean
  sizes: string
}) {
  const [failedSource, setFailedSource] = useState<string>()
  const source = court.image.trim()
  const validSource = /^https?:\/\/[^/]/i.test(source) || /^\/(?!\/)/.test(source)
  const isIllustration = !validSource || source === failedSource || seedPhotos.has(source.split(/[?#]/, 1)[0])
  const illustrations = court.indoor
    ? (indoorIllustrations[(court.id - 1) % indoorIllustrations.length] ?? indoorIllustrations[0])
    : outdoorIllustration
  const alt = isIllustration
    ? (court.indoor ? "Sân cầu lông trong nhà" : "Sân cầu lông ngoài trời")
    : court.name

  return (
    <>
      <img
        src={isIllustration ? illustrations[2].src : source}
        srcSet={isIllustration ? illustrations.map(image => `${image.src} ${image.width}w`).join(", ") : undefined}
        sizes={isIllustration ? sizes : undefined}
        alt={alt}
        decoding="async"
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className="absolute inset-0 h-full w-full object-cover"
        onError={isIllustration ? undefined : () => setFailedSource(source)}
      />
      {isIllustration && (
        <span className="pointer-events-none absolute bottom-3 left-3 z-10 rounded-md bg-black/75 px-2 py-1 text-xs font-medium text-white">
          Ảnh minh họa AI
        </span>
      )}
      <div aria-hidden className="pointer-events-none absolute right-3 bottom-3 z-10">
        <BrandLogo className="h-10 w-10" sizes="40px" />
      </div>
    </>
  )
}
