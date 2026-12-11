import { Suspense } from "react"
import Link from "next/link"
import { ArrowRight, MapPin } from "lucide-react"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { GoogleMapLink } from "@/components/google-map-link"
import { PageHeading } from "@/components/ui/page-heading"
import { branchApi } from "@/lib/api"

export const dynamic = "force-dynamic"

type BranchRequest = ReturnType<typeof branchApi.getAll>

async function BranchCount({ request }: { request: BranchRequest }) {
  const { length } = await request
  return length ? `${length} cơ sở` : "Hệ thống cơ sở"
}

async function BranchList({ request }: { request: BranchRequest }) {
  const branches = await request
  if (branches.length === 0) {
    return (
      <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
        Chưa tải được danh sách cơ sở. Vui lòng tải lại trang.
      </p>
    )
  }

  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {branches.map((branch) => (
        <li key={branch.id} className="flex min-w-0 flex-col rounded-xl border bg-card">
          <Link
            href={`/courts/co-so/${branch.id}`}
            prefetch={false}
            className="group flex min-h-24 flex-1 items-start gap-3 rounded-xl p-4 transition-colors hover:bg-accent/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:gap-4 sm:p-5"
          >
            <span className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md bg-muted px-2 text-xs font-bold text-foreground tabular-nums">
              {branch.code || <MapPin className="size-5" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <h2 className="break-words font-heading text-base font-bold leading-snug">{branch.name}</h2>
              {branch.address && <p className="mt-1 break-words text-sm text-muted-foreground">{branch.address}</p>}
              <p className="mt-2 text-xs font-semibold text-muted-foreground tabular-nums">{branch.courtCount ?? 0} sân</p>
            </div>
            <ArrowRight className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
          </Link>
          {branch.mapUrl && (
            <div className="border-t px-4 sm:px-5">
              <GoogleMapLink href={branch.mapUrl} location={branch.name} />
            </div>
          )}
        </li>
      ))}
    </ul>
  )
}

export default function CourtsPage() {
  const request = branchApi.getAll()
  return (
    <div className="flex min-h-screen flex-col">
      <Navbar branchLabel={
        <Suspense fallback="Hệ thống cơ sở">
          <BranchCount request={request} />
        </Suspense>
      } />
      <main className="flex-1">
        <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:space-y-6 sm:py-8">
          <PageHeading title="Hệ thống sân cầu lông Đĩnh Lê - Hà Nội" description="Chọn cơ sở để xem sân và khung giờ trống." />
          <Suspense fallback={
            <p role="status" className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
              Đang tải danh sách cơ sở…
            </p>
          }>
            <BranchList request={request} />
          </Suspense>
        </div>
      </main>
      <Footer />
    </div>
  )
}
