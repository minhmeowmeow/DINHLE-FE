import { useState } from "react"
import { Users } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { formatClassHours, formatWeekdays, type TrainingClassItem } from "@/lib/training-api"

type Enrollment = TrainingClassItem["students"][number]

function ClassRoster({ classes }: { classes: TrainingClassItem[] }) {
  const [classId, setClassId] = useState("")
  const selectedClasses = classId ? classes.filter((cls) => String(cls.id) === classId) : classes
  const roster = new Map<string, { student: Enrollment; enrollments: { cls: TrainingClassItem; student: Enrollment }[] }>()

  for (const cls of selectedClasses) {
    for (const student of cls.students) {
      const entry = roster.get(student.userId)
      if (entry) {
        entry.enrollments.push({ cls, student })
      } else {
        roster.set(student.userId, { student, enrollments: [{ cls, student }] })
      }
    }
  }

  const students = [...roster.values()].sort((first, second) => first.student.studentCode.localeCompare(second.student.studentCode, "vi", { numeric: true }))

  return (
    <div className="min-w-0 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm font-semibold text-zinc-700">{students.length} học viên</p>
        {classes.length > 1 && (
          <label className="flex min-w-0 flex-wrap items-center gap-2 text-sm text-zinc-700">
            Ca học
            <select name="classSession" value={classId} onChange={(event) => setClassId(event.target.value)} className="min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2.5 py-2 text-base sm:w-auto sm:max-w-80 sm:text-sm">
              <option value="">Tất cả ca</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  {formatClassHours(cls) || cls.name}{cls.court ? ` · ${cls.court.name}` : ""}{!cls.isActive ? " · Ngừng mở" : ""}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {students.length === 0 ? (
        <p className="rounded-lg border border-border bg-muted/50 p-4 text-sm text-muted-foreground">Chưa có học viên ghi danh.</p>
      ) : (
        <ul aria-label="Học viên ghi danh" className="divide-y divide-border rounded-xl border border-border">
          {students.map(({ student, enrollments }) => (
            <li key={student.userId} className="grid gap-1.5 p-3 [contain-intrinsic-size:auto_5rem] [content-visibility:auto] sm:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
              <p className="min-w-0 break-words text-sm font-semibold text-zinc-900">
                {student.fullName}
                <span translate="no" className="block text-xs font-medium tabular-nums text-primary">{student.studentCode}</span>
              </p>
              <div className="min-w-0 space-y-1 wrap-break-word text-sm text-muted-foreground">
                {enrollments.map(({ cls, student: enrollment }) => (
                  <p key={cls.id}>
                    {cls.classType === "monthly" ? (
                      <>Học {formatClassHours(cls, enrollment.registeredWeekdays)}{enrollment.makeupWeekdays.length > 0 && ` · Bù ${formatWeekdays(enrollment.makeupWeekdays)}`}</>
                    ) : (
                      <>Gói {enrollment.packageTotalSessions ?? 10} buổi · {formatClassHours(cls)}</>
                    )}
                    {cls.court && ` · ${cls.court.name}`}
                    {!cls.isActive && " · Ngừng mở"}
                  </p>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ClassRosterDialog({ className, branchName, classes }: { className: string; branchName: string; classes: TrainingClassItem[] }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button type="button" variant="outline">
          <Users aria-hidden /> Danh sách học viên
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader className="min-w-0 wrap-break-word pr-10 text-left">
          <DialogTitle>Danh sách học viên</DialogTitle>
          <DialogDescription>{[className, branchName].filter(Boolean).join(" · ")}</DialogDescription>
        </DialogHeader>
        <ClassRoster classes={classes} />
      </DialogContent>
    </Dialog>
  )
}
