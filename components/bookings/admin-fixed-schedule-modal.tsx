"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ImagePlus,
  Loader2,
  Search,
  UserCheck,
  UserX,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { bookingApi, courtApi, fixedScheduleApi, type ApiCourt, type ApiUser } from "@/lib/api"
import { displayBranchName } from "@/lib/brand"
import { cn, formatVND, getBusinessDate } from "@/lib/utils"

const WEEKDAY_ITEMS = [
  { value: 1, label: "Thứ 2", short: "T2" },
  { value: 2, label: "Thứ 3", short: "T3" },
  { value: 3, label: "Thứ 4", short: "T4" },
  { value: 4, label: "Thứ 5", short: "T5" },
  { value: 5, label: "Thứ 6", short: "T6" },
  { value: 6, label: "Thứ 7", short: "T7" },
  { value: 0, label: "Chủ nhật", short: "CN" },
]

function normalize24h(raw: string): string {
  const digits = raw.replace(/\D/g, "")
  if (!digits) return ""
  if (raw.includes(":")) {
    const [hR = "", mR = ""] = raw.split(":")
    const h = Math.min(23, Math.max(0, parseInt(hR || "0", 10) || 0))
    const m = Math.min(59, Math.max(0, parseInt(mR || "0", 10) || 0))
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
  }
  if (digits.length <= 2) {
    const h = Math.min(23, Math.max(0, parseInt(digits, 10) || 0))
    return `${String(h).padStart(2, "0")}:00`
  }
  const hPart = digits.length === 3 ? digits.slice(0, 1) : digits.slice(0, 2)
  const mPart = digits.length === 3 ? digits.slice(1, 3) : digits.slice(2, 4)
  const h = Math.min(23, Math.max(0, parseInt(hPart, 10) || 0))
  const m = Math.min(59, Math.max(0, parseInt(mPart, 10) || 0))
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
}

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d + days))
  return dt.toISOString().slice(0, 10)
}

type DaySlotConfig = {
  dayOfWeek: number
  timeStart: string
  timeEnd: string
}

type PreviewOccurrence = {
  date: string
  dayLabel: string
  timeStart: string
  timeEnd: string
  hasConflict?: boolean
  status?: "available" | "conflict"
  conflictReason?: string
  price?: number
}

export function AdminCreateFixedScheduleModal({
  open,
  onOpenChange,
  onCreated,
  branchFilterId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onCreated: () => Promise<void> | void
  branchFilterId?: number
}) {
  const [courts, setCourts] = useState<ApiCourt[]>([])
  const [loadingCourts, setLoadingCourts] = useState(false)
  const [selectedBranchId, setSelectedBranchId] = useState<string>("")
  const [courtId, setCourtId] = useState<string>("")

  // Timetable rules (empty on open!)
  const [daySlots, setDaySlots] = useState<DaySlotConfig[]>([])
  const [startDate, setStartDate] = useState(() => getBusinessDate())
  const [weeksCount, setWeeksCount] = useState<number>(4)
  const [adjustmentLimit, setAdjustmentLimit] = useState<number>(2)

  // Account vs Guest owner
  const [ownerMode, setOwnerMode] = useState<"account" | "guest">("account")
  const [accountQuery, setAccountQuery] = useState("")
  const [accountResults, setAccountResults] = useState<
    Array<Pick<ApiUser, "id" | "fullName" | "username" | "phone" | "email">>
  >([])
  const [searchingAccount, setSearchingAccount] = useState(false)
  const [selectedAccount, setSelectedAccount] = useState<
    Pick<ApiUser, "id" | "fullName" | "username" | "phone" | "email"> | null
  >(null)

  const [customerName, setCustomerName] = useState("")
  const [customerPhone, setCustomerPhone] = useState("")
  const [customerEmail, setCustomerEmail] = useState("")
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "bank_transfer" | "sepay" | "momo" | "vnpay">("sepay")
  const [markPaidNow, setMarkPaidNow] = useState(false)
  const [paymentNote, setPaymentNote] = useState("")
  const [billFile, setBillFile] = useState<File | null>(null)
  const [billPreview, setBillPreview] = useState<string | null>(null)
  const billInputRef = useRef<HTMLInputElement | null>(null)

  // Preview state
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewOccurrences, setPreviewOccurrences] = useState<PreviewOccurrence[]>([])
  const [previewTotal, setPreviewTotal] = useState<number>(0)
  const [previewError, setPreviewError] = useState("")
  const [skipKeys, setSkipKeys] = useState<Set<string>>(new Set())

  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    if (!billFile) {
      setBillPreview(null)
      return
    }
    const url = URL.createObjectURL(billFile)
    setBillPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [billFile])

  useEffect(() => {
    if (!open) return
    setLoadingCourts(true)
    courtApi
      .getAll()
      .then((list) => {
        const filtered = branchFilterId
          ? list.filter((c) => c.branchId === branchFilterId)
          : list
        setCourts(filtered)
        if (filtered.length > 0) {
          setSelectedBranchId((prev) => prev || String(filtered[0].branchId))
        }
      })
      .finally(() => setLoadingCourts(false))
  }, [open, branchFilterId])

  // Reset form when closed
  useEffect(() => {
    if (!open) {
      setDaySlots([])
      setStartDate(getBusinessDate())
      setWeeksCount(4)
      setAdjustmentLimit(2)
      setOwnerMode("account")
      setAccountQuery("")
      setAccountResults([])
      setSelectedAccount(null)
      setCustomerName("")
      setCustomerPhone("")
      setCustomerEmail("")
      setPaymentMethod("sepay")
      setMarkPaidNow(false)
      setPaymentNote("")
      setBillFile(null)
      setPreviewOccurrences([])
      setPreviewTotal(0)
      setPreviewError("")
      setSkipKeys(new Set())
    }
  }, [open])

  // Search accounts debounced
  useEffect(() => {
    if (!open || ownerMode !== "account") return
    const q = accountQuery.trim()
    if (q.length < 2) {
      setAccountResults([])
      return
    }
    const timer = setTimeout(async () => {
      setSearchingAccount(true)
      const list = await bookingApi.searchCustomers(q)
      setAccountResults(list)
      setSearchingAccount(false)
    }, 250)
    return () => clearTimeout(timer)
  }, [open, ownerMode, accountQuery])

  const branches = useMemo(() => {
    const map = new Map<number, { id: number; name: string; count: number }>()
    for (const c of courts) {
      if (!map.has(c.branchId)) {
        map.set(c.branchId, {
          id: c.branchId,
          name: displayBranchName(c.branch || "") || `Cơ sở #${c.branchId}`,
          count: 0,
        })
      }
      map.get(c.branchId)!.count += 1
    }
    return [...map.values()]
  }, [courts])

  const branchCourts = useMemo(
    () => (selectedBranchId ? courts.filter((c) => String(c.branchId) === selectedBranchId) : courts),
    [courts, selectedBranchId],
  )

  const endDate = useMemo(
    () => addDays(startDate, Math.max(1, weeksCount) * 7 - 1),
    [startDate, weeksCount],
  )

  const toggleDay = (dayOfWeek: number) => {
    setPreviewOccurrences([])
    setDaySlots((prev) => {
      const exists = prev.some((d) => d.dayOfWeek === dayOfWeek)
      if (exists) return prev.filter((d) => d.dayOfWeek !== dayOfWeek)
      return [...prev, { dayOfWeek, timeStart: "18:00", timeEnd: "20:00" }]
    })
  }

  const updateDayTime = (dayOfWeek: number, field: "timeStart" | "timeEnd", value: string) => {
    setPreviewOccurrences([])
    setDaySlots((prev) =>
      prev.map((d) => (d.dayOfWeek === dayOfWeek ? { ...d, [field]: value } : d)),
    )
  }

  const handlePreview = async () => {
    if (!courtId) {
      toast.error("Vui lòng chọn sân")
      return
    }
    if (daySlots.length === 0) {
      toast.error("Vui lòng chọn ít nhất 1 thứ trong tuần")
      return
    }
    for (const slot of daySlots) {
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.timeStart) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(slot.timeEnd)) {
        toast.error("Giờ học phải đúng định dạng 24h HH:mm (VD: 18:00)")
        return
      }
      if (slot.timeStart >= slot.timeEnd) {
        toast.error("Giờ kết thúc phải lớn hơn giờ bắt đầu")
        return
      }
    }

    setPreviewLoading(true)
    setPreviewError("")
    const res = await fixedScheduleApi.preview({
      courtId: Number(courtId),
      cycle: "weekly",
      bookingMode: "date_range",
      startDate,
      endDate,
      rules: daySlots.map((s) => ({
        dayOfWeek: s.dayOfWeek,
        timeStart: s.timeStart,
        timeEnd: s.timeEnd,
        repeat: true,
        repeatWeeks: weeksCount,
      })),
    } as any)
    setPreviewLoading(false)

    if (!res || (res as any)._error) {
      setPreviewError((res as any)?.message || "Không thể kiểm tra lịch trống trên sân")
      setPreviewOccurrences([])
      return
    }

    const occs: PreviewOccurrence[] = Array.isArray(res.occurrences) ? res.occurrences : []
    setPreviewOccurrences(occs)
    setPreviewTotal(Number(res.pricing?.estimatedTotal ?? res.totalAmount ?? 0))
    const autoSkip = new Set<string>()
    for (const o of occs) {
      if (o.hasConflict || o.status === "conflict") {
        autoSkip.add(`${o.date}:${o.timeStart}:${o.timeEnd}`)
      }
    }
    setSkipKeys(autoSkip)
  }

  const activeBillableOccurrences = useMemo(
    () =>
      previewOccurrences.filter(
        (o) => !o.hasConflict && o.status !== "conflict" && !skipKeys.has(`${o.date}:${o.timeStart}:${o.timeEnd}`),
      ),
    [previewOccurrences, skipKeys],
  )

  const handleCreate = async () => {
    if (!courtId) return toast.error("Vui lòng chọn sân")
    if (previewOccurrences.length === 0) {
      return toast.error("Vui lòng bấm 'Kiểm tra lịch trống trên sân' trước khi lưu")
    }
    if (activeBillableOccurrences.length === 0) {
      return toast.error("Cần ít nhất 1 buổi trống để tạo lịch cố định")
    }
    if (ownerMode === "account" && !selectedAccount) {
      return toast.error("Vui lòng chọn tài khoản đứng sân hoặc chuyển sang chế độ Không có tài khoản")
    }
    if (markPaidNow && !billFile) {
      return toast.error("Vui lòng tải ảnh bill thanh toán trước khi đánh dấu Đã thanh toán!")
    }
    const finalName = customerName.trim()
    const finalPhone = customerPhone.trim()
    if (!finalName) return toast.error("Vui lòng nhập tên khách hàng")
    if (!/^(0[3|5|7|8|9])+([0-9]{8})$/.test(finalPhone)) {
      return toast.error("Số điện thoại không hợp lệ (10 số bắt đầu bằng 03/05/07/08/09)")
    }

    setSubmitting(true)
    try {
      const decisions = previewOccurrences.map((o) => {
        const key = `${o.date}:${o.timeStart}:${o.timeEnd}`
        const isSkipped = Boolean(o.hasConflict || o.status === "conflict" || skipKeys.has(key))
        return {
          date: o.date,
          timeStart: o.timeStart,
          timeEnd: o.timeEnd,
          action: isSkipped ? "skip" : "keep",
        }
      })

      const created = await fixedScheduleApi.confirm({
        courtId: Number(courtId),
        cycle: "weekly",
        bookingMode: "date_range",
        startDate,
        endDate,
        rules: daySlots.map((s) => ({
          dayOfWeek: s.dayOfWeek,
          timeStart: s.timeStart,
          timeEnd: s.timeEnd,
          repeat: true,
          repeatWeeks: weeksCount,
        })),
        customerName: finalName,
        customerPhone: finalPhone,
        customerEmail: customerEmail.trim() || undefined,
        paymentMethod,
        adjustmentLimit,
        decisions,
        ...(ownerMode === "account" && selectedAccount
          ? { targetUserId: selectedAccount.id, isGuestOwner: false }
          : { isGuestOwner: true }),
        paymentNote: paymentNote.trim() || undefined,
      } as any)

      const newId = created?.fixedScheduleId || created?.id
      if (newId && billFile) {
        try {
          await fixedScheduleApi.uploadPaymentProof(newId, billFile)
        } catch (err: any) {
          toast.error(err?.message || "Đã tạo lịch cố định nhưng chưa tải được ảnh bill")
        }
      }
      if (newId && markPaidNow) {
        try {
          await fixedScheduleApi.updateInvoice(newId, {
            status: "paid",
            paymentMethod,
            paymentNote: paymentNote.trim() || undefined,
          })
        } catch (err: any) {
          toast.error(err?.message || "Đã tạo lịch cố định nhưng chưa cập nhật trạng thái đã thanh toán")
        }
      }

      toast.success("Đã tạo lịch cố định & đồng bộ trực tiếp vào thời khóa biểu của sân!")
      onOpenChange(false)
      await onCreated()
    } catch (err: any) {
      toast.error(err?.message || "Không thể tạo lịch cố định")
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] w-[96vw] max-w-4xl overflow-y-auto sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle className="font-serif text-xl flex items-center gap-2">
            <CalendarDays className="h-5 w-5 text-red-600" />
            Tạo lịch sân cố định mới
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-5 pt-2">
          {/* 1. Chọn cơ sở & sân */}
          <div className="rounded-2xl border bg-muted/20 p-4 space-y-3">
            <p className="text-sm font-bold text-zinc-900">1. Cơ sở &amp; Sân cố định</p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Cơ sở *</Label>
                <Select
                  value={selectedBranchId}
                  onValueChange={(v) => {
                    setSelectedBranchId(v)
                    setCourtId("")
                    setPreviewOccurrences([])
                  }}
                  disabled={loadingCourts}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Chọn cơ sở" />
                  </SelectTrigger>
                  <SelectContent>
                    {branches.map((b) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name} ({b.count} sân)
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold">Sân chơi *</Label>
                <Select
                  value={courtId}
                  onValueChange={(v) => {
                    setCourtId(v)
                    setPreviewOccurrences([])
                  }}
                  disabled={!selectedBranchId}
                >
                  <SelectTrigger className="bg-white">
                    <SelectValue placeholder="Chọn sân" />
                  </SelectTrigger>
                  <SelectContent>
                    {branchCourts.map((c) => (
                      <SelectItem key={c.id} value={String(c.id)}>
                        {c.name} · {formatVND(c.price)}/giờ
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {/* 2. Thời khóa biểu sân cố định */}
          <div className="rounded-2xl border bg-muted/20 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-bold text-zinc-900">2. Thời khóa biểu sân cố định (giờ 24h)</p>
                <p className="text-xs text-muted-foreground">
                  Lịch sau khi tạo sẽ tự động đổ trực tiếp vào thời khóa biểu của sân đã chọn.
                </p>
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {WEEKDAY_ITEMS.map((day) => {
                const slot = daySlots.find((d) => d.dayOfWeek === day.value)
                const active = Boolean(slot)
                return (
                  <div
                    key={day.value}
                    className={cn(
                      "rounded-xl border p-2.5 transition",
                      active ? "border-red-300 bg-red-50/70" : "border-border bg-white",
                    )}
                  >
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-zinc-900">
                      <input
                        type="checkbox"
                        checked={active}
                        onChange={() => toggleDay(day.value)}
                        className="h-4 w-4 accent-red-600"
                      />
                      <span>{day.label}</span>
                    </label>
                    {slot && (
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        <div>
                          <span className="text-[10px] text-zinc-500">Bắt đầu</span>
                          <Input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            placeholder="18:00"
                            value={slot.timeStart}
                            onChange={(e) => updateDayTime(day.value, "timeStart", e.target.value)}
                            onBlur={(e) => updateDayTime(day.value, "timeStart", normalize24h(e.target.value))}
                            className="h-8 bg-white px-2 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <span className="text-[10px] text-zinc-500">Kết thúc</span>
                          <Input
                            type="text"
                            inputMode="numeric"
                            maxLength={5}
                            placeholder="20:00"
                            value={slot.timeEnd}
                            onChange={(e) => updateDayTime(day.value, "timeEnd", e.target.value)}
                            onBlur={(e) => updateDayTime(day.value, "timeEnd", normalize24h(e.target.value))}
                            className="h-8 bg-white px-2 text-xs font-mono"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-3 pt-1">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Ngày bắt đầu *</Label>
                <Input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value)
                    setPreviewOccurrences([])
                  }}
                  className="bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Số tuần lặp *</Label>
                <Input
                  type="number"
                  min={1}
                  max={52}
                  value={weeksCount}
                  onChange={(e) => {
                    setWeeksCount(Math.max(1, Math.min(52, Number(e.target.value) || 1)))
                    setPreviewOccurrences([])
                  }}
                  className="bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Số lượt đổi lịch cho phép</Label>
                <Input
                  type="number"
                  min={0}
                  max={20}
                  value={adjustmentLimit}
                  onChange={(e) => setAdjustmentLimit(Math.max(0, Math.min(20, Number(e.target.value) || 0)))}
                  className="bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-muted-foreground">
                Khoảng áp dụng: <strong>{startDate}</strong> → <strong>{endDate}</strong>
              </span>
              <Button
                type="button"
                variant="outline"
                onClick={handlePreview}
                disabled={previewLoading || !courtId || daySlots.length === 0}
                className="border-red-300 bg-white text-red-700 hover:bg-red-50 font-semibold"
              >
                {previewLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                    Đang kiểm tra lịch sân...
                  </>
                ) : (
                  "Kiểm tra lịch trống trên sân"
                )}
              </Button>
            </div>

            {previewError && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-700">
                {previewError}
              </div>
            )}

            {previewOccurrences.length > 0 && (
              <div className="rounded-xl border bg-white p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-bold text-zinc-900">
                    Kết quả kiểm tra: {activeBillableOccurrences.length} / {previewOccurrences.length} buổi đặt được
                  </span>
                  <span className="font-extrabold text-red-700">
                    Tạm tính: {formatVND(previewTotal)}
                  </span>
                </div>
                <div className="max-h-40 overflow-y-auto grid gap-1.5 sm:grid-cols-2">
                  {previewOccurrences.map((occ) => {
                    const key = `${occ.date}:${occ.timeStart}:${occ.timeEnd}`
                    const isConflict = Boolean(occ.hasConflict || occ.status === "conflict")
                    return (
                      <div
                        key={key}
                        className={cn(
                          "flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs",
                          isConflict
                            ? "border-red-200 bg-red-50 text-red-700"
                            : "border-emerald-200 bg-emerald-50/70 text-emerald-900",
                        )}
                      >
                        <span className="font-medium">
                          {occ.dayLabel} {occ.date} · {occ.timeStart}-{occ.timeEnd}
                        </span>
                        {isConflict ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold">
                            <AlertTriangle className="h-3 w-3" /> Trùng (bỏ qua)
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700">
                            <CheckCircle2 className="h-3 w-3" /> Trống
                          </span>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 3. Tài khoản đứng sân & Thanh toán */}
          <div className="rounded-2xl border bg-muted/20 p-4 space-y-3">
            <p className="text-sm font-bold text-zinc-900">3. Tài khoản đứng sân &amp; Thanh toán</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setOwnerMode("account")
                  setMarkPaidNow(false)
                }}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-left transition",
                  ownerMode === "account"
                    ? "border-red-600 bg-red-50/80 ring-1 ring-red-600"
                    : "border-border bg-white hover:bg-muted/40",
                )}
              >
                <UserCheck className="h-4 w-4 text-red-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-zinc-900">Chọn tài khoản đứng sân</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Tài khoản được chọn sẽ nhìn thấy lịch cố định và thanh toán trực tiếp.
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setOwnerMode("guest")
                  setSelectedAccount(null)
                }}
                className={cn(
                  "flex items-start gap-2.5 rounded-xl border p-3 text-left transition",
                  ownerMode === "guest"
                    ? "border-red-600 bg-red-50/80 ring-1 ring-red-600"
                    : "border-border bg-white hover:bg-muted/40",
                )}
              >
                <UserX className="h-4 w-4 text-zinc-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-zinc-900">Không có tài khoản (Khách vãng lai)</p>
                  <p className="text-[11px] text-zinc-500 mt-0.5">
                    Admin chủ động cập nhật trạng thái thanh toán, hóa đơn và tải ảnh bill.
                  </p>
                </div>
              </button>
            </div>

            {ownerMode === "account" && (
              <div className="space-y-2 rounded-xl border bg-white p-3">
                <Label className="text-xs font-semibold">Tìm tài khoản khách hàng (tên, SĐT, username)</Label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Nhập tối thiểu 2 ký tự để tìm tài khoản..."
                    className="pl-9"
                  />
                </div>
                {searchingAccount && (
                  <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Đang tìm tài khoản...
                  </p>
                )}
                {selectedAccount && (
                  <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-emerald-950">
                        {selectedAccount.fullName} (@{selectedAccount.username})
                      </p>
                      <p className="text-emerald-800">
                        {selectedAccount.phone} {selectedAccount.email ? `· ${selectedAccount.email}` : ""}
                      </p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedAccount(null)}
                      className="h-7 px-2 text-zinc-500"
                    >
                      <X className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
                {!selectedAccount && accountResults.length > 0 && (
                  <div className="max-h-36 overflow-y-auto divide-y rounded-lg border">
                    {accountResults.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          setSelectedAccount(acc)
                          setCustomerName(acc.fullName || "")
                          setCustomerPhone(acc.phone || "")
                          setCustomerEmail(acc.email || "")
                          setAccountResults([])
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-muted/60"
                      >
                        <div>
                          <p className="font-semibold text-zinc-900">
                            {acc.fullName} <span className="font-mono text-zinc-500">@{acc.username}</span>
                          </p>
                          <p className="text-zinc-500">{acc.phone} · {acc.email}</p>
                        </div>
                        <span className="text-[11px] font-bold text-red-600">Chọn</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Tên khách hàng *</Label>
                <Input
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Nguyễn Văn A"
                  className="bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Số điện thoại *</Label>
                <Input
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="09xxxxxxxx"
                  className="bg-white"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email (tùy chọn)</Label>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="bg-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Phương thức thanh toán</Label>
                <Select value={paymentMethod} onValueChange={(v) => setPaymentMethod(v as any)}>
                  <SelectTrigger className="bg-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="sepay">SePay / VietQR</SelectItem>
                    <SelectItem value="cash">Tiền mặt</SelectItem>
                    <SelectItem value="bank_transfer">Chuyển khoản</SelectItem>
                    <SelectItem value="momo">MoMo</SelectItem>
                    <SelectItem value="vnpay">VNPay</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Ghi chú hóa đơn</Label>
                <Input
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  placeholder="VD: Thu tiền mặt tại quầy / Đã CK..."
                  className="bg-white"
                />
              </div>
            </div>

            {/* Bill image upload & mark paid option */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border bg-white p-3">
              <div className="flex items-center gap-3">
                <input
                  ref={billInputRef}
                  type="file"
                  hidden
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null
                    e.target.value = ""
                    if (f && f.size > 5 * 1024 * 1024) {
                      toast.error("Ảnh bill tối đa 5 MB")
                      return
                    }
                    setBillFile(f)
                  }}
                />
                {billPreview ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={billPreview}
                    alt="Xem trước ảnh bill"
                    className="size-16 rounded-lg border object-cover shrink-0"
                  />
                ) : (
                  <div className="size-16 rounded-lg border border-dashed flex items-center justify-center bg-muted/40 text-muted-foreground shrink-0">
                    <ImagePlus className="h-5 w-5" />
                  </div>
                )}
                <div className="space-y-1">
                  <p className="text-xs font-bold text-zinc-900">
                    Ảnh bill thanh toán{" "}
                    {markPaidNow ? (
                      <span className="text-red-600">(bắt buộc khi đánh dấu Đã thanh toán *)</span>
                    ) : (
                      <span className="font-normal text-zinc-500">(tải khi khách đã thanh toán)</span>
                    )}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => billInputRef.current?.click()}
                      className="h-7 text-xs"
                    >
                      {billFile ? "Đổi ảnh bill" : "Tải ảnh bill"}
                    </Button>
                    {billFile && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setBillFile(null)}
                        className="h-7 text-xs text-red-600"
                      >
                        Bỏ ảnh
                      </Button>
                    )}
                  </div>
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markPaidNow}
                  onChange={(e) => setMarkPaidNow(e.target.checked)}
                  className="h-4 w-4 accent-red-600"
                />
                <span>Đánh dấu Đã thanh toán ngay</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={submitting}>
              Hủy
            </Button>
            <Button
              type="button"
              onClick={handleCreate}
              disabled={submitting || activeBillableOccurrences.length === 0}
              className="bg-red-600 hover:bg-red-700 text-white font-bold"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 mr-1.5 animate-spin" />
                  Đang tạo lịch cố định...
                </>
              ) : (
                `Tạo lịch cố định (${activeBillableOccurrences.length} buổi)`
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
