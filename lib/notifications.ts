import { BUSINESS_TIME_ZONE } from "@/lib/utils"

const date = new Intl.DateTimeFormat("vi-VN", {
  timeZone: BUSINESS_TIME_ZONE, day: "2-digit", month: "2-digit", year: "numeric",
})
const clock = new Intl.DateTimeFormat("vi-VN", {
  timeZone: BUSINESS_TIME_ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23",
})

export function formatNotificationDate(value: Date) {
  return Number.isNaN(value.getTime()) ? "" : date.format(value)
}

export function formatNotificationDateTime(value: Date) {
  const label = formatNotificationDate(value)
  return label ? `${label} · ${clock.format(value)}` : ""
}

export const NOTIFICATION_TARGET_EVENT = "bh-notification-target"

export function followNotification(href: string, push: (href: string) => void) {
  const current = new URL(window.location.href)
  const target = new URL(href, current)
  if (target.origin !== current.origin) return
  if (target.pathname === current.pathname && target.search) {
    // Reopen records even when the notification points to the current page.
    target.searchParams.set("notice", String(Date.now()))
  }
  push(target.pathname + target.search + target.hash)
  if (target.hash.startsWith("#notification-")) {
    window.dispatchEvent(new CustomEvent(NOTIFICATION_TARGET_EVENT, { detail: target.hash }))
  }
}
