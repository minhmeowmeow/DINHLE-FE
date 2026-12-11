import { apiFetch } from "./api"
import { BUSINESS_TIME_ZONE } from "./utils"

export type TrainingMode = "monthly" | "private"
export type PackageAudience = "kid" | "adult"
export type TrainingGroupType = "family" | "friends"
export type TrainingCategory = "kid" | "gachien" | "adult" | "private" | "group"
export type TrainingWeekdayHours = { weekday: number; timeStart: string; timeEnd: string; courtId?: number; coachIds?: string[] }

export interface TrainingScheduleEntry {
  date: string
  timeStart: string
  timeEnd: string
  kind: "training" | "trial" | "fixed" | "booking" | "hold"
  resource: "court" | "coach" | "both"
  label: string
  courtName?: string
  owner?: { name: string; account: { fullName: string; username: string } | null } | null
}

export interface TrainingSchedulePreview {
  entries: TrainingScheduleEntry[]
  conflicts: TrainingScheduleEntry[]
  conflictCount: number
  sessionOverrides?: TrainingSessionSchedule[]
  leaveCounts?: Array<{ date: string; status: "pending" | "approved"; count: number }>
}

export type TrainingSessionSchedule = {
  date: string
  timeStart: string
  timeEnd: string
  courtId: number | null
  courtName?: string
  status?: "scheduled" | "cancelled" | "moved"
  movedTo?: string
  originalDate?: string
  isClassMakeup?: boolean
}

export interface TrainingScheduleRequest {
  branchId: number
  courtId?: number
  courtIds?: number[]
  coachId?: string
  coachIds?: string[]
  classId?: number
  trialLessonId?: number
  date?: string
  originalDate?: string
  makeupForSessionId?: string
  weekdays: number[]
  weekdayHours?: TrainingWeekdayHours[]
  timeStart: string
  timeEnd: string
  weekStart: string
}

export const TRAINING_CATEGORY_LABELS: Record<TrainingCategory, string> = {
  kid: "Lớp Nhí",
  gachien: "Lớp Gà Chiến",
  adult: "Lớp Lớn",
  private: "Lớp Riêng",
  group: "Lớp Nhóm",
}

export const TRAINING_GROUP_LABELS: Record<TrainingGroupType, string> = {
  family: "Nhóm gia đình",
  friends: "Nhóm bạn bè",
}

export function trainingCategory(mode: TrainingMode, audience: PackageAudience, groupType?: TrainingGroupType | null, isGaChien = false): TrainingCategory {
  if (groupType) return "group"
  if (mode === "private") return "private"
  return isGaChien ? "gachien" : audience
}

export function trainingCategoryLabel(mode: TrainingMode, audience: PackageAudience, groupType?: TrainingGroupType | null, isGaChien = false) {
  if (groupType) return TRAINING_GROUP_LABELS[groupType]
  return TRAINING_CATEGORY_LABELS[trainingCategory(mode, audience, groupType, isGaChien)]
}
export type AttendanceStatus = "present" | "late" | "absent"
export type TuitionStatus = "draft" | "issued" | "paid" | "cancelled"
export type LeaveRequestStatus = "pending" | "approved" | "rejected" | "cancelled"

export interface LeaveRequestItem {
  id: string
  studentId: string
  studentCode: string
  studentName: string
  classId: number
  className: string
  classCode: string
  timeStart: string
  timeEnd: string
  leaveDate: string
  reason: string
  preference: "makeup" | "reserve"
  status: LeaveRequestStatus
  reviewedBy: { fullName: string; role: string } | null
  reviewedAt: string | null
  reviewNote: string | null
  cancelledBy: { fullName: string } | null
  cancelledAt: string | null
  cancelNote: string | null
  createdAt: string
}

export interface CoachTimetableSlot {
  classId: number
  classCode: string
  className: string
  classType: TrainingMode
  audience: PackageAudience
  coachName: string
  branchName: string
  courtName: string | null
  timeStart: string
  timeEnd: string
  date: string
  weekday: number
  scheduledHeadcount: number
  approvedLeaveCount: number
  pendingLeaveCount: number
  effectiveHeadcount: number
  sessionStatus: "not_opened" | "in_progress" | "finalized" | "cancelled" | "moved"
  movedTo?: string | null
  attendedCount: number
  canOpenNow: boolean
  lockReason: string | null
}

export interface CoachTimetableDay {
  date: string
  weekday: number
  isToday: boolean
  slots: CoachTimetableSlot[]
}

export interface CoachTimetableResponse {
  weekStart: string
  weekEnd: string
  today: string
  days: CoachTimetableDay[]
}

export interface ClassDayStatusResponse {
  date: string
  weekday: number
  class: {
    id: number
    code: string
    name: string
    classType: TrainingMode
    audience: PackageAudience
    weekdays: number[]
    timeStart: string
    timeEnd: string
    coachName: string
    branchName: string
    courtName: string | null
    packageName: string
  }
  headcount: {
    scheduledHeadcount: number
    approvedLeaveCount: number
    effectiveHeadcount: number
  }
  gate: {
    canOpen: boolean
    isBeforeClassTime: boolean
    hasEndedTime: boolean
    lockReason: string | null
    opensAtLabel: string
  }
  existingSession: {
    id: string
    status: "scheduled" | "completed" | "cancelled"
    isFinalized: boolean
    finalizedAt: string | null
  } | null
  leaveRequests: LeaveRequestItem[]
}

export const PRIVATE_QUOTA_OPTIONS = [5, 10, 15, 20] as const

export interface TrainingPackageItem {
  isTrial: boolean
  id: number
  code: string
  name: string
  audience: PackageAudience
  description: string | null
  pricePerSession: number
  totalSessions: number | null
  isActive: boolean
  studentsCount: number
  classesCount: number
  createdAt: string
  updatedAt: string
}

export interface PackagePriceHistoryItem {
  id: number
  packageId: number
  oldPrice: number
  newPrice: number
  note: string | null
  changedAt: string
  changedBy: { id: string; username: string; fullName: string }
}

export interface StudentClassEnrollmentInfo {
  id: number
  code: string
  name: string
  classType: TrainingMode
  groupType: TrainingGroupType | null
  audience: PackageAudience
  isGaChien: boolean
  weekdays: number[]
  registeredWeekdays: number[]
  makeupWeekdays: number[]
  startDate: string
  timeStart: string
  timeEnd: string
  weekdayHours?: TrainingWeekdayHours[]
  extraSessionFee: number
  coachName: string
}

export interface StudentSummaryItem {
  branchId: number | null
  groupType: TrainingGroupType | null
  userId: string
  studentCode: string
  username: string
  fullName: string
  avatarUrl?: string | null
  email: string
  phone: string
  gender: "nam" | "nu" | null
  dateOfBirth: string | null
  trainingMode: TrainingMode
  audience: PackageAudience
  isGaChien: boolean
  programLabel: string
  packageId: number | null
  package: {
    id: number
    code: string
    name: string
    audience: PackageAudience
    currentPricePerSession: number
    isTrial: boolean
    totalSessions: number | null
  } | null
  lockedPricePerSession: number
  priceLockedAt: string
  startDate: string
  reservedCredits: number
  packageTotalSessions: number | null
  packageStartedAt: string
  priorAttendedSessions: number
  guardianName: string | null
  guardianPhone: string | null
  note: string | null
  status: "active" | "paused" | "left"
  classes: StudentClassEnrollmentInfo[]
  currentMonthSchedule: {
    month: string
    scheduledSessions: number
    scheduledDates: string[]
    midMonthApplied: boolean
    effectiveStartDate: string | null
    estimatedMonthlyTuition: number
  } | null
  pendingMakeupsCount: number
  monthlyTuition?: Array<{
    id: string
    periodMonth: string
    scheduledSessions: number
    baseTuitionAmount: number
    totalAmount: number
    status: "paid" | "unpaid"
    paymentMethod: string | null
  }>
  createdAt: string
}

export interface StudentDetailItem extends StudentSummaryItem {
  progress: {
    trainingMode: TrainingMode
    totalSessions: number | null
    attendedSessions: number
    priorAttendedSessions: number
    recordedAttendedSessions: number
    remainingSessions: number | null
    extraSessions: number
    percentComplete: number | null
    allTimeAttended: number
    pendingMakeupsCount: number
    reservedCredits: number
  }
  priceHistory: Array<{
    id: number
    packageId: number | null
    lockedPrice: number
    packageTotalSessions: number | null
    reason: string
    priorAttendedSessions: number
    lockedAt: string
    lockedBy: { id: string; fullName: string; username: string }
  }>
  attendances: Array<{
    id: string
    sessionId: string
    sessionDate: string
    timeStart: string
    timeEnd: string
    className: string
    status: AttendanceStatus
    isMakeup: boolean
    needsMakeup: boolean
    isReserved: boolean
    isExtra: boolean
    extraFeePaid: boolean
    isMadeUp: boolean
    madeUpOnDate: string | null
    makeupForDate: string | null
    chargeable: boolean
    unitPriceSnapshot: number
    amount: number
    statementId: string | null
    note: string | null
  }>
  statements: TuitionStatementItem[]
}

export interface CoachItem {
  id: string
  username: string
  fullName: string
  avatarUrl?: string | null
  email: string
  phone: string
  gender: "nam" | "nu" | null
  classesCount: number
  classes: Array<{
    id: number
    code: string
    name: string
    classType?: TrainingMode
    audience?: PackageAudience
    weekdays: number[]
    weekdayHours?: TrainingWeekdayHours[]
    timeStart: string
    timeEnd: string
  }>
  createdAt: string
}

export interface TrainingClassItem {
  groupType: TrainingGroupType | null
  id: number
  code: string
  name: string
  classType: TrainingMode
  audience: PackageAudience
  isGaChien: boolean
  pricePerSession: number
  extraSessionFee: number
  packageId: number | null
  package: {
    id: number
    code: string
    name: string
    audience: PackageAudience
    pricePerSession: number
    totalSessions?: number
  } | null
  coachId: string
  coach: { id: string; username: string; fullName: string; phone: string } | null
  coachIds?: string[]
  coaches?: Array<{ id: string; username: string; fullName: string; phone: string }>
  branchId: number
  branch: { id: number; name: string; code?: string | null } | null
  courtId: number | null
  court: { id: number; name: string } | null
  courtIds?: number[]
  courts?: Array<{ id: number; name: string }>
  weekdays: number[]
  weekdayHours?: TrainingWeekdayHours[]
  timeStart: string
  timeEnd: string
  capacity: number
  enrolledCount: number
  isActive: boolean
  students: Array<{
    userId: string
    studentCode: string
    fullName: string
    trainingMode: TrainingMode
    packageTotalSessions: number | null
    lockedPricePerSession: number
    registeredWeekdays: number[]
    makeupWeekdays: number[]
    startDate: string
    guardianName: string | null
    guardianPhone: string | null
    joinedAt: string
  }>
}

export interface ClassSessionListItem {
  id: string
  classId: number
  sessionDate: string
  sessionWeekday?: number
  timeStart: string
  timeEnd: string
  status: "scheduled" | "completed" | "cancelled"
  isFinalized?: boolean
  finalizedAt?: string | null
  note: string | null
  takenAt: string | null
  takenBy: { id: string; fullName: string } | null
  summary: {
    scheduledHeadcount?: number
    approvedLeaveCount?: number
    effectiveHeadcount?: number
    totalMarked: number
    presentCount: number
    lateCount: number
    absentCount: number
    excusedCount: number
    makeupCount: number
    extraCount?: number
    totalRevenue: number
  }
}

export interface SessionRosterRow {
  studentId: string
  studentCode: string
  fullName: string
  avatarUrl?: string | null
  guardianName: string | null
  guardianPhone: string | null
  trainingMode: TrainingMode
  registeredWeekdays: number[]
  makeupWeekdays: number[]
  privateQuotaSessions: number | null
  privateAttendedSessions: number
  privateRemainingSessions: number | null
  lockedPricePerSession: number
  hasApprovedLeave?: boolean
  approvedLeaveReason?: string | null
  hasPendingLeave?: boolean
  pendingLeaveId?: string | null
  isMakeup: boolean
  makeupForId: string | null
  makeupForInfo: {
    id: string
    missedDate: string
    missedClassName: string
  } | null
  isExtra: boolean
  extraFeePaid: boolean
  isReserved: boolean
  status: AttendanceStatus
  marked: boolean
  chargeable: boolean
  amount: number
  note: string
  pendingMakeupsCount: number
  reservedCredits: number
  isBilled: boolean
  statementCode: string | null
}

export interface EligibleMakeupItem {
  missedAttendanceId: string
  studentId: string
  studentCode: string
  fullName: string
  isSameClass: boolean
  lockedPricePerSession: number
  missedDate: string
  missedClassName: string
  missedStatus: AttendanceStatus
}

export interface EligibleExtraItem {
  studentId: string
  studentCode: string
  fullName: string
  isSameClass: boolean
  registeredWeekdays: number[]
  extraFeeAmount: number
}

export interface SessionDetailData {
  id: string
  classId: number
  sessionDate: string
  sessionWeekday: number
  timeStart: string
  timeEnd: string
  status: "scheduled" | "completed" | "cancelled"
  isFinalized?: boolean
  finalizedAt?: string | null
  gate?: {
    canOpen: boolean
    isBeforeClassTime: boolean
    hasEndedTime: boolean
    lockReason: string | null
    opensAtLabel: string
  }
  headcount?: {
    scheduledHeadcount: number
    approvedLeaveCount: number
    effectiveHeadcount: number
  }
  note: string | null
  takenAt: string | null
  takenBy: { id: string; fullName: string } | null
  class: {
    id: number
    code: string
    name: string
    classType: TrainingMode
    audience: PackageAudience
    pricePerSession: number
    extraSessionFee: number
    weekdays: number[]
    packageName: string
    coachName: string
    branchName: string
    courtName: string | null
  }
  roster: SessionRosterRow[]
  leaveRequests?: LeaveRequestItem[]
  eligibleMakeups: EligibleMakeupItem[]
  eligibleExtras: EligibleExtraItem[]
}

export interface TuitionStatementItem {
  id: string
  code: string
  studentId: string
  studentCode: string
  studentName: string
  guardianName: string | null
  guardianPhone: string | null
  billingType: TrainingMode
  packageName: string
  periodMonth: string
  scheduledSessions: number
  scheduledDates: string[]
  attendedCount: number
  makeupCount: number
  absentCount: number
  extraSessionsCount: number
  extraSessionsAmount: number
  reservedDeductedCount: number
  tuitionCreditApplied?: number
  cancelledSessionsAfterPayment?: number
  baseTuitionAmount: number
  carryoverAmount?: number
  carriedOverToMonth?: string | null
  unitPriceSnapshot: number
  totalAmount: number
  status: TuitionStatus
  paymentMethod: string | null
  note: string | null
  issuedAt: string
  paidAt: string | null
  transferContent: string | null
  hasReceipt: boolean
  invoice: {
    id: string
    code: string
    status: string
    totalSnapshot: number
  } | null
}

export interface BillingPreviewResponse {
  summary: {
    month: string
    totalStudents: number
    paidCount?: number
    unpaidCount?: number
    totalScheduledSessions: number
    totalAttendedSessions: number
    totalMakeupSessions: number
    totalAbsentSessions: number
    totalExtraSessions: number
    totalExtraPaidAtCourt: number
    totalAmount: number
    paidAmount: number
    unpaidAmount?: number
  }
  items: Array<{
    studentId: string
    studentCode: string
    fullName: string
    trainingMode: TrainingMode
    audience: PackageAudience
    groupType: TrainingGroupType | null
    isGaChien: boolean
    transferContent: string
    packageName: string
    lockedPricePerSession: number
    scheduledSessions: number
    scheduleBreakdown: Array<{
      classId: number
      className: string
      registeredWeekdays: number[]
    }>
    midMonthApplied: boolean
    effectiveStartDate: string | null
    reservedDeductedCount: number
    tuitionCreditApplied?: number
    attendedCount: number
    makeupCount: number
    absentCount: number
    extraSessionsCount: number
    extraUnpaidCount: number
    estimatedTotal: number
    statement: Pick<TuitionStatementItem,
      "id" | "studentName" | "studentCode" | "periodMonth" | "totalAmount" | "status" |
      "paymentMethod" | "paidAt" | "transferContent" | "hasReceipt" | "invoice" |
      "carryoverAmount" | "carriedOverToMonth"
    > | null
  }>
}

export interface BillingRolloverStatus {
  fromMonth?: string
  toMonth?: string
  unpaidCount: number
  unpaidAmount: number
}

export interface BillingRolloverResult {
  fromMonth?: string
  month: string
  rolledOverCount?: number
  carriedOverDebtCount?: number
  carriedOverDebtAmount?: number
}

export interface TrainingPeriodsResponse {
  periods: string[]
  years: number[]
  latestPeriod: string
  currentMonth: string
}

export interface PendingClassMakeup {
  id: string
  classId: number
  className: string
  branchId: number
  branchName: string
  date: string
  timeStart: string
  timeEnd: string
  courtId: number | null
  courtName: string | null
  cancelledAt: string
}

export interface TrainingNotificationItem {
  id: string
  kind: "coach_upcoming" | "coach_due" | "student_attendance" | "training_consultation" | "class_schedule"
  soundType: "upcoming" | "due" | "attendance"
  severity: "info" | "warning" | "critical"
  title: string
  message: string
  timeLabel: string
  createdAt: number
  href: string
}

export const WEEKDAY_LABELS: Record<number, string> = {
  1: "Thứ 2",
  2: "Thứ 3",
  3: "Thứ 4",
  4: "Thứ 5",
  5: "Thứ 6",
  6: "Thứ 7",
  0: "Chủ nhật",
}

export const WEEKDAY_SHORT_LABELS: Record<number, string> = {
  1: "T2",
  2: "T3",
  3: "T4",
  4: "T5",
  5: "T6",
  6: "T7",
  0: "CN",
}

export function formatWeekdays(days: number[] = []): string {
  const order = [1, 2, 3, 4, 5, 6, 0]
  return [...days]
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .map((d) => WEEKDAY_LABELS[d] ?? `T${d}`)
    .join(", ")
}

export function formatCurrencyVND(amount: number): string {
  return `${Number(amount || 0).toLocaleString("vi-VN")}đ`
}

export function groupClassHours(
  schedule: { weekdays: number[]; timeStart: string; timeEnd: string; weekdayHours?: TrainingWeekdayHours[] },
  days = schedule.weekdays,
) {
  const groups = new Map<string, { weekdays: number[]; timeStart: string; timeEnd: string }>()
  const order = [1, 2, 3, 4, 5, 6, 0]
  for (const day of order.filter((day) => days.includes(day))) {
    const { timeStart, timeEnd } = schedule.weekdayHours?.find((slot) => slot.weekday === day) ?? schedule
    const time = `${timeStart}–${timeEnd}`
    const group = groups.get(time)
    if (group) group.weekdays.push(day)
    else groups.set(time, { weekdays: [day], timeStart, timeEnd })
  }
  return [...groups.values()]
}

export function formatClassHours(schedule: Parameters<typeof groupClassHours>[0], days = schedule.weekdays) {
  return groupClassHours(schedule, days)
    .map(({ weekdays, timeStart, timeEnd }) => `${formatWeekdays(weekdays)} ${timeStart}–${timeEnd}`)
    .join(" · ")
}

const tuitionPaymentClock = new Intl.DateTimeFormat("vi-VN", {
  timeZone: BUSINESS_TIME_ZONE,
  dateStyle: "short",
  timeStyle: "short",
})

export function formatTuitionPaidAt(value: string | null) {
  return value ? tuitionPaymentClock.format(new Date(value)) : "—"
}

/**
 * Đếm trên lịch dương số buổi học thực tế trong tháng `month` ("YYYY-MM")
 * cho các thứ `registeredWeekdays`, tính từ `startDateStr` ("YYYY-MM-DD") đến hết tháng.
 */
export function countCalendarSessionsInMonth(
  month: string,
  registeredWeekdays: number[],
  startDateStr?: string,
): { dates: string[]; count: number; midMonth: boolean } {
  const [y, m] = month.split("-").map(Number)
  if (!y || !m || registeredWeekdays.length === 0) {
    return { dates: [], count: 0, midMonth: false }
  }
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const mm = String(m).padStart(2, "0")
  const monthStartStr = `${y}-${mm}-01`
  const effStart = startDateStr && startDateStr > monthStartStr ? startDateStr : monthStartStr
  const midMonth = effStart > monthStartStr
  const dates: string[] = []
  for (let d = 1; d <= daysInMonth; d++) {
    const dd = String(d).padStart(2, "0")
    const dateStr = `${y}-${mm}-${dd}`
    if (dateStr < effStart) continue
    const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
    if (registeredWeekdays.includes(dow)) dates.push(dateStr)
  }
  return { dates, count: dates.length, midMonth }
}

export const trainingApi = {
  previewClassSchedule: (request: TrainingScheduleRequest, signal?: AbortSignal) =>
    apiFetch<TrainingSchedulePreview>("/training/classes/schedule-preview", {
      method: "POST",
      body: JSON.stringify(request),
      signal,
    }),

  deletePackage: (id: number) => apiFetch(`/training/packages/${id}`, { method: "DELETE" }),
  getPackages: async (includeInactive = false): Promise<TrainingPackageItem[]> => {
    const res = await apiFetch<TrainingPackageItem[]>(
      `/training/packages${includeInactive ? "?includeInactive=true" : ""}`,
    )
    return res.success && res.data ? res.data : []
  },
  createPackage: async (data: {
    isTrial?: boolean
    code: string
    name: string
    audience: PackageAudience
    description?: string
    pricePerSession: number
    totalSessions?: number
    isActive?: boolean
  }) =>
    apiFetch<TrainingPackageItem>("/training/packages", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  updatePackage: async (
    id: number,
    data: {
      isTrial?: boolean
      name?: string
      audience?: PackageAudience
      description?: string
      pricePerSession?: number
      totalSessions?: number
      priceChangeNote?: string
      isActive?: boolean
    },
  ) =>
    apiFetch<TrainingPackageItem>(`/training/packages/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  getPackagePriceHistory: async (id: number): Promise<PackagePriceHistoryItem[]> => {
    const res = await apiFetch<PackagePriceHistoryItem[]>(`/training/packages/${id}/price-history`)
    return res.success && res.data ? res.data : []
  },

  // Students
  getTrainingPeriods: async (): Promise<TrainingPeriodsResponse | null> => {
    const res = await apiFetch<TrainingPeriodsResponse>("/training/periods")
    return res.success && res.data ? res.data : null
  },

  getStudents: async (filters?: {
    trainingMode?: TrainingMode
    audience?: PackageAudience
    isGaChien?: boolean
    packageId?: number
    classId?: number
    branchId?: number
    status?: string
    periodMonth?: string
    periodYear?: string
    tuitionStatus?: "paid" | "unpaid"
    search?: string
  }): Promise<StudentSummaryItem[]> => {
    const params = new URLSearchParams()
    if (filters?.trainingMode) params.set("trainingMode", filters.trainingMode)
    if (filters?.audience) params.set("audience", filters.audience)
    if (filters?.isGaChien !== undefined) params.set("isGaChien", String(filters.isGaChien))
    if (filters?.packageId) params.set("packageId", String(filters.packageId))
    if (filters?.classId) params.set("classId", String(filters.classId))
    if (filters?.branchId) params.set("branchId", String(filters.branchId))
    if (filters?.status) params.set("status", filters.status)
    if (filters?.periodMonth) params.set("periodMonth", filters.periodMonth)
    if (filters?.periodYear) params.set("periodYear", filters.periodYear)
    if (filters?.tuitionStatus) params.set("tuitionStatus", filters.tuitionStatus)
    if (filters?.search) params.set("search", filters.search)
    const qs = params.toString()
    const res = await apiFetch<StudentSummaryItem[]>(`/training/students${qs ? `?${qs}` : ""}`)
    return res.success && res.data ? res.data : []
  },

  getStudentDetail: async (id: string): Promise<StudentDetailItem | null> => {
    const res = await apiFetch<StudentDetailItem>(`/training/students/${id}`)
    return res.success && res.data ? res.data : null
  },

  createStudent: async (data: {
    fullName: string
    branchId?: number
    groupType?: TrainingGroupType | null
    trainingMode?: TrainingMode
    audience?: PackageAudience
    isGaChien?: boolean
    packageId?: number
    packageTotalSessions?: number | null
    priorAttendedSessions?: number
    lockedPricePerSession?: number
    classId?: number
    registeredWeekdays?: number[]
    startDate?: string
    password?: string
    email?: string
    phone?: string
    guardianName?: string
    guardianPhone?: string
    dateOfBirth?: string
    gender?: "nam" | "nu"
    note?: string
  }) =>
    apiFetch<{
      student: StudentSummaryItem
      issuedCredentials: {
        groupType: TrainingGroupType | null
        isTrial: boolean
        studentCode: string
        username: string
        password: string
        trainingMode: TrainingMode
        audience: PackageAudience
        lockedPricePerSession: number
        packageName: string
        packageTotalSessions: number | null
        startDate: string
        registeredWeekdays: number[] | null
      }
    }>("/training/students", { method: "POST", body: JSON.stringify(data) }),

  updateStudent: async (
    id: string,
    data: {
      branchId?: number
      groupType?: TrainingGroupType | null
      trainingMode?: TrainingMode
      audience?: PackageAudience
      isGaChien?: boolean
      priorAttendedSessions?: number
      packageTotalSessions?: number | null
      renewPrivateSessions?: 5 | 10 | 15 | 20
      lockedPricePerSession?: number
      startDate?: string
      packageStartedAt?: string
      reservedCredits?: number
      fullName?: string
      email?: string
      guardianName?: string
      guardianPhone?: string
      dateOfBirth?: string
      gender?: "nam" | "nu"
      note?: string
      status?: "active" | "paused" | "left"
      packageId?: number
      newPassword?: string
    },
  ) =>
    apiFetch<StudentDetailItem>(`/training/students/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteStudent: async (id: string) =>
    apiFetch<{ message: string }>(`/training/students/${id}`, {
      method: "DELETE",
    }),

  // Coaches
  getCoaches: async (): Promise<CoachItem[]> => {
    const res = await apiFetch<CoachItem[]>("/training/coaches")
    return res.success && res.data ? res.data : []
  },

  createCoach: async (data: {
    username: string
    password?: string
    fullName: string
    email?: string
    phone: string
    gender?: "nam" | "nu"
  }) =>
    apiFetch<{
      coach: CoachItem
      issuedCredentials: { username: string; password: string }
    }>("/training/coaches", { method: "POST", body: JSON.stringify(data) }),

  updateCoach: async (
    id: string,
    data: {
      fullName?: string
      email?: string
      phone?: string
      gender?: "nam" | "nu"
      newPassword?: string
    },
  ) => apiFetch(`/training/coaches/${id}`, { method: "PATCH", body: JSON.stringify(data) }),

  deleteCoach: async (
    id: string,
    options?: { transferToCoachId?: string; deleteClasses?: boolean },
  ) => {
    const params = new URLSearchParams()
    if (options?.transferToCoachId) params.set("transferToCoachId", options.transferToCoachId)
    if (options?.deleteClasses) params.set("deleteClasses", "true")
    const qs = params.toString()
    return apiFetch<{ message: string }>(
      `/training/coaches/${id}${qs ? `?${qs}` : ""}`,
      { method: "DELETE" },
    )
  },

  // Classes
  getClasses: async (filters?: {
    classType?: TrainingMode
    audience?: PackageAudience
    packageId?: number
    coachId?: string
    branchId?: number
    courtId?: number
    category?: TrainingCategory
    includeInactive?: boolean
  }): Promise<TrainingClassItem[]> => {
    const params = new URLSearchParams()
    if (filters?.classType) params.set("classType", filters.classType)
    if (filters?.audience) params.set("audience", filters.audience)
    if (filters?.packageId) params.set("packageId", String(filters.packageId))
    if (filters?.coachId) params.set("coachId", filters.coachId)
    if (filters?.branchId) params.set("branchId", String(filters.branchId))
    if (filters?.courtId) params.set("courtId", String(filters.courtId))
    if (filters?.category) params.set("category", filters.category)
    if (filters?.includeInactive) params.set("includeInactive", "true")
    const qs = params.toString()
    const res = await apiFetch<TrainingClassItem[]>(`/training/classes${qs ? `?${qs}` : ""}`)
    return res.success && res.data ? res.data : []
  },

  getCoachClasses: async (): Promise<TrainingClassItem[]> => {
    const res = await apiFetch<TrainingClassItem[]>("/training/coach/classes")
    return res.success && res.data ? res.data : []
  },

  getCoachTimetable: async (
    weekStart?: string,
    coachId?: string,
  ): Promise<CoachTimetableResponse | null> => {
    const params = new URLSearchParams()
    if (weekStart) params.set("weekStart", weekStart)
    if (coachId) params.set("coachId", coachId)
    const qs = params.toString()
    const res = await apiFetch<CoachTimetableResponse>(
      `/training/coach/timetable${qs ? `?${qs}` : ""}`,
    )
    return res.success && res.data ? res.data : null
  },

  getClassDayStatus: async (
    classId: number,
    date?: string,
  ): Promise<ClassDayStatusResponse | null> => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : ""
    const res = await apiFetch<ClassDayStatusResponse>(
      `/training/classes/${classId}/day-status${qs}`,
    )
    return res.success && res.data ? res.data : null
  },

  getClassDetail: async (id: number): Promise<TrainingClassItem | null> => {
    const res = await apiFetch<TrainingClassItem>(`/training/classes/${id}`)
    return res.success && res.data ? res.data : null
  },

  createClass: async (data: {
    code?: string
    name: string
    classType: TrainingMode
    groupType?: TrainingGroupType
    audience?: PackageAudience
    isGaChien?: boolean
    pricePerSession: number
    extraSessionFee?: number
    packageId?: number
    coachId?: string
    coachIds?: string[]
    branchId: number
    courtId?: number | null
    courtIds?: number[]
    weekdays: number[]
    weekdayHours?: TrainingWeekdayHours[]
    timeStart: string
    timeEnd: string
    capacity?: number
    isActive?: boolean
  }) =>
    apiFetch<TrainingClassItem>("/training/classes", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateClass: async (
    id: number,
    data: {
      name?: string
      classType?: TrainingMode
      groupType?: TrainingGroupType | null
      audience?: PackageAudience
      isGaChien?: boolean
      pricePerSession?: number
      extraSessionFee?: number
      coachId?: string
      coachIds?: string[]
      branchId?: number
      courtId?: number | null
      courtIds?: number[]
      weekdays?: number[]
      weekdayHours?: TrainingWeekdayHours[]
      timeStart?: string
      timeEnd?: string
      capacity?: number
      isActive?: boolean
    },
  ) =>
    apiFetch<TrainingClassItem>(`/training/classes/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  deleteClass: async (id: number) =>
    apiFetch<{ message: string }>(`/training/classes/${id}`, {
      method: "DELETE",
    }),

  enrollStudents: async (
    classId: number,
    studentIds: string[],
    options?: { registeredWeekdays?: number[]; startDate?: string },
  ) =>
    apiFetch<TrainingClassItem>(`/training/classes/${classId}/students`, {
      method: "POST",
      body: JSON.stringify({
        studentIds,
        ...(options?.registeredWeekdays?.length
          ? { registeredWeekdays: options.registeredWeekdays }
          : {}),
        ...(options?.startDate ? { startDate: options.startDate } : {}),
      }),
    }),

  updateEnrollment: async (
    classId: number,
    studentId: string,
    data: { registeredWeekdays?: number[]; startDate?: string },
  ) =>
    apiFetch<TrainingClassItem>(`/training/classes/${classId}/students/${studentId}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  removeStudentFromClass: async (classId: number, studentId: string) =>
    apiFetch(`/training/classes/${classId}/students/${studentId}`, { method: "DELETE" }),

  // Sessions & Attendance
  getClassMakeups: (signal?: AbortSignal) =>
    apiFetch<PendingClassMakeup[]>("/training/class-makeups", { signal }),

  scheduleClassMakeup: (
    classId: number,
    sessionId: string,
    data: Pick<TrainingSessionSchedule, "date" | "timeStart" | "timeEnd"> & { courtId: number },
  ) =>
    apiFetch<TrainingSessionSchedule & { id: string }>(`/training/classes/${classId}/sessions/${sessionId}/makeup`, {
      method: "POST",
      body: JSON.stringify(data),
    }),

  updateClassSessionSchedule: (
    classId: number,
    data: Pick<TrainingSessionSchedule, "date" | "timeStart" | "timeEnd"> & { courtId: number; newDate?: string },
  ) =>
    apiFetch<TrainingSessionSchedule>(`/training/classes/${classId}/sessions/schedule`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  cancelClassSession: (classId: number, date: string) =>
    apiFetch<{ date: string; status: "cancelled" }>(`/training/classes/${classId}/sessions/cancel`, {
      method: "POST",
      body: JSON.stringify({ date }),
    }),

  getClassSessions: async (
    classId: number,
    from?: string,
    to?: string,
  ): Promise<ClassSessionListItem[]> => {
    const params = new URLSearchParams()
    if (from) params.set("from", from)
    if (to) params.set("to", to)
    const qs = params.toString()
    const res = await apiFetch<ClassSessionListItem[]>(
      `/training/classes/${classId}/sessions${qs ? `?${qs}` : ""}`,
    )
    return res.success && res.data ? res.data : []
  },

  openSession: async (
    classId: number,
    data?: {
      sessionDate?: string
      timeStart?: string
      timeEnd?: string
      courtId?: number
      note?: string
    },
  ) =>
    apiFetch<SessionDetailData>(`/training/classes/${classId}/sessions`, {
      method: "POST",
      body: JSON.stringify(data || {}),
    }),

  getSessionDetail: async (sessionId: string): Promise<SessionDetailData | null> => {
    const res = await apiFetch<SessionDetailData>(`/training/sessions/${sessionId}`)
    return res.success && res.data ? res.data : null
  },

  saveAttendance: async (
    sessionId: string,
    data: {
      items: Array<{
        studentId: string
        status: AttendanceStatus
        isMakeup?: boolean
        makeupForId?: string | null
        isExtra?: boolean
        extraFeePaid?: boolean
        isReserved?: boolean
        note?: string
      }>
      sessionNote?: string
      finalize?: boolean
    },
  ) =>
    apiFetch<SessionDetailData>(`/training/sessions/${sessionId}/attendance`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),

  finalizeSession: async (
    sessionId: string,
    data: {
      items: Array<{
        studentId: string
        status: AttendanceStatus
        isMakeup?: boolean
        makeupForId?: string | null
        isExtra?: boolean
        extraFeePaid?: boolean
        isReserved?: boolean
        note?: string
      }>
      sessionNote?: string
    },
  ) =>
    apiFetch<SessionDetailData>(`/training/sessions/${sessionId}/finalize`, {
      method: "POST",
      body: JSON.stringify({ ...data, finalize: true }),
    }),

  // Leave Requests (Phiếu xin nghỉ phép)
  getLeaveRequests: async (filters?: {
    id?: string
    classId?: number
    status?: string
    leaveDate?: string
  }): Promise<LeaveRequestItem[]> => {
    const params = new URLSearchParams()
    if (filters?.id) params.set("id", filters.id)
    if (filters?.classId) params.set("classId", String(filters.classId))
    if (filters?.status) params.set("status", filters.status)
    if (filters?.leaveDate) params.set("leaveDate", filters.leaveDate)
    const qs = params.toString()
    const res = await apiFetch<LeaveRequestItem[]>(
      `/training/leave-requests${qs ? `?${qs}` : ""}`,
    )
    return res.success && res.data ? res.data : []
  },

  createLeaveRequest: async (data: {
    classId: number
    leaveDate: string
    reason: string
    preference?: "makeup" | "reserve"
    studentId?: string
  }) =>
    apiFetch<LeaveRequestItem>("/training/leave-requests", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  reviewLeaveRequest: async (
    id: string,
    action: "approve" | "reject",
    reviewNote?: string,
  ) =>
    apiFetch<LeaveRequestItem>(`/training/leave-requests/${id}/review`, {
      method: "PATCH",
      body: JSON.stringify({ action, ...(reviewNote ? { reviewNote } : {}) }),
    }),

  cancelLeaveRequest: async (id: string, cancelNote?: string) =>
    apiFetch<LeaveRequestItem>(`/training/leave-requests/${id}/cancel`, {
      method: "PATCH",
      body: JSON.stringify(cancelNote ? { cancelNote } : {}),
    }),

  // Billing
  previewBilling: (month: string, signal?: AbortSignal) =>
    apiFetch<BillingPreviewResponse>(`/training/billing/preview?month=${month}&view=table`, { signal }),

  getDecemberRolloverStatus: (fromMonth?: string, signal?: AbortSignal) => {
    const qs = fromMonth ? `?fromMonth=${encodeURIComponent(fromMonth)}` : ""
    return apiFetch<BillingRolloverStatus>(`/training/billing/december-rollover${qs}`, { signal, cache: "no-store" })
  },

  confirmDecemberRollover: (payload?: {
    fromMonth?: string
    toMonth?: string
    applyReservedCredits?: boolean
  }) =>
    apiFetch<BillingRolloverResult>("/training/billing/december-rollover", {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
    }),

  generateStatements: async (
    month: string,
    studentIds?: string[],
    applyReservedCredits = true,
  ) =>
    apiFetch<{ month: string; generatedCount: number; statements: TuitionStatementItem[] }>(
      "/training/statements/generate?view=count",
      {
        method: "POST",
        body: JSON.stringify({
          month,
          applyReservedCredits,
          ...(studentIds?.length ? { studentIds } : {}),
        }),
      },
    ),

  addBillingExtraSessions: async (data: {
    studentId: string
    month: string
    extraSessions: number
    note?: string
  }) =>
    apiFetch<{
      message: string
      addedSessions: number
      unitPrice: number
      addedAmount: number
      statement: TuitionStatementItem
    }>("/training/billing/add-extra-sessions", {
      method: "POST",
      body: JSON.stringify(data),
    }),

  markStatementPaid: async (id: string, data: {
    paymentMethod: "cash" | "bank_transfer"
    paidAt: string
    transferContent?: string
  }) =>
    apiFetch<TuitionStatementItem>(`/training/statements/${id}/mark-paid`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  recordTuitionPaymentDetails: (id: string, data: { paidAt: string; transferContent?: string }) =>
    apiFetch<{ message: string }>(`/training/statements/${id}/payment-details`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),

  getTuitionReceipt: (id: string) =>
    apiFetch<{ mimeType: string; image: string }>(`/training/statements/${id}/receipt`, {
      cache: "no-store",
    }),

  saveTuitionReceipt: (id: string, image: File) => {
    const body = new FormData()
    body.set("image", image)
    return apiFetch<{ hasReceipt: boolean }>(`/training/statements/${id}/receipt`, { method: "PUT", body })
  },

  cancelStatement: async (id: string, note?: string) =>
    apiFetch(`/training/statements/${id}/cancel`, {
      method: "PATCH",
      body: JSON.stringify({ ...(note ? { note } : {}) }),
    }),

  // Student Portal
  getMyPortal: async () =>
    apiFetch<{
      renewalStatus?: {
        isExpired: boolean
        currentMonth: string
        nextSuggestedMonth: string
      }
      profile: {
        userId: string
        studentCode: string
        fullName: string
        email: string
        phone: string
        guardianName: string | null
        guardianPhone: string | null
        status: string
        trainingMode: TrainingMode
        audience: PackageAudience
        isGaChien: boolean
        programLabel: string
        package: {
          id: number
          code: string
          name: string
          audience: PackageAudience
          currentPricePerSession: number
          isTrial: boolean
          totalSessions: number | null
        } | null
        lockedPricePerSession: number
        priceLockedAt: string
        startDate: string
        reservedCredits: number
        tuitionCredit?: number
        packageTotalSessions: number | null
        packageStartedAt: string
      }
      classes: Array<StudentClassEnrollmentInfo & {
        sessionOverrides?: Array<Omit<TrainingSessionSchedule, "courtId">>
      }>
      currentMonthSchedule: StudentSummaryItem["currentMonthSchedule"]
      summary: {
        trainingMode: TrainingMode
        totalAttended: number
        pendingMakeupsCount: number
        reservedCredits: number
        packageTotalSessions: number | null
        packageAttendedSessions: number
        priorAttendedSessions: number
        recordedAttendedSessions: number
        packageRemainingSessions: number | null
        packageExtraSessions: number
        packageProgressPercent: number | null
        unpaidStatementsCount: number
        unpaidAmount: number
      }
      unbilledByMonth: Array<{
        month: string
        billingType: TrainingMode
        scheduledSessions: number
        scheduledDates: string[]
        midMonthApplied: boolean
        effectiveStartDate: string | null
        reservedDeductedCount: number
        tuitionCreditApplied?: number
        extraUnpaidCount: number
        amount: number
      }>
      pendingMakeups: StudentDetailItem["attendances"]
      leaveRequests: LeaveRequestItem[]
      reservedAttendances: StudentDetailItem["attendances"]
      attendances: StudentDetailItem["attendances"]
      statements: TuitionStatementItem[]
    }>("/training/me"),

  checkoutMyTuitionSepay: async (month?: string) =>
    apiFetch<TuitionStatementItem>("/training/me/checkout-sepay", {
      method: "POST",
      body: JSON.stringify(month ? { month } : {}),
    }),

  renewMyTraining: async (payload: {
    month?: string
    packageTotalSessions?: 5 | 10 | 15 | 20
    note?: string
  }) =>
    apiFetch<{
      renewed: boolean
      mode: TrainingMode
      quota?: number
      periodMonth: string
      statement: TuitionStatementItem | null
    }>("/training/me/renew", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  renewStudent: async (
    studentId: string,
    payload: {
      month?: string
      packageTotalSessions?: 5 | 10 | 15 | 20
      note?: string
    },
  ) =>
    apiFetch<{
      renewed: boolean
      mode: TrainingMode
      quota?: number
      periodMonth: string
      statement: TuitionStatementItem | null
    }>(`/training/students/${studentId}/renew`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  getNotifications: async (): Promise<TrainingNotificationItem[]> => {
    const res = await apiFetch<TrainingNotificationItem[]>("/training/notifications")
    return res.success && res.data ? res.data : []
  },
}
