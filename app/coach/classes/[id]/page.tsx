"use client"
import { displayBranchName } from "@/lib/brand"

import { use, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  AlertTriangle,
  ArrowLeft,
  Ban,
  Calendar,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Coins,
  FileText,
  History,
  Lock,
  LockOpen,
  PlusCircle,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { enqueueNotificationSequence } from "@/lib/notification-sound"
import {
  AttendanceStatus,
  ClassDayStatusResponse,
  ClassSessionListItem,
  EligibleExtraItem,
  EligibleMakeupItem,
  formatCurrencyVND,
  formatWeekdays,
  LeaveRequestItem,
  SessionDetailData,
  SessionRosterRow,
  trainingApi,
  WEEKDAY_LABELS,
} from "@/lib/training-api"
import { useLiveRefresh } from "@/hooks/use-live-refresh"
import { BUSINESS_TIME_ZONE, getBusinessDate } from "@/lib/utils"

// Chỉ giữ đúng 3 trạng thái: Có mặt, Đi muộn, Vắng
const STATUS_OPTIONS: Array<{
  value: AttendanceStatus
  label: string
  activeClass: string
}> = [
    { value: "present", label: "Có mặt", activeClass: "bg-emerald-600 text-white border-emerald-600" },
    { value: "late", label: "Đi muộn", activeClass: "bg-amber-600 text-white border-amber-600" },
    { value: "absent", label: "Vắng", activeClass: "bg-red-600 text-white border-red-600" },
  ]

const AVATAR_PALETTES = [
  "bg-red-100 text-red-700 ring-red-200",
  "bg-sky-100 text-sky-700 ring-sky-200",
  "bg-emerald-100 text-emerald-700 ring-emerald-200",
  "bg-amber-100 text-amber-800 ring-amber-200",
  "bg-violet-100 text-violet-700 ring-violet-200",
  "bg-rose-100 text-rose-700 ring-rose-200",
]

function StudentAvatar({
  fullName,
  avatarUrl,
  isWarned,
}: {
  fullName: string
  avatarUrl?: string | null
  isWarned?: boolean
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const parts = String(fullName || "?").trim().split(/\s+/).filter(Boolean)
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || "?").toUpperCase()
  let hash = 0
  for (let i = 0; i < fullName.length; i++) hash = (hash * 31 + fullName.charCodeAt(i)) >>> 0
  const palette = AVATAR_PALETTES[hash % AVATAR_PALETTES.length]
  const showImage = Boolean(avatarUrl && !imgFailed)

  return (
    <div
      className={`relative h-11 w-11 shrink-0 overflow-hidden rounded-full ring-2 flex items-center justify-center text-sm font-bold ${
        isWarned ? "ring-red-500" : palette
      }`}
    >
      {showImage ? (
        <img
          src={avatarUrl!}
          alt={fullName}
          className="h-full w-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  )
}

export default function CoachClassAttendancePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = use(params)
  const classId = Number(id)
  const searchParams = useSearchParams()
  const { user } = useAuth()
  const isAdmin = user?.role === "admin"

  const [selectedDate, setSelectedDate] = useState(getBusinessDate)
  const [dayStatus, setDayStatus] = useState<ClassDayStatusResponse | null>(null)
  const [session, setSession] = useState<SessionDetailData | null>(null)
  const [roster, setRoster] = useState<SessionRosterRow[]>([])
  const [recentSessions, setRecentSessions] = useState<ClassSessionListItem[]>([])
  const [sessionNote, setSessionNote] = useState("")
  const [selectedExtraStudentId, setSelectedExtraStudentId] = useState("")
  const [loading, setLoading] = useState(true)
  const [openingBook, setOpeningBook] = useState(false)
  const [saving, setSaving] = useState(false)
  const [finalizing, setFinalizing] = useState(false)
  const [actingLeaveId, setActingLeaveId] = useState<string | null>(null)
  const [warnedUnmarkedIds, setWarnedUnmarkedIds] = useState<string[]>([])
  const [rosterFilter, setRosterFilter] = useState<"all" | "unmarked" | "present" | "absent">("all")
  const [rosterSearch, setRosterSearch] = useState("")
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const requestSeqRef = useRef(0)

  const loadDayView = async (dateStr: string, autoOpenIfAllowed = false) => {
    const seq = ++requestSeqRef.current
    setLoading(true)
    setFeedback(null)

    const [statusData, history] = await Promise.all([
      trainingApi.getClassDayStatus(classId, dateStr),
      trainingApi.getClassSessions(classId),
    ])
    if (seq !== requestSeqRef.current) return

    setDayStatus(statusData)
    setRecentSessions(history)

    if (statusData?.existingSession) {
      const detail = await trainingApi.getSessionDetail(statusData.existingSession.id)
      if (seq !== requestSeqRef.current) return
      if (detail) {
        setSession(detail)
        setRoster(detail.roster)
        setSessionNote(detail.note || "")
      }
    } else if (autoOpenIfAllowed && statusData?.gate.canOpen) {
      const openRes = await trainingApi.openSession(classId, { sessionDate: dateStr })
      if (seq !== requestSeqRef.current) return
      if (openRes.success && openRes.data) {
        setSession(openRes.data)
        setRoster(openRes.data.roster)
        setSessionNote(openRes.data.note || "")
      }
    } else {
      setSession(null)
      setRoster([])
      setSessionNote("")
    }

    setLoading(false)
  }

  useEffect(() => {
    if (!classId) return
    const urlDate = searchParams.get("date")
    const initDate = urlDate && /^\d{4}-\d{2}-\d{2}$/.test(urlDate) ? urlDate : getBusinessDate()
    setSelectedDate(initDate)
    loadDayView(initDate, false)
    return () => {
      requestSeqRef.current += 1
    }
  }, [classId, searchParams])

  useLiveRefresh(async () => {
    const sequence = requestSeqRef.current
    const status = await trainingApi.getClassDayStatus(classId, selectedDate)
    if (!status || sequence !== requestSeqRef.current) return
    if (!session && status.existingSession) {
      await loadDayView(selectedDate)
    } else {
      setDayStatus(status)
    }
  }, 5000, Boolean(classId && selectedDate) && !loading && !openingBook && !saving && !finalizing && !actingLeaveId)

  const handleOpenBook = async () => {
    setOpeningBook(true)
    setFeedback(null)
    const openRes = await trainingApi.openSession(classId, { sessionDate: selectedDate })
    setOpeningBook(false)
    if (!openRes.success || !openRes.data) {
      setFeedback({
        type: "err",
        text: openRes.message || "Chưa thể mở sổ điểm danh lúc này",
      })
      const refreshed = await trainingApi.getClassDayStatus(classId, selectedDate)
      setDayStatus(refreshed)
      return
    }
    setSession(openRes.data)
    setRoster(openRes.data.roster)
    setSessionNote(openRes.data.note || "")
    const [statusData, history] = await Promise.all([
      trainingApi.getClassDayStatus(classId, selectedDate),
      trainingApi.getClassSessions(classId),
    ])
    setDayStatus(statusData)
    setRecentSessions(history)
    setFeedback({
      type: "ok",
      text: "Đã mở sổ điểm danh! Bạn có thể điểm danh trong buổi và bấm Chốt điểm danh vào cuối buổi.",
    })
  }

  const activeSessionStatus = dayStatus?.existingSession?.id === session?.id ? dayStatus?.existingSession : null
  const isSessionFinalized = Boolean(session && (
    session.isFinalized || session.status === "completed" ||
    activeSessionStatus?.isFinalized || activeSessionStatus?.status === "completed"
  ))
  const isSheetLockedForViewer = isSessionFinalized && !isAdmin

  const updateRowStatus = (studentId: string, status: AttendanceStatus) => {
    if (isSheetLockedForViewer) return
    setWarnedUnmarkedIds((prev) => (prev.includes(studentId) ? prev.filter((id) => id !== studentId) : prev))
    setRoster((prev) =>
      prev.map((r) => {
        if (r.studentId !== studentId || r.isBilled || r.hasApprovedLeave) return r
        const isAttended = status === "present" || status === "late"
        const extraFee = isAdmin ? session?.class.extraSessionFee || 150000 : 0
        return {
          ...r,
          status,
          marked: true,
          isReserved: isAttended ? false : r.isReserved,
          chargeable: r.isExtra ? isAttended : false,
          amount: r.isExtra && isAttended ? extraFee : 0,
        }
      }),
    )
  }

  const toggleRowReserved = (studentId: string, reserved: boolean) => {
    if (isSheetLockedForViewer) return
    setRoster((prev) =>
      prev.map((r) =>
        r.studentId === studentId && !r.isBilled && !r.hasApprovedLeave
          ? { ...r, isReserved: reserved }
          : r,
      ),
    )
  }

  const toggleExtraFeePaid = (studentId: string) => {
    if (isSheetLockedForViewer || !isAdmin) return
    setRoster((prev) =>
      prev.map((r) =>
        r.studentId === studentId && r.isExtra ? { ...r, extraFeePaid: !r.extraFeePaid } : r,
      ),
    )
  }

  const updateRowNote = (studentId: string, note: string) => {
    if (isSheetLockedForViewer) return
    setRoster((prev) => prev.map((r) => (r.studentId === studentId ? { ...r, note } : r)))
  }

  const markAllPresent = () => {
    if (isSheetLockedForViewer) return
    setWarnedUnmarkedIds([])
    const extraFee = isAdmin ? session?.class.extraSessionFee || 150000 : 0
    setRoster((prev) =>
      prev.map((r) =>
        r.isBilled || r.hasApprovedLeave
          ? r
          : {
            ...r,
            status: "present",
            marked: true,
            isReserved: false,
            chargeable: r.isExtra,
            amount: r.isExtra ? extraFee : 0,
          },
      ),
    )
  }

  const addMakeupStudent = (m: EligibleMakeupItem) => {
    if (isSheetLockedForViewer || roster.some((r) => r.studentId === m.studentId)) return
    setRoster((prev) => [
      ...prev,
      {
        studentId: m.studentId,
        studentCode: m.studentCode,
        fullName: m.fullName,
        guardianName: null,
        guardianPhone: null,
        trainingMode: "monthly",
        registeredWeekdays: [],
        makeupWeekdays: [],
        privateQuotaSessions: null,
        privateAttendedSessions: 0,
        privateRemainingSessions: null,
        lockedPricePerSession: isAdmin ? m.lockedPricePerSession : 0,
        hasApprovedLeave: false,
        approvedLeaveReason: null,
        isMakeup: true,
        makeupForId: m.missedAttendanceId,
        makeupForInfo: {
          id: m.missedAttendanceId,
          missedDate: m.missedDate,
          missedClassName: m.missedClassName,
        },
        isExtra: false,
        extraFeePaid: false,
        isReserved: false,
        status: "present",
        marked: false,
        chargeable: false,
        amount: 0,
        note: `Đi học bù buổi nghỉ ${m.missedDate}`,
        pendingMakeupsCount: 0,
        reservedCredits: 0,
        isBilled: false,
        statementCode: null,
      },
    ])
  }

  const addExtraStudent = (ex: EligibleExtraItem) => {
    if (isSheetLockedForViewer || roster.some((r) => r.studentId === ex.studentId)) return
    setRoster((prev) => [
      ...prev,
      {
        studentId: ex.studentId,
        studentCode: ex.studentCode,
        fullName: ex.fullName,
        guardianName: null,
        guardianPhone: null,
        trainingMode: "monthly",
        registeredWeekdays: ex.registeredWeekdays,
        makeupWeekdays: [],
        privateQuotaSessions: null,
        privateAttendedSessions: 0,
        privateRemainingSessions: null,
        lockedPricePerSession: isAdmin ? ex.extraFeeAmount : 0,
        hasApprovedLeave: false,
        approvedLeaveReason: null,
        isMakeup: false,
        makeupForId: null,
        makeupForInfo: null,
        isExtra: true,
        extraFeePaid: true,
        isReserved: false,
        status: "present",
        marked: false,
        chargeable: true,
        amount: isAdmin ? ex.extraFeeAmount : 0,
        note: "Học thêm buổi lẻ phát sinh ngoài lịch cố định",
        pendingMakeupsCount: 0,
        reservedCredits: 0,
        isBilled: false,
        statementCode: null,
      },
    ])
    setSelectedExtraStudentId("")
  }

  const removeTemporaryRow = (studentId: string) => {
    if (isSheetLockedForViewer) return
    setRoster((prev) =>
      prev.filter((r) => !(r.studentId === studentId && (r.isMakeup || r.isExtra))),
    )
  }

  const submitAttendance = async (finalize: boolean) => {
    if (!session) return

    // Kiểm tra học viên chưa được điểm danh — cảnh báo rõ nếu HLV quên
    const unmarkedRows = roster.filter((r) => !r.marked && !r.hasApprovedLeave)
    if (unmarkedRows.length > 0) {
      setWarnedUnmarkedIds(unmarkedRows.map((r) => r.studentId))
      const namesPreview = unmarkedRows
        .slice(0, 4)
        .map((r) => r.fullName)
        .join(", ")
      const extraText = unmarkedRows.length > 4 ? ` và ${unmarkedRows.length - 4} học viên khác` : ""
      setFeedback({
        type: "err",
        text: `Cảnh báo: Chưa điểm danh ${unmarkedRows.length} học viên (${namesPreview}${extraText}). Vui lòng điểm danh đầy đủ trước khi ${finalize ? "chốt buổi" : "lưu"}!`,
      })
      if (typeof document !== "undefined") {
        document
          .getElementById(`notification-student-${unmarkedRows[0].studentId}`)
          ?.scrollIntoView({ behavior: "smooth", block: "center" })
      }
      return
    }

    setWarnedUnmarkedIds([])
    if (finalize) setFinalizing(true)
    else setSaving(true)
    setFeedback(null)

    const payload = {
      items: roster.map((r) => ({
        studentId: r.studentId,
        status: r.status,
        isMakeup: r.isMakeup,
        makeupForId: r.makeupForId,
        isExtra: r.isExtra,
        extraFeePaid: r.extraFeePaid,
        isReserved: r.isReserved,
        note: r.note || undefined,
      })),
      sessionNote,
      finalize,
    }

    const res = finalize
      ? await trainingApi.finalizeSession(session.id, payload)
      : await trainingApi.saveAttendance(session.id, payload)

    setSaving(false)
    setFinalizing(false)

    if (!res.success || !res.data) {
      setFeedback({ type: "err", text: res.message || "Lưu điểm danh thất bại" })
      return
    }
    setSession(res.data)
    setRoster(res.data.roster)
    const [statusData, history] = await Promise.all([
      trainingApi.getClassDayStatus(classId, selectedDate),
      trainingApi.getClassSessions(classId),
    ])
    setDayStatus(statusData)
    setRecentSessions(history)

    setFeedback({
      type: "ok",
      text: finalize
        ? "Đã CHỐT sổ điểm danh cuối buổi thành công! Sĩ số buổi học đã được lưu vào lịch sử."
        : "Đã lưu tạm danh sách điểm danh. Nhớ bấm 'Chốt điểm danh cuối buổi' khi kết thúc ca dạy!",
    })

    const okCount = res.data.roster.filter(
      (r) => r.status === "present" || r.status === "late",
    ).length
    const offCount = res.data.roster.length - okCount
    enqueueNotificationSequence([
      {
        id: `saved-att-${session.id}-${Date.now()}`,
        title: finalize
          ? `🔒 Đã chốt điểm danh ${res.data.class.name}`
          : `💾 Đã lưu tạm điểm danh ${res.data.class.name}`,
        message: `Ngày ${res.data.sessionDate}: ${okCount} học viên đi học, ${offCount} vắng.`,
        soundType: "attendance",
        severity: "info",
      },
    ])
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bh-notifications-refresh"))
    }
  }

  const handleReviewLeave = async (leaveId: string, action: "approve" | "reject") => {
    setActingLeaveId(leaveId)
    const res = await trainingApi.reviewLeaveRequest(leaveId, action)
    setActingLeaveId(null)
    if (!res.success) {
      setFeedback({ type: "err", text: res.message || "Không thể xử lý phiếu xin nghỉ" })
      return
    }
    setFeedback({
      type: "ok",
      text:
        action === "approve"
          ? "Đã duyệt phiếu xin nghỉ và trừ vào sĩ số buổi học hôm nay!"
          : "Đã từ chối phiếu xin nghỉ.",
    })
    await loadDayView(selectedDate, false)
  }

  const handleAdminCancelLeave = async (leaveId: string) => {
    if (!isAdmin) return
    setActingLeaveId(leaveId)
    const res = await trainingApi.cancelLeaveRequest(
      leaveId,
      "Admin hủy phiếu xin nghỉ và hoàn lại sĩ số buổi học",
    )
    setActingLeaveId(null)
    if (!res.success) {
      setFeedback({ type: "err", text: res.message || "Không thể hủy phiếu xin nghỉ" })
      return
    }
    setFeedback({
      type: "ok",
      text: "Đã hủy phiếu xin nghỉ và khôi phục sĩ số buổi học!",
    })
    await loadDayView(selectedDate, false)
  }

  const classMeta = session?.class || dayStatus?.class
  const headcount = dayStatus?.headcount || session?.headcount || {
    scheduledHeadcount: 0,
    approvedLeaveCount: 0,
    effectiveHeadcount: 0,
  }
  const dayLeaveRequests: LeaveRequestItem[] =
    dayStatus?.leaveRequests || session?.leaveRequests || []

  const presentCount = roster.filter((r) => (r.marked || r.hasApprovedLeave) && r.status === "present").length
  const lateCount = roster.filter((r) => (r.marked || r.hasApprovedLeave) && r.status === "late").length
  const absentCount = roster.filter((r) => (r.marked || r.hasApprovedLeave) && r.status === "absent").length
  const unmarkedCount = roster.filter((r) => !r.marked && !r.hasApprovedLeave).length
  const makeupCount = roster.filter(
    (r) => r.isMakeup && (r.status === "present" || r.status === "late"),
  ).length
  const extraCount = roster.filter(
    (r) => r.isExtra && (r.status === "present" || r.status === "late"),
  ).length
  const extraTotalFee = roster.reduce(
    (sum, r) =>
      sum + (r.isExtra && (r.status === "present" || r.status === "late") ? r.amount : 0),
    0,
  )

  const availableMakeups = (session?.eligibleMakeups || []).filter(
    (m) => !roster.some((r) => r.studentId === m.studentId),
  )
  const availableExtras = (session?.eligibleExtras || []).filter(
    (ex) => !roster.some((r) => r.studentId === ex.studentId),
  )

  const filteredRoster = roster.filter((row) => {
    const isMarked = Boolean(row.marked || row.hasApprovedLeave)
    if (rosterFilter === "unmarked" && isMarked) return false
    if (rosterFilter === "present" && (!isMarked || (row.status !== "present" && row.status !== "late"))) return false
    if (rosterFilter === "absent" && (!isMarked || row.status !== "absent")) return false
    const q = rosterSearch.trim().toLowerCase()
    if (q) {
      return (
        row.fullName.toLowerCase().includes(q) ||
        row.studentCode.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <div className="space-y-4 sm:space-y-6 pb-24 lg:pb-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          href={isAdmin ? "/admin/training/classes" : "/coach"}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 -ml-2 text-sm font-semibold text-zinc-600 hover:bg-muted hover:text-zinc-900"
        >
          <ArrowLeft className="h-4 w-4" />
          {isAdmin ? "Quản lý lớp học" : "Lịch dạy"}
        </Link>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-zinc-500 shrink-0" />
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => {
              setSelectedDate(e.target.value)
              if (e.target.value) loadDayView(e.target.value, false)
            }}
            className="min-h-10 rounded-xl border border-border bg-white px-3 py-1.5 text-sm font-semibold"
          />
        </div>
      </div>

      {/* Header & Headcount Summary */}
      {classMeta && (
        <div className="rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span
                className={`rounded-md px-2.5 py-0.5 text-xs font-bold ${classMeta.classType === "private"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-red-100 text-red-800"
                  }`}
              >
                {classMeta.packageName}
              </span>
              <span className="text-xs font-mono text-zinc-400">{classMeta.code}</span>
              <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-700">
                {WEEKDAY_LABELS[session?.sessionWeekday ?? dayStatus?.weekday ?? 0]}
              </span>
              {isSessionFinalized ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Đã chốt cuối buổi
                </span>
              ) : session ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 text-sky-800 px-2.5 py-0.5 text-xs font-bold">
                  <LockOpen className="h-3.5 w-3.5" /> Đang mở sổ
                </span>
              ) : null}
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 mt-1.5 break-words">{classMeta.name}</h1>
            <p className="text-xs sm:text-sm text-zinc-500 mt-1 leading-relaxed">
              Ngày: <strong>{selectedDate}</strong> (
              {session?.timeStart ?? dayStatus?.class.timeStart} –{" "}
              {session?.timeEnd ?? dayStatus?.class.timeEnd}) · HLV:{" "}
              <strong>{classMeta.coachName}</strong> ·{" "}
              {displayBranchName(classMeta.branchName)}
              {classMeta.courtName ? ` · ${classMeta.courtName}` : ""}
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center shrink-0">
            <div className="rounded-xl bg-zinc-50 border border-zinc-200 px-3.5 py-2">
              <p className="text-[10px] font-semibold text-zinc-500 uppercase">Sĩ số lịch gốc</p>
              <p className="text-lg font-extrabold text-zinc-800">
                {headcount.scheduledHeadcount}
              </p>
            </div>
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2">
              <p className="text-[10px] font-semibold text-amber-800 uppercase">Xin nghỉ duyệt</p>
              <p className="text-lg font-extrabold text-amber-800">
                −{headcount.approvedLeaveCount}
              </p>
            </div>
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2">
              <p className="text-[10px] font-semibold text-red-800 uppercase">Sĩ số buổi học</p>
              <p className="text-lg font-extrabold text-red-700">
                {headcount.effectiveHeadcount}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2">
              <p className="text-[10px] font-semibold text-emerald-800 uppercase">
                Có mặt / Muộn / Vắng
              </p>
              <p className="text-lg font-extrabold text-emerald-700">
                {session ? `${presentCount} / ${lateCount} / ${absentCount}` : "—"}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Phiếu xin nghỉ của buổi học ngày đang chọn */}
      {dayLeaveRequests.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-900 flex items-center gap-2">
              <FileText className="h-4 w-4 text-amber-700" />
              Phiếu xin nghỉ phép ngày {selectedDate} ({dayLeaveRequests.length} phiếu)
            </h2>
            <span className="text-xs text-zinc-500">
              {isAdmin
                ? "Admin có quyền duyệt và hủy cả phiếu đã duyệt"
                : "HLV có quyền duyệt phiếu nghỉ (không có quyền hủy)"}
            </span>
          </div>
          <div className="space-y-2">
            {dayLeaveRequests.map((lr) => (
              <div
                key={lr.id}
                className="rounded-xl border border-amber-200 bg-white px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div>
                  <span className="font-mono font-bold text-red-600">{lr.studentCode}</span>{" "}
                  <strong className="text-zinc-900">{lr.studentName}</strong> · Lý do:{" "}
                  <strong>{lr.reason}</strong>{" "}
                  <span className="text-zinc-500">
                    ({lr.preference === "reserve" ? "Bảo lưu" : "Đi học bù"})
                  </span>
                  {lr.reviewedBy && (
                    <span className="text-zinc-400"> · Duyệt bởi {lr.reviewedBy.fullName}</span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {lr.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        disabled={actingLeaveId === lr.id}
                        onClick={() => handleReviewLeave(lr.id, "approve")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-7 px-2.5"
                      >
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Duyệt (−1 sĩ số)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={actingLeaveId === lr.id}
                        onClick={() => handleReviewLeave(lr.id, "reject")}
                        className="border-red-200 text-red-600 hover:bg-red-50 text-xs font-bold h-7 px-2.5"
                      >
                        <X className="h-3.5 w-3.5 mr-1" />
                        Từ chối
                      </Button>
                    </>
                  )}
                  {lr.status === "approved" && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 font-bold">
                      ✓ Đã duyệt (−1 sĩ số)
                    </span>
                  )}
                  {lr.status === "rejected" && (
                    <span className="rounded-full bg-zinc-100 text-zinc-600 px-2.5 py-0.5 font-semibold">
                      Đã từ chối
                    </span>
                  )}
                  {/* CHỈ ADMIN mới được hủy phiếu xin nghỉ (kể cả đã duyệt) */}
                  {isAdmin && (lr.status === "approved" || lr.status === "pending") && (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={actingLeaveId === lr.id}
                      onClick={() => handleAdminCancelLeave(lr.id)}
                      className="border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold h-7 px-2.5"
                    >
                      <Ban className="h-3.5 w-3.5 mr-1" />
                      Hủy phiếu nghỉ
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${feedback.type === "ok"
            ? "border-emerald-200 bg-emerald-50 text-emerald-800"
            : "border-red-200 bg-red-50 text-red-700"
            }`}
        >
          {feedback.text}
        </div>
      )}

      {/* CỔNG MỞ SỔ ĐIỂM DANH ĐÚNG GIỜ HOẶC BẢNG ĐIỂM DANH */}
      {loading ? (
        <div className="rounded-2xl border border-border bg-white p-12 text-center text-zinc-400">
          Đang kiểm tra trạng thái giờ học &amp; danh sách học viên...
        </div>
      ) : !session ? (
        <div className="rounded-2xl border border-border bg-white p-8 text-center space-y-4 shadow-sm">
          {dayStatus && !dayStatus.gate.canOpen ? (
            <>
              <div className="mx-auto h-14 w-14 rounded-2xl bg-zinc-100 text-zinc-600 flex items-center justify-center">
                <Lock className="h-7 w-7" />
              </div>
              <div className="max-w-lg mx-auto space-y-1.5">
                <h2 className="text-lg font-bold text-zinc-900">
                  Chưa đến giờ mở sổ điểm danh
                </h2>
                <p className="text-sm text-zinc-600">
                  {dayStatus.gate.lockReason ||
                    `Sổ điểm danh chỉ được mở khi đến đúng giờ bắt đầu ca dạy (${dayStatus.class.timeStart} ngày ${selectedDate}).`}
                </p>
                <p className="text-xs text-zinc-500">
                  Sĩ số dự kiến hiện tại: <strong>{headcount.effectiveHeadcount} học viên</strong>
                  {headcount.approvedLeaveCount > 0
                    ? ` (đã trừ ${headcount.approvedLeaveCount} học viên xin nghỉ phép)`
                    : ""}
                  .
                </p>
              </div>
              <Button
                variant="outline"
                onClick={() => loadDayView(selectedDate, false)}
                className="font-semibold"
              >
                <Clock className="h-4 w-4 mr-2" />
                Kiểm tra lại giờ mở sổ
              </Button>
            </>
          ) : (
            <>
              <div className="mx-auto h-14 w-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                <LockOpen className="h-7 w-7" />
              </div>
              <div className="max-w-lg mx-auto space-y-1">
                <h2 className="text-lg font-bold text-zinc-900">
                  Đã đến giờ học — Sẵn sàng mở sổ điểm danh
                </h2>
                <p className="text-sm text-zinc-600">
                  Ca học <strong>{dayStatus?.class.timeStart} – {dayStatus?.class.timeEnd}</strong>{" "}
                  ngày <strong>{selectedDate}</strong> · Sĩ số thực tế:{" "}
                  <strong>{headcount.effectiveHeadcount} học viên</strong>.
                </p>
              </div>
              <Button
                onClick={handleOpenBook}
                disabled={openingBook}
                className="bg-red-600 hover:bg-red-700 text-white font-bold px-6"
              >
                <LockOpen className="h-4 w-4 mr-2" />
                {openingBook ? "Đang mở sổ..." : "Mở sổ điểm danh buổi học"}
              </Button>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Attendance Sheet */}
          <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
            <div className="px-4 py-3.5 sm:px-5 bg-muted border-b border-border flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-bold text-zinc-800">
                      Danh sách điểm danh ({roster.length} HV · Sĩ số: {headcount.effectiveHeadcount})
                    </h2>
                    {unmarkedCount > 0 && !isSheetLockedForViewer && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 border border-amber-300 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-700" />
                        Chưa điểm danh: {unmarkedCount}
                      </span>
                    )}
                  </div>
                  {session.class.classType === "monthly" && (
                    <p className="text-xs text-zinc-500 mt-0.5">
                      Mặc định tất cả là <strong>Chưa điểm danh</strong>. Chạm <strong>Có mặt · Đi muộn · Vắng</strong> cho từng học viên.
                    </p>
                  )}
                </div>
                {!isSheetLockedForViewer && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={markAllPresent}
                    className="h-10 w-full sm:w-auto font-semibold"
                  >
                    <CheckCheck className="h-4 w-4 mr-1.5 text-emerald-600" />
                    Tất cả Có mặt
                  </Button>
                )}
              </div>

              {/* Bộ lọc nhanh + tìm kiếm tối ưu thao tác 1 tay trên điện thoại */}
              {roster.length > 0 && (
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="grid grid-cols-4 gap-1.5 sm:flex sm:flex-wrap">
                    {[
                      { id: "all" as const, label: `Tất cả (${roster.length})` },
                      { id: "unmarked" as const, label: `Chưa (${unmarkedCount})` },
                      { id: "present" as const, label: `Đi học (${presentCount + lateCount})` },
                      { id: "absent" as const, label: `Vắng (${absentCount})` },
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setRosterFilter(tab.id)}
                        className={`min-h-9 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition-colors truncate ${
                          rosterFilter === tab.id
                            ? tab.id === "unmarked" && unmarkedCount > 0
                              ? "bg-amber-600 text-white border-amber-600"
                              : "bg-zinc-900 text-white border-zinc-900"
                            : "bg-white text-zinc-600 border-border hover:bg-zinc-50"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                  <div className="relative flex-1 min-w-0 sm:max-w-xs sm:ml-auto">
                    <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
                    <input
                      type="text"
                      value={rosterSearch}
                      onChange={(e) => setRosterSearch(e.target.value)}
                      placeholder="Tìm tên hoặc mã HV..."
                      className="h-9 w-full rounded-xl border border-border bg-white pl-9 pr-3 text-xs font-medium"
                    />
                  </div>
                </div>
              )}
            </div>

            {isSheetLockedForViewer && (
              <div className="px-5 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs font-semibold text-emerald-900 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                Sổ điểm danh của buổi học này đã được chốt vào cuối buổi
                {session.finalizedAt || activeSessionStatus?.finalizedAt
                  ? ` lúc ${new Date((session.finalizedAt || activeSessionStatus?.finalizedAt)!).toLocaleString("vi-VN", { timeZone: BUSINESS_TIME_ZONE })}`
                  : ""}
                . Liên hệ Admin nếu cần điều chỉnh.
              </div>
            )}

            {roster.length === 0 ? (
              <div className="p-12 text-center text-zinc-500 text-sm">
                Chưa có học viên đăng ký lịch cố định vào{" "}
                <strong>{WEEKDAY_LABELS[session.sessionWeekday]}</strong>. Bạn có thể thêm học viên
                đi <strong>Học bù</strong> hoặc <strong>Buổi học lẻ phát sinh</strong> ở khung bên
                dưới.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {filteredRoster.length === 0 ? (
                  <div className="p-8 text-center text-sm text-zinc-500">
                    Không có học viên nào trong bộ lọc này.
                  </div>
                ) : filteredRoster.map((row) => {
                  const isMarked = Boolean(row.marked || row.hasApprovedLeave)
                  const isWarnedUnmarked = !isMarked && warnedUnmarkedIds.includes(row.studentId)
                  const isAbsent = isMarked && row.status === "absent"
                  const rowDisabled =
                    row.isBilled || Boolean(row.hasApprovedLeave) || isSheetLockedForViewer
                  return (
                    <div
                      key={row.studentId}
                      id={`notification-student-${row.studentId}`}
                      className={`p-3.5 sm:p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 sm:gap-4 transition-colors ${isWarnedUnmarked
                        ? "bg-red-50/80 ring-1 ring-inset ring-red-300"
                        : row.hasApprovedLeave
                          ? "bg-zinc-50/80"
                          : row.isExtra
                            ? "bg-amber-50/50"
                            : row.isMakeup
                              ? "bg-sky-50/50"
                              : ""
                        }`}
                    >
                      <div className="flex items-start gap-3 min-w-0 xl:min-w-[260px]">
                        <StudentAvatar
                          fullName={row.fullName}
                          avatarUrl={row.avatarUrl}
                          isWarned={isWarnedUnmarked}
                        />
                        <div className="space-y-1 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                            {row.studentCode}
                          </span>
                          <span className="font-bold text-zinc-900">{row.fullName}</span>
                          {isWarnedUnmarked ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-600 text-white px-2.5 py-0.5 text-xs font-bold animate-pulse">
                              <AlertTriangle className="h-3.5 w-3.5" />
                              Chưa điểm danh học viên này!
                            </span>
                          ) : !isMarked ? (
                            <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-xs font-semibold">
                              Chưa điểm danh
                            </span>
                          ) : null}
                          {row.hasApprovedLeave && (
                            <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-bold">
                              📝 Nghỉ phép đã duyệt (Đã trừ sĩ số)
                            </span>
                          )}
                          {row.isMakeup && (
                            <span className="rounded-full bg-sky-100 text-sky-800 px-2.5 py-0.5 text-xs font-bold">
                              Đi học bù{" "}
                              {row.makeupForInfo ? `(nghỉ ${row.makeupForInfo.missedDate})` : ""}
                            </span>
                          )}
                          {row.isExtra && (
                            <span className="rounded-full bg-amber-200 text-amber-950 px-2.5 py-0.5 text-xs font-bold">
                              Buổi lẻ phát sinh
                              {isAdmin && row.amount > 0
                                ? ` · ${formatCurrencyVND(row.amount)}`
                                : ""}
                            </span>
                          )}
                          {row.trainingMode === "private" && row.privateQuotaSessions !== null && (
                            <span className="rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-xs font-bold">
                              Gói {row.privateQuotaSessions}b · Còn {row.privateRemainingSessions}{" "}
                              buổi
                            </span>
                          )}
                          {row.isBilled && (
                            <span className="rounded-full bg-zinc-200 text-zinc-700 px-2 py-0.5 text-[11px] font-semibold">
                              Đã chốt HP ({row.statementCode})
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-zinc-500">
                          {row.hasApprovedLeave ? (
                            <span className="text-amber-900 font-medium">
                              Lý do xin nghỉ: {row.approvedLeaveReason}
                            </span>
                          ) : row.isExtra ? (
                            <span className="font-semibold text-amber-900">
                              {isAdmin
                                ? `Thu phí cuối giờ học: ${formatCurrencyVND(row.amount)} (ngoài lịch cố định)`
                                : "Học viên đăng ký tập thêm buổi lẻ ngoài lịch cố định"}
                            </span>
                          ) : row.isMakeup ? (
                            <span className="text-sky-800">
                              Đi học bù cho buổi nghỉ trước (trừ 1 buổi chờ bù)
                            </span>
                          ) : row.trainingMode === "private" ? (
                            <span>
                              Đã học <strong>{row.privateAttendedSessions}</strong> /{" "}
                              {row.privateQuotaSessions} buổi (Vắng không trừ buổi)
                            </span>
                          ) : (
                            <>
                              Lịch cố định: <strong>{formatWeekdays(row.registeredWeekdays)}</strong>
                              {row.makeupWeekdays.length > 0 && (
                                <> · Bù vào: {formatWeekdays(row.makeupWeekdays)}</>
                              )}
                              {row.pendingMakeupsCount > 0 && (
                                <span className="ml-2 text-red-600 font-semibold">
                                  · Còn {row.pendingMakeupsCount} buổi chờ bù
                                </span>
                              )}
                            </>
                          )}
                        </p>
                        </div>
                      </div>

                      <div className="flex flex-col gap-2 w-full xl:w-auto xl:flex-row xl:flex-wrap xl:items-center">
                        <div className="grid grid-cols-3 gap-2 w-full xl:w-auto xl:flex">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = isMarked && row.status === opt.value
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={rowDisabled}
                                onClick={() => updateRowStatus(row.studentId, opt.value)}
                                className={`min-h-11 xl:min-h-9 rounded-xl border px-2.5 sm:px-3.5 py-2 xl:py-1.5 text-xs sm:text-sm xl:text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-50 ${active
                                  ? opt.activeClass
                                  : "bg-white text-zinc-700 border-border hover:bg-muted"
                                  }`}
                              >
                                {opt.label}
                              </button>
                            )
                          })}
                        </div>

                        {/* Chọn Học bù hoặc Bảo lưu khi học viên lớp tháng vắng mặt */}
                        {session.class.classType === "monthly" &&
                          !row.isMakeup &&
                          !row.isExtra &&
                          isAbsent && (
                            <div className="grid grid-cols-2 w-full xl:w-auto xl:inline-flex rounded-xl border border-red-200 bg-red-50 p-0.5 text-xs">
                              <button
                                type="button"
                                disabled={rowDisabled}
                                onClick={() => toggleRowReserved(row.studentId, false)}
                                className={`min-h-9 xl:min-h-0 rounded-lg px-2.5 py-1.5 font-bold disabled:opacity-60 ${!row.isReserved
                                  ? "bg-white text-red-700 shadow-xs"
                                  : "text-zinc-500"
                                  }`}
                              >
                                Chờ học bù
                              </button>
                              <button
                                type="button"
                                disabled={rowDisabled}
                                onClick={() => toggleRowReserved(row.studentId, true)}
                                className={`min-h-9 xl:min-h-0 rounded-lg px-2.5 py-1.5 font-bold disabled:opacity-60 ${row.isReserved
                                  ? "bg-amber-600 text-white shadow-xs"
                                  : "text-zinc-500"
                                  }`}
                              >
                                Bảo lưu buổi
                              </button>
                            </div>
                          )}

                        {/* Chỉ Admin mới xem/bấm xác nhận tiền thu lẻ */}
                        {isAdmin &&
                          row.isExtra &&
                          (row.status === "present" || row.status === "late") && (
                            <button
                              type="button"
                              onClick={() => toggleExtraFeePaid(row.studentId)}
                              className={`inline-flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold ${row.extraFeePaid
                                ? "border-emerald-500 bg-emerald-50 text-emerald-800"
                                : "border-amber-400 bg-white text-amber-900"
                                }`}
                            >
                              <Coins className="h-3.5 w-3.5" />
                              {row.extraFeePaid
                                ? `✓ Đã thu ${formatCurrencyVND(row.amount)}`
                                : "Chưa thu cuối giờ"}
                            </button>
                          )}
                      </div>

                      <div className="flex items-center gap-2 w-full xl:w-56">
                        <input
                          type="text"
                          disabled={row.isBilled || isSheetLockedForViewer}
                          placeholder="Ghi chú buổi học..."
                          value={row.note}
                          onChange={(e) => updateRowNote(row.studentId, e.target.value)}
                          className="h-10 xl:h-9 w-full min-w-0 rounded-xl border border-border bg-white px-3 py-1.5 text-xs disabled:opacity-60"
                        />
                        {(row.isMakeup || row.isExtra) &&
                          !row.isBilled &&
                          !isSheetLockedForViewer && (
                            <button
                              type="button"
                              onClick={() => removeTemporaryRow(row.studentId)}
                              className="p-1.5 text-red-500 hover:text-red-700"
                              title="Gỡ khỏi danh sách buổi này"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Thanh ghi chú & 2 nút: Lưu tạm + Chốt điểm danh (dính đáy tiện bấm bằng ngón cái trên điện thoại) */}
            <div className="p-3.5 sm:p-4 bg-muted border-t border-border flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <input
                type="text"
                disabled={isSheetLockedForViewer}
                placeholder="Ghi chú chung của buổi tập (giáo án, nhận xét lớp...)"
                value={sessionNote}
                onChange={(e) => setSessionNote(e.target.value)}
                className="flex-1 min-w-0 h-11 rounded-xl border border-border bg-white px-3.5 py-2 text-sm disabled:opacity-60"
              />
              {!isSheetLockedForViewer && (
                <div className="hidden lg:flex flex-wrap items-center gap-2.5 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => submitAttendance(false)}
                    disabled={saving || finalizing || roster.length === 0}
                    className="font-bold h-11"
                  >
                    <Save className="h-4 w-4 mr-1.5" />
                    {saving ? "Đang lưu tạm..." : "Lưu tạm điểm danh"}
                  </Button>
                  <Button
                    type="button"
                    onClick={() => submitAttendance(true)}
                    disabled={saving || finalizing || roster.length === 0}
                    className="bg-red-600 hover:bg-red-700 text-white font-bold px-5 h-11"
                  >
                    <CheckCircle2 className="h-4 w-4 mr-1.5" />
                    {finalizing ? "Đang chốt sổ..." : "Chốt điểm danh cuối buổi"}
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Thanh thao tác cố định đáy màn hình trên điện thoại/tablet */}
          {!isSheetLockedForViewer && roster.length > 0 && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 backdrop-blur-md px-3 pt-2.5 pb-[calc(0.65rem+env(safe-area-inset-bottom))] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] lg:hidden">
              <div className="flex items-center justify-between text-xs mb-2">
                {unmarkedCount > 0 ? (
                  <button
                    type="button"
                    onClick={() => setRosterFilter("unmarked")}
                    className="inline-flex items-center gap-1 font-bold text-amber-800"
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                    Còn {unmarkedCount} học viên chưa điểm danh (bấm để lọc)
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 font-bold text-emerald-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đã điểm danh đủ {roster.length}/{roster.length} học viên
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => submitAttendance(false)}
                  disabled={saving || finalizing}
                  className="h-11 font-bold text-xs sm:text-sm"
                >
                  <Save className="h-4 w-4 mr-1.5 shrink-0" />
                  {saving ? "Đang lưu..." : "Lưu tạm"}
                </Button>
                <Button
                  type="button"
                  onClick={() => submitAttendance(true)}
                  disabled={saving || finalizing}
                  className="h-11 bg-red-600 hover:bg-red-700 text-white font-bold text-xs sm:text-sm"
                >
                  <CheckCircle2 className="h-4 w-4 mr-1.5 shrink-0" />
                  {finalizing ? "Đang chốt..." : "Chốt điểm danh"}
                </Button>
              </div>
            </div>
          )}

          {/* Khu vực Học bù & Buổi học lẻ phát sinh (ẩn toàn bộ giá đối với HLV) */}
          {session.class.classType === "monthly" && !isSheetLockedForViewer && (
            <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
              {/* 1. Học bù */}
              <div className="min-w-0 overflow-hidden rounded-2xl border border-sky-200 bg-sky-50/50 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <UserPlus className="h-5 w-5 text-sky-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-zinc-900">
                      Thêm học viên đi Học bù ({availableMakeups.length} buổi vắng chờ bù)
                    </h3>
                    <p className="text-xs text-zinc-500">
                      VD: Học viên đăng ký T3-T5 bị nghỉ sang học bù vào T7/CN.
                    </p>
                  </div>
                </div>

                {availableMakeups.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic">
                    Hiện không có học viên nào đang có buổi vắng chờ học bù.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {availableMakeups.map((m) => (
                      <div
                        key={m.missedAttendanceId}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border border-sky-200 bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <span className="font-mono font-bold text-red-600">{m.studentCode}</span>{" "}
                          <strong className="text-zinc-900">{m.fullName}</strong>
                          {m.isSameClass && (
                            <span className="ml-1.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-800">
                              Cùng lớp
                            </span>
                          )}
                          <p className="text-zinc-500 mt-0.5 break-words">
                            Bù buổi vắng ngày <strong>{m.missedDate}</strong> ({m.missedClassName})
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => addMakeupStudent(m)}
                          className="h-10 sm:h-8 w-full sm:w-auto shrink-0 border-sky-300 text-sky-800 hover:bg-sky-50 font-semibold"
                        >
                          <PlusCircle className="h-3.5 w-3.5 mr-1" />
                          Cho học bù
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Buổi học lẻ phát sinh — fix tràn nút ra ngoài khung */}
              <div className="min-w-0 overflow-hidden rounded-2xl border border-amber-200 bg-amber-50/50 p-4 sm:p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Users className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
                  <div className="min-w-0">
                    <h3 className="text-sm font-bold text-zinc-900">
                      Thêm học viên đi tập Buổi lẻ phát sinh
                      {isAdmin && session.class.extraSessionFee > 0
                        ? ` (${formatCurrencyVND(session.class.extraSessionFee)}/buổi)`
                        : ""}
                    </h3>
                    <p className="text-xs text-zinc-500">
                      Học viên đăng ký tập thêm ngoài lịch thứ cố định hàng tuần
                      {isAdmin && extraCount > 0
                        ? ` · Tổng buổi lẻ hôm nay: ${formatCurrencyVND(extraTotalFee)}`
                        : "."}
                    </p>
                  </div>
                </div>

                {availableExtras.length === 0 ? (
                  <p className="text-xs text-zinc-500 italic">
                    Tất cả học viên thuộc nhóm này đều đã có trong danh sách hôm nay.
                  </p>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
                    <select
                      value={selectedExtraStudentId}
                      onChange={(e) => setSelectedExtraStudentId(e.target.value)}
                      className="h-11 w-full min-w-0 sm:flex-1 rounded-xl border border-amber-300 bg-white px-3 text-xs sm:text-sm font-medium truncate"
                    >
                      <option value="">— Chọn học viên tập thêm buổi lẻ —</option>
                      {availableExtras.map((ex) => (
                        <option key={ex.studentId} value={ex.studentId}>
                          {ex.studentCode} - {ex.fullName}{" "}
                          {ex.isSameClass ? "(Cùng lớp · đi thêm ngoài lịch)" : ""}
                        </option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      disabled={!selectedExtraStudentId}
                      onClick={() => {
                        const target = availableExtras.find(
                          (x) => x.studentId === selectedExtraStudentId,
                        )
                        if (target) addExtraStudent(target)
                      }}
                      className="h-11 w-full sm:w-auto shrink-0 bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-bold px-4"
                    >
                      <PlusCircle className="h-4 w-4 mr-1.5 shrink-0" />
                      Thêm vào buổi học
                    </Button>
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* BẢNG LỊCH SỬ SĨ SỐ CÁC BUỔI HỌC CỦA LỚP */}
      <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3.5 sm:px-5 bg-muted/60 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-red-600 shrink-0" />
            <h2 className="text-sm font-bold text-zinc-900">
              Lịch sử sĩ số các buổi học ({recentSessions.length} buổi)
            </h2>
          </div>
          <span className="text-xs text-zinc-500">
            Chạm vào ngày bất kỳ để xem lại
          </span>
        </div>

        {recentSessions.length === 0 ? (
          <p className="p-8 text-center text-sm text-zinc-400">
            Lớp chưa có lịch sử buổi điểm danh nào.
          </p>
        ) : (
          <>
            {/* Mobile card list */}
            <div className="divide-y divide-border md:hidden">
              {recentSessions.map((s) => {
                const active = s.sessionDate === selectedDate
                const finalized = Boolean(s.isFinalized || s.status === "completed")
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSelectedDate(s.sessionDate)
                      loadDayView(s.sessionDate, false)
                    }}
                    className={`w-full text-left p-3.5 space-y-2 transition-colors ${active ? "bg-red-50/70" : "hover:bg-muted/40"}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-zinc-900">{s.sessionDate}</p>
                        <p className="text-xs text-zinc-500">{s.timeStart} – {s.timeEnd}</p>
                      </div>
                      {s.status === "cancelled" ? (
                        <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800">Đã hủy</span>
                      ) : finalized ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold">
                          <CheckCircle2 className="h-3 w-3" /> Đã chốt
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold">
                          Đang mở tạm
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5 text-center text-[11px]">
                      <div className="rounded-lg bg-zinc-50 py-1">
                        <span className="text-zinc-500 block">Sĩ số</span>
                        <strong className="text-zinc-900">{s.summary.effectiveHeadcount ?? s.summary.totalMarked}</strong>
                      </div>
                      <div className="rounded-lg bg-emerald-50 py-1">
                        <span className="text-emerald-700 block">Có mặt</span>
                        <strong className="text-emerald-800">{s.summary.presentCount}</strong>
                      </div>
                      <div className="rounded-lg bg-amber-50 py-1">
                        <span className="text-amber-700 block">Muộn</span>
                        <strong className="text-amber-800">{s.summary.lateCount}</strong>
                      </div>
                      <div className="rounded-lg bg-red-50 py-1">
                        <span className="text-red-700 block">Vắng</span>
                        <strong className="text-red-700">{s.summary.absentCount}</strong>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted text-zinc-500 uppercase border-b border-border">
                <tr>
                  <th className="px-4 py-2.5 text-left">Ngày học</th>
                  <th className="px-3 py-2.5 text-center">Sĩ số lịch</th>
                  <th className="px-3 py-2.5 text-center">Xin nghỉ (−)</th>
                  <th className="px-3 py-2.5 text-center">Sĩ số buổi</th>
                  <th className="px-3 py-2.5 text-center text-emerald-700">Có mặt</th>
                  <th className="px-3 py-2.5 text-center text-amber-700">Đi muộn</th>
                  <th className="px-3 py-2.5 text-center text-red-700">Vắng</th>
                  <th className="px-3 py-2.5 text-center">Bù / Lẻ</th>
                  <th className="px-4 py-2.5 text-left">Trạng thái sổ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {recentSessions.map((s) => {
                  const active = s.sessionDate === selectedDate
                  const finalized = Boolean(s.isFinalized || s.status === "completed")
                  return (
                    <tr
                      key={s.id}
                      onClick={() => {
                        setSelectedDate(s.sessionDate)
                        loadDayView(s.sessionDate, false)
                      }}
                      className={`cursor-pointer transition-colors ${active ? "bg-red-50/60 font-semibold" : "hover:bg-muted/50"
                        }`}
                    >
                      <td className="px-4 py-2.5 font-semibold text-zinc-900">
                        {s.sessionDate}{" "}
                        <span className="text-zinc-400 font-normal">
                          ({s.timeStart}–{s.timeEnd})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center font-medium">
                        {s.summary.scheduledHeadcount ?? s.summary.totalMarked}
                      </td>
                      <td className="px-3 py-2.5 text-center font-semibold text-amber-700">
                        {s.summary.approvedLeaveCount ? `−${s.summary.approvedLeaveCount}` : "0"}
                      </td>
                      <td className="px-3 py-2.5 text-center font-extrabold text-zinc-900">
                        {s.summary.effectiveHeadcount ?? s.summary.totalMarked}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-emerald-700">
                        {s.summary.presentCount}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-amber-700">
                        {s.summary.lateCount}
                      </td>
                      <td className="px-3 py-2.5 text-center font-bold text-red-600">
                        {s.summary.absentCount}
                      </td>
                      <td className="px-3 py-2.5 text-center text-zinc-600">
                        {s.summary.makeupCount} bù / {s.summary.extraCount ?? 0} lẻ
                      </td>
                      <td className="px-4 py-2.5">
                        {s.status === "cancelled" ? (
                          <span className="rounded-full bg-red-50 px-2.5 py-0.5 text-[11px] font-bold text-red-800">Đã hủy</span>
                        ) : finalized ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-bold">
                            <CheckCircle2 className="h-3 w-3" />
                            Đã chốt cuối buổi
                            {s.takenBy ? ` (${s.takenBy.fullName})` : ""}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-2.5 py-0.5 text-[11px] font-bold">
                            Đang mở tạm
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>
    </div>
  )
}
