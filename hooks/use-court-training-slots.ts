"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { bookingApi, type CourtTrainingSlots } from "@/lib/api"
import { useLiveRefresh } from "./use-live-refresh"

const emptySlots: CourtTrainingSlots = {}

export function useCourtTrainingSlots(branchId: string, date: string) {
  const key = `${branchId}/${date}`
  const request = useRef({ version: 0, key: "", startedAt: 0 })
  const [result, setResult] = useState<{ key: string; slots: CourtTrainingSlots | null }>()

  const refresh = useCallback(async (force = false) => {
    if (!branchId) return
    const active = request.current
    const now = Date.now()
    if (!force && active.key === key && now - active.startedAt < 15_000) return
    active.key = key
    active.startedAt = now
    const version = ++active.version
    const slots = await bookingApi.getTrainingSlots(branchId, date)
    if (version === request.current.version) setResult({ key, slots })
  }, [branchId, date, key])

  useEffect(() => {
    const sequence = request.current
    void refresh(true)
    return () => { sequence.version++ }
  }, [refresh])
  useLiveRefresh(refresh, 60_000, Boolean(branchId))

  const current = result?.key === key ? result : undefined
  return { slots: current?.slots ?? emptySlots, ready: Boolean(current?.slots), failed: current?.slots === null }
}
