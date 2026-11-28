import Link from "next/link"
import { ArrowRight, MapPin } from "lucide-react"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GoogleMapLink } from "@/components/google-map-link"
import { branchApi } from "@/lib/api"

export const dynamic = "force-dynamic"

export default async function CourtsPage() {
  const branches = await branchApi.getAll()

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar branchCount={branches.length} />
      <main className="flex-1">
        <header className="border-b bg-card">
          <div className="mx-auto max-w-7xl px-4 py-6">
            <h1 className="font-serif text-2xl font-extrabold lg:text-3xl">Hệ thống sân cầu lông Đĩnh Lê - Hà Nội</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Mở một cơ sở để xem danh sách sân và lịch đặt.
            </p>
          </div>
        </header>
        <div className="mx-auto max-w-7xl px-4 py-6">
          {branches.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {branches.map((branch) => (
                <li key={branch.id} className="min-w-0 rounded-xl border bg-card">
                  <Link
                    href={`/courts/co-so/${branch.id}`}
                    prefetch={false}
                    className="group flex items-center gap-4 rounded-t-xl p-4 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-sm font-bold text-primary">
                      {branch.code || <MapPin className="size-5" aria-hidden />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h2 className="text-sm font-bold leading-snug sm:text-base">{branch.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{branch.courtCount ?? 0} sân</p>
                      {branch.address && <p className="mt-1 text-sm text-muted-foreground">{branch.address}</p>}
                    </div>
                    <ArrowRight className="size-4 shrink-0 text-primary transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                  {branch.mapUrl && (
                    <div className="border-t px-4">
                      <GoogleMapLink href={branch.mapUrl} location={branch.name} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
              Chưa tải được danh sách cơ sở. Vui lòng tải lại trang.
            </p>
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
