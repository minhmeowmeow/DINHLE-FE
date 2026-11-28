import { ExternalLink } from "lucide-react"

export function GoogleMapLink({ href, location }: { href?: string | null; location: string }) {
  if (!href) return null

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Mở ${location} trên Google Maps`}
      className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary hover:underline"
    >
      Mở Google Maps <ExternalLink className="size-3.5" aria-hidden />
    </a>
  )
}
