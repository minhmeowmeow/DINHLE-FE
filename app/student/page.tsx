"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import {
  CalendarCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  Lock,
  LogOut,
  QrCode,
  RefreshCw,
  RotateCcw,
  Send,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { RouteGuard } from "@/components/route-guard"
import { SepayTuitionModal } from "@/components/training/sepay-tuition-modal"
import { TrainingNotificationBell } from "@/components/training/training-notification-bell"
import { AccountAvatar } from "@/components/account-avatar"
import { StudentSessionProgress } from "@/components/training/student-session-progress"
import { useAuth } from "@/lib/auth-context"
import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { getBusinessDate } from "@/lib/utils"
import {
  formatClassHours,
  formatCurrencyVND,
  formatTuitionPaidAt,
  LeaveRequestItem,
  trainingApi,
  TuitionStatementItem,
} from "@/lib/training-api"

const studentZaloGroups = {
  adult: {
    label: "Nhóm Zalo lớp Lớn",
    href: "https://zalo.me/g/oaobax190?joinSrc=9",
    qrImage: "/training/zalo-qr-lop-lon.png",
  },
  kid: {
    label: "Nhóm Zalo lớp Nhí",
    href: "https://zalo.me/g/ljvegj656",
    qrImage: "/training/zalo-qr-lop-nhi.png",
  },
}

export default function StudentPortalPage() {
  return (
    <RouteGuard requiredRole="student">
      <StudentPortalContent />
    </RouteGuard>
  )
}

function StudentPortalContent() {
  const { logout } = useAuth()
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [portal, setPortal] = useState<Awaited<ReturnType<typeof trainingApi.getMyPortal>>["data"] | null>(null)
  const profile = portal?.profile
  const zaloGroup = profile?.trainingMode === "monthly" && !profile.isGaChien
    ? studentZaloGroups[profile.audience]
    : null
  const [payTarget, setPayTarget] = useState<TuitionStatementItem | null>(null)
  const [checkingOutMonth, setCheckingOutMonth] = useState<string | null>(null)
  const [renewMonth, setRenewMonth] = useState("")
  const [renewQuota, setRenewQuota] = useState<5 | 10 | 15 | 20>(10)
  const [renewNote, setRenewNote] = useState("")
  const [renewing, setRenewing] = useState(false)
  const [renewFeedback, setRenewFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)

  const [leaveClassId, setLeaveClassId] = useState<number>(0)
  const today = useBusinessDate()
  const [chosenLeaveDate, setLeaveDate] = useState<string>()
  const leaveDate = chosenLeaveDate ?? today
  const [leaveReason, setLeaveReason] = useState("")
  const [leavePreference, setLeavePreference] = useState<"makeup" | "reserve">("makeup")
  const [submittingLeave, setSubmittingLeave] = useState(false)
  const [leaveFeedback, setLeaveFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(
    null,
  )

  const load = async (background = false) => {
    if (!background) setLoading(true)
    const res = await trainingApi.getMyPortal()
    if (res.success && res.data) {
      setPortal(res.data)
      const firstClass = res.data.classes[0]?.id
      if (firstClass) setLeaveClassId((previous) => previous || firstClass)
      const suggestedMonth = res.data.renewalStatus?.nextSuggestedMonth || today.slice(0, 7)
      setRenewMonth((prev) => prev || suggestedMonth)
      const curQuota = res.data.profile?.packageTotalSessions
      if (curQuota === 5 || curQuota === 10 || curQuota === 15 || curQuota === 20) {
        setRenewQuota((prev) => prev || curQuota)
      }
    }
    setLoading(false)
  }

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!leaveClassId || !leaveDate || !leaveReason.trim()) return
    setSubmittingLeave(true)
    setLeaveFeedback(null)
    const res = await trainingApi.createLeaveRequest({
      classId: leaveClassId,
      leaveDate,
      reason: leaveReason.trim(),
      preference: leavePreference,
    })
    setSubmittingLeave(false)
    if (!res.success) {
      setLeaveFeedback({ type: "err", text: res.message || "Không thể gửi phiếu xin nghỉ" })
      return
    }
    setLeaveReason("")
    setLeaveFeedback({
      type: "ok",
      text: "Đã gửi phiếu xin nghỉ về Admin! Khi được Admin hoặc HLV duyệt, sĩ số buổi học hôm đó sẽ được cập nhật.",
    })
    load()
  }

  const handleCheckoutMonth = async (month?: string) => {
    setCheckingOutMonth(month || "latest")
    const res = await trainingApi.checkoutMyTuitionSepay(month)
    setCheckingOutMonth(null)
    if (res.success && res.data && res.data.invoice) {
      setPayTarget(res.data)
      load()
    }
  }

  const handleRenewSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!portal || renewing) return
    setRenewing(true)
    setRenewFeedback(null)
    const isPrivate = portal.profile.trainingMode === "private"
    const res = await trainingApi.renewMyTraining(
      isPrivate
        ? { packageTotalSessions: renewQuota, note: renewNote.trim() || undefined }
        : { month: renewMonth || today.slice(0, 7), note: renewNote.trim() || undefined },
    )
    setRenewing(false)
    if (!res.success || !res.data) {
      setRenewFeedback({ type: "err", text: res.message || "Không thể gia hạn lúc này" })
      return
    }
    setRenewNote("")
    setRenewFeedback({
      type: "ok",
      text: isPrivate
        ? `Đã gia hạn gói mới ${res.data.quota ?? renewQuota} buổi! Vui lòng thanh toán học phí bên dưới.`
        : `Đã gia hạn học phí tháng ${res.data.periodMonth}! Vui lòng thanh toán học phí bên dưới.`,
    })
    if (res.data.statement?.invoice) {
      setPayTarget(res.data.statement)
    }
    load()
  }

  useEffect(() => {
    load()
  }, [])
  useLiveRefresh(() => load(true), 15000, !loading && !submittingLeave && !checkingOutMonth)

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-brand-surface pt-[env(safe-area-inset-top)] text-white shadow-md">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3 sm:h-20 sm:px-6">
          <Link href="/student" className="flex min-w-0 items-center gap-2 sm:gap-3">
            <BrandLogo className="size-10 sm:size-14" sizes="(max-width: 639px) 40px, 56px" />
            <div className="min-w-0">
              <BrandWordmark className="h-auto w-[6.5rem] max-w-full text-white sm:h-11 sm:w-auto" />
              <span className="ml-2 hidden md:inline-flex rounded-md bg-red-500/20 border border-red-400/30 px-2 py-0.5 text-xs font-bold text-red-100">
                Sổ Học viên
              </span>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <AccountAvatar />
            <TrainingNotificationBell darkTrigger />
            <Button
              size="sm"
              variant="ghost"
              onClick={() => load()}
              aria-label="Làm mới hồ sơ"
              className="size-11 px-0 text-white/80 hover:bg-white/10 hover:text-white"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                logout()
                router.push("/login?portal=training")
              }}
              aria-label="Đăng xuất"
              className="size-11 px-0 text-red-300 hover:bg-red-500/20 hover:text-white sm:w-auto sm:px-3"
            >
              <LogOut className="size-4" aria-hidden />
              <span className="hidden sm:inline">Đăng xuất</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 space-y-6">
        {loading || !portal ? (
          <div className="rounded-2xl border bg-white p-12 text-center text-zinc-400">
            Đang tải hồ sơ học viên...
          </div>
        ) : (
          <>
            {/* Profile & Locked Price Hero */}
            <div className="rounded-3xl bg-gradient-to-br from-brand-surface to-primary text-white p-6 sm:p-8 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex flex-col sm:flex-row sm:items-center gap-5 min-w-0">
                <AccountAvatar
                  size="hero"
                  variant="hero"
                  fallbackName={portal.profile.fullName}
                  srcOverride={user?.avatarUrl ?? portal.profile.avatarUrl}
                />
                <div className="space-y-2 min-w-0">
                  <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/15 px-3 py-1 text-xs font-mono font-bold text-brand-highlight">
                    <GraduationCap className="h-4 w-4" />
                    Mã học viên: {portal.profile.studentCode}
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-extrabold">{portal.profile.fullName}</h1>
                  <p className="text-sm text-white/85">
                    Hình thức: <strong>{portal.profile.programLabel}</strong>
                    {portal.profile.guardianName
                      ? ` · Phụ huynh: ${portal.profile.guardianName}`
                      : ""}
                  </p>
                  <p className="text-xs text-white/70">
                    {portal.profile.trainingMode === "private"
                      ? `Ngày bắt đầu gói: ${getBusinessDate(new Date(portal.profile.packageStartedAt))}`
                      : `Ngày bắt đầu tham gia: ${portal.profile.startDate}`}
                  </p>
                  {zaloGroup && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button asChild variant="outline" className="h-11 gap-2 rounded-xl border-white bg-white text-zinc-900 hover:bg-sky-50">
                        <a href={zaloGroup.href} target="_blank" rel="noopener noreferrer">
                          <Image src="/brand/zalo-icon.png" alt="" width={24} height={24} />
                          {zaloGroup.label}
                          <ExternalLink aria-hidden className="size-3.5 text-zinc-500" />
                        </a>
                      </Button>
                      <Dialog>
                        <DialogTrigger asChild>
                          <Button variant="outline" className="h-11 rounded-xl border-white/40 bg-white/10 text-white hover:bg-white/20 hover:text-white">
                            <QrCode aria-hidden className="size-4" />
                            Xem mã QR
                          </Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-md">
                          <DialogHeader className="pr-9 text-left">
                            <DialogTitle>{zaloGroup.label}</DialogTitle>
                            <DialogDescription>Quét mã bằng Zalo để tham gia nhóm.</DialogDescription>
                          </DialogHeader>
                          <Image
                            src={zaloGroup.qrImage}
                            alt={`Mã QR tham gia ${zaloGroup.label}`}
                            width={1260}
                            height={1920}
                            className="mx-auto h-auto max-h-[68dvh] w-full rounded-lg object-contain"
                          />
                          <Button asChild>
                            <a href={zaloGroup.href} target="_blank" rel="noopener noreferrer">
                              Mở nhóm Zalo <ExternalLink aria-hidden className="size-4" />
                            </a>
                          </Button>
                        </DialogContent>
                      </Dialog>
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl bg-white/10 border border-red-400/30 p-4 backdrop-blur-sm min-w-[230px]">
                <p className="text-xs uppercase tracking-wider text-red-200 font-semibold flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Đơn giá học phí của bạn
                </p>
                <p className="text-2xl font-extrabold text-white mt-1">
                  {formatCurrencyVND(portal.profile.lockedPricePerSession)}
                  <span className="text-sm font-normal text-white/70"> / buổi</span>
                </p>
                <p className="text-[11px] text-white/65 mt-1">
                  {portal.profile.trainingMode === "monthly"
                    ? "Thu theo số thứ thực tế trong tháng dương lịch"
                    : `Áp dụng cho gói ${portal.profile.packageTotalSessions ?? 10} buổi`}
                </p>
              </div>
            </div>

            <StudentSessionProgress
              summary={portal.summary}
              currentMonthSchedule={portal.currentMonthSchedule}
            />

            {/* Enrolled Classes & Registered Schedule */}
            <div className="rounded-2xl border border-border bg-white p-5 space-y-3">
              <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                <Clock className="h-4 w-4 text-red-600" /> Lớp học &amp; Lịch đăng ký cố định
              </h2>
              {portal.classes.length === 0 ? (
                <p className="text-sm text-zinc-400 italic">
                  Hiện bạn chưa được xếp vào lớp học nào.
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2">
                  {portal.classes.map((c) => (
                    <div key={c.id} id={`notification-class-${c.id}`} className="rounded-xl border border-border bg-muted p-4 space-y-1">
                      <p className="font-bold text-zinc-900">{c.name}</p>
                      {c.classType === "monthly" ? (
                        <>
                          <p className="text-xs text-zinc-700">
                            📅 Lịch đi học cố định:{" "}
                            <strong className="text-red-700">
                              {formatClassHours(c, c.registeredWeekdays)}
                            </strong>
                          </p>
                          {c.makeupWeekdays?.length > 0 && (
                            <p className="text-xs text-zinc-600">
                              🔄 Lịch đi học bù khi nghỉ:{" "}
                              <strong>{formatClassHours(c, c.makeupWeekdays)}</strong>
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-zinc-700">
                          📅 Lịch lớp riêng: {formatClassHours(c)}
                        </p>
                      )}
                      {c.sessionOverrides?.map(({ date, timeStart, timeEnd, courtName, status, movedTo, isClassMakeup }) => (
                        <p key={date} className={`rounded-lg px-2 py-1 text-xs font-medium ${status === "cancelled" ? "bg-red-50 text-red-900" : "bg-blue-50 text-blue-900"}`}>
                          {status === "cancelled"
                            ? `Đã hủy buổi ngày ${date.split("-").reverse().join("/")}`
                            : status === "moved" && movedTo
                              ? `Buổi ngày ${date.split("-").reverse().join("/")} dời sang ${movedTo.split("-").reverse().join("/")}`
                              : `${isClassMakeup ? "Học bù ngày" : "Lịch đổi ngày"} ${date.split("-").reverse().join("/")} · ${timeStart}–${timeEnd}${courtName ? ` · ${courtName}` : ""}`}
                        </p>
                      ))}
                      <p className="text-xs text-zinc-500">👨‍🏫 HLV: {c.coachName}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Phiếu xin nghỉ phép buổi học */}
            {portal.classes.length > 0 && (
              <div className="rounded-2xl border border-border bg-white p-5 space-y-4">
                <div>
                  <h2 className="text-base font-bold text-zinc-900 flex items-center gap-2">
                    <FileText className="h-4 w-4 text-red-600" />
                    Gửi Phiếu xin nghỉ phép buổi học
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Phiếu xin nghỉ được gửi về Admin và xét duyệt bởi Admin hoặc HLV phụ trách lớp.
                    Khi được duyệt, sĩ số buổi học ngày đó sẽ tự động được trừ đi.
                  </p>
                </div>

                <form
                  onSubmit={handleSubmitLeave}
                  className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end bg-muted/50 p-4 rounded-xl border border-border"
                >
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Chọn lớp học *
                    </label>
                    <select
                      value={leaveClassId}
                      onChange={(e) => setLeaveClassId(Number(e.target.value))}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
                    >
                      {portal.classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({formatClassHours(c)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Ngày xin nghỉ *
                    </label>
                    <input
                      type="date"
                      required
                      min={today}
                      value={leaveDate}
                      onChange={(e) => setLeaveDate(e.target.value)}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Nguyện vọng bù / bảo lưu
                    </label>
                    <select
                      value={leavePreference}
                      onChange={(e) => setLeavePreference(e.target.value as "makeup" | "reserve")}
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
                    >
                      <option value="makeup">Đi học bù vào buổi khác</option>
                      <option value="reserve">Bảo lưu buổi học sang kỳ sau</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2 lg:col-span-4 flex flex-col sm:flex-row gap-2.5">
                    <input
                      type="text"
                      required
                      placeholder="Nhập lý do xin nghỉ phép (VD: bận thi ở trường, việc gia đình...)"
                      value={leaveReason}
                      onChange={(e) => setLeaveReason(e.target.value)}
                      className="flex-1 rounded-xl border border-border bg-white px-3.5 py-2 text-xs"
                    />
                    <Button
                      type="submit"
                      disabled={submittingLeave || !leaveReason.trim()}
                      className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold shrink-0"
                    >
                      <Send className="h-3.5 w-3.5 mr-1.5" />
                      {submittingLeave ? "Đang gửi..." : "Gửi phiếu xin nghỉ"}
                    </Button>
                  </div>
                </form>

                {leaveFeedback && (
                  <div
                    className={`rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                      leaveFeedback.type === "ok"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {leaveFeedback.text}
                  </div>
                )}

                {portal.leaveRequests?.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-bold text-zinc-700">
                      Lịch sử phiếu xin nghỉ đã gửi ({portal.leaveRequests.length})
                    </p>
                    <div className="divide-y divide-border rounded-xl border border-border overflow-hidden">
                      {portal.leaveRequests.slice(0, 10).map((lr: LeaveRequestItem) => (
                        <div
                          key={lr.id}
                          className="px-3.5 py-2.5 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <strong>{lr.leaveDate}</strong> · {lr.className} · Lý do:{" "}
                            <span className="text-zinc-700">{lr.reason}</span>
                            <span className="text-zinc-400">
                              {" "}
                              ({lr.preference === "reserve" ? "Bảo lưu" : "Học bù"})
                            </span>
                          </div>
                          <div>
                            {lr.status === "pending" && (
                              <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 font-bold">
                                Chờ duyệt
                              </span>
                            )}
                            {lr.status === "approved" && (
                              <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 font-bold">
                                ✓ Đã duyệt (Đã trừ sĩ số)
                              </span>
                            )}
                            {lr.status === "rejected" && (
                              <span className="rounded-full bg-zinc-100 text-zinc-600 px-2.5 py-0.5 font-semibold">
                                Từ chối
                              </span>
                            )}
                            {lr.status === "cancelled" && (
                              <span className="rounded-full bg-red-50 text-red-700 px-2.5 py-0.5 font-semibold">
                                Admin đã hủy phiếu
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Pending Makeups */}
            {portal.pendingMakeups.length > 0 && (
              <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-5 space-y-2.5">
                <h2 className="text-sm font-bold text-sky-950 flex items-center gap-2">
                  <RotateCcw className="h-4 w-4 text-sky-700" />
                  Các buổi vắng đang chờ đi Học bù ({portal.pendingMakeups.length})
                </h2>
                <p className="text-xs text-sky-900">
                  Bạn hãy tham gia vào các ngày học bù của lớp (VD đăng ký T3-T5 thì bù vào T7/CN) để đảm bảo đủ số buổi trong tháng.
                </p>
                <div className="grid gap-2 sm:grid-cols-2 pt-1">
                  {portal.pendingMakeups.map((m: any) => (
                    <div
                      key={m.id}
                      className="rounded-xl bg-white border border-sky-200 px-3.5 py-2 text-xs"
                    >
                      <strong>Ngày nghỉ: {m.sessionDate}</strong> · {m.className}
                      {m.note ? <span className="text-zinc-500"> ({m.note})</span> : null}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Form Gia hạn gói / Gia hạn tháng (Không tự động gia hạn) */}
            <div className="rounded-2xl border border-border bg-white p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-zinc-900">
                    {portal.profile.trainingMode === "private"
                      ? "Gia hạn gói Lớp kèm riêng"
                      : "Gia hạn học phí theo tháng"}
                  </h2>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Hệ thống <strong>không tự động gia hạn</strong> khi hết gói hoặc sang tháng mới. Bạn chủ động gửi gia hạn tại đây khi có nhu cầu tiếp tục học.
                  </p>
                </div>
                {portal.renewalStatus?.isExpired ? (
                  <span className="rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-xs font-bold text-amber-900">
                    {portal.profile.trainingMode === "private"
                      ? "Đã hết buổi trong gói · Cần gia hạn"
                      : `Tháng ${portal.renewalStatus.currentMonth} chưa gia hạn`}
                  </span>
                ) : (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    Đang hiệu lực
                  </span>
                )}
              </div>

              <form onSubmit={handleRenewSubmit} className="space-y-3">
                {portal.profile.trainingMode === "private" ? (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-zinc-700">Chọn số buổi muốn gia hạn:</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {([5, 10, 15, 20] as const).map((q) => (
                        <button
                          key={q}
                          type="button"
                          onClick={() => setRenewQuota(q)}
                          className={`rounded-xl border px-3 py-2.5 text-left transition ${
                            renewQuota === q
                              ? "border-red-600 bg-red-50 text-red-900 ring-1 ring-red-600"
                              : "border-border bg-white hover:bg-muted/60 text-zinc-800"
                          }`}
                        >
                          <p className="text-sm font-bold">Gói {q} buổi</p>
                          <p className="text-xs text-zinc-500 mt-0.5">
                            {formatCurrencyVND(q * (portal.profile.lockedPricePerSession || 0))}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block text-xs font-semibold text-zinc-700">
                      Chọn tháng muốn gia hạn *
                      <input
                        type="month"
                        required
                        value={renewMonth}
                        onChange={(e) => setRenewMonth(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                      />
                    </label>
                    <label className="block text-xs font-semibold text-zinc-700">
                      Ghi chú (tùy chọn)
                      <input
                        type="text"
                        value={renewNote}
                        onChange={(e) => setRenewNote(e.target.value)}
                        placeholder="VD: Gia hạn tiếp tháng mới..."
                        className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                      />
                    </label>
                  </div>
                )}

                {portal.profile.trainingMode === "private" && (
                  <label className="block text-xs font-semibold text-zinc-700">
                    Ghi chú (tùy chọn)
                    <input
                      type="text"
                      value={renewNote}
                      onChange={(e) => setRenewNote(e.target.value)}
                      placeholder="VD: Gia hạn tiếp gói kèm riêng..."
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                    />
                  </label>
                )}

                {renewFeedback && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-semibold ${
                      renewFeedback.type === "ok"
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-red-50 text-red-700 border border-red-200"
                    }`}
                  >
                    {renewFeedback.text}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <p className="text-xs text-zinc-500">
                    Đơn giá đang áp dụng:{" "}
                    <strong className="text-zinc-900">
                      {formatCurrencyVND(portal.profile.lockedPricePerSession)}/buổi
                    </strong>
                  </p>
                  <Button
                    type="submit"
                    disabled={renewing}
                    className="bg-primary hover:bg-primary-hover text-white font-bold"
                  >
                    <QrCode className="h-4 w-4 mr-1.5" />
                    {renewing
                      ? "Đang lập bảng gia hạn..."
                      : portal.profile.trainingMode === "private"
                        ? `Gia hạn gói ${renewQuota} buổi`
                        : `Gia hạn tháng ${renewMonth || today.slice(0, 7)}`}
                  </Button>
                </div>
              </form>
            </div>

            {/* Tuition Statements + SePay */}
            <div className="rounded-2xl border border-border bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-zinc-900">
                  Thanh toán Học phí SePay &amp; Bảng kê theo tháng
                </h2>
              </div>

              {(portal.profile.tuitionCredit ?? 0) > 0 && (
                <p className="rounded-xl bg-emerald-50 px-3 py-2 text-sm font-medium text-emerald-800">
                  Có {formatCurrencyVND(portal.profile.tuitionCredit ?? 0)} ghi có từ các buổi đã hủy. Số tiền này được trừ khi lập bảng học phí tiếp theo.
                </p>
              )}
              {portal.unbilledByMonth?.length > 0 && (
                <div className="space-y-2.5">
                  {portal.unbilledByMonth.map((u: any) => (
                    <div
                      key={u.month}
                      className="rounded-xl border-2 border-red-200 bg-red-50/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-zinc-900">
                            {u.billingType === "private"
                              ? `Học phí gói lớp riêng (${u.scheduledSessions} buổi)`
                              : `Học phí lịch tháng ${u.month} (${u.scheduledSessions} buổi)`}
                          </span>
                          <span className="rounded-full bg-red-100 text-red-800 px-2.5 py-0.5 text-xs font-bold">
                            Chưa thanh toán
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">
                          {u.billingType === "monthly" ? (
                            <>
                              Đếm theo lịch thứ cố định đã đăng ký trong tháng {u.month}
                              {u.midMonthApplied && u.effectiveStartDate
                                ? ` (vào giữa tháng từ ${u.effectiveStartDate})`
                                : ""}
                              {u.reservedDeductedCount > 0
                                ? ` · Đã trừ ${u.reservedDeductedCount} buổi bảo lưu`
                                : ""}
                              {u.extraUnpaidCount > 0
                                ? ` · Cộng ${u.extraUnpaidCount} buổi lẻ phát sinh chưa thu`
                                : ""}
                            </>
                          ) : (
                            <>Thanh toán trọn gói {u.scheduledSessions} buổi kèm riêng.</>
                          )}
                          {u.tuitionCreditApplied > 0 && ` · Trừ ${formatCurrencyVND(u.tuitionCreditApplied)} ghi có`}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-lg font-extrabold text-red-600">
                          {formatCurrencyVND(u.amount)}
                        </span>
                        <Button
                          onClick={() => handleCheckoutMonth(u.month)}
                          disabled={checkingOutMonth === u.month}
                          className="bg-primary hover:bg-primary-hover text-white font-bold"
                        >
                          <QrCode className="h-4 w-4 mr-1.5" />
                          {checkingOutMonth === u.month ? "Đang tạo QR..." : "Thanh toán QR SePay"}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {portal.statements.length === 0 &&
              (!portal.unbilledByMonth || portal.unbilledByMonth.length === 0) ? (
                <p className="text-sm text-zinc-400 italic">
                  Hiện chưa có khoản học phí nào cần thanh toán.
                </p>
              ) : (
                <div className="space-y-3">
                  {portal.statements.map((st: TuitionStatementItem) => (
                    <div
                      key={st.id}
                      className="rounded-xl border border-border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-zinc-900">Kỳ tháng {st.periodMonth}</span>
                          <span className="font-mono text-xs text-zinc-400">{st.code}</span>
                          {st.status === "paid" ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Đã thanh toán
                            </span>
                          ) : st.status === "issued" ? (
                            <span className="rounded-full bg-red-100 text-red-800 px-2.5 py-0.5 text-xs font-bold">
                              Chờ đóng học phí
                            </span>
                          ) : (
                            <span className="rounded-full bg-muted text-zinc-500 px-2.5 py-0.5 text-xs">
                              Đã hủy
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-600 mt-1">
                          Số buổi theo lịch/gói: <strong>{st.scheduledSessions} buổi</strong>
                          {st.reservedDeductedCount > 0
                            ? ` (−${st.reservedDeductedCount} bảo lưu)`
                            : ""}
                          {st.extraSessionsCount > 0
                            ? ` · +${st.extraSessionsCount} buổi lẻ phát sinh`
                            : ""}{" "}
                          · Đi học thực tế: {st.attendedCount} buổi
                        </p>
                        {(st.tuitionCreditApplied ?? 0) > 0 && (
                          <p className="mt-1 text-xs font-medium text-emerald-800">Đã trừ {formatCurrencyVND(st.tuitionCreditApplied ?? 0)} ghi có</p>
                        )}
                        {(st.cancelledSessionsAfterPayment ?? 0) > 0 && (
                          <p className="mt-1 text-xs text-zinc-600">{st.cancelledSessionsAfterPayment} buổi đã hủy sau khi thanh toán</p>
                        )}
                        {st.status === "paid" && st.paidAt && (
                          <p className="mt-1 text-xs text-zinc-600">Thanh toán lúc {formatTuitionPaidAt(st.paidAt)}</p>
                        )}
                        {st.transferContent && (
                          <p className="mt-1 text-xs text-zinc-600">Nội dung chuyển khoản <strong>{st.transferContent}</strong></p>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-lg font-extrabold text-red-600">
                          {formatCurrencyVND(st.totalAmount)}
                        </span>
                        {st.status === "issued" && st.invoice && (
                          <Button
                            onClick={() => setPayTarget(st)}
                            className="bg-primary hover:bg-primary-hover text-white font-bold"
                          >
                            <QrCode className="h-4 w-4 mr-1.5" />
                            Thanh toán QR SePay
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Attendance History */}
            <div className="rounded-2xl border border-border bg-white overflow-hidden">
              <div className="px-5 py-3.5 border-b border-border flex items-center gap-2">
                <CalendarCheck className="h-4 w-4 text-red-600" />
                <h2 className="text-base font-bold text-zinc-900">Lịch sử điểm danh chi tiết</h2>
              </div>
              {portal.attendances.length === 0 ? (
                <p className="p-8 text-center text-sm text-zinc-400">Chưa có buổi điểm danh nào.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted text-xs uppercase text-zinc-500 border-b border-border">
                      <tr>
                        <th className="px-4 py-2.5 text-left">Ngày học</th>
                        <th className="px-4 py-2.5 text-left">Lớp học</th>
                        <th className="px-4 py-2.5 text-center">Trạng thái</th>
                        <th className="px-4 py-2.5 text-left">Hình thức / Ghi chú</th>
                        <th className="px-4 py-2.5 text-right">Phí phát sinh</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {portal.attendances.map((a: any) => (
                        <tr key={a.id} id={`notification-attendance-${a.id}`}>
                          <td className="px-4 py-2.5 font-medium">
                            {a.sessionDate}{" "}
                            <span className="text-xs text-zinc-400">({a.timeStart})</span>
                          </td>
                          <td className="px-4 py-2.5">{a.className}</td>
                          <td className="px-4 py-2.5 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                                a.status === "present"
                                  ? "bg-emerald-100 text-emerald-800"
                                  : a.status === "late"
                                    ? "bg-amber-100 text-amber-900"
                                    : "bg-red-100 text-red-700"
                              }`}
                            >
                              {a.status === "present"
                                ? "Có mặt"
                                : a.status === "late"
                                  ? "Đi muộn"
                                  : "Vắng"}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-xs text-zinc-600">
                            {a.isExtra && (
                              <span className="font-semibold text-amber-800">
                                Buổi lẻ phát sinh{" "}
                                {a.extraFeePaid ? "(Đã thu cuối giờ) " : "(Chờ thu cuối giờ) "}
                              </span>
                            )}
                            {a.isMakeup && a.makeupForDate && (
                              <span className="font-semibold text-sky-700">
                                Đi học bù cho buổi {a.makeupForDate}{" "}
                              </span>
                            )}
                            {a.isReserved && (
                              <span className="font-semibold text-amber-700">
                                ● Đã bảo lưu buổi học{" "}
                              </span>
                            )}
                            {a.needsMakeup && !a.isReserved && (
                              <span className="font-semibold text-red-600">
                                {a.isMadeUp
                                  ? `✓ Đã học bù ngày ${a.madeUpOnDate} `
                                  : "● Được học bù vào ngày khác "}
                              </span>
                            )}
                            {a.note ? ` ${a.note}` : ""}
                          </td>
                          <td className="px-4 py-2.5 text-right font-bold">
                            {a.isExtra && a.amount > 0 ? (
                              <span className="text-amber-800">{formatCurrencyVND(a.amount)}</span>
                            ) : (
                              <span className="text-zinc-400">Theo tháng/gói</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}
      </main>

      {payTarget && payTarget.invoice && portal && (
        <SepayTuitionModal
          open={true}
          invoiceId={payTarget.invoice.id}
          invoiceCode={payTarget.invoice.code}
          studentName={`${portal.profile.fullName} (${portal.profile.studentCode})`}
          periodMonth={payTarget.periodMonth}
          amount={payTarget.totalAmount}
          onClose={() => setPayTarget(null)}
          onPaid={() => {
            setPayTarget(null)
            load()
          }}
        />
      )}
    </div>
  )
}
