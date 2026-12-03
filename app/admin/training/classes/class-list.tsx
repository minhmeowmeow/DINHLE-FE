import Link from "next/link"
import { CalendarCheck, Edit3, Plus, Trash2, UserPlus } from "lucide-react"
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
  return `${dayLabel} ca ${timeStart} - ${timeEnd}`
}

export function TrainingClassCard({ group, onAdd, onEdit, onEnroll, onDelete }: {
  group: ClassGroup
  onAdd: (cls: TrainingClassItem) => void
  onEdit: (cls: TrainingClassItem) => void
  onEnroll: (cls: TrainingClassItem) => void
  onDelete: (cls: TrainingClassItem) => void
}) {
  const representative = group.classes.find((cls) => cls.isActive) ?? group.classes[0]
  const slots = group.classes.map((cls) => ({ cls, hours: groupClassHours(cls) }))
  const branchName = displayBranchName(representative.branch?.name ?? "")

  return (
    <section
      className="flex min-w-0 flex-col rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5"
      aria-labelledby={`training-class-${group.id}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-border/70">
        <div className="min-w-0">
          <h2 id={`training-class-${group.id}`} className="text-lg font-bold leading-snug text-zinc-900">
            {group.name}
          </h2>
          <p className="mt-1 text-xs text-zinc-600">
            Loại lớp học: <strong className="text-zinc-900">{group.categoryLabel}</strong>
          </p>
        </div>
        {slots.length === 1 && (
          <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-zinc-600">
            {representative.code}
          </span>
        )}
      </div>

      <div className="mt-3 space-y-3">
        {slots.map(({ cls, hours }) => {
          const categoryLabel = trainingCategoryLabel(cls.classType, cls.audience, cls.groupType, cls.isGaChien)
          const courtNames =
            cls.courts && cls.courts.length > 0
              ? cls.courts.map((c) => c.name).join(", ")
              : cls.court?.name || ""
          const venueDisplay = [branchName, courtNames].filter(Boolean).join(" · ") || "Chưa gán sân"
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
            <div key={cls.id} className="rounded-xl border border-border bg-zinc-50/60 p-3.5 space-y-3">
              <dl className="grid grid-cols-[105px_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
                <dt className="text-xs font-semibold text-zinc-500 self-center">Tên lớp</dt>
                <dd className="flex flex-wrap items-center justify-between gap-1.5 font-semibold text-zinc-900">
                  <span>{cls.name}</span>
                  {slots.length > 1 && (
                    <span className="font-mono text-[11px] font-normal text-zinc-500">{cls.code}</span>
                  )}
                  {!cls.isActive && (
                    <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[10px] font-bold text-zinc-600">
                      Ngừng mở
                    </span>
                  )}
                </dd>

                <dt className="text-xs font-semibold text-zinc-500 self-center">Loại lớp học</dt>
                <dd className="text-zinc-800 font-medium">{categoryLabel}</dd>

                <dt className="text-xs font-semibold text-zinc-500 self-center">Sân</dt>
                <dd className="text-zinc-800">{venueDisplay}</dd>

                <dt className="text-xs font-semibold text-zinc-500 self-start pt-0.5">Khung giờ</dt>
                <dd className="font-semibold text-red-700 tabular-nums space-y-0.5">
                  {scheduleLines.length > 0 ? (
                    scheduleLines.map((line) => <div key={line}>{line}</div>)
                  ) : (
                    <span className="text-xs italic font-normal text-zinc-400">Chưa xếp lịch</span>
                  )}
                </dd>

                <dt className="text-xs font-semibold text-zinc-500 self-center">HLV</dt>
                <dd className="text-zinc-800">{coachNames}</dd>

                <dt className="text-xs font-semibold text-zinc-500 self-start pt-0.5">Tên học viên</dt>
                <dd className="text-zinc-800">
                  {studentNames.length > 0 ? (
                    <div className="flex flex-wrap gap-1">
                      {studentNames.map((name, idx) => (
                        <span
                          key={`${cls.id}-st-${idx}`}
                          className="inline-flex rounded-md border border-border bg-white px-2 py-0.5 text-xs font-medium text-zinc-800"
                        >
                          {name}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span className="text-xs italic text-zinc-400">Chưa có học viên</span>
                  )}
                </dd>
              </dl>

              <p className="text-xs text-zinc-600 pt-1 border-t border-border/60">
                Đơn giá <strong className="text-red-700">{formatCurrencyVND(cls.pricePerSession)}/buổi</strong>
                {cls.classType === "monthly" && (
                  <>
                    {" "}· Buổi lẻ phát sinh <strong>{formatCurrencyVND(cls.extraSessionFee)}</strong>
                  </>
                )}
              </p>

              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => onEnroll(cls)}>
                  <UserPlus className="h-4 w-4" /> Xếp học viên
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => onEdit(cls)}>
                  <Edit3 className="h-4 w-4" /> Sửa ca
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/coach/classes/${cls.id}`}>
                    <CalendarCheck className="h-4 w-4" /> Điểm danh
                  </Link>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-red-700 hover:text-red-800"
                  onClick={() => onDelete(cls)}
                >
                  <Trash2 className="h-4 w-4" /> Xóa ca
                </Button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-4">
        <ClassRosterDialog className={group.name} branchName={branchName} classes={group.classes} />
        <Button type="button" variant="outline" size="sm" onClick={() => onAdd(representative)}>
          <Plus className="h-4 w-4" /> Thêm khung giờ
        </Button>
      </div>
    </section>
  )
}
