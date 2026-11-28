import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GoogleMapLink } from "@/components/google-map-link"
import { branchApi } from "@/lib/api"
import CourtList from "./court-list"

export const dynamic = "force-dynamic"

export default async function BranchCourtsPage({ params }: { params: Promise<{ branchId: string }> }) {
  const { branchId } = await params
  const id = Number(branchId)
  if (!Number.isInteger(id) || id < 1 || id > 2147483647 || String(id) !== branchId) notFound()

  const { branch, courts, status } = await branchApi.getWithCourts(id)
  if (status === 404) notFound()

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar />
      <main className="flex-1">
        <header className="border-b bg-card">
          <div className="mx-auto max-w-7xl px-4 py-6">
            <Link href="/courts" className="inline-flex items-center gap-1 text-sm text-primary hover:underline">
              <ChevronLeft className="size-4" aria-hidden /> Tất cả cơ sở
            </Link>
            {branch && (
              <>
                <h1 className="mt-3 font-serif text-2xl font-extrabold lg:text-3xl">
                  {branch.code ? `${branch.code} · ` : ""}{branch.name}
                </h1>
                {branch.address && <p className="mt-1 text-sm text-muted-foreground">{branch.address}</p>}
                <GoogleMapLink href={branch.mapUrl} location={branch.name} />
              </>
            )}
          </div>
        </header>
        <div className="mx-auto max-w-7xl px-4 py-6">
          {!branch ? (
            <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
              Chưa tải được thông tin cơ sở. Vui lòng tải lại trang.
            </p>
          ) : (
            <CourtList courts={courts} />
          )}
        </div>
      </main>
      <Footer />
    </div>
  )
}
