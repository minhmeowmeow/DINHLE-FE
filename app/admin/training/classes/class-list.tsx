import Link from "next/link"
import { CalendarCheck, ChevronDown, Edit3, Plus, Trash2, UserPlus, Users } from "lucide-react"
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
        classes: [cls],
      })
    }
  }

  for (const group of groups.values()) {
    const uniqueNames = [...new Set(group.classes.map((c) => c.name.trim()).filter(Boolean))]
    if (uniqueNames.length === 1) {
      group.name = formatClassDisplayTitle(group.name, uniqueNames[0])
    }
  }

  return [...groups.values()]
}

function formatShortHours({ weekdays, timeStart, timeEnd }: ClassHours) {
  return `${weekdays.map((day) => WEEKDAY_SHORT_LABELS[day]).join(" ")} ${timeStart}-${timeEnd}`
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
    <section className="flex min-w-0 flex-col rounded-2xl border border-border bg-white p-4 shadow-sm sm:p-5" aria-labelledby={`training-class-${group.id}`}>
      <div>
        <h2 id={`training-class-${group.id}`} className="text-lg font-bold leading-snug text-zinc-900">
          {group.name}
        </h2>
        <p className="mt-1 text-xs text-zinc-500">{branchName}</p>
      </div>

      <div className="mt-4 space-y-2">
        {slots.map(({ cls, hours }) => (
          <details key={cls.id} className="group rounded-xl border border-border bg-zinc-50">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-3 [&::-webkit-details-marker]:hidden">
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-zinc-900">
                  {hours.map(formatShortHours).join(" · ") || cls.name}
                  {!cls.isActive && <span className="ml-2 text-xs font-medium text-zinc-500">Ngừng mở</span>}
                </span>
                <span className="mt-0.5 block text-xs text-zinc-600">
                  {[
                    cls.coaches && cls.coaches.length > 0
                      ? cls.coaches.map((c) => c.fullName).join(", ")
                      : cls.coach?.fullName,
                    cls.courts && cls.courts.length > 0
                      ? cls.courts.map((c) => c.name).join(", ")
                      : cls.court?.name,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5 text-xs text-zinc-600">
                <Users className="h-4 w-4" aria-hidden="true" />
                <span aria-label={`${cls.enrolledCount} học viên`}>{cls.enrolledCount} HV</span>
                <ChevronDown className="ml-1 h-4 w-4 group-open:rotate-180" aria-hidden="true" />
              </span>
            </summary>

            <div className="space-y-3 border-t border-border bg-white p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-1.5">
                <p className="text-sm font-medium text-zinc-800">{cls.name}</p>
                <span className="text-xs font-mono text-zinc-500">{cls.code}</span>
              </div>
              <p className="text-xs text-zinc-600">
                Đơn giá <strong className="text-red-700">{formatCurrencyVND(cls.pricePerSession)}/buổi</strong>
                {cls.classType === "monthly" && <> · Buổi lẻ phát sinh <strong>{formatCurrencyVND(cls.extraSessionFee)}</strong></>}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => onEnroll(cls)}>
                  <UserPlus className="h-4 w-4" /> Xếp học viên
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => onEdit(cls)}>
                  <Edit3 className="h-4 w-4" /> Sửa ca
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link href={`/coach/classes/${cls.id}`}><CalendarCheck className="h-4 w-4" /> Điểm danh</Link>
                </Button>
                <Button type="button" variant="outline" size="sm" className="text-red-700 hover:text-red-800" onClick={() => onDelete(cls)}>
                  <Trash2 className="h-4 w-4" /> Xóa ca
                </Button>
              </div>
            </div>
          </details>
        ))}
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
