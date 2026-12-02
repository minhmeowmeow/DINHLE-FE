"use client"

import { useEffect, useState } from "react"
import { useLiveRefresh } from "@/hooks/use-live-refresh"
import { branchApi, courtApi, type ApiBranch, type ApiCourt } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { formatClassHours, trainingApi, trainingCategoryLabel, type TrainingClassItem } from "@/lib/training-api"

export default function EmployeeTrainingPage() {
  const { user } = useAuth()
  const branchId = user?.branchId
  const [branch, setBranch] = useState<ApiBranch>()
  const [courts, setCourts] = useState<ApiCourt[]>([])
  const [classes, setClasses] = useState<TrainingClassItem[]>([])
  const [courtId, setCourtId] = useState("")
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!branchId) return
    let active = true
    void Promise.all([
      branchApi.getAll(),
      courtApi.getAll({ branchId, includeUnavailable: true }),
      trainingApi.getClasses({ branchId }),
    ]).then(([branches, courts, classes]) => {
      if (!active) return
      setBranch(branches.find((branch) => branch.id === branchId))
      setCourts(courts)
      setClasses(classes)
      setLoading(false)
    })
    return () => { active = false }
  }, [branchId])
  useLiveRefresh(async () => {
    if (branchId) setClasses(await trainingApi.getClasses({ branchId }))
  }, 15000, Boolean(branchId) && !loading)

  if (!branchId) return <p>Tài khoản chưa được gán cơ sở.</p>
  if (loading) return <p>Đang tải lớp tại cơ sở…</p>

  const visibleClasses = classes.filter((cls) => !courtId || cls.courtId === Number(courtId))

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Lớp tại cơ sở</h1>
          {branch && <p className="mt-1 text-sm text-muted-foreground">{branch.code} · {branch.name} · {courts.length} sân</p>}
        </div>
        <select
          aria-label="Lọc theo sân"
          value={courtId}
          onChange={(event) => setCourtId(event.target.value)}
          className="rounded-xl border bg-card px-3 py-2 text-sm"
        >
          <option value="">Tất cả sân</option>
          {courts.map((court) => <option key={court.id} value={court.id}>{court.name}</option>)}
        </select>
      </header>
      {visibleClasses.length ? (
        <div className="grid gap-4 md:grid-cols-2">
          {visibleClasses.map((cls) => (
            <article key={cls.id} className="space-y-2 rounded-xl border bg-card p-4">
              <div className="text-sm font-semibold text-primary">
                {trainingCategoryLabel(cls.classType, cls.audience, cls.groupType, cls.isGaChien)}
              </div>
              <h2 className="text-lg font-bold">{cls.name}</h2>
              <p className="text-sm">
                {(cls.courts && cls.courts.length > 0
                  ? cls.courts.map((c) => c.name).join(", ")
                  : cls.court?.name) || "Chưa gán sân"}{" "}
                · {formatClassHours(cls)}
              </p>
              <p className="text-sm text-muted-foreground">
                {(cls.coaches && cls.coaches.length > 0
                  ? cls.coaches.map((c) => c.fullName).join(", ")
                  : cls.coach?.fullName) || "Chưa gán HLV"}{" "}
                · {cls.enrolledCount} học viên
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="rounded-xl border bg-card p-5 text-sm text-muted-foreground">
          {courtId ? "Chưa có lớp tại sân này." : "Chưa có lớp tại cơ sở này."}
        </p>
      )}
    </div>
  )
}
