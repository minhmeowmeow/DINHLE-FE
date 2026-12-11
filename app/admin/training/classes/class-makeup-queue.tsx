"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { CalendarPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { trainingWeekStart, useTrainingSchedulePreview } from "@/components/training/class-schedule-timeline"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { useLiveRefresh } from "@/hooks/use-live-refresh"
import type { ApiCourt } from "@/lib/api"
import { trainingApi, type PendingClassMakeup, type TrainingScheduleRequest } from "@/lib/training-api"
import { calendarDateFromKey, calendarDateKey } from "@/lib/utils"

type MakeupDraft = {
  session: PendingClassMakeup
  date: string
  timeStart: string
  timeEnd: string
  courtId: string
}

const dateLabel = (date: string) => date.split("-").reverse().join("/")
const inputClass = "block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-base tabular-nums"

export function ClassMakeupQueue({ courts, today, revision }: { courts: ApiCourt[]; today: string; revision: number }) {
  const [sessions, setSessions] = useState<PendingClassMakeup[]>([])
  const [loadError, setLoadError] = useState("")
  const [loading, setLoading] = useState(true)
  const [draft, setDraft] = useState<MakeupDraft | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const requestId = useRef(0)
  const queueRef = useRef<HTMLElement>(null)
  const openerRef = useRef<HTMLButtonElement>(null)
  const pager = useTrainingPagination(sessions, 5)

  const load = useCallback(async (signal?: AbortSignal) => {
    const id = ++requestId.current
    const response = await trainingApi.getClassMakeups(signal)
    if (signal?.aborted || id !== requestId.current) return
    setLoading(false)
    if (response.data && response.success) {
      setSessions(response.data)
      setLoadError("")
    } else {
      setLoadError(response.message || "Không tải được danh sách buổi chờ xếp bù.")
    }
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal)
    return () => controller.abort()
  }, [load, revision])
  useLiveRefresh(load, 20000, !saving)

  const request = useMemo<(TrainingScheduleRequest & { courtId: number }) | null>(() => {
    if (!draft || !draft.date || draft.date < today || !draft.courtId || !draft.timeStart ||
      !draft.timeEnd || draft.timeStart >= draft.timeEnd) return null
    return {
      branchId: draft.session.branchId, classId: draft.session.classId,
      makeupForSessionId: draft.session.id, date: draft.date, courtId: Number(draft.courtId),
      timeStart: draft.timeStart, timeEnd: draft.timeEnd, weekdays: [], weekStart: trainingWeekStart(draft.date),
    }
  }, [draft, today])
  const preview = useTrainingSchedulePreview(request)

  function openEditor(session: PendingClassMakeup) {
    const day = calendarDateFromKey(today)
    day.setDate(day.getDate() + 1)
    setDraft({
      session, date: calendarDateKey(day), timeStart: session.timeStart, timeEnd: session.timeEnd,
      courtId: courts.some((court) => court.id === session.courtId && court.branchId === session.branchId) ? String(session.courtId) : "",
    })
    setError("")
    setNotice("")
  }

  function updateDraft(field: "date" | "timeStart" | "timeEnd" | "courtId", value: string) {
    setDraft((current) => current && { ...current, [field]: value })
    setError("")
  }

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft || !request || saving || preview.loading || preview.error || !preview.data || preview.data.conflictCount) return
    setSaving(true)
    setError("")
    const response = await trainingApi.scheduleClassMakeup(draft.session.classId, draft.session.id, {
      date: draft.date, timeStart: draft.timeStart, timeEnd: draft.timeEnd, courtId: request.courtId,
    })
    setSaving(false)
    if (!response.success) {
      setError(response.message || "Không thể lưu lịch học bù.")
      if (response.status === 409) preview.refresh()
      return
    }
    requestId.current += 1
    setSessions((current) => current.filter((session) => session.id !== draft.session.id))
    setNotice(`Đã xếp lịch bù cho ${draft.session.className} ngày ${dateLabel(draft.date)}.`)
    setDraft(null)
    void load()
    window.dispatchEvent(new Event("bh-notifications-refresh"))
  }

  return (
    <>
      <section id="class-makeups" ref={queueRef} tabIndex={-1} aria-labelledby="class-makeup-heading" className="scroll-mt-24 rounded-xl border border-border bg-card p-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="class-makeup-heading" className="flex items-center gap-2 font-bold text-foreground">
            <CalendarPlus className="size-5 shrink-0 text-primary" aria-hidden /> Buổi chờ xếp bù
          </h2>
          {!loading && !loadError && <p role="status" className="text-sm font-semibold tabular-nums text-muted-foreground">
            {sessions.length === 0 ? "Không có buổi nào chờ xếp bù." : `${sessions.length} buổi đang chờ`}
          </p>}
        </div>
        {notice && <p role="status" className="mt-2 text-sm font-medium text-emerald-800">{notice}</p>}
        {loadError ? (
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-red-700">
            <p role="alert">{loadError}</p>
            <Button type="button" variant="outline" size="sm" onClick={() => void load()}>Tải lại</Button>
          </div>
        ) : loading && <p role="status" className="mt-2 text-sm text-muted-foreground">Đang tải buổi chờ xếp bù…</p>}
        {sessions.length > 0 && (
          <ul className="mt-3 divide-y divide-border">
            {pager.paginatedItems.map((session) => (
              <li key={session.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0 wrap-break-word">
                  <p className="font-semibold text-foreground">{session.className}</p>
                  <p className="mt-0.5 text-sm tabular-nums text-muted-foreground">
                    Buổi hủy ngày {dateLabel(session.date)} · {session.timeStart}–{session.timeEnd} · {session.branchName}
                    {session.courtName && ` · ${session.courtName}`}
                  </p>
                </div>
                <Button type="button" variant="outline" aria-haspopup="dialog" onClick={(event) => {
                  openerRef.current = event.currentTarget
                  openEditor(session)
                }}>
                  <CalendarPlus className="size-4" aria-hidden /> Xếp lịch bù
                </Button>
              </li>
            ))}
          </ul>
        )}
        {pager.totalPages > 1 && (
          <TrainingPagination page={pager.page} totalPages={pager.totalPages} totalItems={pager.totalItems}
            pageSize={pager.pageSize} onPageChange={pager.setPage} itemLabel="buổi chờ xếp bù" />
        )}
      </section>

      <Dialog open={Boolean(draft)} onOpenChange={(open) => { if (!open && !saving) setDraft(null) }}>
        {draft && (
          <DialogContent className="sm:max-w-xl" showCloseButton={!saving} onCloseAutoFocus={(event) => {
            event.preventDefault()
            const opener = openerRef.current
            if (opener?.isConnected) opener.focus()
            else queueRef.current?.focus()
          }}>
            <DialogHeader className="pr-10 text-left">
              <DialogTitle className="leading-snug wrap-break-word">Xếp lịch bù · {draft.session.className}</DialogTitle>
              <DialogDescription>Buổi đã hủy ngày {dateLabel(draft.session.date)} · {draft.session.branchName}</DialogDescription>
            </DialogHeader>
            <form onSubmit={save} autoComplete="off" className="space-y-4">
              <fieldset disabled={saving} className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-sm font-medium">Ngày học bù
                  <input type="date" name="date" value={draft.date} min={today} required className={inputClass} onChange={(e) => updateDraft("date", e.target.value)} />
                </label>
                <label className="space-y-1 text-sm font-medium">Sân học bù
                  <select name="courtId" value={draft.courtId} required className={inputClass} onChange={(e) => updateDraft("courtId", e.target.value)}>
                    <option value="">Chọn sân</option>
                    {courts.filter((court) => court.branchId === draft.session.branchId).map((court) => (
                      <option key={court.id} value={court.id}>{court.name}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-sm font-medium">Bắt đầu
                  <input type="time" name="timeStart" value={draft.timeStart} required className={inputClass} onChange={(e) => updateDraft("timeStart", e.target.value)} />
                </label>
                <label className="space-y-1 text-sm font-medium">Kết thúc
                  <input type="time" name="timeEnd" value={draft.timeEnd} required className={inputClass} onChange={(e) => updateDraft("timeEnd", e.target.value)} />
                </label>
              </fieldset>
              {draft.timeStart >= draft.timeEnd && <p className="text-sm text-red-700">Giờ kết thúc phải sau giờ bắt đầu.</p>}
              {preview.loading && <p role="status" className="text-sm text-zinc-600">Đang kiểm tra lịch sân và HLV…</p>}
              {(error || preview.error) && <p role="alert" className="text-sm text-red-700">{error || preview.error}</p>}
              {preview.error && <Button type="button" size="sm" variant="outline" onClick={preview.refresh}>Kiểm tra lại</Button>}
              {Boolean(preview.data?.conflictCount) && (
                <div role="alert" className="space-y-1 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                  <p className="font-semibold">Trùng {preview.data?.conflictCount} khung giờ. Chọn giờ hoặc sân khác.</p>
                  {preview.data?.conflicts.slice(0, 2).map((entry, index) => (
                    <p key={index}>{entry.timeStart}–{entry.timeEnd} · {entry.label}{entry.courtName && ` · ${entry.courtName}`}</p>
                  ))}
                </div>
              )}
              <DialogFooter>
                <Button type="button" variant="outline" disabled={saving} onClick={() => setDraft(null)}>Đóng</Button>
                <Button type="submit" disabled={!request || !preview.data || Boolean(preview.error || preview.data?.conflictCount) || preview.loading || saving}>
                  {saving ? "Đang lưu…" : "Lưu lịch bù"}
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        )}
      </Dialog>
    </>
  )
}
