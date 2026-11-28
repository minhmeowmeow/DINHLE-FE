"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { bookingApi, type CourtTrainingSlots } from "@/lib/api"
import { useLiveRefresh } from "./use-live-refresh"

const emptySlots: CourtTrainingSlots = {}

export function useCourtTrainingSlots(branchId: string, date: string) {
  const key = `${branchId}/${date}`
  const request = useRef({ version: 0 })
  const [result, setResult] = useState<{ key: string; slots: CourtTrainingSlots | null }>()

  const refresh = useCallback(async () => {
    if (!branchId) return
    const version = ++request.current.version
    const slots = await bookingApi.getTrainingSlots(branchId, date)
    if (version === request.current.version) setResult({ key, slots })
  }, [branchId, date, key])

  useEffect(() => {
    const sequence = request.current
    void refresh()
    return () => { sequence.version++ }
  }, [refresh])
  useLiveRefresh(refresh, 15000, Boolean(branchId))

  const current = result?.key === key ? result : undefined
  return { slots: current?.slots ?? emptySlots, ready: Boolean(current?.slots), failed: current?.slots === null }
}
