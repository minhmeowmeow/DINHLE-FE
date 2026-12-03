"use client"
import { displayBranchName } from "@/lib/brand"

import { useEffect, useRef, useState } from "react"
import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { calendarDateFromKey } from "@/lib/utils"
import Link from "next/link"
import {
  Award,
  Calendar,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  FileText,
  Lock,
  MapPin,
  RefreshCw,
  Users,
  X,
} from "lucide-react"
import { AccountAvatar } from "@/components/account-avatar"
import { Button } from "@/components/ui/button"
import { toast } from "sonner"
import { useAuth } from "@/lib/auth-context"
import {
  CoachTimetableResponse,
  formatClassHours,
  LeaveRequestItem,
  trainingApi,
  trainingCategoryLabel,
  TrainingClassItem,
  WEEKDAY_LABELS,
} from "@/lib/training-api"

function shiftDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

export default function CoachDashboardPage() {
  const { user, updateProfile } = useAuth()
  const [editingName, setEditingName] = useState(false)
  const [draftName, setDraftName] = useState("")
  const [savingName, setSavingName] = useState(false)
  const [classes, setClasses] = useState<TrainingClassItem[]>([])
  const [timetable, setTimetable] = useState<CoachTimetableResponse | null>(null)
  const [weekAnchor, setWeekAnchor] = useState<string | undefined>(undefined)
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequestItem[]>([])
  const [leaveFilter, setLeaveFilter] = useState<"pending" | "approved" | "all">("pending")
  const [actingLeaveId, setActingLeaveId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const today = useBusinessDate()
  const todayDow = new Date(today).getUTCDay()
  const requestSeq = useRef(0)

  const load = async (targetWeek = weekAnchor, background = false) => {
    const request = ++requestSeq.current
    if (!background) setLoading(true)
    const [clsList, tt, leaves] = await Promise.all([
      trainingApi.getCoachClasses(),
      trainingApi.getCoachTimetable(targetWeek),
      trainingApi.getLeaveRequests(),
    ])
    if (request !== requestSeq.current) return
    setClasses(clsList)
    setTimetable(tt)
    setLeaveRequests(leaves)
    setLoading(false)
  }

  useEffect(() => {
    void load(weekAnchor)
  }, [today, weekAnchor])
  useLiveRefresh(() => load(weekAnchor, true), 15000, !loading && !actingLeaveId)

  const changeWeek = (deltaDays: number | null) => {
    const nextWeek =
      deltaDays === null
        ? undefined
        : shiftDays(timetable?.weekStart || today, deltaDays)
    setWeekAnchor(nextWeek)
  }

  const handleReviewLeave = async (id: string, action: "approve" | "reject") => {
    setActingLeaveId(id)
    const res = await trainingApi.reviewLeaveRequest(id, action)
    setActingLeaveId(null)
    if (res.success) {
      await load(weekAnchor)
    }
  }

  const todayClasses = classes.filter((c) => c.weekdays?.includes(todayDow))
  const pendingLeavesCount = leaveRequests.filter((r) => r.status === "pending").length
  const filteredLeaves = leaveRequests.filter((r) =>
    leaveFilter === "all" ? true : r.status === leaveFilter,
  )

  return (
    <div className="space-y-6">
      {/* Coach Profile Hero */}
      <div className="rounded-3xl bg-gradient-to-br from-brand-surface to-primary text-white p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
          <AccountAvatar
            size="hero"
            variant="hero"
            fallbackName={user?.fullName || "Huấn luyện viên"}
          />
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-bold text-brand-highlight">
              <Award className="h-3.5 w-3.5" />
              Huấn luyện viên · @{user?.username || "coach"}
            </div>
            {editingName ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault()
                  const trimmed = draftName.trim()
                  if (!trimmed || savingName) return
                  setSavingName(true)
                  const res = await updateProfile({ fullName: trimmed })
                  setSavingName(false)
                  if (res.success) {
                    toast.success("Đã cập nhật tên hiển thị")
                    setEditingName(false)
                  } else {
                    toast.error(res.error || "Không thể cập nhật tên hiển thị")
                  }
                }}
                className="flex flex-wrap items-center gap-2"
              >
                <input
                  type="text"
                  required
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nhập tên hiển thị của bạn"
                  className="h-10 min-w-[220px] rounded-xl border border-white/30 bg-white/95 px-3 text-sm font-bold text-zinc-900 outline-none focus:ring-2 focus:ring-white"
                  autoFocus
                />
                <Button
                  type="submit"
                  size="sm"
                  disabled={savingName}
                  className="h-10 rounded-xl bg-white text-red-700 hover:bg-red-50 font-bold"
                >
                  <Check className="h-4 w-4 mr-1" />
                  {savingName ? "Đang lưu..." : "Lưu"}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={savingName}
                  onClick={() => setEditingName(false)}
                  className="h-10 rounded-xl text-white/85 hover:bg-white/15 hover:text-white"
                >
                  Hủy
                </Button>
              </form>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-extrabold truncate">
                  {user?.fullName || "Thời khóa biểu & Điểm danh Huấn luyện viên"}
                </h1>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(user?.fullName || "")
                    setEditingName(true)
                  }}
                  title="Sửa tên hiển thị"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white/90 hover:bg-white/20 transition"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Sửa tên
                </button>
              </div>
            )}
            <p className="text-sm text-white/85">
              Hôm nay là <strong>{WEEKDAY_LABELS[todayDow]}</strong> (
              {calendarDateFromKey(today).toLocaleDateString("vi-VN")}) · Bạn có{" "}
              <strong>{todayClasses.length}</strong> ca dạy hôm nay · Phụ trách{" "}
              <strong>{classes.length}</strong> lớp.
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          onClick={() => load(weekAnchor)}
          className="h-11 shrink-0 rounded-xl border-white/30 bg-white/10 text-white hover:bg-white/20 hover:text-white"
        >
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Làm mới dữ liệu
        </Button>
      </div>

      {/* 1. THỜI KHÓA BIỂU TUẦN (Thứ 2 -> Chủ nhật) */}
      <section className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        <div className="px-5 py-4 bg-muted/60 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-5 w-5 text-red-600" />
            <div>
              <h2 className="text-base font-bold text-zinc-900">
                Thời khóa biểu giảng dạy theo tuần
              </h2>
              {timetable && (
                <p className="text-xs text-zinc-500">
                  Tuần từ <strong>{timetable.weekStart}</strong> đến{" "}
                  <strong>{timetable.weekEnd}</strong> · Sĩ số từng ca tự động trừ đi số phiếu xin
                  nghỉ đã duyệt
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="outline"
              onClick={() => changeWeek(-7)}
              disabled={!timetable}
            >
              <ChevronLeft className="h-4 w-4 mr-1" />
              Tuần trước
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => changeWeek(null)}
              className="font-semibold"
            >
              Tuần này
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => changeWeek(7)}
              disabled={!timetable}
            >
              Tuần sau
              <ChevronRight className="h-4 w-4 ml-1" />
            </Button>
          </div>
        </div>

        {!timetable ? (
          <div className="p-10 text-center text-sm text-zinc-400">
            Đang tải thời khóa biểu tuần...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 divide-y md:divide-y-0 md:divide-x divide-border">
            {timetable.days.map((day) => (
              <div
                key={day.date}
                className={`p-3 flex flex-col min-h-[210px] ${
                  day.isToday ? "bg-red-50/40" : "bg-white"
                }`}
              >
                <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-border">
                  <div>
                    <p
                      className={`text-xs font-extrabold uppercase ${
                        day.isToday ? "text-red-700" : "text-zinc-700"
                      }`}
                    >
                      {WEEKDAY_LABELS[day.weekday]}
                    </p>
                    <p className="text-[11px] font-mono text-zinc-500">
                      {day.date.slice(8, 10)}/{day.date.slice(5, 7)}
                    </p>
                  </div>
                  {day.isToday && (
                    <span className="rounded-full bg-red-600 text-white px-2 py-0.5 text-[10px] font-bold">
                      Hôm nay
                    </span>
                  )}
                </div>

                {day.slots.length === 0 ? (
                  <div className="flex-1 flex items-center justify-center text-xs text-zinc-300 italic">
                    Không có ca dạy
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {day.slots.map((slot) => (
                      <Link
                        key={`${slot.classId}-${slot.date}-${slot.timeStart}`}
                        href={`/coach/classes/${slot.classId}?date=${slot.date}`}
                        className="block rounded-xl border border-border bg-white p-2.5 shadow-2xs hover:border-red-400 hover:shadow-sm transition-all space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-red-700">
                            <Clock className="h-3 w-3" />
                            {slot.timeStart}–{slot.timeEnd}
                          </span>
                          {slot.sessionStatus === "cancelled" || slot.sessionStatus === "moved" ? (
                            <span className="rounded bg-red-50 px-1.5 py-0.5 text-[10px] font-bold text-red-800">
                              {slot.sessionStatus === "cancelled" ? "Đã hủy" : "Đã dời"}
                            </span>
                          ) : slot.sessionStatus === "finalized" ? (
                            <span className="rounded bg-emerald-100 text-emerald-800 px-1.5 py-0.5 text-[10px] font-bold">
                              Đã chốt
                            </span>
                          ) : slot.sessionStatus === "in_progress" ? (
                            <span className="rounded bg-sky-100 text-sky-800 px-1.5 py-0.5 text-[10px] font-bold">
                              Đang mở
                            </span>
                          ) : slot.canOpenNow ? (
                            <span className="rounded bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-bold">
                              Đến giờ
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-0.5 rounded bg-zinc-100 text-zinc-500 px-1.5 py-0.5 text-[10px] font-semibold">
                              <Lock className="h-2.5 w-2.5" /> Chờ giờ
                            </span>
                          )}
                        </div>

                        <p className="text-xs font-bold text-zinc-900 leading-snug">
                          {slot.className}
                        </p>
                        {slot.movedTo && (
                          <p className="text-[11px] text-red-800">Dời sang {slot.movedTo.split("-").reverse().join("/")}</p>
                        )}
                        <p className="text-[11px] text-zinc-500 truncate">
                          {displayBranchName(slot.branchName)}
                          {slot.courtName ? ` · ${slot.courtName}` : ""}
                        </p>

                        <div className="pt-1 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-zinc-800">
                            Sĩ số: {slot.effectiveHeadcount} HV
                          </span>
                          {slot.approvedLeaveCount > 0 && (
                            <span className="rounded bg-red-50 text-red-700 px-1.5 py-0.5 text-[10px] font-bold">
                              −{slot.approvedLeaveCount} nghỉ phép
                            </span>
                          )}
                          {slot.pendingLeaveCount > 0 && (
                            <span className="rounded bg-amber-50 text-amber-800 px-1.5 py-0.5 text-[10px] font-bold">
                              {slot.pendingLeaveCount} chờ duyệt
                            </span>
                          )}
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. DUYỆT PHIẾU XIN NGHỈ PHÉP CỦA HỌC VIÊN THUỘC LỚP MÌNH DẠY (HLV chỉ duyệt/từ chối, không có nút Hủy) */}
      <section className="rounded-2xl border border-border bg-white p-5 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FileText className="h-5 w-5 text-red-600" />
            <div>
              <h2 className="text-base font-bold text-zinc-900">
                Phiếu xin nghỉ phép của học viên lớp phụ trách
                {pendingLeavesCount > 0 && (
                  <span className="ml-2 rounded-full bg-red-600 text-white px-2.5 py-0.5 text-xs font-bold">
                    {pendingLeavesCount} chờ duyệt
                  </span>
                )}
              </h2>
              <p className="text-xs text-zinc-500">
                Khi duyệt phiếu xin nghỉ, sĩ số buổi học hôm đó sẽ tự động được trừ đi. Chỉ Admin
                mới có quyền hủy phiếu xin nghỉ.
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-xl border border-border bg-muted p-1 text-xs">
            {(
              [
                { id: "pending", label: `Chờ duyệt (${pendingLeavesCount})` },
                { id: "approved", label: "Đã duyệt" },
                { id: "all", label: "Tất cả" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLeaveFilter(tab.id)}
                className={`rounded-lg px-3 py-1.5 font-bold transition-all ${
                  leaveFilter === tab.id
                    ? "bg-white text-red-700 shadow-2xs"
                    : "text-zinc-600 hover:text-zinc-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLeaves.length === 0 ? (
          <p className="text-sm text-zinc-400 italic py-3">
            Không có phiếu xin nghỉ nào trong mục này.
          </p>
        ) : (
          <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
            {filteredLeaves.slice(0, 15).map((lr) => (
              <div
                key={lr.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
              >
                <div className="space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                      {lr.studentCode}
                    </span>
                    <strong className="text-sm text-zinc-900">{lr.studentName}</strong>
                    <span className="text-xs text-zinc-500">· {lr.className}</span>
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                      Nghỉ ngày: {lr.leaveDate}
                    </span>
                    <span className="rounded-full bg-sky-50 text-sky-800 px-2 py-0.5 text-[11px] font-semibold">
                      {lr.preference === "reserve" ? "Nguyện vọng: Bảo lưu" : "Nguyện vọng: Học bù"}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600">
                    Lý do: <strong>{lr.reason}</strong>
                    {lr.reviewedBy && (
                      <span className="text-zinc-400">
                        {" "}
                        · Xử lý bởi {lr.reviewedBy.fullName}
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {lr.status === "pending" ? (
                    <>
                      <Button
                        size="sm"
                        disabled={actingLeaveId === lr.id}
                        onClick={() => handleReviewLeave(lr.id, "approve")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Duyệt nghỉ (−1 sĩ số)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actingLeaveId === lr.id}
                        onClick={() => handleReviewLeave(lr.id, "reject")}
                        className="border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold"
                      >
                        <X className="h-3.5 w-3.5 mr-1" />
                        Từ chối
                      </Button>
                    </>
                  ) : lr.status === "approved" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-3 py-1 text-xs font-bold">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Đã duyệt (Đã trừ sĩ số)
                    </span>
                  ) : lr.status === "rejected" ? (
                    <span className="rounded-full bg-zinc-100 text-zinc-600 px-3 py-1 text-xs font-semibold">
                      Đã từ chối
                    </span>
                  ) : (
                    <span className="rounded-full bg-red-50 text-red-700 px-3 py-1 text-xs font-semibold">
                      Admin đã hủy phiếu
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 3. DANH SÁCH LỚP PHỤ TRÁCH (Không hiển thị bất kỳ giá tiền nào cho HLV) */}
      <section className="space-y-3">
        <h2 className="text-lg font-bold text-zinc-900">Danh sách lớp được phân công</h2>

        {loading ? (
          <div className="rounded-2xl border bg-white p-12 text-center text-zinc-400">
            Đang tải danh sách lớp được phân công...
          </div>
        ) : classes.length === 0 ? (
          <div className="rounded-2xl border bg-white p-12 text-center text-zinc-500">
            Hiện chưa có lớp học nào được Admin phân công cho tài khoản của bạn.
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {classes.map((cls) => {
              const isToday = cls.weekdays?.includes(todayDow)
              return (
                <div
                  key={cls.id}
                  className={`rounded-2xl border bg-white p-6 shadow-sm flex flex-col justify-between transition-all ${
                    isToday ? "border-red-500 ring-2 ring-red-500/15" : "border-border"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex rounded-full px-3 py-0.5 text-xs font-bold ${
                          cls.classType === "private"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-red-100 text-red-800"
                        }`}
                      >
                        {trainingCategoryLabel(cls.classType, cls.audience, cls.groupType, cls.isGaChien)}
                      </span>
                      {isToday && (
                        <span className="rounded-full bg-red-100 text-red-700 px-2.5 py-0.5 text-xs font-bold">
                          ● Có lịch hôm nay
                        </span>
                      )}
                    </div>

                    <p className="text-xs font-mono text-zinc-400 mt-2">{cls.code}</p>
                    <h3 className="text-xl font-bold text-zinc-900">{cls.name}</h3>

                    <div className="mt-4 space-y-2 text-sm text-zinc-600">
                      <div className="flex items-center gap-2">
                        <Clock className="h-4 w-4 text-zinc-400" />
                        <strong>{formatClassHours(cls)}</strong>
                      </div>
                      <div className="flex items-center gap-2">
                        <MapPin className="h-4 w-4 text-zinc-400" />
                        <span>
                          {displayBranchName(cls.branch?.name ?? "")}{" "}
                          {cls.courts && cls.courts.length > 0
                            ? `· ${cls.courts.map((c) => c.name).join(", ")}`
                            : cls.court
                              ? `· ${cls.court.name}`
                              : ""}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-zinc-400" />
                        <span>
                          Tổng sĩ số ghi danh: <strong>{cls.enrolledCount}</strong>{" "}
                          học viên
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-border">
                    <Link href={`/coach/classes/${cls.id}`} className="block">
                      <Button className="w-full bg-brand-surface hover:bg-primary-hover text-white font-semibold">
                        <CalendarCheck className="h-4 w-4 mr-2" />
                        Vào sổ điểm danh &amp; Lịch sử sĩ số
                      </Button>
                    </Link>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
