import Link from "next/link"
import { CalendarCheck, Clock3, Edit3, MapPin, Plus, Trash2, UserPlus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { displayBranchName } from "@/lib/brand"
import {
  formatCurrencyVND,
  groupClassHours,
  trainingCategory,
  trainingCategoryLabel,
  type TrainingClassItem,
  WEEKDAY_SHORT_LABELS,
} from "@/lib/training-api"
import { ClassRosterDialog } from "./class-roster-dialog"

type ClassHours = ReturnType<typeof groupClassHours>[number]

type ClassGroup = {
  id: string
  name: string
  categoryLabel: string
  classes: TrainingClassItem[]
}

type ClassAction = (cls: TrainingClassItem, opener: HTMLButtonElement) => void

function formatClassDisplayTitle(categoryLabel: string, rawClassName?: string | null) {
  const cat = categoryLabel.trim()
  const name = (rawClassName || "").trim()
  if (!name || name.toLowerCase() === cat.toLowerCase()) return cat
  if (name.toLowerCase().startsWith(cat.toLowerCase())) return name
  return `${cat} ${name}`
}

export function groupTrainingClasses(classes: TrainingClassItem[]) {
  const groups = new Map<string, ClassGroup>()

  for (const cls of classes) {
    const { branchId, classType, groupType, audience, isGaChien } = cls
    const category = trainingCategory(classType, audience, groupType, isGaChien)
    const categoryLabel = trainingCategoryLabel(classType, audience, groupType, isGaChien)
    const isIndividualGroup = Boolean(groupType) || classType === "private"
    const normalizedName = cls.name.trim().toLowerCase()
    const id = isIndividualGroup
      ? `${branchId}-${classType}-${groupType ?? category}-${normalizedName}`
      : `${branchId}-${classType}-${groupType ?? category}`
    const group = groups.get(id)
    if (group) {
      group.classes.push(cls)
    } else {
      groups.set(id, {
        id,
        name: isIndividualGroup ? formatClassDisplayTitle(categoryLabel, cls.name) : categoryLabel,
        categoryLabel,
        classes: [cls],
      })
    }
  }

  for (const group of groups.values()) {
    const uniqueNames = [...new Set(group.classes.map((c) => c.name.trim()).filter(Boolean))]
    if (uniqueNames.length === 1) {
      group.name = formatClassDisplayTitle(group.categoryLabel, uniqueNames[0])
    }
  }

  return [...groups.values()]
}

function formatShortHours({ weekdays, timeStart, timeEnd }: ClassHours) {
  const ordered = [...weekdays].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
  const dayNums = ordered.filter((d) => d !== 0).map((d) => String(d + 1))
  const hasSunday = ordered.includes(0)
  const parts: string[] = []
  if (dayNums.length > 0) parts.push(`T${dayNums.join("-")}`)
  if (hasSunday) parts.push("CN")
  const dayLabel = parts.join("-") || ordered.map((day) => WEEKDAY_SHORT_LABELS[day]).join("-")
  return { dayLabel, timeRange: `${timeStart}–${timeEnd}` }
}

export function TrainingClassCard({ group, onAdd, onEdit, onEnroll, onDelete }: {
  group: ClassGroup
  onAdd: ClassAction
  onEdit: ClassAction
  onEnroll: ClassAction
  onDelete: ClassAction
}) {
  const representative = group.classes.find((cls) => cls.isActive) ?? group.classes[0]
  const slots = group.classes.map((cls) => ({ cls, hours: groupClassHours(cls) }))
  const branchName = displayBranchName(representative.branch?.name ?? "")

  return (
    <section
      className="flex min-w-0 flex-col rounded-xl border border-border bg-card"
      aria-labelledby={`training-class-${group.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border p-4 sm:px-5">
        <div className="min-w-0">
          <h3 id={`training-class-${group.id}`} className="text-balance wrap-break-word text-lg font-bold leading-snug text-foreground">
            {group.name}
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            {branchName && <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin className="size-3.5 shrink-0" aria-hidden />{branchName}</span>}
            <span className="tabular-nums">{slots.length} ca học</span>
          </p>
        </div>
        {slots.length === 1 && (
          <span translate="no" className="rounded-md bg-muted px-2 py-0.5 text-xs font-medium tabular-nums text-muted-foreground">
            {representative.code}
          </span>
        )}
      </div>

      <div className="divide-y divide-border">
        {slots.map(({ cls, hours }) => {
          const categoryLabel = trainingCategoryLabel(cls.classType, cls.audience, cls.groupType, cls.isGaChien)
          const courtNames =
            cls.courts && cls.courts.length > 0
              ? cls.courts.map((c) => c.name).join(", ")
              : cls.court?.name || ""
          const scheduleLines = (() => {
            const byRange = new Map<string, ClassHours>()
            for (const h of hours) {
              const key = `${h.timeStart}-${h.timeEnd}`
              const prev = byRange.get(key)
              const days = [...new Set([...(prev?.weekdays ?? []), ...h.weekdays])]
              days.sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
              byRange.set(key, { weekdays: days, timeStart: h.timeStart, timeEnd: h.timeEnd })
            }
            return [...byRange.values()].map(formatShortHours)
          })()
          const coachNames =
            cls.coaches && cls.coaches.length > 0
              ? cls.coaches.map((c) => c.fullName).join(", ")
              : cls.coach?.fullName || "Chưa phân công"
          const studentNames = (cls.students || []).map((s) => s.fullName).filter(Boolean)

          return (
            <div key={cls.id} className="min-w-0 space-y-3 px-4 py-4 sm:px-5">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
                <h4 className="min-w-0 wrap-break-word text-sm font-bold text-foreground">{cls.name}</h4>
                <div className="flex flex-wrap items-center gap-2">
                  {slots.length > 1 && (
                    <span translate="no" className="rounded-md bg-muted px-2 py-0.5 text-xs tabular-nums text-muted-foreground">{cls.code}</span>
                  )}
                  {!cls.isActive && (
                    <span className="rounded-full border border-border bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground">
                      Ngừng mở
                    </span>
                  )}
                </div>
              </div>

              <dl className="grid grid-cols-[5.75rem_minmax(0,1fr)] gap-x-3 gap-y-2 text-sm sm:grid-cols-[7rem_minmax(0,1fr)]">
                <dt className="font-semibold text-muted-foreground">Khung giờ</dt>
                <dd className="space-y-1.5 font-semibold tabular-nums text-foreground">
                  {scheduleLines.length > 0 ? (
                    scheduleLines.map(({ dayLabel, timeRange }) => (
                      <div key={`${dayLabel}-${timeRange}`} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <Clock3 className="size-4 shrink-0 text-primary" aria-hidden />
                        <span>{timeRange}</span>
                        <span className="rounded bg-muted px-1.5 text-xs text-muted-foreground">{dayLabel}</span>
                      </div>
                    ))
                  ) : (
                    <span className="font-normal text-muted-foreground">Chưa xếp lịch</span>
                  )}
                </dd>

                <dt className="font-semibold text-muted-foreground">Loại lớp</dt>
                <dd className="text-foreground">{categoryLabel}</dd>

                <dt className="font-semibold text-muted-foreground">Sân</dt>
                <dd className="min-w-0 wrap-break-word text-foreground">{courtNames || "Chưa gán sân"}</dd>

                <dt className="font-semibold text-muted-foreground">HLV</dt>
                <dd className="min-w-0 wrap-break-word text-foreground">{coachNames}</dd>

                <dt className="font-semibold text-muted-foreground">Học viên</dt>
                <dd className="min-w-0 text-foreground">
                  {studentNames.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {studentNames.map((name, idx) => (
                        <span
                          key={`${cls.id}-st-${idx}`}
                          className="max-w-full wrap-break-word rounded-md bg-muted px-2 py-0.5 text-xs font-medium"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-muted-foreground">Chưa có học viên</span>
                  )}
                </dd>
              </dl>

              <div className="flex flex-wrap gap-x-4 gap-y-1 rounded-lg bg-muted/65 px-3 py-2.5 text-sm tabular-nums text-muted-foreground">
                <span>Đơn giá <strong className="text-foreground">{formatCurrencyVND(cls.pricePerSession)}/buổi</strong></span>
                {cls.classType === "monthly" && (
                  <span>Buổi lẻ phát sinh <strong className="text-foreground">{formatCurrencyVND(cls.extraSessionFee)}</strong></span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap [&>[data-slot=button]]:h-auto [&>[data-slot=button]]:min-h-11 [&>[data-slot=button]]:whitespace-normal [&>[data-slot=button]]:has-[>svg]:px-2 sm:[&>[data-slot=button]]:has-[>svg]:px-3">
                <Button type="button" variant="outline" aria-haspopup="dialog" onClick={(event) => onEdit(cls, event.currentTarget)}>
                  <Edit3 aria-hidden /> Sửa ca
                </Button>
                <Button type="button" variant="outline" aria-haspopup="dialog" onClick={(event) => onEnroll(cls, event.currentTarget)}>
                  <UserPlus aria-hidden /> Xếp học viên
                </Button>
                <Button variant="outline" asChild>
                  <Link href={`/coach/classes/${cls.id}`}>
                    <CalendarCheck aria-hidden /> Điểm danh
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  aria-haspopup="dialog"
                  className="text-destructive hover:bg-red-50 hover:text-destructive"
                  onClick={(event) => onDelete(cls, event.currentTarget)}
                >
                  <Trash2 aria-hidden /> Xóa ca
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/35 p-4 sm:px-5">
        <ClassRosterDialog className={group.name} branchName={branchName} classes={group.classes} />
        <Button type="button" variant="outline" aria-haspopup="dialog" onClick={(event) => onAdd(representative, event.currentTarget)}>
          <Plus aria-hidden /> Thêm khung giờ
        </Button>
      </div>
    </section>
  )
}
