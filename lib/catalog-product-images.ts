import type { ApiProduct } from "@/lib/api"

type CatalogImage = {
  model: string
  file: string
  oldPhoto: string
  illustration?: boolean
}

const catalogImages: Record<string, CatalogImage> = {
  "VOT-YNX-001": { model: "astrox 88d pro", file: "yonex-astrox-88d-pro", oldPhoto: "1626224583764-f87db24ac4ea" },
  "VOT-YNX-002": { model: "nanoflare 700", file: "yonex-nanoflare-700", oldPhoto: "1599474924187-334a4ae5bd3c" },
  "VOT-LIN-001": { model: "axforce 80", file: "li-ning-axforce-80", oldPhoto: "1613918431703-aa50889e3be7" },
  "VOT-VIC-001": { model: "thruster k 9000", file: "victor-thruster-k-9000", oldPhoto: "1574629810360-7efbbe195018" },
  "CAU-YNX-001": { model: "mavis 350", file: "yonex-mavis-350", oldPhoto: "1521537634581-0dced2fee2ef" },
  "CAU-YNX-002": { model: "as-50", file: "yonex-aerosensa-50", oldPhoto: "1544117519-31a4b719223d" },
  "GIY-VIC-001": { model: "a362 iii", file: "victor-a362-iii", oldPhoto: "1542291026-7eec264c27ff" },
  "GIY-YNX-001": { model: "65z3", file: "yonex-power-cushion-65z3", oldPhoto: "1587280501635-68a0e82cd5ff" },
  "BAG-YNX-001": { model: "ba82226", file: "yonex-ba82226", oldPhoto: "1553062407-98eeb64c6a62" },
  "BAG-LIN-001": { model: "absq316", file: "li-ning-absq316", oldPhoto: "1622560480654-d96214fdc887", illustration: true },
  "DAY-YNX-001": { model: "bg65", file: "yonex-bg65", oldPhoto: "1593341646782-e0b495cff86d" },
  "DAY-YNX-002": { model: "bg80", file: "yonex-bg80", oldPhoto: "1626224538720-649b38e52e62" },
  "QAO-YNX-001": { model: "10559ex", file: "yonex-10559ex", oldPhoto: "1571945153237-4929e783af4a" },
  "QAO-LIN-001": { model: "askr394", file: "li-ning-askr394", oldPhoto: "1539794830467-1f1755804d13", illustration: true },
}

export function isBundledProductImage(src: string) {
  return /^\/products\/[a-z0-9-]+\.webp$/.test(src)
}

export function getCatalogProductImage({ sku, name, image }: Pick<ApiProduct, "sku" | "name" | "image">) {
  const src = image?.trim() || null
  const entry = Object.hasOwn(catalogImages, sku) ? catalogImages[sku] : undefined

  // Chỉ thay ảnh mẫu của danh mục có sẵn. Ảnh riêng của cửa hàng được ưu tiên.
  if (entry && name.toLowerCase().includes(entry.model)) {
    const localImage = `/products/${entry.file}.webp`
    const oldImage = `https://images.unsplash.com/photo-${entry.oldPhoto}`
    if (!src || src === localImage || src.split("?")[0] === oldImage) {
      return { src: localImage, isIllustration: entry.illustration === true }
    }
  }

  return { src, isIllustration: false }
}
