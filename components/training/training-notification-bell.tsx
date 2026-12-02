"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  Play,
  Volume2,
  VolumeX,
  X,
  XCircle,
} from "lucide-react"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { useAuth } from "@/lib/auth-context"
import {
  ActiveToastState,
  enqueueNotificationSequence,
  getAnnouncedIds,
  isNotificationSoundEnabled,
  markIdsAnnounced,
  playNotificationChime,
  setNotificationSoundEnabled,
  subscribeNotificationToast,
  triggerDemoNotificationSequence,
} from "@/lib/notification-sound"
import { trainingApi, TrainingNotificationItem } from "@/lib/training-api"
import { cn } from "@/lib/utils"
import { followNotification, formatNotificationDateTime } from "@/lib/notifications"

const DISMISSED_TRAINING_NOTIFS_KEY = "bh_dismissed_training_notifs"
const notificationFilters = [
  { key: "all", label: "Tất cả" },
  { key: "class_schedule", label: "Đổi lịch" },
  { key: "coach_upcoming", label: "Sắp đến giờ" },
  { key: "coach_due", label: "Đến giờ dạy" },
  { key: "student_attendance", label: "Điểm danh" },
] as const

/**
 * Hiển thị banner nổi tuần tự đồng bộ với âm thanh phát giữa các thông báo
 */
export function NotificationToastOverlay() {
  const router = useRouter()
  const [activeToast, setActiveToast] = useState<ActiveToastState | null>(null)

  useEffect(() => {
    return subscribeNotificationToast((state) => setActiveToast(state))
  }, [])

  if (!activeToast) return null
  const { item, queueIndex, queueTotal } = activeToast

  return (
    <div className="fixed bottom-5 right-5 z-[100] max-w-sm w-[calc(100vw-2.5rem)] animate-in slide-in-from-bottom-4 fade-in duration-200">
      <div
        onClick={() => {
          if (item.href) followNotification(item.href, router.push)
          setActiveToast(null)
        }}
        className={cn(
          "rounded-2xl border-2 bg-white p-4 shadow-2xl cursor-pointer transition-transform hover:scale-[1.01]",
          item.severity === "critical"
            ? "border-red-500"
            : item.severity === "warning"
              ? "border-red-500"
              : "border-red-500",
        )}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2">
            <Volume2
              className={cn(
                "h-4 w-4 animate-pulse shrink-0",
                item.severity === "critical"
                  ? "text-red-600"
                  : item.severity === "warning"
                    ? "text-red-600"
                    : "text-red-600",
              )}
            />
            <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
              Thông báo {queueTotal > 1 ? `${queueIndex}/${queueTotal}` : "mới"}
            </span>
          </div>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setActiveToast(null)
            }}
            className="text-zinc-400 hover:text-zinc-600"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-sm font-bold text-zinc-900 mt-1">{item.title}</p>
        <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{item.message}</p>
        <p className="mt-2 text-xs text-zinc-500">{item.timeLabel || formatNotificationDateTime(new Date())}</p>
      </div>
    </div>
  )
}

export function TrainingNotificationBell({ darkTrigger = false }: { darkTrigger?: boolean }) {
  const { user } = useAuth()
  const router = useRouter()
  const [items, setItems] = useState<TrainingNotificationItem[]>([])
  const [dismissed, setDismissed] = useState<string[]>([])
  const [filter, setFilter] = useState<(typeof notificationFilters)[number]["key"]>("all")
  const [soundOn, setSoundOn] = useState(true)
  const [open, setOpen] = useState(false)

  const openNotification = (href: string) => {
    setOpen(false)
    followNotification(href, router.push)
  }

  useEffect(() => {
    setSoundOn(isNotificationSoundEnabled())
    try {
      const raw = localStorage.getItem(DISMISSED_TRAINING_NOTIFS_KEY)
      if (raw) {
        const parsed = JSON.parse(raw)
        if (Array.isArray(parsed)) setDismissed(parsed)
      }
    } catch {
      setDismissed([])
    }
  }, [])

  const dismissedSet = useMemo(() => new Set(dismissed), [dismissed])

  const load = useCallback(async () => {
    if (!user) return
    const list = await trainingApi.getNotifications()
    const visible = list.filter((x) => x.severity === "critical" || !dismissedSet.has(x.id))
    setItems(visible)

    // Phát âm thanh tuần tự cho các thông báo mới chưa phát trong phiên
    const announced = getAnnouncedIds(user.id)
    const fresh = visible.filter((x) => !announced.has(x.id))
    if (fresh.length > 0) {
      markIdsAnnounced(
        user.id,
        fresh.map((x) => x.id),
      )
      enqueueNotificationSequence(
        fresh.map((x) => ({
          id: x.id,
          title: x.title,
          message: x.message,
          soundType: x.soundType,
          severity: x.severity,
          timeLabel: x.timeLabel,
          href: x.href,
        })),
      )
    }
  }, [user, dismissedSet])

  useEffect(() => {
    load()
    const timer = window.setInterval(load, 20000)
    const onRefresh = () => load()
    window.addEventListener("bh-notifications-refresh", onRefresh)
    return () => {
      window.clearInterval(timer)
      window.removeEventListener("bh-notifications-refresh", onRefresh)
    }
  }, [load])

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setNotificationSoundEnabled(next)
    if (next) playNotificationChime("attendance")
  }

  const dismissOne = (id: string) => {
    const next = Array.from(new Set([...dismissed, id]))
    setDismissed(next)
    localStorage.setItem(DISMISSED_TRAINING_NOTIFS_KEY, JSON.stringify(next.slice(-300)))
    setItems((prev) => prev.filter((x) => x.id !== id || x.severity === "critical"))
  }

  const filtered = useMemo(
    () => (filter === "all" ? items : items.filter((x) => x.kind === filter)),
    [items, filter],
  )

  return (
    <>
      <NotificationToastOverlay />
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            className={cn(
              "relative grid size-11 shrink-0 place-items-center rounded-xl transition-colors",
              darkTrigger
                ? "text-white/85 hover:text-white hover:bg-white/10"
                : "text-zinc-600 hover:bg-muted",
            )}
            aria-label="Thông báo điểm danh & lịch dạy"
          >
            <Bell className="h-5 w-5" />
            {items.length > 0 && (
              <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-primary text-[10px] font-bold text-white">
                {items.length > 9 ? "9+" : items.length}
              </span>
            )}
          </button>
        </PopoverTrigger>

        <PopoverContent
          align="end"
          className="w-[410px] max-w-[calc(100vw-1.5rem)] p-0 rounded-2xl shadow-2xl border border-border bg-white overflow-hidden"
        >
          <div className="p-3.5 border-b border-border bg-muted flex items-center justify-between gap-2">
            <div>
              <h4 className="text-sm font-bold text-zinc-900">Thông báo Điểm danh &amp; Lịch học</h4>
              <p className="text-[11px] text-zinc-500">
                Có âm báo riêng và khoảng cách âm thanh giữa các thông báo
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={toggleSound}
                title={soundOn ? "Đang bật âm thanh thông báo" : "Đang tắt âm thanh"}
                className={cn(
                  "rounded-lg p-1.5 text-xs font-semibold border transition-colors",
                  soundOn
                    ? "bg-red-50 text-red-700 border-red-200"
                    : "bg-muted text-zinc-500 border-border",
                )}
              >
                {soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => triggerDemoNotificationSequence(user?.role)}
                title="Phát thử chuỗi thông báo có âm thanh"
                className="inline-flex items-center gap-1 rounded-lg bg-red-600 hover:bg-red-700 text-white px-2.5 py-1.5 text-[11px] font-bold"
              >
                <Play className="h-3 w-3" />
                Nghe thử
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 p-2.5 border-b border-border">
            {notificationFilters.filter((item) => item.key !== "class_schedule" || user?.role === "coach").map((t) => (
              <button
                key={t.key}
                onClick={() => setFilter(t.key)}
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-semibold transition-colors",
                  filter === t.key
                    ? "bg-brand-surface text-white"
                    : "bg-muted text-zinc-600 hover:bg-zinc-200",
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="max-h-[360px] overflow-y-auto divide-y divide-border">
            {filtered.length === 0 ? (
              <div className="p-8 text-center">
                <CheckCircle2 className="h-8 w-8 text-red-500 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-700">Chưa có thông báo mới</p>
                <p className="text-xs text-zinc-400 mt-1">
                  Hệ thống tự động báo âm thanh trước giờ dạy 30 phút / 10 phút, khi đến giờ vào lớp và ngay khi lưu điểm danh.
                </p>
              </div>
            ) : (
              filtered.map((item) => (
                <div
                  key={item.id}
                  role="link"
                  tabIndex={0}
                  onClick={() => openNotification(item.href)}
                  onKeyDown={(event) => {
                    if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) {
                      event.preventDefault()
                      openNotification(item.href)
                    }
                  }}
                  className={cn(
                    "p-3.5 border-l-4 cursor-pointer hover:bg-muted transition-colors",
                    item.severity === "critical"
                      ? "border-l-red-500 bg-red-50/30"
                      : item.severity === "warning"
                        ? "border-l-red-500 bg-red-50/30"
                        : "border-l-red-500",
                  )}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 shrink-0">
                      {item.severity === "critical" ? (
                        <XCircle className="h-4 w-4 text-red-600" />
                      ) : item.severity === "warning" ? (
                        <AlertTriangle className="h-4 w-4 text-red-600" />
                      ) : (
                        <Bell className="h-4 w-4 text-red-600" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-bold text-zinc-900">{item.title}</p>
                      <p className="text-xs text-zinc-600 mt-1 leading-relaxed">{item.message}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <span className="text-[10px] font-mono text-zinc-400 flex items-center gap-1">
                          <Clock className="h-3 w-3" /> {item.timeLabel}
                        </span>
                        {item.severity !== "critical" && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              dismissOne(item.id)
                            }}
                            className="text-[10px] font-semibold text-zinc-500 hover:text-zinc-900 px-2 py-0.5 rounded border border-border bg-white"
                          >
                            Đã xem
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </PopoverContent>
      </Popover>
    </>
  )
}
