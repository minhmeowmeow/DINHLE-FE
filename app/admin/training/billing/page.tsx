"use client"

import { useCallback, useEffect, useEffectEvent, useMemo, useRef, useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileSpreadsheet,
  Info,
  Lock,
  Minus,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  ImageIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeading } from "@/components/ui/page-heading"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import {
  BillingPreviewResponse,
  BillingRolloverStatus,
  formatCurrencyVND,
  formatTuitionPaidAt,
  formatWeekdays,
  TRAINING_CATEGORY_LABELS,
  trainingApi,
  trainingCategory,
  TrainingCategory,
} from "@/lib/training-api"

import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { getBusinessNowParts } from "@/lib/utils"
import styles from "./billing-table.module.css"

type BillingRow = BillingPreviewResponse["items"][number]
type BillingStatement = NonNullable<BillingRow["statement"]>
type BillingMonthState = { data?: BillingPreviewResponse; loadedAt?: number; pending?: boolean; error?: string }

const NOVEMBER_PERIOD = "2026-11"
const DECEMBER_PERIOD = "2026-12"
const BILLING_MONTH_KEY = "training-billing-selected-month"
const ROLLOVER_UNAVAILABLE = "Máy chủ chưa cập nhật chức năng chuyển tháng. Vui lòng thử lại sau khi máy chủ được cập nhật."

function BillingCell({ label, className, children }: { label: string; className: string; children: ReactNode }) {
  return (
    <td role="cell" className={className}>
      <span className={styles.label} aria-hidden="true">{label}</span>
      {children}
    </td>
  )
}

function getNextPeriod(period: string): string {
  const [y, m] = period.split("-").map(Number)
  if (!y || !m) return DECEMBER_PERIOD
  const nextY = m === 12 ? y + 1 : y
  const nextM = m === 12 ? 1 : m + 1
  return `${String(nextY).padStart(4, "0")}-${String(nextM).padStart(2, "0")}`
}

const SepayTuitionModal = dynamic(() =>
  import("@/components/training/sepay-tuition-modal").then((module) => module.SepayTuitionModal),
)

function BillingMonthPicker({ month, currentMonth, disabled, onSelect }: {
  month: string
  currentMonth: string
  disabled: boolean
  onSelect: (month: string) => void
}) {
  const [year, monthNumber] = month.split("-").map(Number)
  const [open, setOpen] = useState(false)
  const [pickerYear, setPickerYear] = useState(year)

  const selectPeriod = (period: string) => {
    setOpen(false)
    onSelect(period)
  }

  return (
    <Popover open={open} onOpenChange={(nextOpen) => {
      if (nextOpen) setPickerYear(year)
      setOpen(nextOpen)
    }}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" aria-label={`Tháng học phí, tháng ${monthNumber} năm ${year}`}
          className="w-full justify-center tabular-nums" disabled={disabled}>
          <CalendarDays aria-hidden="true" className="h-4 w-4 shrink-0" />
          Tháng {monthNumber} / {year}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" aria-label="Chọn tháng học phí" className="w-72 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <Button type="button" variant="ghost" size="icon" aria-label="Năm trước"
            disabled={pickerYear <= 1} onClick={() => setPickerYear((value) => value - 1)}>
            <ChevronLeft aria-hidden="true" />
          </Button>
          <span aria-live="polite" className="text-sm font-bold">Năm {pickerYear}</span>
          <Button type="button" variant="ghost" size="icon" aria-label="Năm sau"
            disabled={pickerYear >= 9999} onClick={() => setPickerYear((value) => value + 1)}>
            <ChevronRight aria-hidden="true" />
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {Array.from({ length: 12 }, (_, index) => {
            const number = index + 1
            const period = `${String(pickerYear).padStart(4, "0")}-${String(number).padStart(2, "0")}`
            const selected = period === month
            return (
              <Button key={period} type="button" variant={selected ? "default" : "ghost"}
                aria-pressed={selected} onClick={() => selectPeriod(period)}>
                Tháng {number}
              </Button>
            )
          })}
        </div>
        <div className="mt-2 flex justify-end border-t border-border pt-2">
          <Button type="button" variant="ghost" size="sm" onClick={() => selectPeriod(currentMonth)}>
            Tháng này
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

function TuitionPaymentDialog({ statement, transferContent, onClose, onSaved }: {
  statement: BillingStatement
  transferContent: string
  onClose: () => void
  onSaved: () => void
}) {
  const isRecorded = statement.status === "paid"
  const [method, setMethod] = useState<"cash" | "bank_transfer">(
    isRecorded && statement.paymentMethod !== "cash" ? "bank_transfer" : "cash",
  )
  const [paidAt, setPaidAt] = useState(() => {
    if (isRecorded) return ""
    const { dateToken, minutes } = getBusinessNowParts()
    return `${dateToken}T${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
  })
  const [content, setContent] = useState(transferContent)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isRecorded ? "Bổ sung thời gian thanh toán" : "Ghi nhận thanh toán học phí"}</DialogTitle>
          <DialogDescription>
            {statement.studentName} · {statement.periodMonth} · {formatCurrencyVND(statement.totalAmount)}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={async (event) => {
          event.preventDefault()
          if (saving) return
          setSaving(true)
          setError("")
          const details = {
            paidAt: `${paidAt}:00+07:00`,
            transferContent: method === "bank_transfer" ? content.trim() : undefined,
          }
          const response = isRecorded
            ? await trainingApi.recordTuitionPaymentDetails(statement.id, details)
            : await trainingApi.markStatementPaid(statement.id, { paymentMethod: method, ...details })
          if (response.success) onSaved()
          else {
            setError(response.message || "Không thể ghi nhận thanh toán.")
            setSaving(false)
          }
        }}>
          <label className="block space-y-1 text-sm font-medium">
            <span>Phương thức thanh toán</span>
            <select value={method} disabled={isRecorded} onChange={(event) => setMethod(event.target.value as typeof method)}
              className="w-full rounded-lg border border-border bg-white p-2">
              <option value="cash">Tiền mặt</option>
              <option value="bank_transfer">Chuyển khoản</option>
            </select>
          </label>
          <label className="block space-y-1 text-sm font-medium">
            <span>Thời gian thanh toán (giờ Việt Nam)</span>
            <input type="datetime-local" required value={paidAt} onChange={(event) => setPaidAt(event.target.value)}
              className="w-full rounded-lg border border-border bg-white p-2" />
          </label>
          {method === "bank_transfer" && (
            <label className="block space-y-1 text-sm font-medium">
              <span>Nội dung chuyển khoản</span>
              <input type="text" required maxLength={255} value={content} onChange={(event) => setContent(event.target.value)}
                className="w-full rounded-lg border border-border p-2" />
            </label>
          )}
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu…" : isRecorded ? "Lưu thời gian" : "Xác nhận đã thu"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function TuitionReceiptDialog({ statement, onClose, onSaved }: {
  statement: BillingStatement
  onClose: () => void
  onSaved: () => void
}) {
  const [image, setImage] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(statement.hasReceipt)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!statement.hasReceipt) return
    let active = true
    void trainingApi.getTuitionReceipt(statement.id).then((response) => {
      if (!active) return
      if (response.data) setImage(`data:${response.data.mimeType};base64,${response.data.image}`)
      else setError(response.message || "Không thể tải ảnh bill.")
      setLoading(false)
    })
    return () => { active = false }
  }, [statement.hasReceipt, statement.id])

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ảnh bill</DialogTitle>
          <DialogDescription>{statement.studentName} · {statement.periodMonth}</DialogDescription>
        </DialogHeader>
        {loading && <p className="text-sm text-zinc-500">Đang tải ảnh…</p>}
        {image && <img src={image} alt="Ảnh bill học phí" className="max-h-80 w-full rounded-lg object-contain" />}
        <form className="space-y-4" onSubmit={async (event) => {
          event.preventDefault()
          if (!file || saving) return
          if (file.size > 5 * 1024 * 1024) {
            setError("Ảnh bill tối đa 5 MB.")
            return
          }
          setSaving(true)
          setError("")
          const response = await trainingApi.saveTuitionReceipt(statement.id, file)
          if (response.success) onSaved()
          else {
            setError(response.message || "Không thể lưu ảnh bill.")
            setSaving(false)
          }
        }}>
          <label className="block space-y-1 text-sm font-medium">
            <span>{statement.hasReceipt ? "Thay ảnh bill" : "Chọn ảnh bill"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp" required
              onChange={(event) => { setFile(event.target.files?.[0] ?? null); setError("") }}
              className="block w-full rounded-lg border border-border p-2 text-sm" />
          </label>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end">
            <Button type="submit" disabled={!file || saving}>{saving ? "Đang lưu…" : "Lưu ảnh bill"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function AddExtraSessionsDialog({ row, month, onClose, onSaved }: {
  row: BillingRow
  month: string
  onClose: () => void
  onSaved: () => void
}) {
  const [mode, setMode] = useState<"add" | "subtract">("add")
  const [sessionCount, setSessionCount] = useState(1)
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const unitPrice = row.lockedPricePerSession
  const baseBillable = Math.max(0, row.scheduledSessions - row.reservedDeductedCount)
  const currentExtra = row.extraSessionsCount
  const currentBillableSessions = baseBillable + currentExtra
  const maxSubtract = Math.max(0, currentBillableSessions)
  const clampedCount = mode === "subtract" ? Math.min(sessionCount, Math.max(1, maxSubtract)) : sessionCount
  const deltaSessions = mode === "add" ? clampedCount : -clampedCount
  const nextBillableSessions = Math.max(0, currentBillableSessions + deltaSessions)
  const creditApplied = row.tuitionCreditApplied ?? 0
  const currentTotal = row.statement ? row.statement.totalAmount : row.estimatedTotal
  const nextTotal = Math.max(0, nextBillableSessions * unitPrice - creditApplied)
  const deltaAmount = nextTotal - currentTotal
  const canSubmit = !saving && clampedCount >= 1 && (mode === "add" || maxSubtract >= 1)

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) onClose() }}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Điều chỉnh số buổi học phí (+/-)</DialogTitle>
          <DialogDescription>
            {row.studentCode} · {row.fullName} · Kỳ {month}
          </DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={async (event) => {
            event.preventDefault()
            if (!canSubmit) return
            setSaving(true)
            setError("")
            const res = await trainingApi.addBillingExtraSessions({
              studentId: row.studentId,
              month,
              extraSessions: deltaSessions,
              note: note.trim() || undefined,
            })
            if (res.success) {
              onSaved()
            } else {
              setError(res.message || "Không thể điều chỉnh số buổi.")
              setSaving(false)
            }
          }}
        >
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-border bg-zinc-50 p-1">
            <button
              type="button"
              onClick={() => { setMode("add"); setError("") }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition ${
                mode === "add"
                  ? "bg-red-600 text-white shadow-xs"
                  : "text-zinc-600 hover:bg-white"
              }`}
            >
              <Plus className="h-4 w-4" />
              Cộng thêm buổi
            </button>
            <button
              type="button"
              onClick={() => { setMode("subtract"); setError("") }}
              disabled={maxSubtract === 0}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-bold transition disabled:opacity-40 ${
                mode === "subtract"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "text-zinc-600 hover:bg-white"
              }`}
            >
              <Minus className="h-4 w-4" />
              Trừ bớt buổi
            </button>
          </div>

          <div className="rounded-xl border border-border bg-zinc-50 p-3 text-sm space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Đơn giá gói hiện tại:</span>
              <strong className="text-red-700">{formatCurrencyVND(unitPrice)} / buổi</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Số buổi tính tiền hiện tại:</span>
              <strong>{currentBillableSessions} buổi</strong>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-zinc-600">Số buổi sau điều chỉnh:</span>
              <strong className={mode === "add" ? "text-emerald-700" : "text-amber-700"}>
                {nextBillableSessions} buổi ({deltaSessions > 0 ? `+${deltaSessions}` : deltaSessions})
              </strong>
            </div>
            <div className="flex items-center justify-between border-t border-border pt-1.5">
              <span className="text-zinc-600">Học phí hiện tại:</span>
              <span>{formatCurrencyVND(currentTotal)}</span>
            </div>
            <div className="flex items-center justify-between text-base">
              <span className="font-semibold text-zinc-900">Tổng học phí mới:</span>
              <strong className="text-red-600">
                {formatCurrencyVND(nextTotal)}
                <span className="ml-1 text-xs font-medium text-zinc-500">
                  ({deltaAmount >= 0 ? "+" : ""}{formatCurrencyVND(deltaAmount)})
                </span>
              </strong>
            </div>
          </div>

          {row.statement?.status === "paid" && mode === "add" && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              Bảng học phí kỳ {month} đang ở trạng thái <strong>Đã đóng</strong>. Khi cộng thêm buổi phát sinh, hệ thống sẽ cập nhật tổng tiền mới theo đơn giá hiện tại và mở lại trạng thái <strong>Chưa đóng</strong> để theo dõi khoản phát sinh.
            </p>
          )}

          <label className="block space-y-1 text-sm font-medium">
            <span>{mode === "add" ? "Số buổi cộng thêm *" : `Số buổi trừ bớt (tối đa ${maxSubtract}) *`}</span>
            <input
              type="number"
              min={1}
              max={mode === "subtract" ? Math.max(1, maxSubtract) : 31}
              required
              value={clampedCount}
              onChange={(e) => setSessionCount(Math.max(1, Math.min(31, Number(e.target.value) || 1)))}
              className="w-full rounded-lg border border-border bg-white p-2 font-semibold"
            />
          </label>

          <label className="block space-y-1 text-sm font-medium">
            <span>Ghi chú (tùy chọn)</span>
            <input
              type="text"
              maxLength={300}
              placeholder={mode === "add" ? "VD: Học thêm buổi tối T6 ngày 28/11..." : "VD: Trừ 1 buổi nghỉ có phép..."}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-border bg-white p-2"
            />
          </label>

          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving}>Hủy</Button>
            <Button
              type="submit"
              disabled={!canSubmit}
              className={mode === "add" ? "bg-red-600 hover:bg-red-700 text-white" : "bg-amber-600 hover:bg-amber-700 text-white"}
            >
              {saving
                ? "Đang lưu…"
                : mode === "add"
                  ? `Cộng +${clampedCount} buổi`
                  : `Trừ −${clampedCount} buổi`}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function AdminTrainingBillingPage() {
  const [month, setMonth] = useState(NOVEMBER_PERIOD)
  const today = useBusinessDate()
  const [year, monthNumber] = month.split("-")
  const monthLabel = `tháng ${Number(monthNumber)} ${year}`
  const nextPeriod = getNextPeriod(month)
  const [nextYear, nextMonthNumber] = nextPeriod.split("-")
  const [rolloverFromMonth, setRolloverFromMonth] = useState(NOVEMBER_PERIOD)
  const rolloverToMonth = getNextPeriod(rolloverFromMonth)
  const [rolloverFromYear, rolloverFromMonthNum] = rolloverFromMonth.split("-")
  const [rolloverToYear, rolloverToMonthNum] = rolloverToMonth.split("-")
  const [billingMonths, setBillingMonths] = useState<Record<string, BillingMonthState>>({})
  const { data, loadedAt, pending, error: loadError } = billingMonths[month] ?? {}
  const loading = !data && !loadError
  const [generating, setGenerating] = useState(false)
  const [applyReserved, setApplyReserved] = useState(true)
  const [rolloverOpen, setRolloverOpen] = useState(false)
  const [rolloverStatus, setRolloverStatus] = useState<BillingRolloverStatus | null>(null)
  const [rolloverChecking, setRolloverChecking] = useState(false)
  const [rolloverFinishing, setRolloverFinishing] = useState(false)
  const [rolloverError, setRolloverError] = useState("")
  const [rolloverNotice, setRolloverNotice] = useState("")
  const [sepayTarget, setSepayTarget] = useState<BillingStatement | null>(null)
  const [paymentTarget, setPaymentTarget] = useState<BillingRow | null>(null)
  const [receiptTarget, setReceiptTarget] = useState<BillingStatement | null>(null)
  const [extraTarget, setExtraTarget] = useState<BillingRow | null>(null)
  const [cancelTarget, setCancelTarget] = useState<BillingStatement | null>(null)
  const [cancelling, setCancelling] = useState(false)
  const cancelOpener = useRef<HTMLButtonElement | null>(null)
  const billingResults = useRef<HTMLDivElement>(null)
  const [actionError, setActionError] = useState("")
  const [copiedStudent, setCopiedStudent] = useState("")
  const [filterPaidStatus, setFilterPaidStatus] = useState<"all" | "paid" | "unpaid">("all")
  const [filterGroup, setFilterGroup] = useState<"all" | TrainingCategory>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const requests = useRef(new Map<string, AbortController>())
  const rolloverRequest = useRef<AbortController | null>(null)
  const mounted = useRef(false)

  const refreshRolloverStatus = useCallback(async (fromPeriod: string) => {
    rolloverRequest.current?.abort()
    const controller = new AbortController()
    rolloverRequest.current = controller
    setRolloverChecking(true)
    setRolloverStatus(null)
    setRolloverError("")

    const result = await trainingApi.getDecemberRolloverStatus(fromPeriod, controller.signal)
    if (controller.signal.aborted) return
    rolloverRequest.current = null
    setRolloverChecking(false)

    if (result.success && result.data) {
      setRolloverStatus(result.data)
    } else {
      setRolloverError(result.status === 404 ? ROLLOVER_UNAVAILABLE : result.message || `Không thể kiểm tra thanh toán tháng ${Number(fromPeriod.split("-")[1])}.`)
    }
  }, [])

  useEffect(() => {
    const savedMonth = localStorage.getItem(BILLING_MONTH_KEY)
    if (savedMonth && /^\d{4}-(0[1-9]|1[0-2])$/.test(savedMonth)) {
      setMonth(savedMonth)
    }
    return () => rolloverRequest.current?.abort()
  }, [])

  const showMonth = (nextMonth: string) => {
    rolloverRequest.current?.abort()
    rolloverRequest.current = null
    setRolloverChecking(false)
    setMonth(nextMonth)
    setActionError("")
    setRolloverNotice("")
    localStorage.setItem(BILLING_MONTH_KEY, nextMonth)
  }

  const filteredItems = useMemo(() => {
    if (!data) return []
    const q = searchQuery.trim().toLowerCase()
    return data.items.filter((row) => {
      if (filterPaidStatus === "paid" && row.statement?.status !== "paid") return false
      if (filterPaidStatus === "unpaid" && (!row.statement || row.statement.totalAmount <= 0 ||
        row.statement.status === "paid" || row.statement.status === "cancelled")) {
        return false
      }
      if (filterGroup !== "all" &&
        trainingCategory(row.trainingMode, row.audience, row.groupType, row.isGaChien) !== filterGroup) return false
      if (q) {
        const hit =
          row.fullName.toLowerCase().includes(q) || row.studentCode.toLowerCase().includes(q)
        if (!hit) return false
      }
      return true
    })
  }, [data, filterPaidStatus, filterGroup, searchQuery])

  const billingPager = useTrainingPagination(filteredItems, 15)

  const load = useCallback(async (targetMonth: string, force = false) => {
    if (!mounted.current) return
    const previous = requests.current.get(targetMonth)
    if (previous && !force) return
    previous?.abort()
    const controller = new AbortController()
    requests.current.set(targetMonth, controller)
    setBillingMonths((months) => ({
      ...months,
      [targetMonth]: { ...months[targetMonth], pending: true, error: undefined },
    }))

    const result = await trainingApi.previewBilling(targetMonth, controller.signal)
    if (controller.signal.aborted) return
    requests.current.delete(targetMonth)
    const loadedAt = Date.now()
    setBillingMonths((months) => ({
      ...months,
      [targetMonth]: result.success && result.data
        ? { data: result.data, loadedAt }
        : { ...months[targetMonth], pending: false, error: result.message || "Không tải được bảng học phí." },
    }))
  }, [])

  useEffect(() => {
    mounted.current = true
    const pendingRequests = requests.current
    return () => {
      mounted.current = false
      pendingRequests.forEach((request) => request.abort())
      pendingRequests.clear()
    }
  }, [])
  const loadSelectedMonth = useEffectEvent(() => {
    const selected = billingMonths[month]
    if (selected?.error || Date.now() - (selected?.loadedAt ?? 0) >= 15000) void load(month)
  })
  useEffect(() => {
    const timer = window.setTimeout(() => loadSelectedMonth(), 0)
    return () => window.clearTimeout(timer)
  }, [month])
  useEffect(() => {
    const adjacentMonth = month === "2026-11" ? "2026-10" : month === "2026-10" ? "2026-11" : null
    if (data && adjacentMonth && !billingMonths[adjacentMonth]) void load(adjacentMonth)
  }, [billingMonths, data, load, month])
  useLiveRefresh(() => {
    if (Date.now() - (loadedAt ?? 0) >= 15000) return load(month)
  }, month < today.slice(0, 7) ? 60000 : 20000,
    !loading && !generating && !rolloverOpen && !sepayTarget && !paymentTarget && !receiptTarget && !extraTarget)

  const openRolloverSetup = (sourcePeriod = month) => {
    setRolloverFromMonth(sourcePeriod)
    setRolloverOpen(true)
    void refreshRolloverStatus(sourcePeriod)
  }

  const generateBilling = async (targetMonth: string, deductReserved: boolean) => {
    if (generating) return
    setGenerating(true)
    setActionError("")
    try {
      const result = await trainingApi.generateStatements(targetMonth, undefined, deductReserved)
      if (!result.success) {
        setActionError(result.message || "Không thể chốt bảng học phí.")
      }
      await load(targetMonth, true)
    } finally {
      setGenerating(false)
    }
  }

  const selectMonth = (nextMonth: string) => {
    if (!nextMonth || nextMonth === month || generating || rolloverFinishing) return
    showMonth(nextMonth)
  }

  const viewOutstandingSourceMonth = () => {
    showMonth(rolloverFromMonth)
    setRolloverOpen(false)
    setFilterPaidStatus("unpaid")
    setFilterGroup("all")
    setSearchQuery("")
    billingPager.setPage(1)
    void load(rolloverFromMonth, true)
  }

  const finishMonthRollover = async () => {
    if (rolloverFinishing || rolloverChecking) return
    setRolloverFinishing(true)
    setRolloverError("")
    try {
      const result = await trainingApi.confirmDecemberRollover({
        fromMonth: rolloverFromMonth,
        toMonth: rolloverToMonth,
        applyReservedCredits: applyReserved,
      })
      if (result.success && result.data?.month) {
        const target = result.data.month
        const rolled = result.data.rolledOverCount ?? 0
        const carriedCount = result.data.carriedOverDebtCount ?? 0
        const carriedAmount = result.data.carriedOverDebtAmount ?? 0
        setRolloverOpen(false)
        showMonth(target)
        setFilterPaidStatus("all")
        setFilterGroup("all")
        setSearchQuery("")
        billingPager.setPage(1)
        setRolloverNotice(
          carriedCount > 0
            ? `Đã tự động chuyển ${rolled} học viên sang kỳ ${target} và cộng dồn nợ kỳ trước của ${carriedCount} học viên (${formatCurrencyVND(carriedAmount)}).`
            : `Đã tự động chuyển ${rolled} học viên từ kỳ ${rolloverFromMonth} sang kỳ ${target}.`,
        )
        void load(target, true)
      } else {
        setRolloverError(result.status === 404 ? ROLLOVER_UNAVAILABLE : result.message || `Không thể chốt và chuyển sang tháng ${Number(rolloverToMonthNum)}.`)
      }
    } finally {
      setRolloverFinishing(false)
    }
  }

  const handleCancelStatement = async (st: BillingStatement) => {
    setCancelling(true)
    try {
      const res = await trainingApi.cancelStatement(st.id)
      setActionError(res.success ? "" : res.message || "Không thể hủy bảng học phí.")
      if (res.success) cancelOpener.current = null
      void load(st.periodMonth, true)
    } finally {
      setCancelling(false)
      setCancelTarget(null)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeading
        title="Tính và chốt học phí"
        description={(
          <p>
            <strong>Lớp theo tháng:</strong> Đếm số ngày thực tế trong tháng của các thứ học viên đăng ký + buổi phát sinh tính theo <strong>đúng đơn giá gói của học viên</strong> (có thể cộng thêm trực tiếp kể cả tháng đã qua).{" "}
            <strong>Lớp riêng:</strong> Tính theo gói 5 · 10 · 15 · 20 buổi.
          </p>
        )}
      />

      <section aria-label="Kỳ học phí" className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:p-4">
          <div className="flex min-w-0 flex-wrap items-stretch gap-2">
            <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:flex sm:flex-wrap">
              <div className="min-w-0">
                <BillingMonthPicker
                  month={month}
                  currentMonth={today.slice(0, 7)}
                  disabled={generating || rolloverFinishing}
                  onSelect={selectMonth}
                />
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => openRolloverSetup(month)}
                disabled={generating}
                className="h-auto min-h-11 whitespace-normal py-2 text-left"
              >
                <FileSpreadsheet className="h-4 w-4 shrink-0" />
                Cấu hình chốt tháng {Number(monthNumber)}
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => openRolloverSetup(month)}
                disabled={generating || rolloverFinishing}
                className="h-auto min-h-11 whitespace-normal py-2 text-left"
              >
                Chuyển sang tháng {Number(nextMonthNumber)}{nextYear !== year ? `/${nextYear}` : ""}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Button>
            </div>
            <Button
              variant="outline"
              size="icon"
              aria-label="Làm mới bảng học phí"
              onClick={() => void load(month, true)}
              disabled={pending}
              className="self-start"
            >
              <RefreshCw className={`h-4 w-4 ${pending ? "animate-spin" : ""}`} />
            </Button>
          </div>
          {month >= today.slice(0, 7) && (
            <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
              <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-medium">
                <input
                  type="checkbox"
                  name="applyReserved"
                  checked={applyReserved}
                  onChange={(e) => setApplyReserved(e.target.checked)}
                  className="size-4 shrink-0 accent-primary"
                />
                Tự cấn trừ buổi bảo lưu
              </label>
              <Button
                onClick={() => void generateBilling(month, applyReserved)}
                disabled={generating}
                className="h-auto min-h-11 whitespace-normal py-2 text-left"
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                {generating ? "Đang chốt bảng…" : `Chốt bảng học phí ${month}`}
              </Button>
            </div>
          )}
      </section>

      {rolloverNotice && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          {rolloverNotice}
        </p>
      )}

      {month === DECEMBER_PERIOD && (
        <aside aria-labelledby="december-billing-notes" className="flex gap-3 rounded-xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-sky-700" aria-hidden />
          <div className="min-w-0 space-y-1.5">
            <h2 id="december-billing-notes" className="font-bold">Lưu ý khi sang tháng 12</h2>
            <ul className="list-disc space-y-1 pl-4">
              <li>Rà lịch học, danh sách học viên đang theo học và ngày bắt đầu các gói mới.</li>
              <li>Đối chiếu số buổi, buổi lẻ và bảo lưu trước khi bấm <strong>Chốt bảng học phí 2026-12</strong>.</li>
            <li>Tra cứu lịch sử thanh toán tại <strong>Tháng 11 / 2026</strong>.</li>
            </ul>
          </div>
        </aside>
      )}

      <Dialog open={rolloverOpen} onOpenChange={(open) => { if (!rolloverFinishing) setRolloverOpen(open) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cấu hình chốt tháng {Number(rolloverFromMonthNum)}/{rolloverFromYear}</DialogTitle>
            <DialogDescription>
              Chuyển toàn bộ học viên đang học sang tháng {Number(rolloverToMonthNum)}/{rolloverToYear} (không cần gia hạn tay).
            </DialogDescription>
          </DialogHeader>
          {rolloverChecking && (
            <p role="status" className="text-sm text-zinc-500">Đang kiểm tra thanh toán tháng {Number(rolloverFromMonthNum)}…</p>
          )}
          {rolloverStatus && (rolloverStatus.unpaidCount > 0 ? (
            <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
              <p role="status" className="font-bold">
                Còn {rolloverStatus.unpaidCount} học viên chưa thanh toán, tổng còn phải thu {formatCurrencyVND(rolloverStatus.unpaidAmount)}.
              </p>
              <p>
                Bạn vẫn có thể chuyển sang tháng {Number(rolloverToMonthNum)}/{rolloverToYear} ngay — toàn bộ học viên sẽ tự động sang tháng mới và{" "}
                <strong>các khoản chưa thu sẽ được cộng dồn (nợ kỳ trước)</strong> vào bảng học phí tháng mới.
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" onClick={viewOutstandingSourceMonth}>
                  Xem khoản chưa thanh toán
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => void refreshRolloverStatus(rolloverFromMonth)} disabled={rolloverFinishing}>
                  Kiểm tra lại
                </Button>
              </div>
            </div>
          ) : (
            <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">
              Học phí tháng {Number(rolloverFromMonthNum)} đã thanh toán đầy đủ. Có thể chốt và chuyển toàn bộ học viên sang tháng {Number(rolloverToMonthNum)}/{rolloverToYear}.
            </p>
          ))}
          {rolloverError && (
            <div className="flex flex-wrap items-center gap-2">
              <p role="alert" className="text-sm text-red-700">{rolloverError}</p>
              {!rolloverStatus && (
                <Button type="button" size="sm" variant="outline" onClick={() => void refreshRolloverStatus(rolloverFromMonth)}>
                  Kiểm tra lại
                </Button>
              )}
            </div>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setRolloverOpen(false)} disabled={rolloverFinishing}>
              Đóng
            </Button>
            <Button
              type="button"
              onClick={() => void finishMonthRollover()}
              disabled={generating || rolloverChecking || rolloverFinishing}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {rolloverFinishing
                ? "Đang chuyển học viên sang tháng mới…"
                : rolloverStatus && rolloverStatus.unpaidCount > 0
                  ? `Chuyển tháng ${Number(rolloverToMonthNum)} & cộng dồn nợ`
                  : `Chốt tháng ${Number(rolloverFromMonthNum)} và chuyển tháng ${Number(rolloverToMonthNum)}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* KPI Summary */}
      {data && (
        <div className="grid grid-cols-2 gap-2 tabular-nums sm:gap-4 xl:grid-cols-4">
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500">
              Học viên có học phí ({month})
            </p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1">
              {data.summary.totalStudents} học viên
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              {data.summary.totalScheduledSessions} buổi ({data.summary.totalAttendedSessions} đã điểm danh)
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500">
              Tổng học phí {monthLabel}
            </p>
            <p className="text-2xl font-extrabold text-red-600 mt-1">
              {formatCurrencyVND(data.summary.totalAmount)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">Đã đóng</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {formatCurrencyVND(data.summary.paidAmount)}
            </p>
            <p className="text-xs text-emerald-700/80 mt-0.5 font-medium">
              {data.summary.paidCount ??
                data.items.filter((r) => r.statement?.status === "paid").length}{" "}
              học viên
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">Chưa đóng</p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">
              {formatCurrencyVND(
                data.summary.unpaidAmount ??
                  Math.max(0, data.summary.totalAmount - data.summary.paidAmount),
              )}
            </p>
            <p className="text-xs text-amber-700/80 mt-0.5 font-medium">
              {data.summary.unpaidCount ??
                data.items.filter((r) => r.statement && r.statement.status !== "paid").length}{" "}
              học viên
            </p>
          </div>
        </div>
      )}

      {/* Filters */}
      <section aria-label="Bộ lọc học phí" className="grid min-w-0 gap-3 rounded-xl border border-border bg-card p-3 sm:grid-cols-2 sm:p-4 xl:grid-cols-[minmax(0,1fr)_auto_auto]">
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold sm:col-span-2 xl:col-span-1">
          Học viên
          <span className="relative">
            <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input type="search" name="studentSearch" autoComplete="off" placeholder="Tìm mã HV hoặc họ tên…" value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)} className="pl-9" />
          </span>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          Trạng thái học phí
          <select
          name="paymentStatus"
          value={filterPaidStatus}
          onChange={(e) => setFilterPaidStatus(e.target.value as "all" | "paid" | "unpaid")}
          className="h-11 min-w-0 rounded-md border border-input bg-card px-3 text-sm font-medium"
        >
          <option value="all">Tất cả (Đã đóng &amp; Chưa đóng)</option>
          <option value="paid">Đã đóng</option>
          <option value="unpaid">Chưa đóng</option>
          </select>
        </label>
        <label className="grid min-w-0 gap-1.5 text-sm font-semibold">
          Nhóm lớp
          <select
          name="trainingGroup"
          value={filterGroup}
          onChange={(e) => setFilterGroup(e.target.value as typeof filterGroup)}
          className="h-11 min-w-0 rounded-md border border-input bg-card px-3 text-sm font-medium"
        >
          <option value="all">Tất cả nhóm lớp</option>
          {Object.entries(TRAINING_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
          </select>
        </label>
      </section>

      {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
      {loadError && <p role="alert" className="text-sm text-red-700">{loadError}</p>}
      <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
        <div ref={billingResults} className="overflow-x-auto overscroll-x-contain" tabIndex={0} role="region" aria-label={`Bảng học phí ${monthLabel}`}>
          <table className={`${styles.table} w-full text-sm tabular-nums`} role="table">
            <thead role="rowgroup" className="border-b border-border bg-muted text-xs text-muted-foreground">
              <tr role="row">
                <th scope="col" className="px-4 py-3 text-left">Mã HV / Họ tên</th>
                <th scope="col" className="px-4 py-3 text-left">Hình thức và lịch đăng ký</th>
                <th scope="col" className="px-4 py-3 text-center">Số buổi lịch dương</th>
                <th scope="col" className="px-4 py-3 text-right">Đơn giá</th>
                <th scope="col" className="px-4 py-3 text-center">Điểm danh / Phát sinh</th>
                <th scope="col" className="px-4 py-3 text-right">Thành tiền</th>
                <th scope="col" className="px-4 py-3 text-center">Trạng thái</th>
                <th scope="col" className="px-4 py-3 text-left">Nội dung chuyển khoản</th>
                <th scope="col" className="px-4 py-3 text-left">Thời gian thanh toán</th>
                <th scope="col" className="px-4 py-3 text-center">Ảnh thanh toán</th>
                <th scope="col" className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody role="rowgroup" className="divide-y divide-border">
              {loading ? (
                <tr role="row" className={styles.feedback}>
                  <td role="cell" colSpan={11} className="p-6 text-center text-muted-foreground">
                    <span role="status">Đang tính học phí {monthLabel}…</span>
                  </td>
                </tr>
              ) : !data ? (
                <tr role="row" className={styles.feedback}>
                  <td role="cell" colSpan={11} className="p-6 text-center text-muted-foreground">Bảng học phí chưa được tải.</td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr role="row" className={styles.feedback}>
                  <td role="cell" colSpan={11} className="p-6 text-center text-muted-foreground">
                    {data.items.length ? "Không tìm thấy học viên phù hợp với bộ lọc." : `Chưa có học viên nào có học phí phát sinh trong ${monthLabel}.`}
                  </td>
                </tr>
              ) : (
                billingPager.paginatedItems.map((row) => {
                  const st = row.statement
                  return (
                    <tr key={row.studentId} role="row" className={`${styles.item} hover:bg-muted/50`}>
                      <td role="cell" className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-red-600">{row.studentCode}</p>
                        <p className="font-semibold text-zinc-900">{row.fullName}</p>
                      </td>
                      <BillingCell label="Lịch đăng ký" className="px-4 py-3 text-xs">
                        <p className={row.isGaChien ? "font-bold text-violet-900" : "font-bold text-zinc-800"}>{row.packageName}</p>
                        {row.trainingMode === "private" && row.effectiveStartDate && (
                          <p className="mt-0.5 text-zinc-500">Ngày bắt đầu gói {row.effectiveStartDate}</p>
                        )}
                        {row.scheduleBreakdown.map((b) => (
                          <p key={b.classId} className="text-zinc-500 mt-0.5">
                            {b.className}: <strong>{formatWeekdays(b.registeredWeekdays)}</strong>
                          </p>
                        ))}
                        {row.midMonthApplied && row.effectiveStartDate && (
                          <span className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                            Giữa tháng: tính từ {row.effectiveStartDate}
                          </span>
                        )}
                      </BillingCell>
                      <BillingCell label="Số buổi" className="px-4 py-3 text-center">
                        <span className="font-extrabold text-zinc-900">
                          {row.scheduledSessions} buổi
                        </span>
                        {row.reservedDeductedCount > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            −{row.reservedDeductedCount} buổi bảo lưu
                          </p>
                        )}
                        {(row.tuitionCreditApplied ?? 0) > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            −{formatCurrencyVND(row.tuitionCreditApplied ?? 0)} ghi có
                          </p>
                        )}
                      </BillingCell>
                      <BillingCell label="Đơn giá" className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <Lock className="h-3 w-3" />
                          {formatCurrencyVND(row.lockedPricePerSession)}
                        </span>
                      </BillingCell>
                      <BillingCell label="Điểm danh / Phát sinh" className="px-4 py-3 text-center text-xs">
                        <div>
                          Đi học: <strong>{row.attendedCount}</strong>
                          {row.makeupCount > 0 ? ` (${row.makeupCount} bù)` : ""} · Vắng:{" "}
                          <strong>{row.absentCount}</strong>
                        </div>
                        {row.extraSessionsCount > 0 && (
                          <div className="mt-0.5 text-amber-800 font-semibold">
                            +{row.extraSessionsCount} buổi lẻ (
                            {row.extraUnpaidCount > 0
                              ? `${row.extraUnpaidCount} chưa thu`
                              : "Đã thu cuối giờ"}
                            )
                          </div>
                        )}
                      </BillingCell>
                      <BillingCell label="Thành tiền" className="px-4 py-3 text-right font-extrabold text-red-600">
                        <div>{formatCurrencyVND(st ? st.totalAmount : row.estimatedTotal)}</div>
                        {(st?.carryoverAmount ?? 0) > 0 && (
                          <div className="mt-0.5 text-[11px] font-semibold text-amber-700">
                            + Nợ kỳ trước: {formatCurrencyVND(st?.carryoverAmount ?? 0)}
                          </div>
                        )}
                      </BillingCell>
                      <BillingCell label="Trạng thái" className="px-4 py-3 text-center">
                        {!st ? (
                          <span className="rounded-full bg-muted text-zinc-600 px-2.5 py-0.5 text-xs font-medium">
                            Dự tính
                          </span>
                        ) : st.status === "paid" ? (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-bold">
                            Đã đóng ({st.paymentMethod === "cash" ? "Tiền mặt" : "CK"})
                          </span>
                        ) : st.status === "cancelled" ? (
                          <span className="rounded-full bg-zinc-100 text-zinc-500 px-2.5 py-0.5 text-xs font-medium">
                            Đã hủy chốt
                          </span>
                        ) : (
                          <div>
                            <span className="rounded-full bg-red-100 text-red-800 px-2.5 py-0.5 text-xs font-bold">
                              Chưa đóng
                            </span>
                            {st.carriedOverToMonth && (
                              <p className="mt-1 inline-block rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                                Đã cộng dồn → {st.carriedOverToMonth}
                              </p>
                            )}
                            {st.invoice && (
                              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                {st.invoice.code}
                              </p>
                            )}
                          </div>
                        )}
                      </BillingCell>
                      <BillingCell label="Nội dung chuyển khoản" className="min-w-44 px-4 py-3 text-xs text-zinc-700">
                        <div className="flex items-start gap-1.5">
                          <span className="min-w-0 break-words">{st?.transferContent ?? row.transferContent}</span>
                          <button type="button" aria-label={`Sao chép nội dung chuyển khoản của ${row.fullName}`}
                            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-md text-muted-foreground hover:bg-muted md:size-8"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(st?.transferContent ?? row.transferContent)
                                setCopiedStudent(row.studentId)
                                setActionError("")
                              } catch {
                                setActionError("Không thể sao chép nội dung chuyển khoản.")
                              }
                            }}>
                            {copiedStudent === row.studentId ? <CheckCircle2 className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                          </button>
                        </div>
                      </BillingCell>
                      <BillingCell label="Thời gian thanh toán" className="whitespace-nowrap px-4 py-3 text-xs text-zinc-700">
                        {st?.status === "paid" && !st.paidAt ? (
                          <Button size="sm" variant="outline" onClick={() => setPaymentTarget(row)}>Bổ sung</Button>
                        ) : formatTuitionPaidAt(st?.paidAt ?? null)}
                      </BillingCell>
                      <BillingCell label="Ảnh thanh toán" className="px-4 py-3 text-center">
                        {st ? (
                          <Button variant="outline" onClick={() => setReceiptTarget(st)}>
                            <ImageIcon className="h-3.5 w-3.5" />
                            {st.hasReceipt ? "Xem ảnh" : "Thêm ảnh"}
                          </Button>
                        ) : <span className="text-zinc-400">—</span>}
                      </BillingCell>
                      <BillingCell label="Thao tác" className="px-4 py-3 text-right align-middle">
                        {st && st.status === "issued" ? (
                          <div className="flex min-w-0 flex-col gap-2 md:ml-auto md:w-[196px]">
                            <div className={st.invoice ? "grid grid-cols-2 gap-1.5" : "flex"}>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-11 w-full justify-center px-2 text-xs md:h-8"
                                onClick={() => setExtraTarget(row)}
                                title="Cộng hoặc trừ buổi học theo đơn giá gói hiện tại của học viên"
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                                ± Buổi
                              </Button>
                              {st.invoice && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-11 w-full justify-center px-2 text-xs md:h-8"
                                  onClick={() => setSepayTarget(st)}
                                  title="Mở mã QR SePay"
                                >
                                  <QrCode className="h-3.5 w-3.5 shrink-0 text-red-600" />
                                  QR SePay
                                </Button>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5">
                              <Button
                                className="h-11 flex-1 justify-center text-xs md:h-8"
                                onClick={() => setPaymentTarget(row)}
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                Đã thu
                              </Button>
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={(event) => {
                                  cancelOpener.current = event.currentTarget
                                  setCancelTarget(st)
                                }}
                                className="size-11 shrink-0 p-0 text-zinc-500 hover:border-red-200 hover:text-primary md:size-8"
                                title="Hủy bảng chốt"
                                aria-label="Hủy bảng chốt"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex md:ml-auto md:w-[196px] md:justify-end">
                            <Button
                              size="sm"
                              variant="outline"
                              className="h-11 px-3 text-xs md:h-8"
                              onClick={() => setExtraTarget(row)}
                              title="Cộng hoặc trừ buổi học theo đơn giá gói hiện tại của học viên"
                            >
                              <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                              ± Buổi
                            </Button>
                          </div>
                        )}
                      </BillingCell>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
        <TrainingPagination
          page={billingPager.page}
          totalPages={billingPager.totalPages}
          totalItems={billingPager.totalItems}
          pageSize={billingPager.pageSize}
          onPageChange={billingPager.setPage}
          onPageSizeChange={billingPager.setPageSize}
          itemLabel="học viên"
        />
      </div>

      <AlertDialog open={cancelTarget !== null} onOpenChange={(open) => { if (!open && !cancelling) setCancelTarget(null) }}>
        <AlertDialogContent onCloseAutoFocus={(event) => {
          event.preventDefault()
          const opener = cancelOpener.current
          if (opener?.isConnected) opener.focus()
          else billingResults.current?.focus()
        }}>
          <AlertDialogHeader>
            <AlertDialogTitle>Hủy bảng chốt học phí?</AlertDialogTitle>
            <AlertDialogDescription>
              Bảng học phí kỳ {cancelTarget?.periodMonth} của {cancelTarget?.studentName} sẽ chuyển sang trạng thái đã hủy.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={cancelling}>Giữ bảng học phí</AlertDialogCancel>
            <Button type="button" variant="destructive" disabled={cancelling} onClick={() => { if (cancelTarget) void handleCancelStatement(cancelTarget) }}>
              {cancelling ? "Đang hủy…" : "Hủy bảng chốt"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {extraTarget && (
        <AddExtraSessionsDialog
          row={extraTarget}
          month={month}
          onClose={() => setExtraTarget(null)}
          onSaved={() => {
            setExtraTarget(null)
            void load(month, true)
          }}
        />
      )}
      {paymentTarget?.statement && (
        <TuitionPaymentDialog statement={paymentTarget.statement}
          transferContent={paymentTarget.statement.transferContent ?? paymentTarget.transferContent}
          onClose={() => setPaymentTarget(null)}
          onSaved={() => { void load(paymentTarget.statement?.periodMonth ?? month, true); setPaymentTarget(null) }}
        />
      )}
      {receiptTarget && (
        <TuitionReceiptDialog statement={receiptTarget}
          onClose={() => setReceiptTarget(null)}
          onSaved={() => { void load(receiptTarget.periodMonth, true); setReceiptTarget(null) }}
        />
      )}
      {sepayTarget && sepayTarget.invoice && (
        <SepayTuitionModal
          open={true}
          invoiceId={sepayTarget.invoice.id}
          invoiceCode={sepayTarget.invoice.code}
          studentName={`${sepayTarget.studentName} (${sepayTarget.studentCode})`}
          periodMonth={sepayTarget.periodMonth}
          amount={sepayTarget.totalAmount}
          onClose={() => setSepayTarget(null)}
          onPaid={() => {
            setSepayTarget(null)
            void load(sepayTarget.periodMonth, true)
          }}
        />
      )}
    </div>
  )
}
