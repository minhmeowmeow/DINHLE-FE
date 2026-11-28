"use client"

import { useEffect, useEffectEvent, useState } from "react"
import { getBusinessDate } from "@/lib/utils"

export function useLiveRefresh(refresh: () => void | Promise<void>, intervalMs: number, enabled = true) {
  const refreshCurrent = useEffectEvent(refresh)

  useEffect(() => {
    if (!enabled) return
    let running = false
    const update = async () => {
      if (document.hidden || running) return
      running = true
      try {
        await refreshCurrent()
      } finally {
        running = false
      }
    }
    const onTick = () => { void update().catch(() => {}) }
    const timer = window.setInterval(onTick, intervalMs)
    window.addEventListener("focus", onTick)
    document.addEventListener("visibilitychange", onTick)

    return () => {
      window.clearInterval(timer)
      window.removeEventListener("focus", onTick)
      document.removeEventListener("visibilitychange", onTick)
    }
  }, [enabled, intervalMs])
}

export function useCurrentTime(intervalMs = 1000) {
  const [now, setNow] = useState(Date.now)
  useLiveRefresh(() => setNow(Date.now()), intervalMs)
  return now
}

export function useBusinessDate() {
  const [today, setToday] = useState(getBusinessDate)
  useLiveRefresh(() => setToday(getBusinessDate()), 1000)
  return today
}
