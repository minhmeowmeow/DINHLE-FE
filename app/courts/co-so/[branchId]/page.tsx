import Link from "next/link"
import { notFound } from "next/navigation"
import { ChevronLeft } from "lucide-react"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GoogleMapLink } from "@/components/google-map-link"
import { PageHeading } from "@/components/ui/page-heading"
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
        <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:space-y-6 sm:py-8">
            <Link href="/courts" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-primary hover:underline">
              <ChevronLeft className="size-4" aria-hidden /> Tất cả cơ sở
            </Link>
            <PageHeading
              title={branch ? `${branch.code ? `${branch.code} · ` : ""}${branch.name}` : "Cơ sở sân cầu lông"}
              description={branch?.address}
              actions={branch?.mapUrl && <GoogleMapLink href={branch.mapUrl} location={branch.name} />}
            />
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
