"use client"

import { useEffect, useRef, useState, type ReactNode } from "react"
import { AlertTriangle, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { trainingApi, type TrainingScheduleEntry, type TrainingSchedulePreview, type TrainingScheduleRequest, type TrainingSessionSchedule, type TrainingWeekdayHours } from "@/lib/training-api"
import { calendarDateFromKey, calendarDateKey, cn, getWeekDays } from "@/lib/utils"

type TimelineEntry = Omit<TrainingScheduleEntry, "kind"> & { kind: TrainingScheduleEntry["kind"] | "proposed" | "override" }

const styles = {
  training: { label: "Lịch học", className: "border-teal-500 bg-teal-100 text-teal-950" },
  trial: { label: "Lịch học thử", className: "border-violet-500 bg-violet-100 text-violet-950" },
  fixed: { label: "Lịch cố định", className: "border-indigo-400 bg-indigo-100 text-indigo-950" },
  booking: { label: "Đặt sân lẻ", className: "border-orange-500 bg-orange-100 text-orange-950" },
  hold: { label: "Giữ chỗ", className: "border-amber-500 bg-amber-50 text-amber-950" },
  proposed: { label: "Giờ đang chọn", className: "border-blue-600 border-dashed bg-blue-100 text-blue-950" },
}
const conflictStyle = "border-red-600 bg-red-100 text-red-950"
const overrideStyle = "border-blue-600 bg-blue-100 text-blue-950"
const laneHeight = 48
const fullDate = new Intl.DateTimeFormat("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })

function minutes(time: string) {
  const [hour, minute] = time.split(":").map(Number)
  return hour * 60 + minute
}

function dateLabel(date: string) {
  return fullDate.format(calendarDateFromKey(date))
}

function isLesson(entry: TimelineEntry) {
  return entry.kind === "training" || entry.kind === "trial"
}

function entryTitle(entry: TimelineEntry) {
  return entry.kind === "training" || entry.kind === "trial" ? `${styles[entry.kind].label} · ${entry.label}` : entry.label
}

function conflictReason(entry: Pick<TrainingScheduleEntry, "resource" | "courtName">) {
  const court = entry.courtName ?? "Sân đã chọn"
  if (entry.resource === "coach") return `HLV đã có lịch${entry.courtName ? ` tại ${entry.courtName}` : ""}`
  return entry.resource === "both" ? `${court} và HLV đều bận` : `${court} đã có lịch`
}

function ScheduleOwnerDetails({ entry }: { entry: TimelineEntry }) {
  if (entry.kind === "proposed" || entry.kind === "override") return null

  const account = entry.owner?.account
  return (
    <div className="grid gap-1">
      <p>{isLesson(entry) ? "Huấn luyện viên" : "Người đứng tên"}{" "}
        <strong>{entry.owner?.name ?? "Chưa ghi nhận"}</strong>
      </p>
      <p className="break-words">
        {account
          ? <>Tài khoản <strong>{account.fullName !== entry.owner?.name ? `${account.fullName} ` : ""}@{account.username}</strong></>
          : "Chưa có tài khoản liên kết"}
      </p>
    </div>
  )
}

function overlapsProposed(entry: TimelineEntry, proposed?: TimelineEntry) {
  return proposed && entry.kind !== "proposed" && entry.kind !== "override" &&
    entry.timeStart < proposed.timeEnd && proposed.timeStart < entry.timeEnd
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
      const message = (response.status === 400 || response.status === 409) && response.message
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
  weekStart, currentWeekStart, today, timeStart, timeEnd, weekdays, weekdayHours, date, preview, loading, error,
  onWeekChange, onRetry, enforceConflicts, focusRequest, onFocusDay, sessionOverrides, renderDayActions, proposedCourtName, weekdayCourtNames, navigationDisabled, allowPastWeeks, onDateJump, focusProposedDate,
}: {
  weekStart: string
  currentWeekStart: string
  today: string
  timeStart: string
  timeEnd: string
  weekdays: number[]
  weekdayHours?: TrainingWeekdayHours[]
  date?: string
  preview?: TrainingSchedulePreview
  loading: boolean
  error?: string
  onWeekChange: (weekStart: string) => void
  onRetry: () => void
  enforceConflicts: boolean
  focusRequest?: { date: string; scroll?: boolean } | null
  onFocusDay?: (date: string) => void
  sessionOverrides?: TrainingSessionSchedule[]
  renderDayActions?: (date: string, override?: TrainingSessionSchedule) => ReactNode
  proposedCourtName?: string
  weekdayCourtNames?: Partial<Record<number, string>>
  navigationDisabled?: boolean
  allowPastWeeks?: boolean
  onDateJump?: (date: string) => void
  focusProposedDate?: boolean
}) {
  const [focus, setFocus] = useState<{ date: string; entry?: TimelineEntry; request?: typeof focusRequest }>({ date: "" })
  const trackRef = useRef<HTMLDivElement>(null)
  const hoursRef = useRef<HTMLDivElement>(null)
  const dayHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusedDate = focus.request === focusRequest ? focus.date : focusRequest?.date
  const days = getWeekDays(calendarDateFromKey(weekStart)).map((day) => {
    const key = calendarDateKey(day.date)
    const override = sessionOverrides?.find((session) => session.date === key)
    const inactive = override?.status === "cancelled" || override?.status === "moved" ? override.status : undefined
    const weekday = day.date.getDay()
    const isScheduledDay = date ? key === date : key >= today && weekdays.includes(weekday)
    const hours = weekdayHours?.find((slot) => slot.weekday === weekday) ?? { timeStart, timeEnd }
    const courtName = date ? proposedCourtName : weekdayCourtNames?.[weekday] ?? proposedCourtName
    const proposed: TimelineEntry[] = isScheduledDay && (!override || key === date) && hours.timeStart && hours.timeEnd && hours.timeStart < hours.timeEnd
      ? [{ date: key, timeStart: hours.timeStart, timeEnd: hours.timeEnd, label: "Giờ đang chọn", kind: "proposed", resource: "court", courtName }]
      : []
    const saved: TimelineEntry[] = override && !inactive && key !== date
      ? [{ ...override, label: override.isClassMakeup ? "Lịch học bù của lớp" : "Lịch riêng của buổi học", kind: "override", resource: "court" }]
      : []
    const entries = [...(preview?.entries.filter((entry) => entry.date === key) ?? []), ...saved, ...proposed]
      .sort((a, b) => a.timeStart.localeCompare(b.timeStart))
    return { ...day, key, entries, override, inactive, proposed: proposed[0] }
  })
  const selectedDate = focusProposedDate ? date : focusedDate
  const focusedDay = days.find((day) => day.key === selectedDate) ?? days.find((day) => day.proposed || day.override) ?? days[0]
  const visibleEntries = focusedDay.entries
  const entries = days.flatMap((day) => day.entries)
  const start = Math.floor(Math.min(6 * 60, ...entries.map((entry) => minutes(entry.timeStart))) / 60) * 60
  const end = Math.ceil(Math.max(22 * 60, ...entries.map((entry) => minutes(entry.timeEnd))) / 60) * 60
  const position = (minute: number) => `${((minute - start) / (end - start)) * 100}%`
  const ticks = Array.from({ length: (end - start) / 60 + 1 }, (_, index) => start + index * 60)
  const conflictCount = preview?.conflictCount ?? 0
  const conflicts = preview?.conflicts ?? []
  const clickedEntry = focus.request === focusRequest && focusedDay.key === focus.date && visibleEntries.find((entry) =>
    entry.kind === focus.entry?.kind && entry.timeStart === focus.entry.timeStart && entry.timeEnd === focus.entry.timeEnd,
  )
  const focusEntry = clickedEntry || focusedDay.proposed || focusedDay.override || visibleEntries[0]
  const focusStart = focusEntry?.timeStart ?? timeStart
  const focusEnd = focusEntry?.timeEnd ?? timeEnd

  useEffect(() => {
    const track = trackRef.current
    const hours = hoursRef.current
    if (!track || !hours || track.clientWidth >= track.scrollWidth || !focusStart || !focusEnd) return
    const ratio = ((minutes(focusStart) + minutes(focusEnd)) / 2 - start) / (end - start)
    const hoursBounds = hours.getBoundingClientRect()
    const hoursStart = hoursBounds.left - track.getBoundingClientRect().left + track.scrollLeft
    track.scrollLeft = hoursStart + ratio * hoursBounds.width - track.clientWidth / 2
  }, [focusStart, focusEnd, start, end, weekStart, focusedDay.key])

  useEffect(() => {
    if (!focusRequest || focusRequest.scroll === false) return
    dayHeadingRef.current?.focus({ preventScroll: true })
    dayHeadingRef.current?.scrollIntoView({ block: "start", inline: "nearest" })
  }, [focusRequest])

  const selectDay = (date: string, entry?: TimelineEntry) => {
    setFocus({ date, entry, request: focusRequest })
    onFocusDay?.(date)
    if (renderDayActions) dayHeadingRef.current?.scrollIntoView({ block: "nearest" })
  }

  const renderConflict = (entry: TrainingScheduleEntry, index: number) => (
    <li key={index} className="space-y-1.5 rounded-lg border border-red-200 bg-white p-3">
      <button type="button" disabled={navigationDisabled} className="text-left font-bold underline underline-offset-2" onClick={() => {
        selectDay(entry.date, entry)
        onWeekChange(trainingWeekStart(entry.date))
      }}>
        {entryTitle(entry)} · {dateLabel(entry.date)} · {entry.timeStart}–{entry.timeEnd}
      </button>
      <p className="font-medium">{conflictReason(entry)}</p>
      <ScheduleOwnerDetails entry={entry} />
    </li>
  )

  return (
    <section aria-label="Thời khóa biểu sân tập" className="@container min-w-0 space-y-4 rounded-xl border border-border bg-muted/35 p-3 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-balance text-lg font-bold text-foreground sm:text-xl">Thời khóa biểu sân tập</h3>
        {onDateJump && (
          <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm font-medium text-foreground">
            Chọn ngày
            <input type="date" name="timelineDate" value={focusedDay.key} disabled={navigationDisabled || Boolean(date)}
              onChange={(event) => { if (event.target.value) onDateJump(event.target.value) }}
              className="min-h-11 min-w-0 rounded-lg border border-border bg-card px-2 text-base tabular-nums" />
          </label>
        )}
        <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 @min-[31rem]:w-auto sm:gap-3">
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Xem tuần trước" disabled={navigationDisabled || (!allowPastWeeks && weekStart <= currentWeekStart)} onClick={() => onWeekChange(trainingWeekStart(weekStart, -1))}>
            <ChevronLeft aria-hidden />
          </Button>
          <span aria-live="polite" className="text-center text-sm font-bold tabular-nums text-foreground sm:text-base">Tuần {days[0].label}–{days[6].label}</span>
          <Button type="button" variant="outline" size="icon" className="size-11" aria-label="Xem tuần sau" disabled={navigationDisabled} onClick={() => onWeekChange(trainingWeekStart(weekStart, 1))}>
            <ChevronRight aria-hidden />
          </Button>
        </div>
      </div>
      <div className="hidden flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-muted-foreground @min-[44rem]:flex">
        {Object.values(styles).map(({ label, className }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden className={cn("size-3.5 rounded-sm border", className)} />
            {label}
          </span>
        ))}
        {conflictCount > 0 && (
          <span className="inline-flex items-center gap-1.5 font-semibold text-red-800">
            <span aria-hidden className={cn("size-3.5 rounded-sm border", conflictStyle)} />
            Trùng giờ
          </span>
        )}
      </div>

      {conflictCount > 0 && (
        <div role="alert" className="space-y-2.5 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-950 sm:p-4">
          <p className="flex items-center gap-2 text-base font-bold">
            <AlertTriangle className="size-5 shrink-0" aria-hidden /> Trùng {conflictCount} khung giờ
          </p>
          <ul className="grid gap-2 @min-[48rem]:grid-cols-2">
            {conflicts.slice(0, 2).map(renderConflict)}
          </ul>
          {conflicts.length > 2 && (
            <details>
              <summary className="cursor-pointer py-1 font-semibold">Xem {conflicts.length - 2} lịch trùng còn lại</summary>
              <ul className="mt-2 grid gap-2 @min-[48rem]:grid-cols-2">
                {conflicts.slice(2).map(renderConflict)}
              </ul>
            </details>
          )}
          {conflictCount > conflicts.length && <p>Và {conflictCount - conflicts.length} khung giờ khác.</p>}
          {enforceConflicts && <p>Đổi giờ, ngày học, sân hoặc HLV phù hợp để lưu lịch.</p>}
        </div>
      )}

      <div role="group" aria-label="Các ngày trong tuần" className="grid grid-cols-4 gap-2 @min-[28rem]:grid-cols-7 @min-[44rem]:hidden">
        {days.map((day) => (
          <Button key={day.key} type="button" variant={focusedDay === day ? "default" : "outline"}
            aria-pressed={focusedDay === day} aria-label={`Xem ${day.dayName}, ngày ${dateLabel(day.key)}`}
            disabled={navigationDisabled} onClick={() => selectDay(day.key)}
            className="h-auto min-h-11 min-w-0 flex-col gap-0.5 px-1 py-1.5 leading-tight tabular-nums">
            <span>{day.dayName}</span>
            <span className="text-xs font-medium">{day.label}</span>
            {day.inactive && <span className="whitespace-normal text-xs">{day.inactive === "moved" ? "Đã dời" : "Đã hủy"}</span>}
          </Button>
        ))}
      </div>

      <div ref={trackRef} tabIndex={0} className="hidden overflow-x-auto overscroll-x-contain rounded-lg border border-border bg-card focus-visible:outline-2 focus-visible:outline-ring @min-[44rem]:block" role="region" aria-label="Trục giờ theo ngày">
        <div className="min-w-[64rem]">
          <div className="grid grid-cols-[5.75rem_1fr] items-stretch bg-zinc-100 pr-3 text-sm font-bold text-zinc-700" aria-hidden>
            <span className="sticky left-0 z-20 flex items-center border-r border-zinc-200 bg-zinc-100 pl-3">Ngày</span>
            <div ref={hoursRef} className="relative mx-6 h-11">
              {ticks.filter((tick, index) => index % 2 === 0 || tick === end).map((tick) => (
                <span key={tick} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 tabular-nums" style={{ left: position(tick) }}>
                  {String(tick / 60).padStart(2, "0")}:00
                </span>
              ))}
            </div>
          </div>
          {days.map((day) => {
            const lanes = laneEntries(day.entries)
            const laneCount = Math.max(1, ...lanes.map(({ lane }) => lane + 1))
            const selected = focusedDay === day
            return (
              <div key={day.key} className={cn("grid grid-cols-[5.75rem_1fr] items-stretch border-t border-border pr-3", selected ? "bg-accent" : day.key < today && "bg-muted/45")}>
                <button type="button" disabled={navigationDisabled} aria-pressed={selected} aria-label={`Xem ${day.dayName}, ngày ${dateLabel(day.key)}`}
                  onClick={() => selectDay(day.key)}
                  className={cn("sticky left-0 z-20 flex flex-col items-start justify-center border-r border-border px-3 text-sm leading-snug hover:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring", selected ? "bg-accent font-bold text-accent-foreground" : "bg-card text-foreground")}>
                  <span className="font-bold">{day.dayName}</span>
                  <span className="text-xs tabular-nums">{day.label}</span>
                  {day.inactive && <span className="text-xs text-red-700">{day.inactive === "moved" ? "Đã dời" : "Đã hủy"}</span>}
                </button>
                <div className="relative mx-6" style={{ height: laneCount * laneHeight + 16 }}>
                  {ticks.map((tick, index) => (
                    <span key={tick} aria-hidden className={cn("pointer-events-none absolute inset-y-0 border-l", index % 2 === 0 ? "border-zinc-200" : "border-zinc-100")} style={{ left: position(tick) }} />
                  ))}
                  {lanes.map(({ entry, lane }, index) => {
                    const conflict = overlapsProposed(entry, day.proposed)
                    const label = `${entry.timeStart}–${entry.timeEnd} · ${entryTitle(entry)}${conflict ? " · Trùng giờ" : ""}`
                    return (
                      <button type="button" disabled={navigationDisabled} key={index} title={label} aria-label={`${dateLabel(day.key)} · ${label}`}
                        onClick={() => selectDay(day.key, entry)}
                        className={cn("@container absolute flex h-11 min-w-6 items-center justify-center rounded-md border text-sm font-semibold tabular-nums hover:brightness-95 focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-ring", entry.kind === "override" ? overrideStyle : styles[entry.kind].className, conflict && conflictStyle)}
                        style={{ left: position(minutes(entry.timeStart)), right: `${100 - ((minutes(entry.timeEnd) - start) / (end - start)) * 100}%`, top: lane * laneHeight + 10 }}>
                        <span aria-hidden className="invisible max-w-full truncate whitespace-nowrap @min-[3rem]:visible">
                          {entry.timeStart}<span className="hidden @min-[5.5rem]:inline">–{entry.timeEnd}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      </div>
      <p className="hidden text-sm text-muted-foreground @min-[44rem]:block @min-[64rem]:hidden">Cuộn ngang để xem các giờ khác.</p>

      <div className="space-y-2.5 rounded-lg border border-border bg-card p-3 text-sm sm:p-4">
        <h4 ref={dayHeadingRef} tabIndex={-1} className="scroll-mt-5 font-bold text-zinc-900">Lịch ngày {dateLabel(focusedDay.key)} · {focusedDay.dayName}</h4>
        {focusedDay.inactive && !date && (
          <p className="font-semibold text-red-800">
            {focusedDay.inactive === "moved" && focusedDay.override?.movedTo
              ? `Buổi học đã dời sang ngày ${dateLabel(focusedDay.override.movedTo)}.`
              : "Buổi học đã hủy."}
          </p>
        )}
        {renderDayActions?.(focusedDay.key, focusedDay.override)}
        <div aria-live="polite" className="space-y-2">
          {loading && <p className="text-zinc-600">Đang kiểm tra lịch…</p>}
          {error && (
            <div className="flex flex-wrap items-center gap-2 text-red-800">
              <p>{error}</p>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>Thử lại</Button>
            </div>
          )}
          {visibleEntries.length > 0 && (
            <ul className="grid gap-2 @min-[40rem]:grid-cols-2">
              {visibleEntries.map((entry, index) => (
                <li key={index} className={cn("min-w-0 wrap-break-word rounded-lg border px-3 py-2", entry.kind === "override" ? overrideStyle : styles[entry.kind].className, overlapsProposed(entry, focusedDay.proposed) && conflictStyle)}>
                  <span className="block text-base font-bold tabular-nums">{entry.timeStart}–{entry.timeEnd}</span>
                  <span>{entryTitle(entry)}</span>
                  {entry.kind !== "training" && entry.kind !== "trial" && entry.kind !== "override" && entry.kind !== "proposed" && (
                    <span className="block text-xs font-medium">{styles[entry.kind].label}</span>
                  )}
                  {entry.kind === "proposed" || entry.kind === "override" ? (
                    entry.courtName && <p>{entry.courtName}</p>
                  ) : (
                    <div className="mt-1.5 space-y-1 text-sm">
                      {overlapsProposed(entry, focusedDay.proposed)
                        ? <p className="font-semibold">{conflictReason(entry)}</p>
                        : entry.courtName && <p>{entry.courtName}</p>}
                      <ScheduleOwnerDetails entry={entry} />
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!loading && !error && visibleEntries.length === 0 && !focusedDay.inactive && (
            <p className="text-zinc-600">{focusedDay.key < today ? "Ngày đã qua." : "Chưa có lịch trong ngày."}</p>
          )}
        </div>
      </div>

    </section>
  )
}
