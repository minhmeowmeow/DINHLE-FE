"use client"

// ═══════════════════════════════════════════════════════════════════════════
// Sequential Notification Sound & Toast Engine
// Phát âm thanh riêng cho từng thông báo và có âm đệm + khoảng nghỉ rõ ràng
// giữa các thông báo liên tiếp (không chồng chéo âm thanh).
// ═══════════════════════════════════════════════════════════════════════════

export type NotificationSoundType = "attendance" | "upcoming" | "due"

export interface QueuedNotificationAlert {
  id: string
  title: string
  message: string
  soundType: NotificationSoundType
  severity?: "info" | "warning" | "critical"
  timeLabel?: string
  href?: string
}

export interface ActiveToastState {
  item: QueuedNotificationAlert
  queueIndex: number
  queueTotal: number
}

const SOUND_ENABLED_KEY = "bh_notification_sound_enabled"
const INTER_NOTIFICATION_GAP_MS = 1650

let sharedAudioCtx: AudioContext | null = null
let audioUnlocked = false

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null
  const Ctx = window.AudioContext || (window as any).webkitAudioContext
  if (!Ctx) return null
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx()
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {})
  }
  return sharedAudioCtx
}

if (typeof window !== "undefined") {
  const unlock = () => {
    if (audioUnlocked) return
    const ctx = getAudioContext()
    if (ctx && ctx.state === "running") {
      audioUnlocked = true
    }
  }
  window.addEventListener("pointerdown", unlock, { passive: true })
  window.addEventListener("keydown", unlock, { passive: true })
}

export function isNotificationSoundEnabled(): boolean {
  if (typeof window === "undefined") return true
  const raw = localStorage.getItem(SOUND_ENABLED_KEY)
  return raw === null ? true : raw === "true"
}

export function setNotificationSoundEnabled(enabled: boolean) {
  if (typeof window === "undefined") return
  localStorage.setItem(SOUND_ENABLED_KEY, enabled ? "true" : "false")
}

function scheduleNote(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak = 0.18,
  type: OscillatorType = "sine",
) {
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  const start = ctx.currentTime + startOffsetSec
  const end = start + durationSec

  osc.type = type
  osc.frequency.setValueAtTime(freq, start)

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, end)

  osc.connect(gain)
  gain.connect(ctx.destination)

  osc.start(start)
  osc.stop(end + 0.01)
}

/**
 * Âm đệm chuyển tiếp ngắn giữa 2 thông báo liên tiếp
 */
export function playTransitionBridgeTone() {
  if (!isNotificationSoundEnabled()) return
  const ctx = getAudioContext()
  if (!ctx) return
  scheduleNote(ctx, 587.33, 0, 0.1, 0.1, "triangle") // D5 nhẹ nhàng
}

/**
 * Âm báo chính tùy theo loại thông báo:
 * - attendance: Chuông 2 nốt trong trẻo (C5 -> G5) báo điểm danh học viên
 * - upcoming: Chuông 3 nốt đi lên (E5 -> G#5 -> B5) báo HLV sắp đến giờ dạy
 * - due: Chuông đôi khẩn trương (A5 - A5 -> D6) báo HLV đã đến giờ vào lớp
 */
export function playNotificationChime(type: NotificationSoundType) {
  if (!isNotificationSoundEnabled()) return
  const ctx = getAudioContext()
  if (!ctx) return

  if (type === "attendance") {
    scheduleNote(ctx, 523.25, 0.0, 0.2, 0.18, "sine") // C5
    scheduleNote(ctx, 783.99, 0.16, 0.32, 0.2, "sine") // G5
    return
  }

  if (type === "upcoming") {
    scheduleNote(ctx, 659.25, 0.0, 0.16, 0.18, "triangle") // E5
    scheduleNote(ctx, 830.61, 0.15, 0.16, 0.18, "triangle") // G#5
    scheduleNote(ctx, 987.77, 0.3, 0.32, 0.22, "sine") // B5
    return
  }

  // "due" — đến giờ lên lớp
  scheduleNote(ctx, 880.0, 0.0, 0.15, 0.22, "triangle") // A5
  scheduleNote(ctx, 880.0, 0.2, 0.15, 0.22, "triangle") // A5
  scheduleNote(ctx, 1174.66, 0.4, 0.38, 0.24, "sine") // D6
}

// ─── Global Sequential Queue ────────────────────────────────────────────────

type ToastListener = (state: ActiveToastState | null) => void

const listeners = new Set<ToastListener>()
const pendingQueue: QueuedNotificationAlert[] = []
let isProcessingQueue = false
let currentBatchTotal = 0
let currentBatchIndex = 0

export function subscribeNotificationToast(fn: ToastListener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

function emitToast(state: ActiveToastState | null) {
  listeners.forEach((fn) => fn(state))
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function processQueue() {
  if (isProcessingQueue) return
  isProcessingQueue = true

  while (pendingQueue.length > 0) {
    const next = pendingQueue.shift()!
    currentBatchIndex += 1

    // Nếu là thông báo thứ 2 trở đi trong chuỗi -> phát âm chuyển tiếp giữa các thông báo trước
    if (currentBatchIndex > 1) {
      playTransitionBridgeTone()
      await sleep(240)
    }

    playNotificationChime(next.soundType)
    emitToast({
      item: next,
      queueIndex: currentBatchIndex,
      queueTotal: Math.max(currentBatchTotal, currentBatchIndex),
    })

    await sleep(INTER_NOTIFICATION_GAP_MS)
  }

  // Giữ thông báo cuối thêm 2 giây trên màn hình rồi ẩn
  await sleep(2000)
  if (pendingQueue.length === 0) {
    currentBatchTotal = 0
    currentBatchIndex = 0
    emitToast(null)
  }
  isProcessingQueue = false
}

export function enqueueNotificationSequence(items: QueuedNotificationAlert[], maxBurst = 5) {
  if (!items.length) return
  const sliced = items.slice(0, maxBurst)
  if (items.length > maxBurst) {
    sliced.push({
      id: `summary-${Date.now()}`,
      title: `+${items.length - maxBurst} thông báo khác`,
      message: "Mở biểu tượng chuông thông báo để xem đầy đủ chi tiết.",
      soundType: "attendance",
      severity: "info",
    })
  }

  currentBatchTotal += sliced.length
  pendingQueue.push(...sliced)
  void processQueue()
}

export function getAnnouncedIds(userId: string): Set<string> {
  if (typeof window === "undefined") return new Set()
  try {
    const raw = sessionStorage.getItem(`bh_announced_${userId}`)
    if (!raw) return new Set()
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? new Set(arr) : new Set()
  } catch {
    return new Set()
  }
}

export function markIdsAnnounced(userId: string, ids: string[]) {
  if (typeof window === "undefined" || !ids.length) return
  const existing = getAnnouncedIds(userId)
  ids.forEach((id) => existing.add(id))
  const capped = Array.from(existing).slice(-200)
  sessionStorage.setItem(`bh_announced_${userId}`, JSON.stringify(capped))
}

export function triggerDemoNotificationSequence(role?: string) {
  const demoItems: QueuedNotificationAlert[] =
    role === "student"
      ? [
          {
            id: `demo-1-${Date.now()}`,
            title: "🏸 Sắp đến giờ học cầu lông",
            message: "Còn 15 phút nữa vào lớp Lớp Nhí T3 - T5 (17:30 – 19:00) cùng HLV Nguyễn Minh Tuấn.",
            soundType: "upcoming",
            severity: "info",
          },
          {
            id: `demo-2-${Date.now()}`,
            title: "✅ Điểm danh: Có mặt",
            message: "HLV vừa điểm danh bạn Có mặt buổi tập hôm nay · Tính phí theo giá khóa 120.000đ.",
            soundType: "attendance",
            severity: "info",
          },
        ]
      : [
          {
            id: `demo-1-${Date.now()}`,
            title: "⏳ HLV sắp đến giờ dạy",
            message: "Còn 15 phút nữa HLV Nguyễn Minh Tuấn bắt đầu Lớp Nhí T3 - T5 (17:30 – 19:00).",
            soundType: "upcoming",
            severity: "warning",
          },
          {
            id: `demo-2-${Date.now()}`,
            title: "🔔 Đã đến giờ HLV lên lớp!",
            message: "Đã đến 17:30 — HLV Nguyễn Minh Tuấn vào lớp Lớp Nhí T3 - T5 và mở sổ điểm danh.",
            soundType: "due",
            severity: "critical",
          },
          {
            id: `demo-3-${Date.now()}`,
            title: "📋 Điểm danh HV: HV-2026-0001 - Bé Lê Gia Bảo",
            message: "Lớp Nhí T3 - T5: Có mặt · Tính phí theo đơn giá khóa 120.000đ.",
            soundType: "attendance",
            severity: "info",
          },
        ]

  enqueueNotificationSequence(demoItems)
}
