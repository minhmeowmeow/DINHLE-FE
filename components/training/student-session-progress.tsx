import { CalendarCheck, CalendarDays, GraduationCap, ShieldCheck } from "lucide-react"
import { formatCurrencyVND } from "@/lib/training-api"

interface SessionSummary {
  trainingMode?: "monthly" | "private"
  packageTotalSessions: number | null
  packageAttendedSessions: number
  packageRemainingSessions: number | null
  packageExtraSessions: number
  packageProgressPercent: number | null
  totalAttended: number
  priorAttendedSessions: number
  recordedAttendedSessions: number
  pendingMakeupsCount?: number
  reservedCredits?: number
}

interface CurrentMonthSchedule {
  month: string
  scheduledSessions: number
  scheduledDates: string[]
  midMonthApplied: boolean
  effectiveStartDate: string | null
  estimatedMonthlyTuition: number
}

export function StudentSessionProgress({
  summary,
  currentMonthSchedule,
}: {
  summary: SessionSummary
  currentMonthSchedule?: CurrentMonthSchedule | null
}) {
  if (summary.trainingMode === "monthly") {
    return (
      <section aria-labelledby="student-monthly-schedule" className="space-y-4">
        <h2 id="student-monthly-schedule" className="text-lg font-bold text-zinc-900">
          Lịch học &amp; Quyền lợi trong tháng {currentMonthSchedule?.month || ""}
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-primary/20 bg-white p-5">
            <CalendarDays className="mb-3 h-6 w-6 text-primary" />
            <p className="text-sm font-semibold text-muted-foreground">
              Tổng buổi theo lịch tháng này
            </p>
            <p className="mt-2 text-3xl font-extrabold text-primary">
              {currentMonthSchedule?.scheduledSessions ?? 0}
              <span className="ml-1.5 text-base font-medium text-foreground">buổi</span>
            </p>
            {currentMonthSchedule && (
              <p className="mt-1 text-xs text-zinc-500">
                Học phí lịch tháng:{" "}
                <strong>{formatCurrencyVND(currentMonthSchedule.estimatedMonthlyTuition)}</strong>
                {currentMonthSchedule.midMonthApplied && currentMonthSchedule.effectiveStartDate
                  ? ` (tính từ ${currentMonthSchedule.effectiveStartDate})`
                  : ""}
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-primary/20 bg-white p-5">
            <CalendarCheck className="mb-3 h-6 w-6 text-emerald-600" />
            <p className="text-sm font-semibold text-muted-foreground">Tổng buổi đã tham gia</p>
            <p className="mt-2 text-3xl font-extrabold text-emerald-700">
              {summary.totalAttended}
              <span className="ml-1.5 text-base font-medium text-foreground">buổi</span>
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              Tính cả buổi chính khóa, học bù &amp; buổi lẻ
            </p>
          </div>

          <div className="rounded-2xl border border-primary/20 bg-white p-5">
            <ShieldCheck className="mb-3 h-6 w-6 text-amber-600" />
            <p className="text-sm font-semibold text-muted-foreground">Học bù &amp; Bảo lưu</p>
            <p className="mt-2 text-3xl font-extrabold text-amber-700">
              {(summary.pendingMakeupsCount ?? 0) + (summary.reservedCredits ?? 0)}
              <span className="ml-1.5 text-base font-medium text-foreground">buổi</span>
            </p>
            <p className="mt-1 text-xs text-zinc-500">
              {summary.pendingMakeupsCount ?? 0} chờ học bù · {summary.reservedCredits ?? 0} bảo lưu
            </p>
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-white p-5 text-xs sm:text-sm text-zinc-600 space-y-1.5">
          <p>
            • <strong>Quy tắc tính học phí tháng:</strong> Đếm đúng số ngày thực tế trong tháng dương lịch theo các thứ cố định bạn đã đăng ký (vào giữa tháng tính từ ngày đi học đầu tiên kéo dài đến hết tháng).
          </p>
          <p>
            • <strong>Nghỉ bận việc:</strong> Được sắp xếp <strong>học bù</strong> vào các buổi khác của lớp hoặc <strong>bảo lưu</strong> sang kỳ tiếp theo, đảm bảo không mất quyền lợi.
          </p>
          <p>
            • <strong>Đăng ký học thêm buổi lẻ phát sinh:</strong> Ngoài lịch cố định, chi phí mỗi buổi học thêm là <strong>150.000đ/buổi</strong> (hoàn thành vào cuối giờ học).
          </p>
        </div>
      </section>
    )
  }

  // Lớp kèm riêng: Gói 5 / 10 / 15 / 20 buổi
  const total = summary.packageTotalSessions ?? 10
  const percent = summary.packageProgressPercent ?? 0
  const cards = [
    { title: "Gói lớp riêng đăng ký", value: total, icon: GraduationCap },
    { title: "Số buổi đã học", value: summary.packageAttendedSessions, icon: CalendarCheck },
    { title: "Số buổi còn lại", value: summary.packageRemainingSessions ?? 0, icon: CalendarDays },
  ]

  return (
    <section aria-labelledby="student-package-progress" className="space-y-4">
      <h2 id="student-package-progress" className="text-lg font-bold text-zinc-900">
        Tiến độ Gói Lớp kèm riêng (5 · 10 · 15 · 20 buổi)
      </h2>
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <div key={card.title} className="rounded-2xl border border-primary/20 bg-white p-5">
            <card.icon className="mb-3 h-6 w-6 text-primary" />
            <p className="text-sm font-semibold text-muted-foreground">{card.title}</p>
            <p className="mt-2 text-3xl font-extrabold text-primary">
              {card.value}
              <span className="ml-1.5 text-base font-medium text-foreground">buổi</span>
            </p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-white p-5">
        <div className="mb-2.5 flex flex-wrap justify-between gap-2 text-sm font-semibold">
          <span>
            Đã học {summary.packageAttendedSessions} / {total} buổi
          </span>
          <span className="text-primary">{percent}% hoàn thành</span>
        </div>
        <div
          role="progressbar"
          aria-label="Tiến độ gói lớp riêng"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={Math.min(summary.packageAttendedSessions, total)}
          className="h-3 overflow-hidden rounded-full bg-accent"
        >
          <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Buổi nghỉ có phép không bị trừ vào số buổi còn lại của gói. Khi hoàn thành gói, vui lòng liên hệ quản trị viên để gia hạn gói 5 / 10 / 15 / 20 buổi tiếp theo.
        </p>
      </div>
    </section>
  )
}
