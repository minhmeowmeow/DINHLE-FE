"use client"

import { useEffect, useState } from "react"
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  UserPlus,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { AvatarUploadField, resolveAvatarUrl } from "@/components/account-avatar"
import { Button } from "@/components/ui/button"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { useBusinessDate } from "@/hooks/use-live-refresh"
import { getBusinessDate } from "@/lib/utils"
import { authApi, branchApi, type ApiBranch } from "@/lib/api"
import {
  countCalendarSessionsInMonth,
  formatClassHours,
  formatCurrencyVND,
  formatWeekdays,
  PackageAudience,
  PRIVATE_QUOTA_OPTIONS,
  StudentDetailItem,
  StudentSummaryItem,
  TRAINING_GROUP_LABELS,
  trainingApi,
  TrainingClassItem,
  TrainingGroupType,
  TrainingMode,
  WEEKDAY_LABELS,
} from "@/lib/training-api"

export default function AdminTrainingStudentsPage() {
  const [students, setStudents] = useState<StudentSummaryItem[]>([])
  const [classes, setClasses] = useState<TrainingClassItem[]>([])
  const [branches, setBranches] = useState<ApiBranch[]>([])
  const [loading, setLoading] = useState(true)

  const [filterMode, setFilterMode] = useState<"" | TrainingMode | "kid" | "gachien">("")
  const [filterClass, setFilterClass] = useState("")
  const [filterBranch, setFilterBranch] = useState("")
  const [filterStatus, setFilterStatus] = useState<"" | "active" | "paused" | "left">("")
  const [availableYears, setAvailableYears] = useState<number[]>(() => [Number(getBusinessDate().slice(0, 4)) || 2026])
  const [availablePeriods, setAvailablePeriods] = useState<string[]>([])
  const [selectedYear, setSelectedYear] = useState<string>(() => getBusinessDate().slice(0, 4) || "2026")
  const [selectedMonth, setSelectedMonth] = useState<string>("11")
  const filterPeriodMonth = selectedYear && selectedMonth ? `${selectedYear}-${selectedMonth}` : ""
  const filterPeriodYear = selectedYear && !selectedMonth ? selectedYear : ""
  const [filterTuitionStatus, setFilterTuitionStatus] = useState<"" | "paid" | "unpaid">("")
  const [search, setSearch] = useState("")
  const filterKids = filterMode === "kid" || filterMode === "gachien"

  // Create modal
  const [openCreate, setOpenCreate] = useState(false)
  const [fullName, setFullName] = useState("")
  const [trainingMode, setTrainingMode] = useState<TrainingMode>("monthly")
  const [branchId, setBranchId] = useState("")
  const [groupType, setGroupType] = useState<TrainingGroupType | null>(null)
  const [audienceChoice, setAudienceChoice] = useState<PackageAudience | "gachien">("kid")
  const isGaChien = audienceChoice === "gachien"
  const audience = isGaChien ? "kid" : audienceChoice
  const [privateQuota, setPrivateQuota] = useState<5 | 10 | 15 | 20>(10)
  const [createPrice, setCreatePrice] = useState("120000")
  const [startDate, setStartDate] = useState(getBusinessDate)
  const [classId, setClassId] = useState<string>("")
  const [registeredWeekdays, setRegisteredWeekdays] = useState<number[]>([])
  const [dob, setDob] = useState("")
  const [gender, setGender] = useState<"" | "nam" | "nu">("")
  const [guardianName, setGuardianName] = useState("")
  const [guardianPhone, setGuardianPhone] = useState("")
  const [password, setPassword] = useState("")
  const [note, setNote] = useState("")
  const [createAvatarFile, setCreateAvatarFile] = useState<File | null>(null)
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState("")

  // Issued credentials dialog
  const [issued, setIssued] = useState<{
    studentCode: string
    username: string
    password: string
    trainingMode: TrainingMode
    lockedPricePerSession: number
    packageName: string
    packageTotalSessions: number | null
    startDate: string
    registeredWeekdays: number[] | null
    studentName: string
  } | null>(null)
  const [copiedCreds, setCopiedCreds] = useState(false)

  // Detail & edit modal
  const [detail, setDetail] = useState<StudentDetailItem | null>(null)
  const [editPrice, setEditPrice] = useState("")
  const [editBranchId, setEditBranchId] = useState("")
  const [editGroupType, setEditGroupType] = useState<TrainingGroupType | null>(null)
  const [editGaChien, setEditGaChien] = useState(false)
  const [editStartDate, setEditStartDate] = useState("")
  const [editReservedCredits, setEditReservedCredits] = useState("0")
  const [editPrivateQuota, setEditPrivateQuota] = useState<5 | 10 | 15 | 20>(10)
  const [editStatus, setEditStatus] = useState<"active" | "paused" | "left">("active")
  const [editGuardianName, setEditGuardianName] = useState("")
  const [editGuardianPhone, setEditGuardianPhone] = useState("")
  const [editNewPw, setEditNewPw] = useState("")
  const [savingEdit, setSavingEdit] = useState(false)
  const [editMsg, setEditMsg] = useState("")
  const studentPager = useTrainingPagination(students, 15)

  // Enroll existing student to class
  const [enrollClassId, setEnrollClassId] = useState("")
  const [enrollDays, setEnrollDays] = useState<number[]>([])
  const [enrollStart, setEnrollStart] = useState(getBusinessDate)
  const [enrolling, setEnrolling] = useState(false)
  const [enrollMsg, setEnrollMsg] = useState("")

  // Delete student confirmation modal
  const [deleteStudentTarget, setDeleteStudentTarget] = useState<{
    userId: string
    studentCode: string
    fullName: string
    classesCount: number
  } | null>(null)
  const [deletingStudent, setDeletingStudent] = useState(false)
  const [deleteStudentErr, setDeleteStudentErr] = useState("")

  const handleConfirmDeleteStudent = async () => {
    if (!deleteStudentTarget) return
    setDeletingStudent(true)
    setDeleteStudentErr("")
    const res = await trainingApi.deleteStudent(deleteStudentTarget.userId)
    setDeletingStudent(false)
    if (!res.success) {
      setDeleteStudentErr(res.message || "Không thể xóa học viên")
      return
    }
    if (detail?.userId === deleteStudentTarget.userId) {
      setDetail(null)
    }
    setDeleteStudentTarget(null)
    loadAll()
  }

  const loadAll = async () => {
    setLoading(true)
    const [stuList, clsList] = await Promise.all([
      trainingApi.getStudents({
        trainingMode: filterKids ? "monthly" : filterMode || undefined,
        audience: filterKids ? "kid" : undefined,
        isGaChien: filterKids ? filterMode === "gachien" : undefined,
        classId: filterClass ? Number(filterClass) : undefined,
        branchId: Number(filterBranch) || undefined,
        status: filterStatus || undefined,
        periodMonth: filterPeriodMonth || undefined,
        periodYear: filterPeriodYear || undefined,
        tuitionStatus: filterTuitionStatus || undefined,
        search: search.trim() || undefined,
      }),
      trainingApi.getClasses(),
    ])
    setStudents(stuList)
    setClasses(clsList)
    setLoading(false)
  }

  useEffect(() => {
    loadAll()
  }, [filterMode, filterClass, filterBranch, filterStatus, filterPeriodMonth, filterPeriodYear, filterTuitionStatus])

  useEffect(() => {
    void branchApi.getAll().then((items) => setBranches(items.filter((branch) => branch.code)))
    void trainingApi.getTrainingPeriods().then((meta) => {
      if (!meta) return
      if (meta.years.length > 0) setAvailableYears(meta.years)
      setAvailablePeriods(meta.periods)
      if (meta.latestPeriod && /^\d{4}-\d{2}$/.test(meta.latestPeriod)) {
        const [y, m] = meta.latestPeriod.split("-")
        setSelectedYear(y)
        setSelectedMonth(m)
      }
    })
  }, [])

  const matchingCreateClasses = classes.filter(
    (c) =>
      c.isActive &&
      c.branchId === Number(branchId) &&
      c.groupType === groupType &&
      c.classType === trainingMode &&
      (trainingMode === "private" ||
        (c.audience === audience && Boolean(c.isGaChien) === isGaChien)),
  )
  const selectedCreateClass = classes.find((c) => String(c.id) === classId) || null
  const currentMonth = useBusinessDate().slice(0, 7)
  const createPreviewCalc =
    trainingMode === "monthly" && registeredWeekdays.length > 0
      ? countCalendarSessionsInMonth(currentMonth, registeredWeekdays, startDate)
      : null

  const handleSelectCreateClass = (val: string) => {
    setClassId(val)
    const cls = classes.find((c) => String(c.id) === val)
    if (cls) {
      setCreatePrice(String(cls.pricePerSession))
      if (cls.classType === "monthly") {
        setRegisteredWeekdays(
          cls.weekdays.length > 2 ? cls.weekdays.slice(0, 2) : [...cls.weekdays],
        )
      } else {
        setRegisteredWeekdays([...cls.weekdays])
      }
    } else {
      setRegisteredWeekdays([])
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setCreateError("")
    if (!fullName.trim()) {
      setCreateError("Vui lòng nhập họ tên học viên")
      return
    }
    if (!branchId) {
      setCreateError("Vui lòng chọn cơ sở học")
      return
    }
    if (
      trainingMode === "monthly" &&
      selectedCreateClass &&
      registeredWeekdays.length === 0
    ) {
      setCreateError("Vui lòng chọn các thứ đi học cố định trong lớp")
      return
    }

    setCreating(true)
    const res = await trainingApi.createStudent({
      fullName: fullName.trim(),
      branchId: Number(branchId),
      groupType,
      trainingMode,
      audience: trainingMode === "monthly" ? audience : undefined,
      isGaChien: trainingMode === "monthly" && isGaChien,
      packageTotalSessions: trainingMode === "private" ? privateQuota : null,
      lockedPricePerSession: createPrice ? Number(createPrice) : undefined,
      startDate: startDate || undefined,
      classId: classId ? Number(classId) : undefined,
      registeredWeekdays:
        classId && registeredWeekdays.length > 0 ? registeredWeekdays : undefined,
      password: password.trim() || undefined,
      dateOfBirth: dob || undefined,
      gender: gender || undefined,
      guardianName: guardianName.trim() || undefined,
      guardianPhone: guardianPhone.trim() || undefined,
      note: note.trim() || undefined,
    })
    if (!res.success || !res.data) {
      setCreating(false)
      setCreateError(res.message || "Không thể tạo tài khoản học viên")
      return
    }
    if (createAvatarFile && res.data.student?.userId) {
      const up = await authApi.uploadUserAvatar(res.data.student.userId, createAvatarFile)
      if (!up.success) {
        toast.error(up.error || "Đã tạo học viên nhưng chưa tải được ảnh đại diện")
      }
    }
    setCreating(false)

    setOpenCreate(false)
    setIssued({
      ...res.data.issuedCredentials,
      studentName: res.data.student.fullName,
    })
    setFullName("")
    setClassId("")
    setRegisteredWeekdays([])
    setDob("")
    setGuardianName("")
    setGuardianPhone("")
    setPassword("")
    setNote("")
    setCreateAvatarFile(null)
    loadAll()
  }

  const copyCredentials = () => {
    if (!issued) return
    const scheduleLine =
      issued.trainingMode === "monthly"
        ? `Lịch đăng ký: ${issued.registeredWeekdays?.length ? formatWeekdays(issued.registeredWeekdays) : "Theo lớp"} (Bắt đầu từ ${issued.startDate})`
        : `Gói lớp riêng: ${issued.packageTotalSessions} buổi`
    const text = [
      `🏸 THÔNG TIN TÀI KHOẢN HỌC VIÊN TRUNG TÂM CẦU LÔNG ĐĨNH LÊ`,
      `Học viên: ${issued.studentName}`,
      `Mã học viên (Tên đăng nhập): ${issued.studentCode}`,
      `Mật khẩu: ${issued.password}`,
      `Hình thức học: ${issued.packageName}`,
      scheduleLine,
      `Đơn giá áp dụng: ${formatCurrencyVND(issued.lockedPricePerSession)}/buổi`,
    ].join("\n")
    navigator.clipboard.writeText(text)
    setCopiedCreds(true)
    setTimeout(() => setCopiedCreds(false), 2000)
  }

  const openStudentDetail = async (id: string) => {
    setEditMsg("")
    setEditNewPw("")
    setEnrollClassId("")
    setEnrollDays([])
    setEnrollMsg("")
    const d = await trainingApi.getStudentDetail(id)
    if (d) {
      setDetail(d)
      setEditBranchId(d.branchId ? String(d.branchId) : "")
      setEditGroupType(d.groupType)
      setEditGaChien(Boolean(d.isGaChien))
      setEditPrice(String(d.lockedPricePerSession))
      setEditStartDate(d.trainingMode === "private" ? getBusinessDate(new Date(d.packageStartedAt)) : d.startDate)
      setEditReservedCredits(String(d.reservedCredits ?? 0))
      setEditPrivateQuota((d.packageTotalSessions as 5 | 10 | 15 | 20) || 10)
      setEditStatus(d.status)
      setEditGuardianName(d.guardianName || "")
      setEditGuardianPhone(d.guardianPhone || "")
    }
  }

  const handleSaveStudent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detail) return
    setSavingEdit(true)
    setEditMsg("")
    const res = await trainingApi.updateStudent(detail.userId, {
      branchId: Number(editBranchId) || undefined,
      groupType: editGroupType,
      isGaChien: editGroupType ? false : editGaChien,
      lockedPricePerSession: editPrice ? Number(editPrice) : undefined,
      reservedCredits: Number(editReservedCredits) || 0,
      ...(detail.trainingMode === "private"
        ? {
          packageTotalSessions: editPrivateQuota,
          packageStartedAt: editStartDate !== getBusinessDate(new Date(detail.packageStartedAt)) ? editStartDate : undefined,
        }
        : { startDate: editStartDate || undefined }),
      status: editStatus,
      guardianName: editGuardianName,
      guardianPhone: editGuardianPhone,
      newPassword: editNewPw.trim() || undefined,
    })
    setSavingEdit(false)
    if (!res.success || !res.data) {
      setEditMsg(res.message || "Lỗi cập nhật")
      return
    }
    setDetail(res.data)
    setEditNewPw("")
    setEditMsg("Đã cập nhật hồ sơ học viên!")
    loadAll()
  }

  const [adminRenewMonth, setAdminRenewMonth] = useState(() => getBusinessDate().slice(0, 7))
  const [adminRenewQuota, setAdminRenewQuota] = useState<5 | 10 | 15 | 20>(10)
  const [adminRenewNote, setAdminRenewNote] = useState("")

  const handleRenewPrivate = async (quota: 5 | 10 | 15 | 20) => {
    if (!detail) return
    setSavingEdit(true)
    setEditMsg("")
    const res = await trainingApi.renewStudent(detail.userId, {
      packageTotalSessions: quota,
      note: adminRenewNote.trim() || undefined,
    })
    setSavingEdit(false)
    if (res.success && res.data) {
      setAdminRenewNote("")
      setEditMsg(`Đã gia hạn gói lớp riêng mới (${quota} buổi) & lập bảng kê học phí kỳ ${res.data.periodMonth}!`)
      const refreshed = await trainingApi.getStudentDetail(detail.userId)
      if (refreshed) setDetail(refreshed)
      loadAll()
    } else {
      setEditMsg(res.message || "Không thể gia hạn gói lớp riêng")
    }
  }

  const handleRenewMonthly = async () => {
    if (!detail || !adminRenewMonth) return
    setSavingEdit(true)
    setEditMsg("")
    const res = await trainingApi.renewStudent(detail.userId, {
      month: adminRenewMonth,
      note: adminRenewNote.trim() || undefined,
    })
    setSavingEdit(false)
    if (res.success && res.data) {
      setAdminRenewNote("")
      setEditMsg(`Đã gia hạn học phí tháng ${res.data.periodMonth} thành công!`)
      const refreshed = await trainingApi.getStudentDetail(detail.userId)
      if (refreshed) setDetail(refreshed)
      loadAll()
    } else {
      setEditMsg(res.message || "Không thể gia hạn tháng cho học viên")
    }
  }

  const availableDetailClasses = detail
    ? classes.filter(
      (c) =>
        c.isActive &&
        c.branchId === detail.branchId &&
        c.groupType === detail.groupType &&
        c.classType === detail.trainingMode &&
        Boolean(c.isGaChien) === Boolean(detail.isGaChien) &&
        (detail.groupType || detail.trainingMode === "private" || c.audience === detail.audience) &&
        !detail.classes.some((enrolled) => enrolled.id === c.id),
    )
    : []
  const selectedEnrollClass = classes.find((c) => String(c.id) === enrollClassId) || null

  const handleEnrollExistingStudent = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!detail || !enrollClassId || enrolling) return
    setEnrolling(true)
    setEnrollMsg("")
    const res = await trainingApi.enrollStudents(Number(enrollClassId), [detail.userId], {
      registeredWeekdays: enrollDays.length > 0 ? enrollDays : undefined,
      startDate: enrollStart || undefined,
    })
    setEnrolling(false)
    if (!res.success) {
      setEnrollMsg(res.message || "Không thể xếp vào lớp")
      return
    }
    const refreshed = await trainingApi.getStudentDetail(detail.userId)
    if (refreshed) setDetail(refreshed)
    setEnrollClassId("")
    setEnrollDays([])
    setEnrollMsg("Đã xếp lớp và lưu lịch thứ đăng ký!")
    loadAll()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Quản lý Tài khoản Học viên</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Cấp mã học viên tự động (<code className="font-mono">HV-YYYY-XXXX</code>) cho 2 hệ: <strong>Học theo tháng</strong> (tính theo lịch thứ thực tế &amp; ngày bắt đầu) và <strong>Lớp riêng</strong> (gói 5 · 10 · 15 · 20 buổi).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={loadAll}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
          <Button
            onClick={() => {
              setStartDate(getBusinessDate())
              setOpenCreate(true)
            }}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            <Plus className="h-4 w-4 mr-2" />
            Tạo học viên mới
          </Button>
        </div>
      </div>

      {/* Dynamic Year + Month Period Selector */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-white p-1.5">
          <span className="inline-flex items-center gap-1.5 pl-2 text-xs font-semibold text-zinc-500">
            <CalendarDays className="h-3.5 w-3.5 text-red-600" />
            Kỳ thống kê:
          </span>
          <select
            aria-label="Chọn năm"
            value={selectedYear}
            onChange={(e) => {
              const nextYear = e.target.value
              setSelectedYear(nextYear)
              if (!nextYear) setSelectedMonth("")
            }}
            className="h-8 rounded-lg border border-border bg-zinc-50 px-2.5 text-xs font-bold text-zinc-800 focus:border-red-500 focus:outline-none"
          >
            <option value="">Tất cả các năm</option>
            {availableYears.map((y) => (
              <option key={y} value={String(y)}>
                Năm {y}
              </option>
            ))}
          </select>

          {selectedYear && (
            <>
              <button
                type="button"
                aria-label="Tháng trước"
                onClick={() => {
                  const y = Number(selectedYear)
                  const m = selectedMonth ? Number(selectedMonth) : 1
                  const prevM = m === 1 ? 12 : m - 1
                  const prevY = m === 1 ? y - 1 : y
                  if (prevY < availableYears[0]) return
                  setSelectedYear(String(prevY))
                  setSelectedMonth(String(prevM).padStart(2, "0"))
                }}
                disabled={Number(selectedYear) <= availableYears[0] && (!selectedMonth || selectedMonth === "01")}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-zinc-600 hover:bg-muted disabled:opacity-40"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>

              <select
                aria-label="Chọn tháng"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="h-8 rounded-lg border border-border bg-zinc-50 px-2.5 text-xs font-bold text-zinc-800 focus:border-red-500 focus:outline-none"
              >
                <option value="">Cả năm {selectedYear}</option>
                {Array.from({ length: 12 }, (_, idx) => {
                  const mm = String(idx + 1).padStart(2, "0")
                  const period = `${selectedYear}-${mm}`
                  const hasData = availablePeriods.includes(period)
                  return (
                    <option key={mm} value={mm}>
                      Tháng {idx + 1}{hasData ? " •" : ""}
                    </option>
                  )
                })}
              </select>

              <button
                type="button"
                aria-label="Tháng sau"
                onClick={() => {
                  const y = Number(selectedYear)
                  const m = selectedMonth ? Number(selectedMonth) : 12
                  const nextM = m === 12 ? 1 : m + 1
                  const nextY = m === 12 ? y + 1 : y
                  if (nextY > availableYears[availableYears.length - 1] + 1) return
                  if (!availableYears.includes(nextY)) {
                    setAvailableYears((prev) => [...prev, nextY])
                  }
                  setSelectedYear(String(nextY))
                  setSelectedMonth(String(nextM).padStart(2, "0"))
                }}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-white text-zinc-600 hover:bg-muted"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
        <span className="text-xs text-zinc-500">
          {filterPeriodMonth
            ? `Đang hiển thị ${students.length} học viên trong kỳ ${filterPeriodMonth}.`
            : filterPeriodYear
              ? `Đang hiển thị ${students.length} học viên trong năm ${filterPeriodYear}.`
              : `Đang hiển thị tất cả ${students.length} học viên (từ năm ${availableYears[0]}).`}
        </span>
      </div>

      {/* Filters */}
      <div className="rounded-2xl border border-border bg-white p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm mã HV, họ tên, SĐT phụ huynh..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadAll()}
            className="w-full rounded-xl border border-border pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Lọc học viên theo loại lớp"
          value={filterMode}
          onChange={(e) => {
            setFilterMode(e.target.value as typeof filterMode)
            setFilterClass("")
          }}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả hình thức học</option>
          <option value="monthly">Học theo tháng (Theo lịch thứ)</option>
          <option value="kid">Lớp Nhí</option>
          <option value="gachien">Lớp Gà Chiến</option>
          <option value="private">Lớp kèm riêng (Gói 5/10/15/20 buổi)</option>
        </select>
        <select
          aria-label="Lọc học viên theo cơ sở"
          value={filterBranch}
          onChange={(e) => { setFilterBranch(e.target.value); setFilterClass("") }}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả cơ sở</option>
          {branches.map((branch) => (
            <option key={branch.id} value={branch.id}>{branch.code} · {branch.name}</option>
          ))}
        </select>
        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value)}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả lớp học</option>
          {classes.filter((c) =>
            (!filterBranch || c.branchId === Number(filterBranch)) &&
            (!filterKids || (
              c.classType === "monthly" && c.audience === "kid" && !c.groupType &&
              Boolean(c.isGaChien) === (filterMode === "gachien")
            )),
          ).map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select
          aria-label="Lọc học viên theo trạng thái"
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value as "" | "active" | "paused" | "left")}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm"
        >
          <option value="">Tất cả trạng thái học</option>
          <option value="active">Đang theo học</option>
          <option value="paused">Học xong nghỉ ngang (Hồng)</option>
          <option value="left">Nghỉ hẳn (Đỏ)</option>
        </select>
        <select
          aria-label="Lọc trạng thái học phí"
          value={filterTuitionStatus}
          onChange={(e) => setFilterTuitionStatus(e.target.value as "" | "paid" | "unpaid")}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
        >
          <option value="">Học phí: Đã đóng &amp; Chưa đóng</option>
          <option value="paid">Đã đóng</option>
          <option value="unpaid">Chưa đóng</option>
        </select>
        <Button variant="outline" onClick={loadAll}>
          Lọc
        </Button>
      </div>

      {/* Students Table */}
      <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-xs uppercase text-zinc-600 border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left">Mã HV / Họ tên</th>
                <th className="px-4 py-3 text-left">Hình thức</th>
                <th className="px-4 py-3 text-left">Lớp &amp; Lịch thứ đăng ký</th>
                <th className="px-4 py-3 text-center">Học phí thực tế &amp; Trạng thái</th>
                <th className="px-4 py-3 text-right">Đơn giá</th>
                <th className="px-4 py-3 text-center">Bù / Bảo lưu</th>
                <th className="px-4 py-3 text-right">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    Đang tải danh sách học viên...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-zinc-400">
                    Chưa có học viên nào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                studentPager.paginatedItems.map((s) => {
                  const studentAvatarSrc = resolveAvatarUrl(s.avatarUrl)
                  return (
                  <tr key={s.userId} className="hover:bg-muted/60">
                    <td className="px-4 py-3">
                      <div className="flex items-start gap-3">
                        <div className="size-11 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-red-50/70 flex items-center justify-center font-bold text-red-700">
                          {studentAvatarSrc ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={studentAvatarSrc}
                              alt={`Ảnh đại diện ${s.fullName}`}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span>{(s.fullName.trim() || s.studentCode).charAt(0).toUpperCase()}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-mono text-xs font-bold text-red-600">{s.studentCode}</p>
                            {s.status === "left" ? (
                              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[11px] font-bold text-red-700 border border-red-200">
                                Nghỉ hẳn
                              </span>
                            ) : s.status === "paused" ? (
                              <span className="rounded-full bg-fuchsia-100 px-2 py-0.5 text-[11px] font-bold text-fuchsia-800 border border-fuchsia-200">
                                Học xong nghỉ ngang
                              </span>
                            ) : (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                                Đang học
                              </span>
                            )}
                          </div>
                          <p className="font-semibold text-zinc-900">{s.fullName}</p>
                          <p className="text-xs text-zinc-500">
                            {branches.find((branch) => branch.id === s.branchId)?.name ?? "Chưa gán cơ sở"}
                          </p>
                          {s.guardianName && (
                            <p className="text-xs text-zinc-500">
                              PH: {s.guardianName} {s.guardianPhone ? `(${s.guardianPhone})` : ""}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold ${s.trainingMode === "private"
                            ? "bg-amber-100 text-amber-900"
                            : s.isGaChien
                              ? "bg-violet-100 text-violet-900"
                              : "bg-red-100 text-red-800"
                          }`}
                      >
                        {s.programLabel}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {s.classes.length === 0 ? (
                        <span className="text-zinc-400 italic">Chưa xếp lớp</span>
                      ) : (
                        s.classes.map((c) => (
                          <div key={c.id} className="mb-1">
                            <strong className="text-zinc-900">{c.name}</strong>
                            {s.trainingMode === "monthly" && (
                              <p className="text-zinc-600">
                                Học: <strong>{formatClassHours(c, c.registeredWeekdays)}</strong>
                                {c.makeupWeekdays.length > 0 && (
                                  <span className="text-zinc-400">
                                    {" "}
                                    (Bù: {formatClassHours(c, c.makeupWeekdays)})
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                        ))
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-xs">
                      {(() => {
                        const rows = (s.monthlyTuition || []).filter((mt) =>
                          filterPeriodMonth ? mt.periodMonth === filterPeriodMonth : true,
                        )
                        if (rows.length > 0) {
                          return (
                            <div className="space-y-1.5">
                              {rows.map((mt) => (
                                <div key={mt.id} className="leading-tight">
                                  <span className="text-zinc-500 font-medium">
                                    {mt.periodMonth}: {mt.scheduledSessions} buổi ·{" "}
                                  </span>
                                  <strong className="text-red-600">
                                    {formatCurrencyVND(mt.totalAmount)}
                                  </strong>{" "}
                                  {mt.status === "paid" ? (
                                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                      Đã đóng
                                    </span>
                                  ) : (
                                    <span className="inline-block rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700 border border-red-200">
                                      Chưa đóng
                                    </span>
                                  )}
                                </div>
                              ))}
                            </div>
                          )
                        }
                        if (s.trainingMode === "private") {
                          return (
                            <span className="font-bold text-amber-900">
                              Gói {s.packageTotalSessions ?? 10} buổi
                            </span>
                          )
                        }
                        return "—"
                      })()}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-700">
                      <span className="inline-flex items-center gap-1">
                        <Lock className="h-3 w-3" />
                        {formatCurrencyVND(s.lockedPricePerSession)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs">
                      <span>{s.pendingMakeupsCount} bù</span>
                      {s.reservedCredits > 0 && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                          {s.reservedCredits} bảo lưu
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => openStudentDetail(s.userId)}
                        >
                          <Eye className="h-3.5 w-3.5 mr-1" />
                          Chi tiết
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setDeleteStudentErr("")
                            setDeleteStudentTarget({
                              userId: s.userId,
                              studentCode: s.studentCode,
                              fullName: s.fullName,
                              classesCount: s.classes.length,
                            })
                          }}
                          className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <TrainingPagination
          page={studentPager.page}
          totalPages={studentPager.totalPages}
          totalItems={studentPager.totalItems}
          pageSize={studentPager.pageSize}
          onPageChange={studentPager.setPage}
          onPageSizeChange={studentPager.setPageSize}
          itemLabel="học viên"
        />
      </div>

      {/* Modal Tạo học viên */}
      {openCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-3 sm:p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="create-student-title" className="w-full max-w-xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto overscroll-contain rounded-2xl bg-white p-4 sm:p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 id="create-student-title" className="text-lg font-bold text-zinc-900">Tạo tài khoản Học viên mới</h2>
              <button onClick={() => setOpenCreate(false)} type="button" aria-label="Đóng" className="grid size-11 shrink-0 place-items-center rounded-lg text-zinc-500 hover:bg-muted">
                <X className="h-5 w-5" />
              </button>
            </div>

            {createError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreate} className="space-y-4">
              <AvatarUploadField
                label="Ảnh đại diện học viên (AVT)"
                hint="Ảnh hiển thị to, rõ trên Sổ Học viên & danh sách quản lý · Tối đa 5 MB"
                fallbackName={fullName || "H"}
                file={createAvatarFile}
                onFileSelect={setCreateAvatarFile}
                disabled={creating}
              />
              <label className="block text-xs font-semibold text-zinc-700">
                Cơ sở học *
                <select
                  required
                  value={branchId}
                  onChange={(e) => {
                    setBranchId(e.target.value)
                    setClassId("")
                    setRegisteredWeekdays([])
                  }}
                  className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm"
                >
                  <option value="">Chọn cơ sở</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>{branch.code} · {branch.name}</option>
                  ))}
                </select>
              </label>
              {branchId && (
                <p className="text-xs text-zinc-600">
                  Mã học viên sẽ bắt đầu bằng {branches.find((branch) => branch.id === Number(branchId))?.code}-
                  {groupType ? "NHOM" : trainingMode === "private" ? "RIENG" : isGaChien ? "GA" : audience === "kid" ? "NHI" : "LON"}.
                </p>
              )}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="student-training-mode" className="block text-xs font-semibold text-zinc-700 mb-1">
                    Hình thức đăng ký *
                  </label>
                  <select
                    id="student-training-mode"
                    value={trainingMode}
                    onChange={(e) => {
                      const next = e.target.value as TrainingMode
                      setTrainingMode(next)
                      setGroupType(null)
                      setClassId("")
                      setRegisteredWeekdays([])
                      setCreatePrice(
                        next === "private" ? "300000" : audience === "kid" ? "120000" : "150000",
                      )
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm font-medium"
                  >
                    <option value="monthly">Học theo tháng (Theo lịch thứ)</option>
                    <option value="private">Lớp kèm riêng (Gói 5/10/15/20 buổi)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="student-training-audience" className="block text-xs font-semibold text-zinc-700 mb-1">
                    Nhóm đối tượng *
                  </label>
                  <select
                    id="student-training-audience"
                    value={trainingMode === "private" ? groupType ?? "" : audienceChoice}
                    onChange={(e) => {
                      const value = e.target.value
                      if (trainingMode === "private") {
                        setGroupType(value ? (value as TrainingGroupType) : null)
                      } else {
                        setAudienceChoice(value as typeof audienceChoice)
                        setCreatePrice(value === "adult" ? "150000" : "120000")
                      }
                      setClassId("")
                      setRegisteredWeekdays([])
                    }}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm font-medium"
                  >
                    {trainingMode === "private" ? (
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

              {trainingMode === "private" && (
                <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-3.5">
                  <label className="block text-xs font-bold text-amber-950 mb-2">
                    Chọn gói số buổi Lớp kèm riêng *
                  </label>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {PRIVATE_QUOTA_OPTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setPrivateQuota(q)}
                        className={`rounded-xl border py-2 text-base sm:text-sm font-extrabold transition-colors ${privateQuota === q
                            ? "border-primary bg-primary text-white"
                            : "border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
                          }`}
                      >
                        {q} buổi
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Họ và tên học viên *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="VD: Nguyễn Minh Khôi"
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Đơn giá áp dụng / buổi (VNĐ) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    step={5000}
                    required
                    value={createPrice}
                    onChange={(e) => setCreatePrice(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm font-bold text-red-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {trainingMode === "private" ? "Ngày bắt đầu gói *" : "Ngày bắt đầu học *"}
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                  {trainingMode === "monthly" && (
                    <p className="text-[11px] text-zinc-500 mt-1">
                      Vào học giữa tháng sẽ tính từ ngày này đến hết tháng dương lịch.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Xếp vào lớp ngay
                  </label>
                  <select
                    value={classId}
                    onChange={(e) => handleSelectCreateClass(e.target.value)}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-base sm:text-sm"
                  >
                    <option value="">— Xếp lớp sau —</option>
                    {matchingCreateClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.court ? ` · ${c.court.name}` : ""} ({formatClassHours(c)})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {trainingMode === "monthly" && selectedCreateClass && (
                <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5 space-y-2.5">
                  <p className="text-xs font-bold text-zinc-800">
                    Chọn các thứ đi học cố định hàng tuần trong lớp {selectedCreateClass.name}:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedCreateClass.weekdays.map((d) => {
                      const active = registeredWeekdays.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setRegisteredWeekdays((prev) =>
                              prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                            )
                          }
                          className={`rounded-xl border px-3 py-1.5 text-xs font-bold ${active
                              ? "border-red-600 bg-red-600 text-white"
                              : "border-border bg-white text-zinc-600"
                            }`}
                        >
                          {WEEKDAY_LABELS[d]}
                        </button>
                      )
                    })}
                  </div>
                  {selectedCreateClass.weekdays.filter((d) => !registeredWeekdays.includes(d))
                    .length > 0 && (
                      <p className="text-xs text-red-700">
                        ➜ Ngày học bù tương ứng:{" "}
                        <strong>
                          {formatWeekdays(
                            selectedCreateClass.weekdays.filter(
                              (d) => !registeredWeekdays.includes(d),
                            ),
                          )}
                        </strong>
                      </p>
                    )}
                  {createPreviewCalc && (
                    <p className="text-xs font-semibold text-zinc-800">
                      📅 Tháng {currentMonth} ({createPreviewCalc.midMonth ? `từ ${startDate}` : "trọn tháng"}):{" "}
                      <strong className="text-red-700">{createPreviewCalc.count} buổi</strong> → Học phí tạm tính:{" "}
                      <strong className="text-red-700">
                        {formatCurrencyVND(
                          createPreviewCalc.count * (Number(createPrice) || 150000),
                        )}
                      </strong>
                    </p>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Họ tên phụ huynh / liên hệ
                  </label>
                  <input
                    type="text"
                    value={guardianName}
                    onChange={(e) => setGuardianName(e.target.value)}
                    placeholder="Nhập tên phụ huynh (nếu có)"
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Số điện thoại liên hệ
                  </label>
                  <input
                    type="tel"
                    value={guardianPhone}
                    onChange={(e) => setGuardianPhone(e.target.value)}
                    placeholder="09xxxxxxxx"
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Mật khẩu ban đầu (để trống sẽ tự sinh)
                  </label>
                  <input
                    type="text"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tự động sinh VD: Hv@4829"
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">Ghi chú</label>
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú trình độ, sức khỏe..."
                    className="w-full rounded-xl border border-border px-3 py-2 text-base sm:text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
                <Button type="button" variant="outline" className="h-11" onClick={() => setOpenCreate(false)}>
                  Hủy
                </Button>
                <Button
                  type="submit"
                  disabled={creating}
                  className="h-11 bg-red-600 text-white hover:bg-red-700"
                >
                  {creating ? "Đang tạo..." : "Tạo tài khoản & Khóa đơn giá"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issued Credentials Modal */}
      {issued && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-lg font-bold text-zinc-900">🎉 Đã cấp tài khoản Học viên!</h3>
            <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 space-y-1.5 text-sm">
              <p>
                Học viên: <strong>{issued.studentName}</strong>
              </p>
              <p>
                Mã đăng nhập: <strong className="font-mono text-red-600">{issued.studentCode}</strong>
              </p>
              <p>
                Mật khẩu: <strong className="font-mono">{issued.password}</strong>
              </p>
              <p>
                Hình thức: <strong>{issued.packageName}</strong>
              </p>
              <p>
                Đơn giá: <strong>{formatCurrencyVND(issued.lockedPricePerSession)}/buổi</strong>
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={copyCredentials}>
                {copiedCreds ? (
                  <>
                    <Check className="h-4 w-4 mr-1.5 text-emerald-600" /> Đã sao chép
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 mr-1.5" /> Sao chép gửi PH/HV
                  </>
                )}
              </Button>
              <Button
                onClick={() => setIssued(null)}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Detail & Edit Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-2xl max-h-[90svh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-red-600">
                  {detail.studentCode}
                </span>
                <h2 className="text-xl font-bold text-zinc-900">{detail.fullName}</h2>
                <p className="text-xs text-zinc-500">{detail.programLabel}</p>
              </div>
              <button onClick={() => setDetail(null)} className="p-1 text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>

            <AvatarUploadField
              label="Ảnh đại diện học viên (AVT)"
              hint="Hiển thị to, rõ trên hồ sơ học viên · JPG, PNG, WebP tối đa 5 MB"
              fallbackName={detail.fullName}
              currentUrl={detail.avatarUrl}
              onUploadImmediate={async (file) => {
                const up = await authApi.uploadUserAvatar(detail.userId, file)
                if (up.success && up.avatarUrl) {
                  setDetail((prev) => (prev ? { ...prev, avatarUrl: up.avatarUrl } : prev))
                  loadAll()
                }
                return up
              }}
            />

            {detail.trainingMode === "private" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-bold uppercase text-amber-900">
                      Tiến độ gói Lớp kèm riêng · Gia hạn thủ công
                    </p>
                    <p className="text-lg font-extrabold text-amber-950 mt-0.5">
                      Đã học {detail.progress.attendedSessions} / {detail.progress.totalSessions ?? 10} buổi · Còn lại{" "}
                      <span className="text-red-600">{detail.progress.remainingSessions ?? 0} buổi</span>
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PRIVATE_QUOTA_OPTIONS.map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={() => setAdminRenewQuota(q)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-bold transition ${
                          adminRenewQuota === q
                            ? "border-amber-700 bg-amber-700 text-white"
                            : "border-amber-300 bg-white text-amber-950 hover:bg-amber-100"
                        }`}
                      >
                        {q} buổi
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={adminRenewNote}
                    onChange={(e) => setAdminRenewNote(e.target.value)}
                    placeholder="Ghi chú gia hạn (tùy chọn)..."
                    className="rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-xs text-amber-900">
                    Dự kiến gói {adminRenewQuota} buổi:{" "}
                    <strong>{formatCurrencyVND(adminRenewQuota * detail.lockedPricePerSession)}</strong>
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingEdit}
                    onClick={() => handleRenewPrivate(adminRenewQuota)}
                    className="bg-amber-700 hover:bg-amber-800 text-white font-semibold"
                  >
                    <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                    Gia hạn gói {adminRenewQuota} buổi &amp; Lập bảng kê
                  </Button>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-red-200 bg-red-50/60 p-4 text-xs space-y-3">
                {detail.currentMonthSchedule && (
                  <div className="space-y-1">
                    <p className="font-bold text-red-900 text-sm">
                      Lịch học tháng {detail.currentMonthSchedule.month}:{" "}
                      {detail.currentMonthSchedule.scheduledSessions} buổi thực tế trên lịch dương
                    </p>
                    <p className="text-zinc-700">
                      Học phí dự kiến kỳ này:{" "}
                      <strong className="text-red-700">
                        {formatCurrencyVND(detail.currentMonthSchedule.estimatedMonthlyTuition)}
                      </strong>{" "}
                      · Đang chờ học bù: <strong>{detail.progress.pendingMakeupsCount} buổi</strong> ·
                      Bảo lưu tích lũy: <strong>{detail.reservedCredits} buổi</strong>
                    </p>
                  </div>
                )}
                <div className="border-t border-red-200/80 pt-3 space-y-2">
                  <p className="font-bold text-red-900">
                    Gia hạn tháng thủ công (Hệ thống không tự động gia hạn)
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="month"
                      value={adminRenewMonth}
                      onChange={(e) => setAdminRenewMonth(e.target.value)}
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs font-medium"
                    />
                    <input
                      type="text"
                      value={adminRenewNote}
                      onChange={(e) => setAdminRenewNote(e.target.value)}
                      placeholder="Ghi chú gia hạn (tùy chọn)..."
                      className="rounded-lg border border-red-200 bg-white px-2.5 py-1.5 text-xs"
                    />
                    <Button
                      type="button"
                      size="sm"
                      disabled={savingEdit || !adminRenewMonth}
                      onClick={handleRenewMonthly}
                      className="bg-red-600 hover:bg-red-700 text-white font-semibold"
                    >
                      <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                      Gia hạn tháng {adminRenewMonth}
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* Đăng ký thêm lớp */}
            {availableDetailClasses.length > 0 && (
              <form
                onSubmit={handleEnrollExistingStudent}
                className="rounded-xl border border-border bg-zinc-50 p-4 space-y-3"
              >
                <p className="text-xs font-bold text-zinc-800 flex items-center gap-1.5">
                  <UserPlus className="h-4 w-4 text-red-600" /> Xếp học viên vào lớp học
                </p>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <select
                    value={enrollClassId}
                    onChange={(e) => {
                      setEnrollClassId(e.target.value)
                      const cls = classes.find((c) => String(c.id) === e.target.value)
                      if (cls) {
                        setEnrollDays(
                          cls.weekdays.length > 2 ? cls.weekdays.slice(0, 2) : [...cls.weekdays],
                        )
                      }
                    }}
                    className="rounded-xl border border-border bg-white px-3 py-2 text-xs"
                  >
                    <option value="">— Chọn lớp —</option>
                    {availableDetailClasses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.court ? ` · ${c.court.name}` : ""} ({formatClassHours(c)})
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    value={enrollStart}
                    onChange={(e) => setEnrollStart(e.target.value)}
                    className="rounded-xl border border-border bg-white px-3 py-2 text-xs"
                  />
                </div>
                {selectedEnrollClass && detail.trainingMode === "monthly" && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedEnrollClass.weekdays.map((d) => {
                      const active = enrollDays.includes(d)
                      return (
                        <button
                          key={d}
                          type="button"
                          onClick={() =>
                            setEnrollDays((prev) =>
                              prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${active
                              ? "border-red-600 bg-red-600 text-white"
                              : "border-border bg-white text-zinc-600"
                            }`}
                        >
                          {WEEKDAY_LABELS[d]}
                        </button>
                      )
                    })}
                  </div>
                )}
                {enrollMsg && <p className="text-xs font-semibold text-red-700">{enrollMsg}</p>}
                <Button
                  type="submit"
                  size="sm"
                  disabled={!enrollClassId || enrolling}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  Xác nhận xếp lớp
                </Button>
              </form>
            )}

            <form onSubmit={handleSaveStudent} className="space-y-3 border-t border-border pt-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs font-semibold text-zinc-700">
                  Cơ sở học
                  <select
                    value={editBranchId}
                    onChange={(e) => setEditBranchId(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="" disabled>Chọn cơ sở</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>{branch.code} · {branch.name}</option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-semibold text-zinc-700">
                  Phân loại nhóm
                  <select
                    value={editGroupType ?? ""}
                    onChange={(e) => setEditGroupType((e.target.value || null) as TrainingGroupType | null)}
                    className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="">
                      {detail.trainingMode === "private" ? "1 mình" : "Học theo lớp"}
                    </option>
                    {Object.entries(TRAINING_GROUP_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                {detail.trainingMode === "monthly" && detail.audience === "kid" && !editGroupType && (
                  <label className="text-xs font-semibold text-zinc-700">
                    Loại lớp
                    <select value={editGaChien ? "gachien" : "kid"}
                      onChange={(e) => setEditGaChien(e.target.value === "gachien")}
                      className="mt-1 w-full rounded-xl border border-border bg-white px-3 py-2 text-sm">
                      <option value="kid">Lớp Nhí</option>
                      <option value="gachien">Lớp Gà Chiến</option>
                    </select>
                  </label>
                )}
              </div>
              {editMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-800">
                  {editMsg}
                </div>
              )}

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Đơn giá / buổi (VNĐ)
                  </label>
                  <input
                    type="number"
                    value={editPrice}
                    onChange={(e) => setEditPrice(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm font-bold"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    {detail.trainingMode === "private" ? "Ngày bắt đầu gói" : "Ngày bắt đầu học"}
                  </label>
                  <input
                    type="date"
                    required
                    value={editStartDate}
                    onChange={(e) => setEditStartDate(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                  />
                </div>
                {detail.trainingMode === "monthly" ? (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Số buổi đang bảo lưu
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={editReservedCredits}
                      onChange={(e) => setEditReservedCredits(e.target.value)}
                      className="w-full rounded-xl border border-border px-3 py-2 text-sm font-bold"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 mb-1">
                      Định mức gói riêng
                    </label>
                    <select
                      value={editPrivateQuota}
                      onChange={(e) =>
                        setEditPrivateQuota(Number(e.target.value) as 5 | 10 | 15 | 20)
                      }
                      className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm font-bold"
                    >
                      {PRIVATE_QUOTA_OPTIONS.map((q) => (
                        <option key={q} value={q}>
                          Gói {q} buổi
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Trạng thái học
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-white px-3 py-2 text-sm"
                  >
                    <option value="active">Đang theo học</option>
                    <option value="paused">Học xong nghỉ ngang / Tạm nghỉ</option>
                    <option value="left">Đã nghỉ hẳn</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    Phụ huynh / Liên hệ
                  </label>
                  <input
                    type="text"
                    value={editGuardianName}
                    onChange={(e) => setEditGuardianName(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-700 mb-1">
                    SĐT liên hệ
                  </label>
                  <input
                    type="text"
                    value={editGuardianPhone}
                    onChange={(e) => setEditGuardianPhone(e.target.value)}
                    className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Đặt lại mật khẩu mới (bỏ trống nếu giữ nguyên)
                </label>
                <input
                  type="text"
                  value={editNewPw}
                  onChange={(e) => setEditNewPw(e.target.value)}
                  placeholder="Nhập tối thiểu 6 ký tự nếu muốn cấp lại mật khẩu"
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setDeleteStudentErr("")
                    setDeleteStudentTarget({
                      userId: detail.userId,
                      studentCode: detail.studentCode,
                      fullName: detail.fullName,
                      classesCount: detail.classes.length,
                    })
                  }}
                  className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-4 w-4 mr-1.5" />
                  Xóa học viên
                </Button>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" onClick={() => setDetail(null)}>
                    Đóng
                  </Button>
                  <Button
                    type="submit"
                    disabled={savingEdit}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    {savingEdit ? "Đang lưu..." : "Lưu cập nhật"}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Xác nhận Xóa Học viên */}
      {deleteStudentTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">Xác nhận xóa Học viên</h3>
              <button
                onClick={() => setDeleteStudentTarget(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-zinc-800 space-y-1.5">
              <p>
                Mã học viên:{" "}
                <strong className="font-mono text-red-700">{deleteStudentTarget.studentCode}</strong>
              </p>
              <p>
                Họ và tên: <strong>{deleteStudentTarget.fullName}</strong>
              </p>
              <p>
                Số lớp đang xếp: <strong>{deleteStudentTarget.classesCount} lớp</strong>
              </p>
              <p className="text-red-700 font-semibold pt-1">
                ⚠️ Hành động này sẽ xóa vĩnh viễn tài khoản học viên, lịch xếp lớp, dữ liệu điểm
                danh và bảng kê học phí của học viên này.
              </p>
            </div>
            {deleteStudentErr && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                {deleteStudentErr}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteStudentTarget(null)}>
                Hủy
              </Button>
              <Button
                disabled={deletingStudent}
                onClick={handleConfirmDeleteStudent}
                className="bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                {deletingStudent ? "Đang xóa..." : "Xác nhận xóa học viên"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
