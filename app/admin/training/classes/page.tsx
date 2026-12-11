"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  CalendarDays,
  CalendarPlus,
  Check,
  Edit3,
  ListFilter,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { PageHeading } from "@/components/ui/page-heading"
import { ClassScheduleTimeline, trainingWeekStart, useTrainingSchedulePreview } from "@/components/training/class-schedule-timeline"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { calendarDateFromKey, calendarDateKey, getBusinessDate } from "@/lib/utils"
import { ApiBranch, ApiCourt, branchApi, courtApi } from "@/lib/api"
import {
  CoachItem,
  countCalendarSessionsInMonth,
  formatClassHours,
  formatCurrencyVND,
  formatWeekdays,
  groupClassHours,
  PackageAudience,
  StudentSummaryItem,
  TRAINING_CATEGORY_LABELS,
  TRAINING_GROUP_LABELS,
  trainingApi,
  trainingCategoryLabel,
  TrainingCategory,
  TrainingClassItem,
  TrainingGroupType,
  TrainingMode,
  TrainingScheduleRequest,
  TrainingSessionSchedule,
  TrainingWeekdayHours,
  WEEKDAY_LABELS,
} from "@/lib/training-api"
import { groupTrainingClasses, TrainingClassCard } from "./class-list"
import { ClassMakeupQueue } from "./class-makeup-queue"

const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0]
const filterClassName = "min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-3 text-base font-medium text-foreground sm:text-sm"
function normalize24hTime(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (digits.length === 0) return ""
  if (raw.includes(":")) {
    const [hRaw = "", mRaw = ""] = raw.split(":")
    const h = Math.min(23, Math.max(0, parseInt(hRaw || "0", 10) || 0))
    const m = Math.min(59, Math.max(0, parseInt(mRaw || "0", 10) || 0))
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
  }
  if (digits.length <= 2) {
    const h = Math.min(23, Math.max(0, parseInt(digits, 10) || 0))
    return `${String(h).padStart(2, "0")}:00`
  }
  const hPart = digits.length === 3 ? digits.slice(0, 1) : digits.slice(0, 2)
  const mPart = digits.length === 3 ? digits.slice(1, 3) : digits.slice(2, 4)
  const h = Math.min(23, Math.max(0, parseInt(hPart, 10) || 0))
  const m = Math.min(59, Math.max(0, parseInt(mPart, 10) || 0))
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function Time24Select({
  value,
  onChange,
  ariaLabel,
  ariaDescribedBy,
  ariaInvalid,
  required,
  className = "block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2.5 text-base tabular-nums",
}: {
  value: string
  onChange: (val: string) => void
  ariaLabel?: string
  ariaDescribedBy?: string
  ariaInvalid?: boolean
  required?: boolean
  className?: string
}) {
  const [text, setText] = useState(value)

  useEffect(() => {
    setText(value)
  }, [value])

  return (
    <input
      type="text"
      inputMode="numeric"
      maxLength={5}
      placeholder="HH:mm…"
      autoComplete="off"
      required={required}
      aria-label={ariaLabel}
      aria-describedby={ariaDescribedBy}
      aria-invalid={ariaInvalid}
      value={text}
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^0-9:]/g, "").slice(0, 5)
        let next = cleaned
        if (/^\d{4}$/.test(cleaned)) {
          next = `${cleaned.slice(0, 2)}:${cleaned.slice(2, 4)}`
        }
        setText(next)
        if (next === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(next)) {
          onChange(next)
        }
      }}
      onBlur={() => {
        const normalized = normalize24hTime(text)
        setText(normalized)
        onChange(normalized)
      }}
      className={className}
    />
  )
}

type WeekdayHoursGroup = ReturnType<typeof groupClassHours>[number]
type SessionDraft = Pick<TrainingSessionSchedule, "date" | "timeStart" | "timeEnd"> & { newDate: string; courtId: string }

const formatSessionDate = (date: string) => date.split("-").reverse().join("/")

function hasValidHours({ timeStart, timeEnd }: Pick<TrainingWeekdayHours, "timeStart" | "timeEnd">) {
  return Boolean(timeStart && timeEnd && timeStart < timeEnd)
}

export default function AdminTrainingClassesPage() {
  const [classes, setClasses] = useState<TrainingClassItem[]>([])
  const [coaches, setCoaches] = useState<CoachItem[]>([])
  const [branches, setBranches] = useState<ApiBranch[]>([])
  const [courts, setCourts] = useState<ApiCourt[]>([])
  const [loading, setLoading] = useState(true)
  const [filterType, setFilterType] = useState<"" | TrainingCategory>("")
  const [filterBranch, setFilterBranch] = useState("")
  const [filterCourt, setFilterCourt] = useState("")

  // Class create/edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<TrainingClassItem | null>(null)
  const [addingTo, setAddingTo] = useState<TrainingClassItem | null>(null)
  const [name, setName] = useState("")
  const [classType, setClassType] = useState<TrainingMode>("monthly")
  const [groupType, setGroupType] = useState<TrainingGroupType | null>(null)
  const [audienceChoice, setAudienceChoice] = useState<PackageAudience | "gachien">("kid")
  const isGaChien = audienceChoice === "gachien"
  const audience = isGaChien ? "kid" : audienceChoice
  const categoryName = trainingCategoryLabel(classType, audience, groupType, isGaChien)
  const [pricePerSession, setPricePerSession] = useState("120000")
  const [extraSessionFee, setExtraSessionFee] = useState("120000")
  const [coachIds, setCoachIds] = useState<string[]>([])
  const [branchId, setBranchId] = useState<number>(0)
  const [courtIds, setCourtIds] = useState<number[]>([])
  const [weekdays, setWeekdays] = useState<number[]>([])
  const [timeStart, setTimeStart] = useState("17:00")
  const [timeEnd, setTimeEnd] = useState("19:00")
  const [dayHours, setDayHours] = useState<TrainingWeekdayHours[]>([])
  const [hoursDraft, setHoursDraft] = useState<WeekdayHoursGroup | null>(null)
  const scheduleCustomized = useRef(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [weekStart, setWeekStart] = useState("")
  const [focusRequest, setFocusRequest] = useState<{ date: string; scroll?: boolean } | null>(null)
  const [courtPickerDate, setCourtPickerDate] = useState<string | null>(null)
  const courtPickerRef = useRef<HTMLInputElement>(null)
  const [sessionDraft, setSessionDraft] = useState<SessionDraft | null>(null)
  const [cancelSessionDate, setCancelSessionDate] = useState<string | null>(null)
  const [savingSession, setSavingSession] = useState(false)
  const [sessionFeedback, setSessionFeedback] = useState<{ date: string; message: string; error?: boolean; queued?: boolean } | null>(null)
  const [makeupRevision, setMakeupRevision] = useState(0)
  const today = useBusinessDate()
  const currentWeekStart = trainingWeekStart(today)
  const visibleWeek = weekStart && (editing || weekStart >= currentWeekStart) ? weekStart : currentWeekStart
  const weekdayHours = useMemo(() => dayHours.filter((slot) => weekdays.includes(slot.weekday)), [dayHours, weekdays])
  const invalidWeekdays = new Set(weekdays.filter((day) =>
    !hasValidHours(weekdayHours.find((slot) => slot.weekday === day) ?? { timeStart, timeEnd }),
  ))
  const validHours = weekdays.length > 0 && invalidWeekdays.size === 0
  const hasCourtsForWeek = courtIds.length > 0 || weekdays.every((day) =>
    weekdayHours.some((slot) => slot.weekday === day && slot.courtId != null),
  )
  const hoursGroups = validHours ? groupClassHours({ weekdays, weekdayHours, timeStart, timeEnd }) : []
  const scheduleRequest = useMemo<TrainingScheduleRequest | null>(() => {
    if (!modalOpen || !branchId || !hasCourtsForWeek || !validHours || !coachIds.length) return null
    return {
      branchId,
      courtId: courtIds[0],
      courtIds,
      coachId: coachIds[0] || undefined,
      coachIds: coachIds.length > 0 ? coachIds : undefined,
      classId: editing?.id,
      weekdays,
      weekdayHours,
      timeStart,
      timeEnd,
      weekStart: visibleWeek,
    }
  }, [modalOpen, branchId, courtIds, coachIds, editing?.id, weekdays, weekdayHours, timeStart, timeEnd, hasCourtsForWeek, validHours, visibleWeek])
  const schedule = useTrainingSchedulePreview(scheduleRequest)
  const dailyRequest = useMemo<TrainingScheduleRequest | null>(() => {
    if (!modalOpen || !editing || !sessionDraft?.courtId || sessionDraft.newDate < today || !hasValidHours(sessionDraft)) return null
    return {
      branchId: editing.branchId, courtId: Number(sessionDraft.courtId), classId: editing.id,
      date: sessionDraft.newDate, originalDate: sessionDraft.date, timeStart: sessionDraft.timeStart, timeEnd: sessionDraft.timeEnd,
      weekdays: [], weekStart: trainingWeekStart(sessionDraft.newDate),
    }
  }, [modalOpen, editing, sessionDraft, today])
  const dailySchedule = useTrainingSchedulePreview(dailyRequest)
  const visibleSchedule = sessionDraft ? dailySchedule : schedule
  const timetableWeek = dailyRequest?.weekStart ?? visibleWeek
  const sessionBlocked = !dailyRequest || dailySchedule.loading || Boolean(dailySchedule.error || dailySchedule.data?.conflictCount)
  const editingCourtIdsKey = useMemo(() => {
    if (!editing) return ""
    const ids = editing.courtIds && editing.courtIds.length > 0
      ? editing.courtIds
      : editing.courtId != null ? [editing.courtId] : []
    return [...ids].sort((a, b) => a - b).join(",")
  }, [editing])
  const editingCoachIdsKey = useMemo(() => {
    if (!editing) return ""
    const ids = editing.coachIds && editing.coachIds.length > 0
      ? editing.coachIds
      : editing.coachId ? [editing.coachId] : []
    return [...ids].sort().join(",")
  }, [editing])
  const currentCourtIdsKey = useMemo(() => [...courtIds].sort((a, b) => a - b).join(","), [courtIds])
  const currentCoachIdsKey = useMemo(() => [...coachIds].sort().join(","), [coachIds])
  const enforceConflicts = !editing || (editing.isActive && (
    currentCourtIdsKey !== editingCourtIdsKey || currentCoachIdsKey !== editingCoachIdsKey ||
    weekdays.length !== editing.weekdays.length ||
    weekdays.some((day) => {
      const before = editing.weekdayHours?.find((slot) => slot.weekday === day)
      const after = weekdayHours.find((slot) => slot.weekday === day)
      return !editing.weekdays.includes(day) ||
        (before?.timeStart ?? editing.timeStart) !== (after?.timeStart ?? timeStart) ||
        (before?.timeEnd ?? editing.timeEnd) !== (after?.timeEnd ?? timeEnd) ||
        before?.courtId !== after?.courtId ||
        [...(before?.coachIds ?? [])].sort().join(",") !== [...(after?.coachIds ?? [])].sort().join(",")
    })
  ))
  const scheduleBlocked = enforceConflicts && (schedule.loading || Boolean(schedule.error || schedule.data?.conflictCount))

  // Enrollment & schedule modal
  const [enrollClass, setEnrollClass] = useState<TrainingClassItem | null>(null)
  const [eligibleStudents, setEligibleStudents] = useState<StudentSummaryItem[]>([])
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([])
  const [enrollWeekdays, setEnrollWeekdays] = useState<number[]>([])
  const [enrollStartDate, setEnrollStartDate] = useState(getBusinessDate)
  const [enrolling, setEnrolling] = useState(false)
  const [enrollError, setEnrollError] = useState("")

  // Inline schedule editor for an already-enrolled student
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null)
  const [editingStudentDays, setEditingStudentDays] = useState<number[]>([])
  const [editingStudentStart, setEditingStudentStart] = useState<string>("")
  const classGroups = useMemo(() => groupTrainingClasses(classes), [classes])
  const classPager = useTrainingPagination(classGroups, 10)

  // Delete class confirmation modal
  const [deleteClassTarget, setDeleteClassTarget] = useState<TrainingClassItem | null>(null)
  const [deletingClass, setDeletingClass] = useState(false)
  const [deleteClassErr, setDeleteClassErr] = useState("")
  const listHeadingRef = useRef<HTMLHeadingElement>(null)
  const modalHeadingRef = useRef<HTMLHeadingElement>(null)
  const timetableRef = useRef<HTMLDivElement>(null)
  const dialogOpenerRef = useRef<HTMLElement | null>(null)
  const restoreDialogFocus = (event: Event) => {
    event.preventDefault()
    const opener = dialogOpenerRef.current
    dialogOpenerRef.current = null
    if (opener?.isConnected) opener.focus()
    else listHeadingRef.current?.focus()
  }

  const classRequest = useRef(0)
  const loadAll = useCallback(async (background = false) => {
    const requestId = ++classRequest.current
    if (!background) setLoading(true)
    const [cls, chs, brs, cts] = await Promise.all([
      trainingApi.getClasses({
        category: filterType || undefined,
        branchId: Number(filterBranch) || undefined,
        courtId: Number(filterCourt) || undefined,
        includeInactive: true,
      }),
      trainingApi.getCoaches(),
      branchApi.getAll(),
      courtApi.getAll({ includeUnavailable: true }),
    ])
    if (requestId !== classRequest.current) return
    setClasses(cls)
    setCoaches(chs)
    setBranches(brs.filter((branch) => branch.code))
    setCourts(cts)
    setLoading(false)
  }, [filterType, filterBranch, filterCourt])

  useEffect(() => {
    loadAll()
  }, [loadAll])
  useLiveRefresh(
    () => loadAll(true),
    20000,
    !loading && !modalOpen && !enrollClass && !deleteClassTarget,
  )

  const openCreate = (existingClass?: TrainingClassItem) => {
    setFocusRequest(null)
    setCourtPickerDate(null)
    setSessionDraft(null)
    setCancelSessionDate(null)
    setSessionFeedback(null)
    scheduleCustomized.current = false
    setHoursDraft(null)
    setEditing(null)
    setAddingTo(existingClass ?? null)
    setName(existingClass ? trainingCategoryLabel(existingClass.classType, existingClass.audience, existingClass.groupType, existingClass.isGaChien) : "")
    setClassType(existingClass?.classType ?? "monthly")
    setGroupType(existingClass?.groupType ?? null)
    setAudienceChoice(existingClass?.isGaChien ? "gachien" : existingClass?.audience ?? "kid")
    setPricePerSession(String(existingClass?.pricePerSession ?? 120000))
    setExtraSessionFee(String(existingClass?.extraSessionFee ?? 120000))
    const initialCoaches = existingClass?.coachIds?.length
      ? existingClass.coachIds
      : existingClass?.coachId
        ? [existingClass.coachId]
        : coaches[0]?.id
          ? [coaches[0].id]
          : []
    setCoachIds(initialCoaches)
    setBranchId(existingClass?.branchId ?? (Number(filterBranch) || branches[0]?.id || 0))
    setCourtIds([])
    setWeekdays([])
    setDayHours([])
    setTimeStart(existingClass?.timeStart ?? "17:00")
    setTimeEnd(existingClass?.timeEnd ?? "19:00")
    setError("")
    setWeekStart(currentWeekStart)
    schedule.refresh()
    setModalOpen(true)
  }

  const openEdit = (cls: TrainingClassItem) => {
    setFocusRequest(null)
    setCourtPickerDate(null)
    setSessionDraft(null)
    setCancelSessionDate(null)
    setSessionFeedback(null)
    setHoursDraft(null)
    setAddingTo(null)
    setEditing(cls)
    setName(cls.name)
    setClassType(cls.classType || "monthly")
    setGroupType(cls.groupType)
    setAudienceChoice(cls.isGaChien ? "gachien" : cls.audience)
    setPricePerSession(String(cls.pricePerSession ?? 150000))
    setExtraSessionFee(String(cls.extraSessionFee ?? 150000))
    setCoachIds(cls.coachIds && cls.coachIds.length > 0 ? cls.coachIds : cls.coachId ? [cls.coachId] : [])
    const managedBranch = branches.some((branch) => branch.id === cls.branchId)
    setBranchId(managedBranch ? cls.branchId : 0)
    setCourtIds(
      managedBranch
        ? cls.courtIds && cls.courtIds.length > 0
          ? cls.courtIds
          : cls.courtId != null
            ? [cls.courtId]
            : []
        : [],
    )
    setWeekdays(cls.weekdays || [])
    setTimeStart(cls.timeStart)
    setTimeEnd(cls.timeEnd)
    setDayHours((cls.weekdayHours ?? []).map((slot) => ({ ...slot, courtId: managedBranch ? slot.courtId : undefined })))
    setError("")
    setWeekStart(currentWeekStart)
    schedule.refresh()
    setModalOpen(true)
  }

  const changeWeekdays = (next: number[]) => {
    scheduleCustomized.current = true
    setError("")
    setWeekdays(next)
    setHoursDraft((draft) => draft && { ...draft, weekdays: draft.weekdays.filter((day) => next.includes(day)) })
  }

  const goToDate = (date: string, byCourtPicker = false) => {
    setCourtPickerDate(byCourtPicker ? date : null)
    setSessionDraft(null)
    setCancelSessionDate(null)
    setWeekStart(trainingWeekStart(date))
    setFocusRequest({ date, scroll: !byCourtPicker })
  }

  const toggleCourtPicker = () => {
    if (!editing) return
    if (courtPickerDate) {
      setCourtPickerDate(null)
      setSessionDraft(null)
      setCancelSessionDate(null)
      return
    }
    const date = calendarDateFromKey(today)
    const offset = Math.min(7, ...editing.weekdays.map((weekday) => (weekday - date.getDay() + 7) % 7))
    date.setDate(date.getDate() + (offset === 7 ? 0 : offset))
    goToDate(calendarDateKey(date), true)
    requestAnimationFrame(() => courtPickerRef.current?.focus())
  }

  const saveSessionSchedule = async () => {
    if (!editing || !sessionDraft || savingSession || sessionBlocked) return
    setSavingSession(true)
    setSessionFeedback(null)
    const result = await trainingApi.updateClassSessionSchedule(editing.id, {
      ...sessionDraft, courtId: Number(sessionDraft.courtId),
    })
    setSavingSession(false)
    if (!result.success) {
      setSessionFeedback({
        date: sessionDraft.date, error: true,
        message: result.message || "Không thể lưu lịch của buổi học.",
      })
      if (result.status === 409) dailySchedule.refresh()
      return
    }
    setSessionDraft(null)
    if (courtPickerDate) setCourtPickerDate(sessionDraft.newDate)
    setWeekStart(trainingWeekStart(sessionDraft.newDate))
    setFocusRequest({ date: sessionDraft.newDate, scroll: !courtPickerDate })
    setSessionFeedback({ date: sessionDraft.newDate, message: "Đã lưu lịch riêng của buổi học." })
    schedule.refresh()
  }

  const confirmCancelSession = async (date: string) => {
    if (!editing || savingSession) return
    setSavingSession(true)
    setSessionFeedback(null)
    const result = await trainingApi.cancelClassSession(editing.id, date)
    setSavingSession(false)
    if (!result.success) {
      setSessionFeedback({ date, error: true, message: result.message || "Không thể hủy buổi học." })
      if (result.status === 409) schedule.refresh()
      return
    }
    setCancelSessionDate(null)
    setSessionFeedback({
      date,
      message: editing.classType === "monthly" ? "Đã hủy buổi học và cập nhật học phí." : "Đã hủy buổi học.",
      queued: true,
    })
    setMakeupRevision((revision) => revision + 1)
    window.dispatchEvent(new Event("bh-notifications-refresh"))
    schedule.refresh()
  }

  const renderDayActions = (focusedDate: string, override?: TrainingSessionSchedule, inCourtPicker = false) => {
    if (!editing?.isActive) return null
    const draft = sessionDraft
    const date = draft?.date ?? focusedDate
    const weekday = calendarDateFromKey(date).getDay()
    if (!draft && !override && !editing.weekdays.includes(weekday)) {
      return inCourtPicker ? <p className="text-sm text-zinc-600">Lớp không có buổi học vào ngày đã chọn.</p> : null
    }
    const inactive = override?.status === "cancelled" || override?.status === "moved"
    const confirmCancel = cancelSessionDate === date && !inactive
    const weeklySlot = editing.weekdayHours?.find((slot) => slot.weekday === weekday)
    const hours = override ?? weeklySlot ?? editing
    const courtName = override?.courtName ?? courts.find((court) => court.id === weeklySlot?.courtId)?.name ??
      (editing.courts?.map((court) => court.name).join(", ") || editing.court?.name)
    const feedback = sessionFeedback?.date === date ? sessionFeedback : null
    const leaveCounts = schedule.data?.leaveCounts?.filter((item) => item.date === date)
    const approved = leaveCounts?.find((item) => item.status === "approved")?.count ?? 0
    const pending = leaveCounts?.find((item) => item.status === "pending")?.count ?? 0
    const editingBlocked = saving || savingSession || !schedule.data || Boolean(schedule.error)
    const updateDraft = (field: "newDate" | "courtId" | "timeStart" | "timeEnd", value: string) => {
      setSessionDraft((current) => current && { ...current, [field]: value })
      setSessionFeedback(null)
    }
    return (
      <div className="space-y-2">
        {inCourtPicker && !draft && (
          <p className="text-sm font-medium text-zinc-800">
            {override?.status === "cancelled" ? "Buổi học đã hủy."
              : override?.status === "moved" && override.movedTo ? `Buổi học đã dời sang ngày ${formatSessionDate(override.movedTo)}.`
                : `${hours.timeStart}–${hours.timeEnd}${courtName ? ` · ${courtName}` : ""}`}
          </p>
        )}
        {!draft && !inactive && leaveCounts && (
          <p className="text-xs text-zinc-700">
            {approved || pending ? `Xin nghỉ · ${approved} đã duyệt · ${pending} chờ duyệt` : "Chưa có phiếu xin nghỉ."}
          </p>
        )}
        {draft ? (
          <fieldset disabled={savingSession} className="min-w-0 space-y-3 rounded-lg border border-border bg-muted/45 p-3">
            <legend className="px-1 font-semibold text-zinc-900">Sửa buổi ngày {formatSessionDate(draft.date)}</legend>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-700">
                <span>Ngày học</span>
                <input type="date" name="newDate" min={today} value={draft.newDate} onChange={(e) => updateDraft("newDate", e.target.value)}
                  className="block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-base" />
              </label>
              <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-700">
                <span>Bắt đầu</span>
                <Time24Select
                  value={draft.timeStart}
                  onChange={(val) => updateDraft("timeStart", val)}
                />
              </label>
              <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-700">
                <span>Kết thúc</span>
                <Time24Select
                  value={draft.timeEnd}
                  onChange={(val) => updateDraft("timeEnd", val)}
                />
              </label>
              <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-700">
                <span>Sân của buổi học</span>
                <select name="sessionCourtId" value={draft.courtId} onChange={(e) => updateDraft("courtId", e.target.value)}
                  className="block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-base">
                  <option value="">Chọn sân</option>
                  {courts.filter((court) => court.branchId === editing.branchId).map((court) => (
                    <option key={court.id} value={court.id}>{court.name}</option>
                  ))}
                </select>
              </label>
            </div>
            {draft.newDate < today && <p className="text-sm text-red-700">Chọn ngày học từ hôm nay trở đi.</p>}
            {!hasValidHours(draft) && <p className="text-sm text-red-700">Nhập giờ bắt đầu và giờ kết thúc sau giờ bắt đầu.</p>}
            {inCourtPicker && dailySchedule.loading && <p role="status" className="text-sm text-zinc-600">Đang kiểm tra lịch sân và HLV…</p>}
            {inCourtPicker && dailySchedule.error && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-red-800" role="alert">
                <p>{dailySchedule.error}</p>
                <Button type="button" size="sm" variant="outline" onClick={dailySchedule.refresh}>Kiểm tra lại</Button>
              </div>
            )}
            {inCourtPicker && Boolean(dailySchedule.data?.conflictCount) && (
              <p role="alert" className="text-sm font-medium text-red-800">
                Trùng {dailySchedule.data?.conflictCount} khung giờ. Chọn giờ hoặc sân khác.
              </p>
            )}
            {draft.newDate && draft.newDate !== draft.date && (approved > 0 || pending > 0) && (
              <p className="text-xs text-zinc-700">Các phiếu xin nghỉ của ngày cũ sẽ được hủy khi dời buổi.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={savingSession || sessionBlocked} onClick={saveSessionSchedule}>
                {savingSession ? "Đang lưu…" : "Lưu riêng buổi này"}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setSessionDraft(null); setSessionFeedback(null) }}>
                Hủy đổi buổi
              </Button>
            </div>
          </fieldset>
        ) : confirmCancel ? (
          <fieldset disabled={savingSession} className="min-w-0 space-y-3 rounded-lg border border-red-200 bg-red-50 p-3">
            <legend className="px-1 font-semibold text-red-900">Hủy buổi ngày {formatSessionDate(date)}</legend>
            <p className="text-sm text-zinc-800">
              {hours.timeStart}–{hours.timeEnd}
              {editing.classType === "monthly" ? ". Buổi này sẽ được trừ khỏi học phí. Học phí đã thanh toán sẽ được ghi có cho kỳ tiếp theo." : ". Buổi hủy không tính vào số buổi đã học của gói."}
              {(approved > 0 || pending > 0) && " Các phiếu xin nghỉ của buổi này cũng sẽ được hủy."}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="destructive" onClick={() => confirmCancelSession(date)}>
                {savingSession ? "Đang hủy…" : "Xác nhận hủy buổi"}
              </Button>
              <Button type="button" variant="outline" onClick={() => { setCancelSessionDate(null); setSessionFeedback(null) }}>
                Quay lại
              </Button>
            </div>
          </fieldset>
        ) : !inactive && (
          <div className="flex flex-wrap gap-2">
            {date >= today && (
              <Button type="button" variant="outline" disabled={editingBlocked} onClick={() => {
                const court = override?.courtId ?? weeklySlot?.courtId ?? editing.courtId
                setSessionFeedback(null)
                setSessionDraft({ date, newDate: date, timeStart: hours.timeStart, timeEnd: hours.timeEnd, courtId: court ? String(court) : "" })
              }}>
                {inCourtPicker ? "Chọn sân cho buổi này" : "Đổi ngày, giờ và sân"}
              </Button>
            )}
            <Button type="button" variant="outline" className="text-destructive" disabled={editingBlocked} onClick={() => {
              setSessionFeedback(null)
              setCancelSessionDate(date)
            }}>
              Hủy buổi học
            </Button>
          </div>
        )}
        {feedback && (
          <div className="flex flex-wrap items-center gap-2">
            <p role={feedback.error ? "alert" : "status"} className={feedback.error ? "text-red-700" : "text-green-800"}>
              {feedback.message}
            </p>
            {feedback.queued && (
              <Button type="button" variant="outline" onClick={() => {
                dialogOpenerRef.current = document.getElementById("class-makeups")
                setModalOpen(false)
              }}>
                Xem buổi chờ xếp bù
              </Button>
            )}
          </div>
        )}
      </div>
    )
  }

  const updateDaySlot = (weekday: number, update: Partial<Omit<TrainingWeekdayHours, "weekday">>) => {
    scheduleCustomized.current = true
    setError("")
    setDayHours((previous) => {
      const slot = previous.find((item) => item.weekday === weekday) ?? { weekday, timeStart, timeEnd }
      return [...previous.filter((item) => item.weekday !== weekday), { ...slot, ...update }]
    })
  }

  const toggleClassCoach = (id: string) => {
    if (coachIds.includes(id)) {
      setCoachIds(coachIds.filter((coachId) => coachId !== id))
      setDayHours((previous) => previous.map((slot) => {
        const remaining = slot.coachIds?.filter((coachId) => coachId !== id)
        return { ...slot, coachIds: remaining?.length ? remaining : undefined }
      }))
    } else {
      setCoachIds([...coachIds, id])
    }
    setError("")
  }

  const toggleDayCoach = (day: number, id: string, selected: string[]) => {
    const next = selected.includes(id) ? selected.filter((coachId) => coachId !== id) : [...selected, id]
    if (!coachIds.includes(id)) setCoachIds((previous) => [...previous, id])
    updateDaySlot(day, { coachIds: next.length ? next : undefined })
  }

  const applyHoursToDays = () => {
    if (!hoursDraft?.weekdays.length || !hasValidHours(hoursDraft)) return

    const { weekdays: selectedDays, timeStart, timeEnd } = hoursDraft
    scheduleCustomized.current = true
    setError("")
    setDayHours((previous) => [
      ...previous.filter((slot) => !selectedDays.includes(slot.weekday)),
      ...selectedDays.map((weekday) => ({
        ...previous.find((slot) => slot.weekday === weekday), weekday, timeStart, timeEnd,
      })),
    ])
    setHoursDraft(null)
  }

  const applySchedulePreset = (_program: typeof audienceChoice | "private") => {
    if (editing || scheduleCustomized.current) return
    setHoursDraft(null)
  }

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault()
    if (sessionDraft || cancelSessionDate || savingSession) return
    if (!name.trim() || coachIds.length === 0 || !branchId || weekdays.length === 0) {
      setError("Vui lòng điền tên lớp, chọn ít nhất một HLV, cơ sở và ngày học.")
      return
    }
    if (!hasCourtsForWeek) {
      setError("Chọn sân cho mỗi ngày học hoặc chọn sân mặc định.")
      return
    }
    if (!validHours) {
      setError("Giờ kết thúc phải sau giờ bắt đầu.")
      return
    }
    if (saving || scheduleBlocked) return
    setSaving(true)
    setError("")
    const payload = {
      name: name.trim(),
      classType,
      audience: classType === "monthly" ? audience : addingTo?.audience,
      isGaChien: classType === "monthly" && isGaChien,
      pricePerSession: Number(pricePerSession) || 150000,
      extraSessionFee: Number(extraSessionFee) || 150000,
      coachId: coachIds[0],
      coachIds,
      branchId: Number(branchId),
      courtId: courtIds[0],
      courtIds,
      weekdays,
      weekdayHours,
      timeStart,
      timeEnd,
    }
    const res = editing
      ? await trainingApi.updateClass(editing.id, {
        ...payload,
        groupType,
      })
      : await trainingApi.createClass({
        ...payload,
        groupType: groupType ?? undefined,
        packageId: addingTo?.packageId ?? undefined,
      })
    setSaving(false)
    if (!res.success) {
      setError(res.message || "Không thể lưu lớp học")
      if (res.status === 409) schedule.refresh()
      return
    }
    setModalOpen(false)
    loadAll()
  }

  const openEnrollModal = async (cls: TrainingClassItem) => {
    setEnrollClass(cls)
    setSelectedStudentIds([])
    setEnrollError("")
    setEditingStudentId(null)
    const defaultDays =
      cls.classType === "monthly" && cls.weekdays.length > 2
        ? cls.weekdays.slice(0, 2)
        : [...cls.weekdays]
    setEnrollWeekdays(defaultDays)
    setEnrollStartDate(getBusinessDate())

    const allEligible = await trainingApi.getStudents({
      trainingMode: cls.classType,
      branchId: cls.branchId,
      status: "active",
    })
    const enrolledSet = new Set(cls.students.map((s) => s.userId))
    setEligibleStudents(
      allEligible.filter(
        (s) =>
          !enrolledSet.has(s.userId) &&
          s.groupType === cls.groupType &&
          Boolean(s.isGaChien) === Boolean(cls.isGaChien) &&
          (cls.groupType || cls.classType === "private" || s.audience === cls.audience),
      ),
    )
  }

  const toggleEnrollWeekday = (d: number) => {
    setEnrollWeekdays((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))
  }

  const handleEnroll = async () => {
    if (!enrollClass || selectedStudentIds.length === 0) return
    if (enrollClass.classType === "monthly" && enrollWeekdays.length === 0) {
      setEnrollError("Vui lòng chọn ít nhất 1 thứ đi học cố định cho học viên")
      return
    }
    setEnrolling(true)
    setEnrollError("")
    const res = await trainingApi.enrollStudents(enrollClass.id, selectedStudentIds, {
      registeredWeekdays: enrollClass.classType === "monthly" ? enrollWeekdays : enrollClass.weekdays,
      startDate: enrollStartDate,
    })
    setEnrolling(false)
    if (!res.success || !res.data) {
      setEnrollError(res.message || "Không thể xếp học viên vào lớp")
      return
    }
    openEnrollModal(res.data)
    loadAll()
  }

  const handleSaveStudentSchedule = async (studentId: string) => {
    if (!enrollClass) return
    if (editingStudentDays.length === 0) {
      setEnrollError("Phải chọn ít nhất 1 thứ đi học cố định")
      return
    }
    const res = await trainingApi.updateEnrollment(enrollClass.id, studentId, {
      registeredWeekdays: editingStudentDays,
      startDate: editingStudentStart || undefined,
    })
    if (res.success && res.data) {
      setEnrollClass(res.data)
      setEditingStudentId(null)
      loadAll()
    } else {
      setEnrollError(res.message || "Không thể cập nhật lịch học")
    }
  }

  const handleRemoveStudent = async (studentId: string) => {
    if (!enrollClass) return
    await trainingApi.removeStudentFromClass(enrollClass.id, studentId)
    const refreshed = await trainingApi.getClassDetail(enrollClass.id)
    if (refreshed) openEnrollModal(refreshed)
    loadAll()
  }

  const handleConfirmDeleteClass = async () => {
    if (!deleteClassTarget) return
    setDeletingClass(true)
    setDeleteClassErr("")
    const res = await trainingApi.deleteClass(deleteClassTarget.id)
    setDeletingClass(false)
    if (!res.success) {
      setDeleteClassErr(res.message || "Không thể xóa lớp học")
      return
    }
    setDeleteClassTarget(null)
    if (editing?.id === deleteClassTarget.id) setModalOpen(false)
    loadAll()
  }

  const branchCourts = courts.filter((c) => c.branchId === Number(branchId))
  const currentMonth = today.slice(0, 7)
  const previewMonthlyCalc =
    enrollClass && enrollClass.classType === "monthly"
      ? countCalendarSessionsInMonth(currentMonth, enrollWeekdays, enrollStartDate)
      : null

  return (
    <div className="space-y-5 sm:space-y-6">
      <PageHeading
        title="Quản lý lớp học"
        description="Xếp ca học, phân sân tập và quản lý lịch của học viên."
        actions={(
          <>
            <Button asChild variant="outline" className="min-h-11">
              <Link href="/admin/training/trial-lessons?create=1">
                <CalendarPlus aria-hidden />
                Thêm lịch học thử
              </Link>
            </Button>
            <Button type="button" aria-haspopup="dialog" onClick={(event) => {
              dialogOpenerRef.current = event.currentTarget
              openCreate()
            }} disabled={loading} className="min-h-11">
              <Plus aria-hidden />
              Tạo lớp học mới
            </Button>
          </>
        )}
      />

      <ClassMakeupQueue courts={courts} today={today} revision={makeupRevision} />

      <section aria-labelledby="class-list-heading" className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="class-list-heading" ref={listHeadingRef} tabIndex={-1} className="scroll-mt-24 text-xl font-bold text-foreground">Danh sách lớp</h2>
          <p role="status" className="text-sm font-medium tabular-nums text-muted-foreground">
            {loading ? "Đang tải lớp học…" : `${classPager.totalItems} lớp học`}
          </p>
        </div>
        <div className="grid min-w-0 gap-2.5 rounded-xl border border-border bg-card p-3 min-[420px]:grid-cols-2 sm:p-4 xl:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
          <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground">
            Loại lớp
            <select
              name="category"
              value={filterType}
              onChange={(e) => setFilterType(e.target.value as "" | TrainingCategory)}
              className={filterClassName}
            >
              <option value="">Tất cả loại lớp</option>
              {Object.entries(TRAINING_CATEGORY_LABELS).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground">
            Cơ sở
            <select
              name="branch"
              value={filterBranch}
              onChange={(e) => { setFilterBranch(e.target.value); setFilterCourt("") }}
              className={filterClassName}
            >
              <option value="">Tất cả cơ sở</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>{branch.code} · {branch.name}</option>
              ))}
            </select>
          </label>
          <label className="grid min-w-0 content-start gap-1.5 text-sm font-semibold text-foreground">
            Sân tập
            <select
              name="court"
              value={filterCourt}
              disabled={!filterBranch}
              onChange={(e) => setFilterCourt(e.target.value)}
              className={`${filterClassName} disabled:bg-muted disabled:text-muted-foreground`}
            >
              <option value="">{filterBranch ? "Tất cả sân" : "Chọn cơ sở trước"}</option>
              {courts.filter((court) => court.branchId === Number(filterBranch)).map((court) => (
                <option key={court.id} value={court.id}>{court.name}</option>
              ))}
            </select>
          </label>
          <Button type="button" variant="outline" className="min-h-11 self-end" disabled={loading} onClick={() => loadAll()}>
            <RefreshCw aria-hidden className={loading ? "motion-safe:animate-spin" : undefined} />
            Làm mới
          </Button>
        </div>
        <div className="grid items-start gap-4 2xl:grid-cols-2" aria-busy={loading}>
          {classPager.paginatedItems.map((group) => (
            <TrainingClassCard
              key={group.id}
              group={group}
              onAdd={(cls, opener) => {
                dialogOpenerRef.current = opener
                openCreate(cls)
              }}
              onEdit={(cls, opener) => {
                dialogOpenerRef.current = opener
                openEdit(cls)
              }}
              onEnroll={(cls, opener) => {
                dialogOpenerRef.current = opener
                void openEnrollModal(cls)
              }}
              onDelete={(cls, opener) => {
                dialogOpenerRef.current = opener
                setDeleteClassErr("")
                setDeleteClassTarget(cls)
              }}
            />
          ))}
          {!loading && classPager.totalItems === 0 && (
            <div className="rounded-xl border border-dashed border-border bg-card p-5 text-sm text-muted-foreground 2xl:col-span-2">
              <p className="flex items-center gap-2 font-semibold text-foreground"><ListFilter className="size-4" aria-hidden /> {filterType || filterBranch || filterCourt ? "Không có lớp phù hợp" : "Chưa có lớp học"}</p>
              <p className="mt-1">{filterType || filterBranch || filterCourt ? "Thay đổi bộ lọc để xem các lớp khác." : "Tạo lớp học mới để bắt đầu xếp lịch."}</p>
            </div>
          )}
        </div>
        {classPager.totalItems > 0 && (
          <div className="overflow-hidden rounded-xl border border-border bg-card">
            <TrainingPagination
              page={classPager.page}
              totalPages={classPager.totalPages}
              totalItems={classPager.totalItems}
              pageSize={classPager.pageSize}
              onPageChange={classPager.setPage}
              onPageSizeChange={classPager.setPageSize}
              itemLabel="lớp học"
              pageSizeOptions={[6, 10, 20, 50]}
            />
          </div>
        )}
      </section>

      {/* Modal Tạo / Sửa lớp */}
      <Dialog open={modalOpen} onOpenChange={(open) => { if (!open && !saving && !savingSession) setModalOpen(false) }}>
        {modalOpen && (
          <DialogContent showCloseButton={false} aria-describedby={undefined}
            className="min-w-0 scroll-pb-28 bg-card pb-0 sm:max-w-[min(92rem,calc(100%-2rem))] sm:pb-0"
            onInteractOutside={(event) => event.preventDefault()}
            onOpenAutoFocus={(event) => { event.preventDefault(); modalHeadingRef.current?.focus({ preventScroll: true }) }}
            onCloseAutoFocus={restoreDialogFocus}>
            <DialogHeader className="flex-row items-start justify-between text-left">
              <DialogTitle ref={modalHeadingRef} tabIndex={-1} className="min-w-0 self-center text-xl leading-snug wrap-break-word">
                {editing ? `Sửa ca học · ${editing.name}` : addingTo ? `Thêm khung giờ · ${categoryName}` : "Tạo lớp học mới"}
              </DialogTitle>
              <Button onClick={() => setModalOpen(false)} disabled={saving || savingSession} type="button" variant="ghost" size="icon" aria-label="Đóng" className="size-11 shrink-0">
                <X aria-hidden />
              </Button>
            </DialogHeader>

            {editing?.isActive && hasCourtsForWeek && validHours && (
              <Button type="button" variant="outline" className="h-auto min-h-11 justify-self-start whitespace-normal text-left" onClick={() => {
                timetableRef.current?.focus({ preventScroll: true })
                timetableRef.current?.scrollIntoView({ block: "start", inline: "nearest" })
              }}>
                <CalendarDays aria-hidden /> Đến thời khóa biểu sân tập
              </Button>
            )}

            <form onSubmit={handleSaveClass} autoComplete="off" className="min-w-0 space-y-4">
              <section aria-labelledby="class-details-heading" className="space-y-3 rounded-xl border border-border p-3 sm:p-4">
              <h3 id="class-details-heading" className="font-bold text-foreground">Thông tin ca học</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="training-class-type" className="block text-xs font-semibold text-zinc-700 mb-1">Loại hình lớp *</label>
                  <select
                    id="training-class-type"
                    name="classType"
                    value={classType}
                    disabled={Boolean(addingTo)}
                    onChange={(e) => {
                      const next = e.target.value as TrainingMode
                      setClassType(next)
                      setGroupType(next === editing?.classType ? editing.groupType : null)
                      if (!editing) {
                        const defaultFee =
                          next === "private" ? "300000" : audience === "kid" ? "120000" : "150000"
                        setPricePerSession(defaultFee)
                        setExtraSessionFee(defaultFee)
                        applySchedulePreset(next === "monthly" ? audienceChoice : "private")
                      }
                    }}
                    className={filterClassName}
                  >
                    <option value="monthly">Lớp chung</option>
                    <option value="private">Lớp riêng</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="training-class-audience" className="block text-xs font-semibold text-zinc-700 mb-1">Nhóm đối tượng *</label>
                  <select
                    id="training-class-audience"
                    name="audience"
                    value={classType === "private" ? groupType ?? "" : audienceChoice}
                    disabled={Boolean(addingTo)}
                    onChange={(e) => {
                      const value = e.target.value
                      if (classType === "private") {
                        setGroupType(value ? (value as TrainingGroupType) : null)
                      } else {
                        const nextAudience = value as typeof audienceChoice
                        setAudienceChoice(nextAudience)
                        if (!editing) {
                          const defaultFee = nextAudience === "adult" ? "150000" : "120000"
                          setPricePerSession(defaultFee)
                          setExtraSessionFee(defaultFee)
                          applySchedulePreset(nextAudience)
                        }
                      }
                    }}
                    className={filterClassName}
                  >
                    {classType === "private" ? (
                      <>
                        <option value="">1 mình</option>
                        {Object.entries(TRAINING_GROUP_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>{label}</option>
                        ))}
                      </>
                    ) : (
                      <>
                        <option value="kid">Lớp Nhí</option>
                        <option value="gachien">Lớp Gà Chiến</option>
                        <option value="adult">Lớp Lớn</option>
                      </>
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="training-class-name" className="block text-xs font-semibold text-zinc-700 mb-1">Tên ca học *</label>
                <input
                  id="training-class-name"
                  name="className"
                  type="text"
                  required
                  placeholder={
                    classType === "monthly"
                      ? `Ví dụ ${categoryName} Vin…`
                      : "Ví dụ Kèm riêng kỹ thuật nâng cao…"
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={filterClassName}
                />
              </div>
              </section>

              <section aria-labelledby="class-fees-heading" className="space-y-3 rounded-xl border border-border p-3 sm:p-4">
                <h3 id="class-fees-heading" className="font-bold text-foreground">Đơn giá học phí</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="training-class-price" className="block text-sm font-semibold text-zinc-700 mb-1">
                    Đơn giá mặc định / buổi (VNĐ) *
                  </label>
                  <input
                    id="training-class-price"
                    name="pricePerSession"
                    type="number"
                    min={0}
                    step={5000}
                    required
                    value={pricePerSession}
                    onChange={(e) => setPricePerSession(e.target.value)}
                    aria-describedby="training-class-price-help"
                    className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-base font-semibold tabular-nums sm:text-sm"
                  />
                  <p id="training-class-price-help" className="mt-1 text-xs text-muted-foreground">
                    VD 150.000đ/buổi → 8 buổi/tháng = 1.200.000đ
                  </p>
                </div>
                {classType === "monthly" && (
                  <div>
                    <label htmlFor="training-class-extra-fee" className="block text-sm font-semibold text-zinc-700 mb-1">
                      Phí buổi học lẻ phát sinh (VNĐ)
                    </label>
                    <input
                      id="training-class-extra-fee"
                      name="extraSessionFee"
                      type="number"
                      min={0}
                      step={5000}
                      value={extraSessionFee}
                      onChange={(e) => setExtraSessionFee(e.target.value)}
                      aria-describedby="training-class-extra-fee-help"
                      className="min-h-11 w-full rounded-lg border border-border px-3 py-2 text-base font-semibold tabular-nums sm:text-sm"
                    />
                    <p id="training-class-extra-fee-help" className="mt-1 text-xs text-muted-foreground">Mặc định 150.000đ/buổi thu cuối giờ</p>
                  </div>
                )}
              </div>
              </section>

              <section aria-labelledby="class-assignments-heading" className="space-y-3 rounded-xl border border-border p-3 sm:p-4">
                <h3 id="class-assignments-heading" className="font-bold text-foreground">Sân tập và huấn luyện viên</h3>
                <div>
                  <label htmlFor="training-class-branch" className="block text-sm font-semibold text-zinc-700 mb-1">Cơ sở *</label>
                  <select
                    id="training-class-branch"
                    name="branchId"
                    value={branchId}
                    disabled={Boolean(addingTo)}
                    onChange={(e) => {
                      setBranchId(Number(e.target.value))
                      setCourtIds([])
                      setDayHours((previous) => previous.map((slot) => ({ ...slot, courtId: undefined })))
                      setError("")
                    }}
                    className={filterClassName}
                  >
                    <option value={0} disabled>Chọn cơ sở</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.code} · {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <p id="training-class-coaches" className="block text-sm font-semibold text-zinc-700">
                      Huấn luyện viên của lớp <span className="font-normal text-zinc-500">(dùng cho ngày chưa phân công riêng)</span>
                    </p>
                    <span className="text-xs font-semibold text-red-700">
                      Đã chọn {coachIds.length} HLV
                    </span>
                  </div>
                  {coaches.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-zinc-500">
                      Chưa có tài khoản Huấn luyện viên nào.
                    </p>
                  ) : (
                    <div role="group" aria-labelledby="training-class-coaches" className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/35 p-2.5">
                      {coaches.map((c) => {
                        const selected = coachIds.includes(c.id)
                        return (
                          <button
                            key={c.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => toggleClassCoach(c.id)}
                            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${selected
                              ? "border-red-600 bg-red-50 text-red-800 shadow-xs"
                              : "border-border bg-white text-zinc-700 hover:border-zinc-400"
                              }`}
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${selected
                                ? "border-red-600 bg-red-600 text-white"
                                : "border-zinc-300 bg-white"
                                }`}
                            >
                              {selected && <Check className="h-3 w-3" />}
                            </span>
                            <span>{c.fullName}</span>
                            <span className="text-xs text-muted-foreground">@{c.username}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    <p id="training-class-courts" className="block text-sm font-semibold text-zinc-700">
                      Sân mặc định <span className="font-normal text-zinc-500">(cho các ngày chưa chọn sân riêng)</span>
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold text-red-700">Đã chọn {courtIds.length} sân</span>
                      {editing?.isActive && (
                        <Button type="button" variant="outline" aria-expanded={Boolean(courtPickerDate)}
                          aria-controls="class-court-picker" disabled={saving || savingSession} onClick={toggleCourtPicker}>
                          <CalendarDays className="size-4" aria-hidden /> Đặt sân theo ngày
                        </Button>
                      )}
                    </div>
                  </div>
                  {!branchId ? (
                    <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-zinc-500">
                      Chọn cơ sở trước để chọn sân tập.
                    </p>
                  ) : branchCourts.length === 0 ? (
                    <p className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-zinc-500">
                      Cơ sở này chưa có sân nào.
                    </p>
                  ) : (
                    <div role="group" aria-labelledby="training-class-courts" className="flex flex-wrap gap-2 rounded-xl border border-border bg-muted/35 p-2.5">
                      {branchCourts.map((ct) => {
                        const selected = courtIds.includes(ct.id)
                        return (
                          <button
                            key={ct.id}
                            type="button"
                            aria-pressed={selected}
                            onClick={() => {
                              setCourtIds((prev) =>
                                prev.includes(ct.id)
                                  ? prev.filter((id) => id !== ct.id)
                                  : [...prev, ct.id],
                              )
                              setError("")
                            }}
                            className={`inline-flex min-h-11 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${selected
                              ? "border-red-600 bg-red-50 text-red-800 shadow-xs"
                              : "border-border bg-white text-zinc-700 hover:border-zinc-400"
                              }`}
                          >
                            <span
                              className={`flex h-4 w-4 items-center justify-center rounded border ${selected
                                ? "border-red-600 bg-red-600 text-white"
                                : "border-zinc-300 bg-white"
                                }`}
                            >
                              {selected && <Check className="h-3 w-3" />}
                            </span>
                            <span>{ct.name}</span>
                          </button>
                        )
                      })}
                    </div>
                  )}
                  {courtPickerDate && (
                    <section id="class-court-picker" aria-label="Đặt sân theo ngày" className="mt-2 min-w-0 space-y-3 rounded-xl border border-border bg-muted/45 p-3 sm:p-4">
                      <label className="flex flex-wrap items-center gap-2 text-sm font-semibold text-zinc-900">
                        Ngày cần đặt sân
                        <input ref={courtPickerRef} type="date" name="courtSessionDate" value={courtPickerDate} disabled={savingSession}
                          onChange={(event) => { if (event.target.value) goToDate(event.target.value, true) }}
                          className="min-h-11 min-w-0 rounded-lg border border-border bg-card px-2 text-base tabular-nums" />
                      </label>
                      {schedule.loading ? <p role="status" className="text-sm text-zinc-600">Đang tải lịch buổi học…</p>
                        : schedule.error ? (
                          <div className="flex flex-wrap items-center gap-2 text-sm text-red-800" role="alert">
                            <p>{schedule.error}</p>
                            <Button type="button" size="sm" variant="outline" onClick={schedule.refresh}>Tải lại lịch</Button>
                          </div>
                        ) : schedule.data ? renderDayActions(courtPickerDate, schedule.data.sessionOverrides?.find((slot) => slot.date === courtPickerDate), true)
                          : <p className="text-sm text-zinc-600">Chọn cơ sở, sân và giờ học hợp lệ để tải lịch buổi học.</p>}
                    </section>
                  )}
                </div>
              </section>

              <section aria-labelledby="class-weekdays-heading" className="space-y-4 rounded-2xl border border-border bg-muted/35 p-3 sm:p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 id="class-weekdays-heading" className="text-base font-bold text-zinc-900">Lịch học trong tuần</h3>
                    <p className="mt-1 text-sm text-zinc-600">Chọn giờ học, sân tập và huấn luyện viên cho từng ngày mở lớp.</p>
                  </div>
                  <Button type="button" variant="outline" disabled={weekdays.length === ORDERED_DAYS.length}
                    onClick={() => changeWeekdays(ORDERED_DAYS)}>
                    Chọn cả tuần
                  </Button>
                </div>
                <div className="grid items-start gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {ORDERED_DAYS.map((day) => {
                    const active = weekdays.includes(day)
                    const label = WEEKDAY_LABELS[day]
                    const slot = weekdayHours.find((item) => item.weekday === day)
                    const hours = slot ?? { timeStart, timeEnd }
                    const dayCoachIds = slot?.coachIds ?? []
                    const invalid = invalidWeekdays.has(day)
                    const errorId = `class-hours-error-${day}`
                    return (
                      <div key={day} className={`overflow-hidden rounded-xl border bg-white ${active ? "border-red-200" : "border-border"}`}>
                        <button
                          type="button"
                          aria-pressed={active}
                          disabled={savingSession}
                          onClick={() => changeWeekdays(active ? weekdays.filter((d) => d !== day) : [...weekdays, day])}
                          className={`flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-red-700 ${active ? "bg-red-50 text-red-900" : "text-zinc-700 hover:bg-muted"
                            }`}
                        >
                          <span aria-hidden className={`grid size-4 shrink-0 place-items-center rounded border ${active ? "border-red-700 bg-red-700 text-white" : "border-zinc-400"}`}>
                            {active && <Check className="size-3" />}
                          </span>
                          {label}
                        </button>
                        {active && (
                          <div className="grid grid-cols-2 gap-2 p-2.5">
                            <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-600">
                              <span>Bắt đầu</span>
                              <Time24Select
                                required
                                ariaLabel={`Giờ bắt đầu ${label}`}
                                ariaDescribedBy={invalid ? errorId : undefined}
                                ariaInvalid={!hours.timeStart || undefined}
                                value={hours.timeStart}
                                onChange={(val) => updateDaySlot(day, { timeStart: val })}
                              />
                            </label>
                            <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-600">
                              <span>Kết thúc</span>
                              <Time24Select
                                required
                                ariaLabel={`Giờ kết thúc ${label}`}
                                ariaDescribedBy={invalid ? errorId : undefined}
                                ariaInvalid={(!hours.timeEnd || (hours.timeStart && invalid)) ? true : undefined}
                                value={hours.timeEnd}
                                onChange={(val) => updateDaySlot(day, { timeEnd: val })}
                              />
                            </label>
                            <label className="col-span-2 min-w-0 space-y-1 text-xs font-medium text-zinc-600">
                              <span>Sân tập</span>
                              <select aria-label={`Sân tập ${label}`} value={slot?.courtId ?? ""}
                                disabled={branchCourts.length === 0 || saving || savingSession}
                                required={courtIds.length === 0}
                                onChange={(e) => updateDaySlot(day, { courtId: Number(e.target.value) || undefined })}
                                className="block min-h-11 w-full min-w-0 rounded-lg border border-border bg-card px-2 text-base">
                                <option value="">{!branchId ? "Chọn cơ sở trước" : courtIds.length ? "Dùng sân mặc định" : "Chọn sân"}</option>
                                {branchCourts.map((court) => <option key={court.id} value={court.id}>{court.name}</option>)}
                              </select>
                            </label>
                            <fieldset className="col-span-2 min-w-0 space-y-1.5" aria-label={`Huấn luyện viên ${label}`} disabled={saving || savingSession}>
                              <legend className="text-xs font-medium text-zinc-600">Huấn luyện viên</legend>
                              {coaches.length > 0 && (
                                <div className="flex flex-wrap gap-2">
                                  {coaches.map((coach) => {
                                    const selected = dayCoachIds.includes(coach.id)
                                    return (
                                      <button key={coach.id} type="button" aria-pressed={selected}
                                        onClick={() => toggleDayCoach(day, coach.id, dayCoachIds)}
                                        className={`inline-flex min-h-11 items-center gap-1 rounded-lg border px-2 text-xs font-semibold ${selected
                                          ? "border-red-600 bg-red-50 text-red-800" : "border-border bg-white text-zinc-700 hover:bg-muted"}`}>
                                        {selected && <Check className="size-3" aria-hidden />}
                                        {coach.fullName}
                                      </button>
                                    )
                                  })}
                                </div>
                              )}
                              {dayCoachIds.length > 0 ? (
                                <button type="button" className="min-h-11 text-xs text-zinc-600 underline" onClick={() => updateDaySlot(day, { coachIds: undefined })}>
                                  Dùng HLV của lớp
                                </button>
                              ) : (
                                <p className="text-xs text-zinc-600">{coachIds.length ? "Đang dùng HLV của lớp" : "Chọn ít nhất một HLV"}</p>
                              )}
                            </fieldset>
                            {invalid && (
                              <p id={errorId} className="col-span-2 text-xs text-red-700">
                                {hours.timeStart && hours.timeEnd ? "Giờ kết thúc phải sau giờ bắt đầu." : "Nhập giờ bắt đầu và giờ kết thúc."}
                              </p>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
                {weekdays.length > 1 && (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-zinc-700">Khung giờ theo nhóm ngày</h4>
                      <Button type="button" size="sm" variant="outline"
                        onClick={() => setHoursDraft({ weekdays: [], timeStart, timeEnd })}>
                        Đặt giờ cho nhiều ngày
                      </Button>
                    </div>
                    {hoursGroups.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {hoursGroups.map((group) => (
                          <Button key={group.weekdays[0]} type="button" variant="outline" size="sm"
                            aria-label={`Chỉnh giờ ${formatWeekdays(group.weekdays)} ${group.timeStart}–${group.timeEnd}`}
                            onClick={() => setHoursDraft(group)} className="h-auto min-h-11 max-w-full flex-wrap gap-x-2 whitespace-normal px-2 py-1.5 tabular-nums">
                            {formatWeekdays(group.weekdays)}
                            <strong className="whitespace-nowrap">{group.timeStart}–{group.timeEnd}</strong>
                            <Edit3 aria-hidden className="size-3.5" />
                          </Button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
                {hoursDraft && weekdays.length > 0 && (
                  <fieldset className="min-w-0 space-y-3 rounded-xl border border-border bg-white p-3">
                    <legend className="px-1 text-sm font-bold text-zinc-900">Đặt giờ chung</legend>
                    <div className="flex flex-wrap gap-2">
                      {ORDERED_DAYS.filter((day) => weekdays.includes(day)).map((day) => (
                        <label key={day} className="flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-sm">
                          <input type="checkbox" className="size-4 accent-red-700" checked={hoursDraft.weekdays.includes(day)}
                            onChange={(e) => setHoursDraft({
                              ...hoursDraft,
                              weekdays: e.target.checked ? [...hoursDraft.weekdays, day] : hoursDraft.weekdays.filter((item) => item !== day),
                            })} />
                          {WEEKDAY_LABELS[day]}
                        </label>
                      ))}
                    </div>
                    <div className="grid gap-2 sm:max-w-sm sm:grid-cols-2">
                      <label className="min-w-0 space-y-1 text-sm font-medium text-zinc-700">
                        <span>Giờ bắt đầu chung</span>
                        <Time24Select
                          value={hoursDraft.timeStart}
                          onChange={(val) => setHoursDraft({ ...hoursDraft, timeStart: val })}
                        />
                      </label>
                      <label className="min-w-0 space-y-1 text-sm font-medium text-zinc-700">
                        <span>Giờ kết thúc chung</span>
                        <Time24Select
                          value={hoursDraft.timeEnd}
                          onChange={(val) => setHoursDraft({ ...hoursDraft, timeEnd: val })}
                        />
                      </label>
                    </div>
                    {hoursDraft.timeStart && hoursDraft.timeEnd && hoursDraft.timeStart >= hoursDraft.timeEnd && (
                      <p className="text-sm text-red-700">Giờ kết thúc phải sau giờ bắt đầu.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" onClick={applyHoursToDays}
                        disabled={!hoursDraft.weekdays.length || !hasValidHours(hoursDraft)}>
                        Áp dụng giờ
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setHoursDraft(null)}>Đóng</Button>
                    </div>
                  </fieldset>
                )}
              </section>

              {!hasCourtsForWeek && (
                <p className="text-sm text-zinc-600">Chọn sân cho mỗi ngày học hoặc chọn sân mặc định để kiểm tra lịch trống.</p>
              )}
              {weekdays.length > 0 || sessionDraft ? (
                <div ref={timetableRef} tabIndex={-1} className="min-w-0 scroll-mt-4">
                <ClassScheduleTimeline
                  weekStart={timetableWeek} currentWeekStart={currentWeekStart} today={today}
                  timeStart={sessionDraft?.timeStart ?? timeStart} timeEnd={sessionDraft?.timeEnd ?? timeEnd}
                  weekdays={weekdays} weekdayHours={sessionDraft ? undefined : weekdayHours}
                  date={sessionDraft?.newDate || undefined}
                  focusProposedDate={Boolean(sessionDraft)}
                  proposedCourtName={sessionDraft ? courts.find((court) => court.id === Number(sessionDraft.courtId))?.name : undefined}
                  weekdayCourtNames={Object.fromEntries(weekdays.map((day) => {
                    const court = weekdayHours.find((slot) => slot.weekday === day)?.courtId
                    const ids = court == null ? courtIds : [court]
                    return [day, branchCourts.filter((item) => ids.includes(item.id)).map((item) => item.name).join(", ")]
                  }))}
                  preview={visibleSchedule.data} loading={visibleSchedule.loading} error={visibleSchedule.error}
                  sessionOverrides={sessionDraft ? undefined : schedule.data?.sessionOverrides}
                  onWeekChange={(week) => { setCourtPickerDate(null); setWeekStart(week); setSessionDraft(null); setCancelSessionDate(null) }} onRetry={visibleSchedule.refresh}
                  onFocusDay={(date) => {
                    if (courtPickerDate && date !== (sessionDraft?.newDate ?? courtPickerDate)) {
                      goToDate(date, true)
                      courtPickerRef.current?.focus()
                      return
                    }
                    if (sessionDraft && sessionDraft.newDate !== date) {
                      setWeekStart(timetableWeek)
                      setFocusRequest({ date })
                      setSessionDraft(null)
                    }
                    if (cancelSessionDate !== date) setCancelSessionDate(null)
                  }}
                  focusRequest={focusRequest} renderDayActions={courtPickerDate ? undefined : renderDayActions}
                  enforceConflicts={Boolean(sessionDraft) || enforceConflicts}
                  navigationDisabled={savingSession}
                  allowPastWeeks={Boolean(editing)}
                  onDateJump={editing ? goToDate : undefined}
                />
                </div>
              ) : (
                <p className="rounded-xl border border-border bg-zinc-50 p-3 text-sm text-zinc-600">
                  Chọn ít nhất một ngày mở lớp.
                </p>
              )}

              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</p>}
              <div className="sticky bottom-0 z-20 -mx-4 flex flex-wrap justify-end gap-2 border-t border-border bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:-mx-6 sm:px-6">
                <Button type="button" variant="outline" disabled={saving || savingSession} onClick={() => setModalOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={saving || savingSession || Boolean(sessionDraft || cancelSessionDate) || scheduleBlocked || !validHours || !hasCourtsForWeek}>
                  {saving ? "Đang lưu…" : editing || addingTo ? "Lưu ca học" : "Tạo lớp học"}
                </Button>
              </div>
            </form>
          </DialogContent>
        )}
      </Dialog>

      {/* Modal Xác nhận Xóa Lớp học */}
      <Dialog open={Boolean(deleteClassTarget)} onOpenChange={(open) => { if (!open && !deletingClass) setDeleteClassTarget(null) }}>
        {deleteClassTarget && (
          <DialogContent showCloseButton={false} className="bg-card sm:max-w-md" onInteractOutside={(event) => event.preventDefault()} onCloseAutoFocus={restoreDialogFocus}>
            <DialogHeader className="flex-row items-center justify-between text-left">
              <DialogTitle>Xác nhận xóa ca học</DialogTitle>
              <Button type="button" variant="ghost" size="icon" aria-label="Đóng" disabled={deletingClass}
                onClick={() => setDeleteClassTarget(null)}
                className="size-11 shrink-0">
                <X aria-hidden />
              </Button>
            </DialogHeader>
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-zinc-800 space-y-1.5">
              <p>
                Mã lớp: <strong className="font-mono text-red-700">{deleteClassTarget.code}</strong>
              </p>
              <p>
                Tên lớp: <strong>{deleteClassTarget.name}</strong>
              </p>
              <p>
                Sĩ số hiện tại: <strong>{deleteClassTarget.enrolledCount} học viên</strong>
              </p>
              <DialogDescription className="pt-1 text-sm font-semibold text-red-800">
                Khi xóa ca, danh sách ghi danh và các buổi điểm danh của ca này sẽ bị xóa vĩnh
                viễn (tài khoản của các học viên vẫn được giữ nguyên).
              </DialogDescription>
            </div>
            {deleteClassErr && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">
                {deleteClassErr}
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" disabled={deletingClass} onClick={() => setDeleteClassTarget(null)}>
                Hủy
              </Button>
              <Button
                type="button" variant="destructive" disabled={deletingClass}
                onClick={handleConfirmDeleteClass}
              >
                <Trash2 aria-hidden />
                {deletingClass ? "Đang xóa…" : "Xác nhận xóa ca"}
              </Button>
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* Modal Xếp học viên & Chọn lịch thứ cố định */}
      <Dialog open={Boolean(enrollClass)} onOpenChange={(open) => { if (!open && !enrolling) setEnrollClass(null) }}>
        {enrollClass && (
          <DialogContent showCloseButton={false} className="bg-card sm:max-w-2xl" onInteractOutside={(event) => event.preventDefault()} onCloseAutoFocus={restoreDialogFocus}>
            <DialogHeader className="flex-row items-start justify-between text-left">
              <div className="min-w-0 space-y-1.5">
                <DialogTitle className="leading-snug wrap-break-word">
                  Xếp lịch học viên — {enrollClass.name}
                </DialogTitle>
                <DialogDescription>
                  Lịch hoạt động của lớp: <strong>{formatClassHours(enrollClass)}</strong>
                </DialogDescription>
              </div>
              <Button type="button" variant="ghost" size="icon" aria-label="Đóng" disabled={enrolling} onClick={() => setEnrollClass(null)} className="size-11 shrink-0">
                <X aria-hidden />
              </Button>
            </DialogHeader>

            {enrollError && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm font-semibold text-red-700">
                {enrollError}
              </div>
            )}

            {/* Danh sách học viên đang trong lớp */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-zinc-800">
                Học viên đang theo học ({enrollClass.students.length})
              </h3>
              {enrollClass.students.length === 0 ? (
                <p className="text-xs text-zinc-400 italic">Chưa có học viên nào trong lớp này.</p>
              ) : (
                <div className="space-y-2">
                  {enrollClass.students.map((st) => {
                    const isEditingRow = editingStudentId === st.userId
                    return (
                      <div
                        key={st.userId}
                        className="rounded-xl border border-border bg-zinc-50 p-3 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <span translate="no" className="text-xs font-bold tabular-nums text-primary">
                              {st.studentCode}
                            </span>{" "}
                            <strong className="text-sm text-zinc-900">{st.fullName}</strong>
                            <p className="text-xs text-zinc-500 mt-0.5">
                              {enrollClass.classType === "monthly" ? (
                                <>
                                  Lịch cố định: <strong className="text-zinc-800">{formatWeekdays(st.registeredWeekdays)}</strong>
                                  {st.makeupWeekdays.length > 0 && (
                                    <> · Học bù vào: <strong>{formatWeekdays(st.makeupWeekdays)}</strong></>
                                  )}
                                  {" · "}Bắt đầu từ: <strong>{st.startDate}</strong>
                                </>
                              ) : (
                                <>
                                  Gói riêng: <strong>{st.packageTotalSessions ?? 10} buổi</strong> · Đơn giá:{" "}
                                  {formatCurrencyVND(st.lockedPricePerSession)}/buổi
                                </>
                              )}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {enrollClass.classType === "monthly" && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                  if (isEditingRow) {
                                    setEditingStudentId(null)
                                  } else {
                                    setEditingStudentId(st.userId)
                                    setEditingStudentDays(st.registeredWeekdays)
                                    setEditingStudentStart(st.startDate)
                                  }
                                }}
                              >
                                <Edit3 aria-hidden />
                                Đổi thứ / ngày học
                              </Button>
                            )}
                            <button
                              onClick={() => handleRemoveStudent(st.userId)}
                              aria-label={`Bớt học viên ${st.fullName} khỏi lớp`}
                              className="grid size-11 place-items-center rounded-md text-muted-foreground hover:bg-red-50 hover:text-red-700"
                              title="Bớt học viên khỏi lớp"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </button>
                          </div>
                        </div>

                        {isEditingRow && (
                          <div className="rounded-lg border border-red-200 bg-white p-3 space-y-2.5">
                            <p className="text-xs font-semibold text-zinc-700">
                              Chọn các thứ đi học cố định của {st.fullName}:
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {enrollClass.weekdays.map((d) => {
                                const on = editingStudentDays.includes(d)
                                return (
                                  <button
                                    key={d}
                                    type="button"
                                    onClick={() =>
                                      setEditingStudentDays((prev) =>
                                        prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                                      )
                                    }
                                    aria-pressed={on}
                                    className={`min-h-11 rounded-lg border px-2.5 py-1 text-xs font-bold ${on
                                      ? "border-red-600 bg-red-600 text-white"
                                      : "border-border bg-white text-zinc-600"
                                      }`}
                                  >
                                    {WEEKDAY_LABELS[d]}
                                  </button>
                                )
                              })}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs">
                                <span>Ngày bắt đầu tính phí:</span>
                                <input
                                  type="date"
                                  aria-label="Ngày bắt đầu học"
                                  name="studentStartDate"
                                  value={editingStudentStart}
                                  onChange={(e) => setEditingStudentStart(e.target.value)}
                                  className="min-h-11 min-w-0 rounded-lg border border-border px-2 py-1 text-base"
                                />
                              </div>
                              <Button
                                size="sm"
                                onClick={() => handleSaveStudentSchedule(st.userId)}
                                className="bg-red-600 hover:bg-red-700 text-white"
                              >
                                Lưu lịch học
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Thêm học viên mới vào lớp */}
            <div className="border-t border-border pt-4 space-y-3">
              <h3 className="text-sm font-bold text-zinc-800">Thêm học viên vào lớp</h3>

              {enrollClass.classType === "monthly" && (
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 space-y-3">
                  <div>
                    <p className="text-xs font-bold text-zinc-800 mb-1.5">
                      1. Chọn các thứ đi học cố định hàng tuần của học viên (trong lịch lớp):
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {enrollClass.weekdays.map((d) => {
                        const active = enrollWeekdays.includes(d)
                        return (
                          <button
                            key={d}
                            type="button"
                            onClick={() => toggleEnrollWeekday(d)}
                            aria-pressed={active}
                            className={`min-h-11 rounded-lg border px-3 py-1.5 text-xs font-bold ${active
                              ? "border-red-600 bg-red-600 text-white"
                              : "border-border bg-white text-zinc-600"
                              }`}
                          >
                            {formatClassHours(enrollClass, [d])}
                          </button>
                        )
                      })}
                    </div>
                    {enrollClass.weekdays.filter((d) => !enrollWeekdays.includes(d)).length > 0 && (
                      <p className="text-xs text-red-700 mt-2">
                        Ngày học bù tương ứng trong lớp:{" "}
                        <strong>
                          {formatWeekdays(
                            enrollClass.weekdays.filter((d) => !enrollWeekdays.includes(d)),
                          )}
                        </strong>
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <label htmlFor="training-enroll-start-date" className="mb-1 block text-sm font-semibold text-zinc-800">
                        2. Ngày thứ đầu tiên bắt đầu đi học (tính phí giữa tháng nếu vào sau mùng 1):
                      </label>
                      <input
                        id="training-enroll-start-date"
                        name="enrollStartDate"
                        type="date"
                        value={enrollStartDate}
                        onChange={(e) => setEnrollStartDate(e.target.value)}
                        className="min-h-11 max-w-full rounded-lg border border-border bg-card px-3 py-1.5 text-base font-semibold tabular-nums"
                      />
                    </div>
                    {previewMonthlyCalc && (
                      <div role="status" className="rounded-lg border border-border bg-card px-3.5 py-2 text-sm tabular-nums">
                        <span className="text-zinc-500">Kỳ {currentMonth}:</span>{" "}
                        <strong className="text-red-700">{previewMonthlyCalc.count} buổi thực tế</strong>{" "}
                        (~
                        {formatCurrencyVND(
                          previewMonthlyCalc.count * enrollClass.pricePerSession,
                        )}
                        )
                      </div>
                    )}
                  </div>
                </div>
              )}

              {eligibleStudents.length === 0 ? (
                <p className="text-xs text-zinc-400 italic">
                  Chưa có học viên phù hợp tại cơ sở này cho {trainingCategoryLabel(enrollClass.classType, enrollClass.audience, enrollClass.groupType, enrollClass.isGaChien)}.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1.5 rounded-xl border border-border p-2.5">
                  {eligibleStudents.map((s) => {
                    const checked = selectedStudentIds.includes(s.userId)
                    return (
                      <label
                        key={s.userId}
                        className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-muted"
                      >
                        <span className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedStudentIds((prev) =>
                                checked ? prev.filter((id) => id !== s.userId) : [...prev, s.userId],
                              )
                            }
                            className="accent-red-600"
                          />
                          <strong translate="no" className="tabular-nums text-primary">{s.studentCode}</strong>
                          <span className="font-semibold text-zinc-900">{s.fullName}</span>
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          {formatCurrencyVND(s.lockedPricePerSession)}/buổi
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" disabled={enrolling} onClick={() => setEnrollClass(null)}>
                  Đóng
                </Button>
                <Button
                  type="button" disabled={enrolling || selectedStudentIds.length === 0}
                  onClick={handleEnroll}
                >
                  {enrolling ? "Đang xếp lớp…" : `Xếp ${selectedStudentIds.length} học viên vào lớp`}
                </Button>
              </div>
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
