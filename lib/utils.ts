import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

// Formatting and helper functions migrated from mock-data.ts

export const WEATHER_API_KEY = "8a4755cdd81b4bdcb9973512251210"

const vndFormatter = new Intl.NumberFormat('vi-VN')

export function formatVND(amount: number): string {
  return vndFormatter.format(amount) + '\u0111'
}

export function generateTimeSlots(): string[] {
  const slots: string[] = []
  for (let h = 6; h < 22; h++) {
    slots.push(`${h.toString().padStart(2, '0')}:00`)
  }
  return slots
}

export function formatSlotRange(startTime: string): string {
  const h = parseInt(startTime.split(":")[0], 10)
  const endH = h + 1
  return `${startTime}–${endH.toString().padStart(2, "0")}:00`
}

export function getWeekDays(startDate = calendarDateFromKey(getBusinessDate())): { date: Date; label: string; dayName: string }[] {
  const days = []
  const dayNames = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate)
    d.setDate(d.getDate() + i)
    days.push({
      date: d,
      label: formatDateLabel(d),
      dayName: dayNames[d.getDay()],
    })
  }
  return days
}

/**
 * CHUẨN DUY NHẤT cho dateLabel: "d/M" (không padding).
 * Ví dụ: 5/6, 12/11, 1/1
 * Cả bookings/page.tsx và courts/page.tsx PHẢI dùng hàm này để so khớp slot.
 */
export function formatDateLabel(date: Date): string {
  return `${date.getDate()}/${date.getMonth() + 1}`
}

export const BUSINESS_TIME_ZONE = 'Asia/Ho_Chi_Minh'

const businessClock = new Intl.DateTimeFormat('en-US', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

export function getBusinessNowParts(now = new Date()) {
  const parts = businessClock.formatToParts(now)
  const get = (type: string) => parts.find(part => part.type === type)?.value || '0'
  const hour = Number(get('hour')) % 24
  const minute = Number(get('minute'))

  return {
    dateToken: `${get('year')}-${get('month')}-${get('day')}`,
    minutes: hour * 60 + minute,
  }
}

export function getBusinessDate(now?: Date) {
  return getBusinessNowParts(now).dateToken
}

export function calendarDateFromKey(dateKey: string) {
  return new Date(`${dateKey}T00:00:00`)
}

export function calendarDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function resolveLegacyBookingDate(label: string, today = getBusinessDate()): string | null {
  const match = /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?(?:\s*,.*)?$/.exec(label.trim())
  if (!match) return null
  const [, day, month, explicitYear] = match
  const year = Number(today.slice(0, 4))
  const todayTime = Date.parse(today)
  const years = explicitYear ? [Number(explicitYear)] : [year, year - 1, year + 1]
  const candidates = years.map((candidateYear) =>
    `${candidateYear}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`,
  ).filter((key) => {
    const date = new Date(key)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === key
  })
  candidates.sort((a, b) => Math.abs(Date.parse(a) - todayTime) - Math.abs(Date.parse(b) - todayTime))
  return candidates[0] ?? null
}

export function isSlotPast(
  dateLabel: string | Date,
  time: string,
  currentTime: Date | ReturnType<typeof getBusinessNowParts> = new Date(),
): boolean {
  // Do not disable a slot when data is incomplete.
  if (!dateLabel || !time) return false

  const [hour, minute = 0] = time.split(':').map(Number)
  if (Number.isNaN(hour) || Number.isNaN(minute)) return false

  const now = currentTime instanceof Date ? getBusinessNowParts(currentTime) : currentTime
  const slotMinutes = hour * 60 + minute

  const token = dateLabel instanceof Date
    ? calendarDateKey(dateLabel)
    : /^\d{4}-\d{2}-\d{2}$/.test(dateLabel)
      ? dateLabel
      : resolveLegacyBookingDate(dateLabel, now.dateToken)
  if (!token) return false
  if (token < now.dateToken) return true
  if (token > now.dateToken) return false
  return slotMinutes <= now.minutes
}

// Document reference formatters

type ProjectDocPrefix = "MB" | "BK" | "FS" | "OD" | "SO" | "PO" | "VD" | "DC" | "PNK" | "PXK"

const PROJECT_DOC_CODE_PATTERN = /^(MB|BK|FS|OD|SO|PO|VD|DC|PNK|PXK)-\d{8}-\d{4}$/i

function buildProjectReference(prefix: ProjectDocPrefix, value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (!raw) return ""
  if (PROJECT_DOC_CODE_PATTERN.test(raw)) return raw.toUpperCase()

  const date = createdAt ? new Date(createdAt) : new Date()
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  const yyyy = String(safeDate.getFullYear())
  const mm = String(safeDate.getMonth() + 1).padStart(2, "0")
  const dd = String(safeDate.getDate()).padStart(2, "0")

  const normalized = raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
  let seq = 0
  for (const ch of normalized || `${prefix}${yyyy}${mm}${dd}`) {
    seq = (seq * 31 + ch.charCodeAt(0)) % 10000
  }

  return `${prefix}-${yyyy}${mm}${dd}-${String(Math.abs(seq) % 10000).padStart(4, "0")}`
}

export function formatPOReference(value?: string | null, createdAt?: string | Date | null): string {
  return buildProjectReference("PO", value, createdAt)
}


export function formatHDReference(value?: string | null, createdAt?: string | Date | null, fallbackPrefix: "OD" | "SO" = "OD"): string {
  const raw = String(value ?? "").trim()
  if (/^(OD|SO)-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference(fallbackPrefix, raw, createdAt)
}

export function formatBookingReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^(MB|BK|FS)-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference("MB", raw, createdAt)
}

export function formatFixedScheduleReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^FS-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference("FS", raw, createdAt)
}

export function formatShipmentReference(value?: string | null, createdAt?: string | Date | null): string {
  return buildProjectReference("VD", value, createdAt)
}

export function formatTransferReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^DC-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  // DC = Điều Chuyển
  const date = createdAt ? new Date(createdAt) : new Date()
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date
  const yyyy = String(safeDate.getFullYear())
  const mm = String(safeDate.getMonth() + 1).padStart(2, "0")
  const dd = String(safeDate.getDate()).padStart(2, "0")
  const normalized = raw.replace(/[^a-zA-Z0-9]/g, "").toUpperCase()
  let seq = 0
  for (const ch of normalized || `DC${yyyy}${mm}${dd}`) {
    seq = (seq * 31 + ch.charCodeAt(0)) % 10000
  }
  return `DC-${yyyy}${mm}${dd}-${String(Math.abs(seq) % 10000).padStart(4, "0")}`
}

export function formatSalesOrderReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^SO-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference("SO", raw, createdAt)
}

export function formatPNKReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^PNK-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference("PNK", raw, createdAt)
}

export function formatPXKReference(value?: string | null, createdAt?: string | Date | null): string {
  const raw = String(value ?? "").trim()
  if (/^PXK-\d{8}-\d{4}$/i.test(raw)) return raw.toUpperCase()
  return buildProjectReference("PXK", raw, createdAt)
}
