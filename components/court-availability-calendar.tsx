"use client"

import { useState } from "react"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { CourtSlotStatus } from "@/lib/api"
import { calendarDateKey, cn, formatSlotRange, getBusinessNowParts, getWeekDays, isSlotPast } from "@/lib/utils"

type CalendarDay = ReturnType<typeof getWeekDays>[number]
type DisplayStatus = CourtSlotStatus | "selected" | "unavailable"

const statusLabels: Record<DisplayStatus, string> = {
  available: "Trống",
  selected: "Đã chọn",
  booked: "Đã đặt",
  hold: "Giữ chỗ",
  training: "Lịch học",
  past: "Đã qua",
  unavailable: "Chưa có dữ liệu",
}

const statusStyles: Record<DisplayStatus, string> = {
  available: "border-zinc-300 bg-court-available text-foreground hover:border-primary/60 hover:bg-accent",
  selected: "border-primary bg-primary text-primary-foreground",
  booked: "border-red-300 bg-court-booked text-red-800",
  hold: "border-amber-400 bg-court-hold text-amber-900",
  training: "border-teal-300 bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  past: "border-zinc-300 bg-zinc-100 text-zinc-600",
  unavailable: "border-border bg-muted text-muted-foreground",
}

const visibleStatuses = ["available", "booked", "hold", "training", "selected", "past"] as const

export function CourtAvailabilityCalendar({
  days,
  times,
  availability,
  selectedSlots,
  weekOffset,
  onWeekChange,
  onSlotToggle,
  closed,
  now,
}: {
  days: CalendarDay[]
  times: string[]
  availability: Record<string, Record<string, CourtSlotStatus>>
  selectedSlots: string[]
  weekOffset: number
  onWeekChange: (offset: number) => void
  onSlotToggle: (day: string, time: string) => void
  closed: boolean
  now: Date
}) {
  const [mobileDayKey, setMobileDayKey] = useState("")
  const businessTime = getBusinessNowParts(now)
  const selectedDay = selectedSlots[0]?.slice(0, selectedSlots[0].lastIndexOf("-"))
  const mobileDay =
    days.find((day) => calendarDateKey(day.date) === mobileDayKey) ??
    days.find((day) => day.label === selectedDay) ??
    days[0]

  const renderSlot = (day: CalendarDay, time: string, mobile = false) => {
    const status = availability[day.label]?.[time]
    const past = status === "past" || isSlotPast(day.date, time, businessTime)
    const canSelect = !closed && !past && status === "available"
    const selected = canSelect && selectedSlots.includes(`${day.label}-${time}`)
    const displayStatus: DisplayStatus =
      status === "training" ? "training" :
      selected ? "selected" :
      past ? "past" :
      closed ? "unavailable" :
      status ?? "unavailable"
    const hours = formatSlotRange(time)
    const label = statusLabels[displayStatus]

    return (
      <button
        key={`${day.label}-${time}`}
        type="button"
        data-tutorial={canSelect ? "court-available-slot" : "court-unavailable-slot"}
        disabled={!canSelect}
        aria-pressed={canSelect ? selected : undefined}
        aria-label={`${day.label}, ${hours}, ${label}`}
        onClick={() => onSlotToggle(day.label, time)}
        className={cn(
          "flex min-w-0 items-center justify-center rounded-lg border font-semibold disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-ring",
          mobile ? "min-h-14 flex-col gap-0.5 px-1.5 py-2 text-xs" : "min-h-9 px-1 text-[10px]",
          statusStyles[displayStatus],
          !mobile && selectedDay && selectedDay !== day.label && "opacity-60",
        )}
      >
        {mobile ? (
          <>
            <span className="tabular-nums">{hours}</span>
            <span className="flex items-center gap-1 text-[11px]">
              {selected && <Check className="size-3.5" aria-hidden />}
              {label}
            </span>
          </>
        ) : selected ? <Check className="size-4" aria-hidden /> :
          displayStatus !== "available" && displayStatus !== "unavailable" && displayStatus !== "past" ? label : null}
      </button>
    )
  }

  return (
    <Card data-tutorial="court-week-calendar" className="min-w-0 gap-4 py-4 sm:gap-6 sm:py-6">
      <CardHeader className="gap-3 px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <CardTitle className="font-serif text-lg">Lịch trống</CardTitle>
          <div className="flex shrink-0 items-center gap-1.5" data-tutorial="court-week-nav">
            <Button
              variant="outline"
              size="icon"
              className="size-11 sm:size-9"
              aria-label="Tuần trước"
              disabled={weekOffset === 0}
              onClick={() => onWeekChange(weekOffset - 1)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <span className="whitespace-nowrap text-xs font-semibold sm:text-sm">{days[0].label} – {days.at(-1)?.label}</span>
            <Button
              variant="outline"
              size="icon"
              className="size-11 sm:size-9"
              aria-label="Tuần sau"
              onClick={() => onWeekChange(weekOffset + 1)}
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
        <div className="hidden flex-wrap gap-x-4 gap-y-2 sm:flex">
          {visibleStatuses.map((status) => (
            <span key={status} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span aria-hidden className={cn("size-3.5 rounded border", statusStyles[status])} />
              {statusLabels[status]}
            </span>
          ))}
        </div>
        {selectedDay && (
          <p className="text-xs font-medium text-primary" aria-live="polite">
            Đã chọn {selectedSlots.length} giờ ngày {selectedDay}
          </p>
        )}
      </CardHeader>
      <CardContent className="min-w-0 px-4 sm:px-6">
        <div className="space-y-3 sm:hidden">
          <div className="grid grid-cols-4 gap-1.5 min-[470px]:grid-cols-7" role="group" aria-label="Chọn ngày xem lịch">
            {days.map((day) => {
              const dateKey = calendarDateKey(day.date)
              const active = mobileDay === day

              return (
                <button
                  key={dateKey}
                  type="button"
                  aria-pressed={active}
                  aria-label={`${day.dayName}, ngày ${day.label}`}
                  onClick={() => setMobileDayKey(dateKey)}
                  className={cn(
                    "flex min-h-11 min-w-0 flex-col items-center justify-center rounded-lg border px-1 py-1 text-xs font-semibold",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground",
                  )}
                >
                  <span className="text-[10px]">{day.dayName}</span>
                  <span className="tabular-nums">{day.label}</span>
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-2 gap-2" aria-label={`Khung giờ ngày ${mobileDay.label}`}>
            {times.map((time) => renderSlot(mobileDay, time, true))}
          </div>
        </div>
        <div className="hidden overflow-x-auto overscroll-x-contain sm:block">
          <div className="grid min-w-[560px] grid-cols-[5rem_repeat(7,minmax(0,1fr))] gap-1">
            <div />
            {days.map((day) => (
              <div key={day.label} className={cn(
                "rounded-lg py-1 text-center text-xs font-semibold text-muted-foreground",
                selectedDay === day.label && "bg-accent text-primary",
              )}>
                <div>{day.dayName}</div>
                <div>{day.label}</div>
              </div>
            ))}
            {times.map((time) => (
              <div key={time} className="contents">
                <span className="flex items-center justify-end pr-1 text-[10px] tabular-nums text-muted-foreground">{formatSlotRange(time)}</span>
                {days.map((day) => renderSlot(day, time))}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
