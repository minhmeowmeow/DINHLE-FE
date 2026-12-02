"use client"
import { displayBranchName } from "@/lib/brand"

import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import {
  CalendarCheck,
  CalendarPlus,
  Check,
  Edit3,
  Plus,
  RefreshCw,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { ClassScheduleTimeline, trainingWeekStart, useTrainingSchedulePreview } from "@/components/training/class-schedule-timeline"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { getBusinessDate } from "@/lib/utils"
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
  TrainingWeekdayHours,
  WEEKDAY_LABELS,
} from "@/lib/training-api"

const ORDERED_DAYS = [1, 2, 3, 4, 5, 6, 0]
const KID_DAYS = [2, 4, 6, 0]
const WEEKEND_DAYS = [6, 0]
const KID_WEEKEND_HOURS = WEEKEND_DAYS.map((weekday) => ({ weekday, timeStart: "16:00", timeEnd: "18:00" }))
const GA_CHIEN_HOURS = WEEKEND_DAYS.map((weekday) => ({ weekday, timeStart: "14:00", timeEnd: "16:00" }))
type WeekdayHoursGroup = ReturnType<typeof groupClassHours>[number]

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
  const [name, setName] = useState("")
  const [classType, setClassType] = useState<TrainingMode>("monthly")
  const [groupType, setGroupType] = useState<TrainingGroupType | null>(null)
  const [audienceChoice, setAudienceChoice] = useState<PackageAudience | "gachien">("kid")
  const isGaChien = audienceChoice === "gachien"
  const audience = isGaChien ? "kid" : audienceChoice
  const [pricePerSession, setPricePerSession] = useState("120000")
  const [extraSessionFee, setExtraSessionFee] = useState("120000")
  const [coachId, setCoachId] = useState("")
  const [branchId, setBranchId] = useState<number>(0)
  const [courtId, setCourtId] = useState<string>("")
  const [weekdays, setWeekdays] = useState<number[]>(KID_DAYS)
  const [timeStart, setTimeStart] = useState("17:00")
  const [timeEnd, setTimeEnd] = useState("19:00")
  const [dayHours, setDayHours] = useState<TrainingWeekdayHours[]>([])
  const [hoursDraft, setHoursDraft] = useState<WeekdayHoursGroup | null>(null)
  const scheduleCustomized = useRef(false)
  const [capacity, setCapacity] = useState(14)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [weekStart, setWeekStart] = useState("")
  const today = useBusinessDate()
  const currentWeekStart = trainingWeekStart(today)
  const visibleWeek = weekStart >= currentWeekStart ? weekStart : currentWeekStart
  const weekdayHours = useMemo(() => dayHours.filter((slot) => weekdays.includes(slot.weekday)), [dayHours, weekdays])
  const validHours = weekdays.length > 0 && weekdayHours.every((slot) => slot.timeStart && slot.timeEnd && slot.timeStart < slot.timeEnd)
  const hoursGroups = validHours ? groupClassHours({ weekdays, weekdayHours, timeStart, timeEnd }) : []
  const scheduleRequest = useMemo<TrainingScheduleRequest | null>(() => {
    if (!modalOpen || !branchId || !courtId || !validHours) return null
    return {
      branchId, courtId: Number(courtId), coachId: coachId || undefined, classId: editing?.id,
      weekdays, weekdayHours, timeStart, timeEnd, weekStart: visibleWeek,
    }
  }, [modalOpen, branchId, courtId, coachId, editing?.id, weekdays, weekdayHours, timeStart, timeEnd, validHours, visibleWeek])
  const schedule = useTrainingSchedulePreview(scheduleRequest)
  const enforceConflicts = !editing || (editing.isActive && (
    Number(courtId) !== editing.courtId || coachId !== editing.coachId ||
    weekdays.length !== editing.weekdays.length ||
    weekdays.some((day) => {
      const before = editing.weekdayHours?.find((slot) => slot.weekday === day) ?? editing
      const after = weekdayHours.find((slot) => slot.weekday === day) ?? { timeStart, timeEnd }
      return !editing.weekdays.includes(day) || before.timeStart !== after.timeStart || before.timeEnd !== after.timeEnd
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
  const classPager = useTrainingPagination(classes, 10)

  // Delete class confirmation modal
  const [deleteClassTarget, setDeleteClassTarget] = useState<TrainingClassItem | null>(null)
  const [deletingClass, setDeletingClass] = useState(false)
  const [deleteClassErr, setDeleteClassErr] = useState("")

  const classRequest = useRef(0)
  const loadAll = async (background = false) => {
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
  }

  useEffect(() => {
    loadAll()
  }, [filterType, filterBranch, filterCourt])
  useLiveRefresh(
    () => loadAll(true),
    20000,
    !loading && !modalOpen && !enrollClass && !deleteClassTarget,
  )

  const openCreate = () => {
    scheduleCustomized.current = false
    setHoursDraft(null)
    setEditing(null)
    setName("")
    setClassType("monthly")
    setGroupType(null)
    setAudienceChoice("kid")
    setPricePerSession("120000")
    setExtraSessionFee("120000")
    setCoachId(coaches[0]?.id || "")
    setBranchId(branches[0]?.id || 0)
    setCourtId("")
    setWeekdays(KID_DAYS)
    setDayHours(KID_WEEKEND_HOURS)
    setTimeStart("17:00")
    setTimeEnd("19:00")
    setCapacity(14)
    setError("")
    setWeekStart(currentWeekStart)
    schedule.refresh()
    setModalOpen(true)
  }

  const openEdit = (cls: TrainingClassItem) => {
    setHoursDraft(null)
    setEditing(cls)
    setName(cls.name)
    setClassType(cls.classType || "monthly")
    setGroupType(cls.groupType)
    setAudienceChoice(cls.isGaChien ? "gachien" : cls.audience)
    setPricePerSession(String(cls.pricePerSession ?? 150000))
    setExtraSessionFee(String(cls.extraSessionFee ?? 150000))
    setCoachId(cls.coachId)
    const managedBranch = branches.some((branch) => branch.id === cls.branchId)
    setBranchId(managedBranch ? cls.branchId : 0)
    setCourtId(managedBranch && cls.courtId ? String(cls.courtId) : "")
    setWeekdays(cls.weekdays || [])
    setTimeStart(cls.timeStart)
    setTimeEnd(cls.timeEnd)
    setDayHours(cls.weekdayHours ?? [])
    setCapacity(cls.capacity)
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

  const updateDayHours = (weekday: number, field: "timeStart" | "timeEnd", value: string) => {
    scheduleCustomized.current = true
    setError("")
    setDayHours((previous) => {
      const slot = previous.find((item) => item.weekday === weekday) ?? { weekday, timeStart, timeEnd }
      return [...previous.filter((item) => item.weekday !== weekday), { ...slot, [field]: value }]
    })
  }

  const applyHoursToDays = () => {
    if (!hoursDraft?.weekdays.length || !hoursDraft.timeStart || hoursDraft.timeStart >= hoursDraft.timeEnd) return

    const { weekdays: selectedDays, timeStart, timeEnd } = hoursDraft
    scheduleCustomized.current = true
    setError("")
    setDayHours((previous) => [
      ...previous.filter((slot) => !selectedDays.includes(slot.weekday)),
      ...selectedDays.map((weekday) => ({ weekday, timeStart, timeEnd })),
    ])
    setHoursDraft(null)
  }

  const applySchedulePreset = (program: typeof audienceChoice | "private") => {
    if (editing || scheduleCustomized.current) return
    setHoursDraft(null)
    if (program === "gachien") setWeekdays(WEEKEND_DAYS)
    if (program === "kid") setWeekdays(KID_DAYS)
    setDayHours(program === "gachien" ? GA_CHIEN_HOURS : program === "kid" ? KID_WEEKEND_HOURS : [])
  }

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim() || !coachId || !branchId || !courtId || weekdays.length === 0) {
      setError("Vui lòng điền tên lớp, HLV, cơ sở, sân tập và ít nhất một ngày học")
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
      audience: classType === "monthly" ? audience : undefined,
      isGaChien: classType === "monthly" && isGaChien,
      pricePerSession: Number(pricePerSession) || 150000,
      extraSessionFee: Number(extraSessionFee) || 150000,
      coachId,
      branchId: Number(branchId),
      courtId: Number(courtId),
      weekdays,
      weekdayHours,
      timeStart,
      timeEnd,
      capacity: Number(capacity),
    }
    const res = editing
      ? await trainingApi.updateClass(editing.id, {
          ...payload,
          groupType,
        })
      : await trainingApi.createClass({
          ...payload,
          groupType: groupType ?? undefined,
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
    <div className="space-y-6">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-bold text-zinc-900">Quản lý Lớp học &amp; Xếp lịch thứ</h1>
          <div className="flex flex-wrap items-center gap-2">
            <Button asChild variant="outline" className="bg-white">
              <Link href="/admin/training/trial-lessons?create=1">
                <CalendarPlus className="h-4 w-4" />
                Thêm lịch học thử
              </Link>
            </Button>
            <Button onClick={openCreate} disabled={loading} className="bg-red-600 hover:bg-red-700 text-white">
              <Plus className="h-4 w-4" />
              Tạo lớp học mới
            </Button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Lọc theo loại lớp"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as "" | TrainingCategory)}
            className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="">Tất cả loại lớp</option>
            {Object.entries(TRAINING_CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <select
            aria-label="Lọc theo cơ sở"
            value={filterBranch}
            onChange={(e) => { setFilterBranch(e.target.value); setFilterCourt("") }}
            className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="">Tất cả cơ sở</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>{branch.code} · {branch.name}</option>
            ))}
          </select>
          <select
            aria-label="Lọc theo sân tập"
            value={filterCourt}
            disabled={!filterBranch}
            onChange={(e) => setFilterCourt(e.target.value)}
            className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
          >
            <option value="">Tất cả sân</option>
            {courts.filter((court) => court.branchId === Number(filterBranch)).map((court) => (
              <option key={court.id} value={court.id}>{court.name}</option>
            ))}
          </select>
          <Button variant="outline" onClick={() => loadAll()}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {classPager.paginatedItems.map((cls) => (
          <div
            key={cls.id}
            className="rounded-2xl border border-border bg-white p-5 shadow-sm flex flex-col justify-between"
          >
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      cls.isGaChien
                        ? "bg-violet-100 text-violet-900"
                        : cls.classType === "private"
                        ? "bg-amber-100 text-amber-900"
                        : "bg-red-100 text-red-800"
                    }`}
                  >
                    {trainingCategoryLabel(cls.classType, cls.audience, cls.groupType, cls.isGaChien)}
                  </span>
                </div>
                <span className="text-xs font-mono text-zinc-400">{cls.code}</span>
              </div>

              <h3 className="text-lg font-bold text-zinc-900 mt-2">{cls.name}</h3>
              <p className="text-sm text-zinc-600 mt-1">
                👨‍🏫 HLV phụ trách: <strong>{cls.coach?.fullName || "—"}</strong>
              </p>
              <div className="mt-2 space-y-1.5">
                <p className="text-xs font-semibold text-zinc-600">Lịch mở lớp</p>
                <ul aria-label="Các khung giờ của lớp" className="flex flex-wrap gap-1.5">
                  {groupClassHours(cls).map((group) => (
                    <li key={group.weekdays[0]} className="flex flex-wrap items-baseline gap-x-2 rounded-lg border border-border bg-muted/50 px-2.5 py-1.5 text-sm text-zinc-800">
                      <span>{formatWeekdays(group.weekdays)}</span>
                      <strong className="whitespace-nowrap tabular-nums">{group.timeStart}–{group.timeEnd}</strong>
                    </li>
                  ))}
                </ul>
              </div>
              <p className="text-xs text-zinc-500 mt-1">
                📍 {cls.branch?.code ? `${cls.branch.code} · ` : ""}{displayBranchName(cls.branch?.name ?? "")}
                {cls.court ? ` (${cls.court.name})` : ""} · 💰 Đơn giá:{" "}
                <strong className="text-red-700">{formatCurrencyVND(cls.pricePerSession)}/buổi</strong>
                {cls.classType === "monthly" && (
                  <>
                    {" "}
                    · Buổi phát sinh lẻ: <strong>{formatCurrencyVND(cls.extraSessionFee)}</strong>
                  </>
                )}
              </p>

              <div className="mt-4 rounded-xl bg-muted border border-border p-3 flex items-center justify-between">
                <span className="text-xs text-zinc-600 flex items-center gap-1.5">
                  <Users className="h-4 w-4 text-red-600" />
                  Sĩ số: <strong>{cls.enrolledCount} / {cls.capacity}</strong> học viên
                </span>
                <button
                  onClick={() => openEnrollModal(cls)}
                  className="text-xs font-semibold text-red-600 hover:underline flex items-center gap-1"
                >
                  <UserPlus className="h-3.5 w-3.5" /> Xếp học viên &amp; Chọn thứ học
                </button>
              </div>

              {cls.students.length > 0 && (
                <div className="mt-3 space-y-1.5">
                  {cls.students.slice(0, 4).map((st) => (
                    <div
                      key={st.userId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 bg-zinc-50 px-3 py-1.5 text-xs"
                    >
                      <span>
                        <strong className="font-mono text-red-600">{st.studentCode}</strong>{" "}
                        {st.fullName}
                      </span>
                      {cls.classType === "monthly" ? (
                        <span className="text-zinc-600">
                          Học: <strong>{formatWeekdays(st.registeredWeekdays)}</strong>
                          {st.makeupWeekdays.length > 0 && (
                            <span className="text-zinc-400">
                              {" "}
                              · Bù: {formatWeekdays(st.makeupWeekdays)}
                            </span>
                          )}
                        </span>
                      ) : (
                        <span className="font-semibold text-amber-800">
                          Gói {st.packageTotalSessions ?? 10} buổi
                        </span>
                      )}
                    </div>
                  ))}
                  {cls.students.length > 4 && (
                    <p className="text-[11px] text-zinc-400 pl-1">
                      ...và {cls.students.length - 4} học viên khác
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(cls)}>
                  <Edit3 className="h-3.5 w-3.5 mr-1.5" />
                  Sửa lớp / Lịch
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setDeleteClassErr("")
                    setDeleteClassTarget(cls)
                  }}
                  className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Xóa lớp
                </Button>
              </div>
              <Link href={`/coach/classes/${cls.id}`}>
                <Button size="sm" className="bg-red-600 hover:bg-red-700 text-white">
                  <CalendarCheck className="h-3.5 w-3.5 mr-1.5" />
                  Mở sổ điểm danh
                </Button>
              </Link>
            </div>
          </div>
        ))}
      </div>

      {classPager.totalItems > 0 && (
        <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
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

      {/* Modal Tạo / Sửa lớp */}
      {modalOpen && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center training-modal-backdrop p-3 sm:p-4">
          <div className="w-full min-w-0 max-w-[92rem] max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white px-4 pt-4 sm:px-6 sm:pt-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-zinc-900">
                {editing ? `Cập nhật lớp: ${editing.name}` : "Tạo lớp học mới"}
              </h2>
              <button onClick={() => setModalOpen(false)} type="button" aria-label="Đóng" className="grid size-11 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveClass} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="training-class-type" className="block text-xs font-semibold text-zinc-700 mb-1">Loại hình lớp *</label>
                  <select
                    id="training-class-type"
                    value={classType}
                    onChange={(e) => {
                      const next = e.target.value as TrainingMode
                      setClassType(next)
                      setGroupType(next === editing?.classType ? editing.groupType : null)
                      if (!editing) {
                        const defaultFee =
                          next === "private" ? "300000" : audience === "kid" ? "120000" : "150000"
                        setPricePerSession(defaultFee)
                        setExtraSessionFee(defaultFee)
                        setCapacity(next === "private" ? 4 : 14)
                        applySchedulePreset(next === "monthly" ? audienceChoice : "private")
                      }
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm font-medium"
                  >
                    <option value="monthly">Học theo tháng (Theo lịch thứ)</option>
                    <option value="private">Lớp kèm riêng (Gói 5/10/15/20 buổi)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="training-class-audience" className="block text-xs font-semibold text-zinc-700 mb-1">Nhóm đối tượng *</label>
                  <select
                    id="training-class-audience"
                    value={classType === "private" ? groupType ?? "" : audienceChoice}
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
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm font-medium"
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
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tên lớp học *</label>
                <input
                  type="text"
                  required
                  placeholder={
                    classType === "monthly"
                      ? `VD: ${trainingCategoryLabel(classType, audience, groupType, isGaChien)} Vin`
                      : "VD: Kèm riêng kỹ thuật nâng cao (HLV Tuấn)"
                  }
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Đơn giá mặc định / buổi (VNĐ) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    required
                    value={pricePerSession}
                    onChange={(e) => setPricePerSession(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm font-semibold"
                  />
                  <p className="text-[11px] text-zinc-500 mt-1">
                    VD 150.000đ/buổi → 8 buổi/tháng = 1.200.000đ
                  </p>
                </div>
                {classType === "monthly" ? (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Phí buổi học lẻ phát sinh (VNĐ)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      value={extraSessionFee}
                      onChange={(e) => setExtraSessionFee(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm font-semibold"
                    />
                    <p className="text-[11px] text-zinc-500 mt-1">Mặc định 150.000đ/buổi thu cuối giờ</p>
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">Sĩ số tối đa</label>
                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={capacity}
                      onChange={(e) => setCapacity(Number(e.target.value))}
                      className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Huấn luyện viên *</label>
                  <select
                    value={coachId}
                    onChange={(e) => { setCoachId(e.target.value); setError("") }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    {coaches.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} (@{c.username})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Cơ sở *</label>
                  <select
                    value={branchId}
                    onChange={(e) => {
                      setBranchId(Number(e.target.value))
                      setCourtId("")
                      setError("")
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm"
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
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Sân tập *</label>
                  <select
                    required
                    value={courtId}
                    onChange={(e) => { setCourtId(e.target.value); setError("") }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="">Chọn sân</option>
                    {branchCourts.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {classType === "monthly" && (
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Sĩ số tối đa</label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={capacity}
                    onChange={(e) => setCapacity(Number(e.target.value))}
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              )}

              <section aria-labelledby="class-weekdays-heading" className="space-y-4 rounded-2xl border border-border bg-muted/35 p-3 sm:p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 id="class-weekdays-heading" className="text-base font-bold text-zinc-900">Các thứ mở lớp trong tuần</h3>
                  <Button type="button" size="sm" variant="outline" disabled={weekdays.length === ORDERED_DAYS.length}
                    onClick={() => changeWeekdays(ORDERED_DAYS)}>
                    Chọn cả tuần
                  </Button>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                  {ORDERED_DAYS.map((day) => {
                    const active = weekdays.includes(day)
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        onClick={() => changeWeekdays(active ? weekdays.filter((d) => d !== day) : [...weekdays, day])}
                        className={`flex min-h-11 items-center justify-center gap-1.5 rounded-xl border px-2 py-2 text-sm font-bold transition-colors ${
                          active
                            ? "border-red-600 bg-red-50 text-red-900"
                            : "border-border bg-white text-zinc-700 hover:bg-muted"
                        }`}
                      >
                        {active && <Check aria-hidden className="size-4 shrink-0" />}
                        {WEEKDAY_LABELS[day]}
                      </button>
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
                            onClick={() => setHoursDraft(group)} className="h-auto min-h-9 flex-wrap gap-x-2 whitespace-normal tabular-nums">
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
                        <label key={day} className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-border px-2.5 py-1 text-sm">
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
                        <input type="time" value={hoursDraft.timeStart}
                          onChange={(e) => setHoursDraft({ ...hoursDraft, timeStart: e.target.value })}
                          className="block min-h-10 w-full min-w-0 rounded-lg border border-border px-2 text-base tabular-nums" />
                      </label>
                      <label className="min-w-0 space-y-1 text-sm font-medium text-zinc-700">
                        <span>Giờ kết thúc chung</span>
                        <input type="time" value={hoursDraft.timeEnd}
                          onChange={(e) => setHoursDraft({ ...hoursDraft, timeEnd: e.target.value })}
                          className="block min-h-10 w-full min-w-0 rounded-lg border border-border px-2 text-base tabular-nums" />
                      </label>
                    </div>
                    {hoursDraft.timeStart && hoursDraft.timeEnd && hoursDraft.timeStart >= hoursDraft.timeEnd && (
                      <p className="text-sm text-red-700">Giờ kết thúc phải sau giờ bắt đầu.</p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      <Button type="button" size="sm" onClick={applyHoursToDays}
                        disabled={!hoursDraft.weekdays.length || !hoursDraft.timeStart || hoursDraft.timeStart >= hoursDraft.timeEnd}>
                        Áp dụng giờ
                      </Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setHoursDraft(null)}>Đóng</Button>
                    </div>
                  </fieldset>
                )}
                {weekdays.length > 0 && (
                  <fieldset className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    <legend className="mb-2 text-sm font-bold text-zinc-700">Giờ học từng thứ</legend>
                    {ORDERED_DAYS.filter((day) => weekdays.includes(day)).map((day) => {
                      const hours = weekdayHours.find((slot) => slot.weekday === day) ?? { timeStart, timeEnd }
                      return (
                        <div key={day} className="rounded-xl border border-border bg-white p-2.5">
                          <p className="mb-1.5 text-sm font-semibold text-zinc-900">{WEEKDAY_LABELS[day]}</p>
                          <div className="grid grid-cols-2 gap-2">
                            <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-600">
                              <span>Bắt đầu</span>
                              <input type="time" required aria-label={`Giờ bắt đầu ${WEEKDAY_LABELS[day]}`}
                                value={hours.timeStart} onChange={(e) => updateDayHours(day, "timeStart", e.target.value)}
                                className="block min-h-10 w-full min-w-0 rounded-lg border border-border bg-white px-2 text-base tabular-nums" />
                            </label>
                            <label className="min-w-0 space-y-1 text-xs font-medium text-zinc-600">
                              <span>Kết thúc</span>
                              <input type="time" required aria-label={`Giờ kết thúc ${WEEKDAY_LABELS[day]}`}
                                value={hours.timeEnd} onChange={(e) => updateDayHours(day, "timeEnd", e.target.value)}
                                className="block min-h-10 w-full min-w-0 rounded-lg border border-border bg-white px-2 text-base tabular-nums" />
                            </label>
                          </div>
                        </div>
                      )
                    })}
                  </fieldset>
                )}
              </section>

              {courtId && validHours ? (
                <ClassScheduleTimeline
                  weekStart={visibleWeek} currentWeekStart={currentWeekStart} today={today}
                  timeStart={timeStart} timeEnd={timeEnd} weekdays={weekdays} weekdayHours={weekdayHours}
                  preview={schedule.data} loading={schedule.loading} error={schedule.error}
                  onWeekChange={setWeekStart} onRetry={schedule.refresh}
                  enforceConflicts={enforceConflicts}
                />
              ) : (
                <p className="rounded-xl border border-border bg-zinc-50 p-3 text-sm text-zinc-600">
                  {courtId ? weekdays.length ? "Giờ kết thúc phải sau giờ bắt đầu." : "Chọn ít nhất một ngày mở lớp." : "Chọn sân tập để xem thời khóa biểu."}
                </p>
              )}

              {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">{error}</p>}
              <div className="sticky bottom-0 z-20 -mx-4 flex justify-end gap-2 border-t border-border bg-white px-4 py-3 sm:-mx-6 sm:px-6">
                <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={saving || scheduleBlocked || !validHours} className="bg-red-600 hover:bg-red-700 text-white">
                  {saving ? "Đang lưu..." : editing ? "Lưu cập nhật" : "Tạo lớp học"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Xóa Lớp học */}
      {deleteClassTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">Xác nhận xóa lớp học</h3>
              <button
                onClick={() => setDeleteClassTarget(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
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
              <p className="text-red-700 font-semibold pt-1">
                ⚠️ Khi xóa lớp, danh sách ghi danh và các buổi điểm danh của lớp này sẽ bị xóa vĩnh
                viễn (tài khoản của các học viên vẫn được giữ nguyên).
              </p>
            </div>
            {deleteClassErr && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                {deleteClassErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteClassTarget(null)}>
                Hủy
              </Button>
              <Button
                disabled={deletingClass}
                onClick={handleConfirmDeleteClass}
                className="bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                {deletingClass ? "Đang xóa..." : "Xác nhận xóa lớp"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Xếp học viên & Chọn lịch thứ cố định */}
      {enrollClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-2xl max-h-[90svh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-zinc-900">
                  Xếp lịch học viên — {enrollClass.name}
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Lịch hoạt động của lớp: <strong>{formatClassHours(enrollClass)}</strong>
                </p>
              </div>
              <button onClick={() => setEnrollClass(null)} className="p-1 text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            {enrollError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                {enrollError}
              </div>
            )}

            {/* Danh sách học viên đang trong lớp */}
            <div className="space-y-2">
              <h3 className="text-sm font-bold text-zinc-800">
                Học viên đang theo học ({enrollClass.students.length}/{enrollClass.capacity})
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
                            <span className="font-mono text-xs font-bold text-red-600">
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
                          <div className="flex items-center gap-1.5">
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
                                <Edit3 className="h-3.5 w-3.5 mr-1" />
                                Đổi thứ / ngày học
                              </Button>
                            )}
                            <button
                              onClick={() => handleRemoveStudent(st.userId)}
                              className="p-1.5 text-zinc-400 hover:text-red-600"
                              title="Bớt học viên khỏi lớp"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </div>

                        {isEditingRow && (
                          <div className="rounded-lg border border-red-200 bg-white p-3 space-y-2.5">
                            <p className="text-xs font-semibold text-zinc-700">
                              Chọn các thứ đi học cố định của {st.fullName}:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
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
                                    className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${
                                      on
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
                                  value={editingStudentStart}
                                  onChange={(e) => setEditingStudentStart(e.target.value)}
                                  className="rounded-lg border border-border px-2 py-1 text-xs"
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
                            className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${
                              active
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
                        ➜ Ngày học bù tương ứng trong lớp:{" "}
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
                      <label className="block text-xs font-bold text-zinc-800 mb-1">
                        2. Ngày thứ đầu tiên bắt đầu đi học (tính phí giữa tháng nếu vào sau mùng 1):
                      </label>
                      <input
                        type="date"
                        value={enrollStartDate}
                        onChange={(e) => setEnrollStartDate(e.target.value)}
                        className="rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-semibold"
                      />
                    </div>
                    {previewMonthlyCalc && (
                      <div className="rounded-xl bg-white border border-red-200 px-3.5 py-2 text-xs">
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
                        className="flex items-center justify-between rounded-lg px-2.5 py-2 hover:bg-muted cursor-pointer text-xs"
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
                          <strong className="font-mono text-red-600">{s.studentCode}</strong>
                          <span className="font-semibold text-zinc-900">{s.fullName}</span>
                        </span>
                        <span className="text-zinc-500">
                          {formatCurrencyVND(s.lockedPricePerSession)}/buổi
                        </span>
                      </label>
                    )
                  })}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setEnrollClass(null)}>
                  Đóng
                </Button>
                <Button
                  disabled={enrolling || selectedStudentIds.length === 0}
                  onClick={handleEnroll}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {enrolling ? "Đang xếp lớp..." : `Xếp ${selectedStudentIds.length} học viên vào lớp`}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
