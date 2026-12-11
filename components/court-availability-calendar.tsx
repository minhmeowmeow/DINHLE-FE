"use client"

import { useState } from "react"
import { Check, ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader } from "@/components/ui/card"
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
  available: "border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-600 hover:bg-emerald-100",
  selected: "border-primary bg-primary text-primary-foreground",
  booked: "border-red-200 bg-red-50 text-red-900",
  hold: "border-amber-200 bg-amber-50 text-amber-950",
  training: "border-teal-300 bg-teal-50 text-teal-900 dark:bg-teal-950 dark:text-teal-200",
  past: "border-border bg-muted/70 text-muted-foreground",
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
          "flex min-w-0 items-center justify-center rounded-md border font-semibold transition-colors disabled:cursor-not-allowed focus-visible:ring-2 focus-visible:ring-ring",
          mobile ? "min-h-14 flex-col gap-0.5 px-1.5 py-2 text-sm" : "min-h-10 gap-1 px-1 text-xs",
          statusStyles[displayStatus],
        )}
      >
        {mobile ? (
          <>
            <span className="tabular-nums">{hours}</span>
            <span className="flex items-center gap-1 text-xs">
              {selected && <Check className="size-3.5" aria-hidden />}
              {label}
            </span>
          </>
        ) : (
          <>
            {selected && <Check className="size-3 shrink-0" aria-hidden />}
            {displayStatus === "unavailable" ? "—" : label}
          </>
        )}
      </button>
    )
  }

  return (
    <Card data-tutorial="court-week-calendar" className="min-w-0 gap-4 py-4 sm:gap-5">
      <CardHeader className="gap-3 border-b px-4 pb-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div>
            <h2 className="font-heading text-lg font-bold sm:text-xl">Lịch trống</h2>
            <p className="mt-1 text-sm text-muted-foreground">Chọn khung giờ để đặt sân.</p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5" data-tutorial="court-week-nav">
            <Button
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Tuần trước"
              disabled={weekOffset === 0}
              onClick={() => onWeekChange(weekOffset - 1)}
            >
              <ChevronLeft className="size-4" aria-hidden />
            </Button>
            <span className="whitespace-nowrap px-1 text-xs font-semibold tabular-nums sm:text-sm">{days[0].label} – {days.at(-1)?.label}</span>
            <Button
              variant="outline"
              size="icon"
              className="size-11"
              aria-label="Tuần sau"
              onClick={() => onWeekChange(weekOffset + 1)}
            >
              <ChevronRight className="size-4" aria-hidden />
            </Button>
          </div>
        </div>
        <div className="hidden flex-wrap gap-x-4 gap-y-2 md:flex">
          {visibleStatuses.map((status) => (
            <span key={status} className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span aria-hidden className={cn("size-3.5 rounded border", statusStyles[status])} />
              {statusLabels[status]}
            </span>
          ))}
        </div>
        <div aria-live="polite" className="text-sm font-semibold text-primary">
          {selectedDay && `Đã chọn ${selectedSlots.length} giờ ngày ${selectedDay}`}
        </div>
      </CardHeader>
      <CardContent className="min-w-0 px-4 sm:px-6">
        <div className="space-y-4 md:hidden">
          <div className="grid grid-cols-4 gap-2 min-[440px]:grid-cols-7" role="group" aria-label="Chọn ngày xem lịch">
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
                    "flex min-h-11 min-w-0 flex-col items-center justify-center rounded-md border px-1 py-1 text-xs font-semibold transition-colors",
                    active ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground hover:border-primary hover:bg-accent",
                  )}
                >
                  <span>{day.dayName}</span>
                  <span className="tabular-nums">{day.label}</span>
                </button>
              )
            })}
          </div>
          <div className="grid grid-cols-2 gap-2" aria-label={`Khung giờ ngày ${mobileDay.label}`}>
            {times.map((time) => renderSlot(mobileDay, time, true))}
          </div>
        </div>
        <div className="hidden overflow-x-auto overscroll-x-contain md:block">
          <div className="grid min-w-[560px] grid-cols-[5rem_repeat(7,minmax(0,1fr))] gap-1">
            <div />
            {days.map((day) => (
              <div key={day.label} className={cn(
                "rounded-md bg-muted/70 py-2 text-center text-xs font-semibold text-muted-foreground tabular-nums",
                selectedDay === day.label && "bg-accent text-primary",
              )}>
                <div>{day.dayName}</div>
                <div>{day.label}</div>
              </div>
            ))}
            {times.map((time) => (
              <div key={time} className="contents">
                <span className="flex items-center justify-end pr-1 text-xs tabular-nums text-muted-foreground">{formatSlotRange(time)}</span>
                {days.map((day) => renderSlot(day, time))}
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
