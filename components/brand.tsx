"use client"

import { useEffect, useRef, useState } from "react"
import Image from "next/image"
import { cn } from "@/lib/utils"

export function BrandLogo({
  className,
  priority = false,
  sizes = "(max-width: 640px) 64px, 96px",
}: {
  className?: string
  priority?: boolean
  sizes?: string
}) {
  return (
    <Image
      src="/brand/dinh-le-logo.png"
      alt="TRUNG TÂM CẦU LÔNG ĐĨNH LÊ"
      width={500}
      height={500}
      priority={priority}
      sizes={sizes}
      className={cn("brand-logo h-16 w-16 shrink-0", className)}
    />
  )
}

const TOP_TEXT = "TRUNG TÂM CẦU LÔNG"
const BOTTOM_TEXT = "ĐĨNH LÊ"
const TOP_WIDTH = 360
const TOP_FONT_SIZE = 27
const BOTTOM_FONT_SIZE = 78

export function BrandWordmark({ className }: { className?: string }) {
  const svgRef = useRef<SVGSVGElement>(null)
  const [bottomMetrics, setBottomMetrics] = useState<{ x: number; textLength: number }>({
    x: -5.4,
    textLength: 369.5,
  })

  useEffect(() => {
    let cancelled = false

    const measure = () => {
      if (cancelled || !svgRef.current || typeof document === "undefined") return
      const canvas = document.createElement("canvas")
      const ctx = canvas.getContext("2d")
      if (!ctx) return

      const fontFamily = getComputedStyle(svgRef.current).fontFamily || "Montserrat, sans-serif"

      ctx.font = `900 ${TOP_FONT_SIZE}px ${fontFamily}`
      const mT = ctx.measureText("T")
      const mG = ctx.measureText("G")
      const topLeft = -mT.actualBoundingBoxLeft
      const topRight = TOP_WIDTH - (mG.width - mG.actualBoundingBoxRight)
      const targetInkWidth = topRight - topLeft

      ctx.font = `900 ${BOTTOM_FONT_SIZE}px ${fontFamily}`
      const mFootLeft = ctx.measureText("D")
      const mBottom = ctx.measureText(BOTTOM_TEXT)
      const bottomLeftInset = -mFootLeft.actualBoundingBoxLeft
      const bottomRightEdge = mBottom.actualBoundingBoxRight
      const bottomInkWidth = bottomRightEdge - bottomLeftInset

      if (bottomInkWidth > 180 && targetInkWidth > 250) {
        const scale = targetInkWidth / bottomInkWidth
        if (scale > 0.75 && scale < 1.35) {
          const nextX = Number((topLeft - bottomLeftInset * scale).toFixed(2))
          const nextLen = Number((mBottom.width * scale).toFixed(2))
          setBottomMetrics((prev) =>
            Math.abs(prev.x - nextX) < 0.05 && Math.abs(prev.textLength - nextLen) < 0.05
              ? prev
              : { x: nextX, textLength: nextLen }
          )
        }
      }
    }

    measure()
    if (document.fonts?.ready) {
      document.fonts.ready.then(measure).catch(() => {})
    }

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <svg
      ref={svgRef}
      viewBox="-8 0 370 112"
      role="img"
      aria-label="Trung tâm cầu lông Đĩnh Lê"
      className={cn(
        "brand-wordmark inline-block h-[2.5em] w-auto max-w-full align-middle select-none overflow-visible",
        className
      )}
    >
      <text
        x={0}
        y={27}
        fontSize={TOP_FONT_SIZE}
        fontWeight={900}
        textLength={TOP_WIDTH}
        lengthAdjust="spacing"
        fill="currentColor"
        fillOpacity={1}
        stroke="currentColor"
        strokeWidth={0.7}
        paintOrder="stroke fill"
      >
        {TOP_TEXT}
      </text>
      <text
        x={bottomMetrics.x}
        y={109}
        fontSize={BOTTOM_FONT_SIZE}
        fontWeight={900}
        textLength={bottomMetrics.textLength}
        lengthAdjust="spacingAndGlyphs"
        fill="currentColor"
      >
        {BOTTOM_TEXT}
      </text>
    </svg>
  )
}
