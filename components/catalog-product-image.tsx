"use client"

import Image from "next/image"
import { useState } from "react"
import type { ApiProduct } from "@/lib/api"
import { getCatalogProductImage, isBundledProductImage } from "@/lib/catalog-product-images"
import { cn } from "@/lib/utils"

export function CatalogProductImage({ product, className, sizes }: {
  product: Pick<ApiProduct, "sku" | "name" | "image">
  className?: string
  sizes: string
}) {
  const { src, isIllustration } = getCatalogProductImage(product)
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || src === failedSrc) return null

  return (
    <>
      <Image
        src={src}
        alt={product.name}
        fill
        sizes={sizes}
        unoptimized={!isBundledProductImage(src)}
        className={cn(src.startsWith("/products/") && "bg-white", className)}
        onError={() => setFailedSrc(src)}
      />
      {isIllustration && (
        <span className="pointer-events-none absolute bottom-2 left-2 z-10 rounded border bg-card/95 px-2 py-1 text-xs font-medium text-card-foreground">
          Ảnh minh họa AI
        </span>
      )}
    </>
  )
}
