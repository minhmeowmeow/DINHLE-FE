"use client"

import { useEffect, useRef, useState } from "react"
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { trainingApi, type TrainingScheduleEntry, type TrainingSchedulePreview, type TrainingScheduleRequest } from "@/lib/training-api"
import { calendarDateFromKey, calendarDateKey, cn, getWeekDays } from "@/lib/utils"

type TimelineEntry = Omit<TrainingScheduleEntry, "kind"> & { kind: TrainingScheduleEntry["kind"] | "proposed" }

const styles = {
  training: { label: "Lịch học", className: "border-teal-300 bg-teal-100 text-teal-950" },
  fixed: { label: "Lịch cố định", className: "border-indigo-300 bg-indigo-100 text-indigo-950" },
  booking: { label: "Đặt sân lẻ", className: "border-orange-300 bg-orange-100 text-orange-950" },
  hold: { label: "Giữ chỗ", className: "border-amber-300 bg-amber-50 text-amber-950" },
  proposed: { label: "Giờ đang chọn", className: "border-blue-600 border-dashed bg-blue-50 text-blue-950" },
}

function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number)
  return hour * 60 + minute
}

function dateLabel(date: string) {
  const [year, month, day] = date.split("-")
  return `${day}/${month}/${year}`
}

function entryLabel(entry: TimelineEntry) {
  const resource = entry.resource === "coach" ? " · HLV bận" : entry.resource === "both" ? " · Sân và HLV bận" : ""
  return `${entry.label}${resource}`
}

function laneEntries(entries: TimelineEntry[]) {
  const laneEnds: string[] = []
  return entries.map((entry) => {
    const freeLane = laneEnds.findIndex((end) => end <= entry.timeStart)
    const lane = freeLane === -1 ? laneEnds.length : freeLane
    laneEnds[lane] = entry.timeEnd
    return { entry, lane }
  })
}

export function trainingWeekStart(date: string, offset = 0) {
  const day = calendarDateFromKey(date)
  day.setDate(day.getDate() - (day.getDay() + 6) % 7 + offset * 7)
  return calendarDateKey(day)
}

export function useTrainingSchedulePreview(request: TrainingScheduleRequest | null) {
  const [revision, setRevision] = useState(0)
  const [result, setResult] = useState<{ key: string; data?: TrainingSchedulePreview; error?: string }>()
  const key = request ? `${revision}-${JSON.stringify(request)}` : ""
  const current = result?.key === key ? result : undefined

  useEffect(() => {
    if (!request) return
    const controller = new AbortController()
    const timeout = window.setTimeout(async () => {
      const response = await trainingApi.previewClassSchedule(request, controller.signal)
      if (controller.signal.aborted) return
      const message = response.status === 400 && response.message
      setResult({ key, data: response.data, error: response.success ? undefined : message || "Không tải được thời khóa biểu. Thử lại để kiểm tra giờ trống." })
    }, 250)
    return () => {
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [key, request])

  return { data: current?.data, error: current?.error, loading: Boolean(request && !current), refresh: () => setRevision((value) => value + 1) }
}

export function ClassScheduleTimeline({
  weekStart, currentWeekStart, today, timeStart, timeEnd, weekdays, date, preview, loading, error,
  onWeekChange, onRetry, enforceConflicts,
}: {
  weekStart: string
  currentWeekStart: string
  today: string
  timeStart: string
  timeEnd: string
  weekdays: number[]
  date?: string
  preview?: TrainingSchedulePreview
  loading: boolean
  error?: string
  onWeekChange: (weekStart: string) => void
  onRetry: () => void
  enforceConflicts: boolean
}) {
  const [focusedDate, setFocusedDate] = useState("")
  const trackRef = useRef<HTMLDivElement>(null)
  const hoursRef = useRef<HTMLDivElement>(null)
  const days = getWeekDays(calendarDateFromKey(weekStart)).map((day) => {
    const key = calendarDateKey(day.date)
    const isScheduledDay = date ? key === date : key >= today && weekdays.includes(day.date.getDay())
    const proposed: TimelineEntry[] = isScheduledDay && timeStart && timeEnd && timeStart < timeEnd
      ? [{ date: key, timeStart, timeEnd, label: "Giờ đang chọn", kind: "proposed", resource: "court" }]
      : []
    const entries = [...(preview?.entries.filter((entry) => entry.date === key) ?? []), ...proposed]
      .sort((a, b) => a.timeStart.localeCompare(b.timeStart))
    return { ...day, key, entries, proposed: proposed[0] }
  })
  const focusedDay = days.find((day) => day.key === focusedDate) ?? days.find((day) => day.proposed) ?? days[0]
  const visibleEntries = loading || error ? focusedDay.entries.filter((entry) => entry.kind === "proposed") : focusedDay.entries
  const entries = days.flatMap((day) => day.entries)
  const start = Math.floor(Math.min(6 * 60, ...entries.map((entry) => minutes(entry.timeStart))) / 60) * 60
  const end = Math.ceil(Math.max(22 * 60, ...entries.map((entry) => minutes(entry.timeEnd))) / 60) * 60
  const position = (minute: number) => `${((minute - start) / (end - start)) * 100}%`
  const ticks = Array.from({ length: Math.floor((end - start) / 120) + 1 }, (_, index) => start + index * 120)
  const conflictCount = preview?.conflictCount ?? 0

  useEffect(() => {
    const track = trackRef.current
    const hours = hoursRef.current
    if (!track || !hours || track.clientWidth >= track.scrollWidth || !timeStart || !timeEnd) return
    const ratio = ((minutes(timeStart) + minutes(timeEnd)) / 2 - start) / (end - start)
    const hoursBounds = hours.getBoundingClientRect()
    const hoursStart = hoursBounds.left - track.getBoundingClientRect().left + track.scrollLeft
    track.scrollLeft = hoursStart + ratio * hoursBounds.width - track.clientWidth / 2
  }, [timeStart, timeEnd, start, end, weekStart])

  return (
    <section aria-label="Thời khóa biểu sân tập" className="min-w-0 space-y-3 rounded-xl border border-border bg-zinc-50 p-3 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-zinc-900">Thời khóa biểu sân tập</h3>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon-sm" aria-label="Xem tuần trước" disabled={weekStart <= currentWeekStart} onClick={() => onWeekChange(trainingWeekStart(weekStart, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <span className="text-xs font-semibold tabular-nums">{days[0].label} – {days[6].label}</span>
          <Button type="button" variant="outline" size="icon-sm" aria-label="Xem tuần sau" onClick={() => onWeekChange(trainingWeekStart(weekStart, 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-zinc-700">
        {Object.values(styles).map(({ label, className }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3 rounded-sm border", className)} />
            {label}
          </span>
        ))}
      </div>

      <div ref={trackRef} tabIndex={0} className="overflow-x-auto rounded-lg border border-border bg-white focus-visible:outline-2 focus-visible:outline-ring" role="region" aria-label="Trục giờ theo ngày">
        <div className="min-w-[34rem]">
          <div className="grid grid-cols-[4rem_1fr] items-center bg-zinc-50 pr-4 text-[10px] font-semibold text-zinc-600" aria-hidden>
            <span className="sticky left-0 z-10 bg-zinc-50 py-1 pl-2">Ngày</span>
            <div ref={hoursRef} className="relative mx-3 h-7">
              {ticks.map((tick) => (
                <span key={tick} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 tabular-nums" style={{ left: position(tick) }}>
                  {String(tick / 60).padStart(2, "0")}:00
                </span>
              ))}
            </div>
          </div>
          {days.map((day) => {
            const lanes = laneEntries(day.entries)
            const laneCount = Math.max(1, ...lanes.map(({ lane }) => lane + 1))
            return (
              <div key={day.key} className="grid grid-cols-[4rem_1fr] items-stretch border-t border-zinc-100 pr-4">
                <button type="button" aria-pressed={focusedDay === day} aria-label={`Xem ${day.dayName}, ngày ${dateLabel(day.key)}`}
                  onClick={() => setFocusedDate(day.key)}
                  className={cn("sticky left-0 z-10 flex items-center justify-between gap-1 border-r border-zinc-100 px-1.5 text-[10px] hover:bg-blue-50", focusedDay === day ? "bg-blue-50 font-bold text-blue-900" : "bg-white text-zinc-700")}>
                  <span className="font-semibold">{day.dayName}</span><span className="tabular-nums">{day.label}</span>
                </button>
                <div className="relative mx-3" style={{ height: laneCount * 20 + 8 }} aria-hidden>
                  {ticks.map((tick) => <span key={tick} className="absolute inset-y-0 border-l border-zinc-100" style={{ left: position(tick) }} />)}
                  {lanes.map(({ entry, lane }, index) => {
                    const overlaps = day.proposed && entry.kind !== "proposed" && entry.timeStart < day.proposed.timeEnd && day.proposed.timeStart < entry.timeEnd
                    return (
                      <span key={index} title={`${entry.timeStart}–${entry.timeEnd} · ${entryLabel(entry)}`}
                        className={cn("@container absolute min-w-[2px] overflow-hidden rounded border text-center text-[10px] leading-4 tabular-nums", styles[entry.kind].className, overlaps && "border-red-600 bg-red-50 text-red-950")}
                        style={{ left: position(minutes(entry.timeStart)), right: `${100 - ((minutes(entry.timeEnd) - start) / (end - start)) * 100}%`, top: lane * 20 + 4 }}>
                        <span className="invisible whitespace-nowrap @min-[28px]:visible">
                          {entry.timeStart}<span className="hidden @min-[60px]:inline">–{entry.timeEnd}</span>
                        </span>
                      </span>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <p className="text-[11px] text-zinc-600 sm:hidden">Vuốt ngang để xem các giờ khác.</p>

      <div className="space-y-1.5 text-xs">
        <p className="font-semibold text-zinc-700">{focusedDay.dayName} · {dateLabel(focusedDay.key)}</p>
        <div aria-live="polite" className="space-y-1.5">
          {loading && <p className="text-zinc-600">Đang kiểm tra lịch…</p>}
          {error && (
            <div className="flex flex-wrap items-center gap-2 text-red-800">
              <p>{error}</p>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>Thử lại</Button>
            </div>
          )}
          {visibleEntries.length > 0 && (
            <ul className="flex flex-wrap gap-1.5">
              {visibleEntries.map((entry, index) => (
                <li key={index} className={cn("rounded-md border px-2 py-1", styles[entry.kind].className)}>
                  <span className="font-semibold tabular-nums">{entry.timeStart}–{entry.timeEnd}</span> · {entryLabel(entry)}
                </li>
              ))}
            </ul>
          )}
          {!loading && !error && visibleEntries.length === 0 && (
            <p className="text-zinc-600">{focusedDay.key < today ? "Ngày đã qua." : "Chưa có lịch trong ngày."}</p>
          )}
        </div>
      </div>

      {conflictCount > 0 && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-900">
          <p className="flex items-center gap-1.5 font-bold"><AlertTriangle className="size-4 shrink-0" aria-hidden /> Trùng {conflictCount} khung giờ</p>
          <ul className="mt-1 space-y-1">
            {preview?.conflicts.map((entry, index) => (
              <li key={index}>
                <button type="button" className="text-left underline underline-offset-2" onClick={() => {
                  setFocusedDate(entry.date)
                  onWeekChange(trainingWeekStart(entry.date))
                }}>
                  {dateLabel(entry.date)} · {entry.timeStart}–{entry.timeEnd} · {entryLabel(entry)}
                </button>
              </li>
            ))}
          </ul>
          {conflictCount > (preview?.conflicts.length ?? 0) && <p className="mt-1">Và {conflictCount - (preview?.conflicts.length ?? 0)} khung giờ khác.</p>}
          {enforceConflicts && <p className="mt-2">Đổi giờ, ngày học, sân hoặc HLV phù hợp để lưu lịch.</p>}
        </div>
      )}
    </section>
  )
}
