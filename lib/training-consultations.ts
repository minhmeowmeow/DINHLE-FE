import { apiFetch } from "@/lib/api"
import { displayBranchName } from "@/lib/brand"
import type { TrainingGroupType, TrainingWeekdayHours } from "./training-api"

export interface PublicTrainingPackage {
  isTrial: boolean
  id: number
  name: string
  audience: "kid" | "adult"
  description: string | null
  pricePerSession: number
  totalSessions: number | null
}

export interface PublicTrainingClass {
  id: number
  name: string
  classType: "monthly" | "private"
  groupType: TrainingGroupType | null
  audience: "kid" | "adult"
  isGaChien: boolean
  pricePerSession: number
  extraSessionFee: number
  packageId: number | null
  weekdays: number[]
  weekdayHours?: TrainingWeekdayHours[]
  timeStart: string
  timeEnd: string
  capacity: number
  seatsLeft: number
  coach?: { fullName: string } | null
  branch: { id: number; code: string | null; name: string; address: string }
  court: { id: number; name: string } | null
}

export interface TrainingCatalog {
  packages: PublicTrainingPackage[]
  classes: PublicTrainingClass[]
  trialLessons: PublicTrialLesson[]
}

export interface PublicTrialLesson {
  id: number
  packageId: number | null
  audience?: "kid" | "adult"
  title: string
  startsAt: string
  endsAt: string
  location: string
  coachName: string | null
  capacity: number
  fee: number
  description: string | null
  package: { name: string }
}

export interface ManagedTrialLesson extends Omit<PublicTrialLesson, "package"> {
  courtId: number | null
  coachId: string | null
  court?: { branchId: number } | null
  isPublished: boolean
  package: { id?: number; name: string; isActive?: boolean; deletedAt?: string | null }
  _count: { consultations: number }
}

export interface TrialLessonInput {
  packageId?: number
  audience?: "kid" | "adult"
  title: string
  startsAt: string
  endsAt: string
  location: string
  courtId?: number
  coachId?: string | null
  coachName?: string
  capacity: number
  fee: number
  description?: string
  isPublished: boolean
}

export const trialLessonApi = {
  list: () => apiFetch<ManagedTrialLesson[]>("/training/trial-lessons"),
  create: (data: TrialLessonInput) =>
    apiFetch<ManagedTrialLesson>("/training/trial-lessons", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: number, data: TrialLessonInput) =>
    apiFetch<ManagedTrialLesson>(`/training/trial-lessons/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
  remove: (id: number) => apiFetch(`/training/trial-lessons/${id}`, { method: "DELETE" }),
}

export function formatTrialDate(value: string) {
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(value))
}

export function toVietnamLocalInput(value: string) {
  return new Date(new Date(value).getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16)
}

export type ConsultationStatus = "new" | "contacted" | "enrolled" | "closed"
export const consultationLabels: Record<ConsultationStatus, string> = {
  new: "Chờ tư vấn",
  contacted: "Đã liên hệ",
  enrolled: "Đã đăng ký học",
  closed: "Đã kết thúc",
}

export interface Consultation {
  isTrial: boolean
  accountId: string | null
  accountUsername: string | null
  studentName: string | null
  studentDateOfBirth: string | null
  contactRelationship: "self" | "parent" | "guardian" | "other" | null
  source: string
  id: string
  fullName: string
  phone: string
  email: string | null
  packageId: number | null
  classId: number | null
  packageName: string | null
  className: string | null
  trialLessonId: number | null
  trialTitle: string | null
  trialStartsAt: string | null
  message: string | null
  status: ConsultationStatus
  internalNote: string | null
  createdAt: string
}

export const consultationApi = {
  catalog: async () => {
    const result = await apiFetch<TrainingCatalog>("/training/public/catalog", { authenticated: false })
    if (result.data) {
      result.data = {
        ...result.data,
        classes: result.data.classes.map((item) => ({
          ...item,
          branch: { ...item.branch, name: displayBranchName(item.branch.name) },
        })),
      }
    }
    return result
  },
  submit: (data: {
    requestId: string
    fullName: string
    phone: string
    studentName?: string
    studentDateOfBirth?: string
    contactRelationship?: "self" | "parent" | "guardian" | "other"
    email?: string
    packageId?: number
    classId?: number
    trialLessonId?: number
    message?: string
    consent: boolean
  }, captchaToken?: string) =>
    apiFetch<{ receiptId: string; message: string }>("/training/consultations", {
      method: "POST",
      headers: captchaToken ? { "X-Captcha-Token": captchaToken } : undefined,
      body: JSON.stringify(data),
    }),
  list: (page: number, status: string, type = "", id?: string) =>
    apiFetch<{ items: Consultation[]; total: number; page: number; pageSize: number }>(
      `/training/consultations?page=${page}${status ? `&status=${status}` : ""}${type ? `&type=${type}` : ""}${id ? `&id=${encodeURIComponent(id)}` : ""}`,
    ),
  update: (id: string, data: { status: ConsultationStatus; internalNote?: string }) =>
    apiFetch<Consultation>(`/training/consultations/${id}`, {
      method: "PATCH",
      body: JSON.stringify(data),
    }),
}

export function createConsultationRequestId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID()
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0
    return (c === "x" ? r : (r & 0x3) | 0x8).toString(16)
  })
}
