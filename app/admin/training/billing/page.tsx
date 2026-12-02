"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import {
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ImageIcon,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { SepayTuitionModal } from "@/components/training/sepay-tuition-modal"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import {
  BillingPreviewResponse,
  formatCurrencyVND,
  formatTuitionPaidAt,
  formatWeekdays,
  TRAINING_CATEGORY_LABELS,
  trainingApi,
  trainingCategory,
  TrainingCategory,
  TuitionStatementItem,
} from "@/lib/training-api"

import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"
import { getBusinessNowParts } from "@/lib/utils"

type BillingRow = BillingPreviewResponse["items"][number]

function TuitionPaymentDialog({ statement, transferContent, onClose, onSaved }: {
  statement: TuitionStatementItem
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
  statement: TuitionStatementItem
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

const billingMonthCache = new Map<string, BillingPreviewResponse>()

export default function AdminTrainingBillingPage() {
  const [chosenMonth, setMonth] = useState<string>("2026-11")
  const today = useBusinessDate()
  const month = chosenMonth || today.slice(0, 7)
  const [year, monthNumber] = month.split("-")
  const monthLabel = `tháng ${Number(monthNumber)} ${year}`
  const [data, setData] = useState<BillingPreviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [applyReserved, setApplyReserved] = useState(true)
  const [sepayTarget, setSepayTarget] = useState<TuitionStatementItem | null>(null)
  const [paymentTarget, setPaymentTarget] = useState<BillingRow | null>(null)
  const [receiptTarget, setReceiptTarget] = useState<TuitionStatementItem | null>(null)
  const [actionError, setActionError] = useState("")
  const [copiedStudent, setCopiedStudent] = useState("")
  const [filterPaidStatus, setFilterPaidStatus] = useState<"all" | "paid" | "unpaid">("all")
  const [filterGroup, setFilterGroup] = useState<"all" | TrainingCategory>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const requestSeq = useRef(0)

  const filteredItems = useMemo(() => {
    if (!data) return []
    const q = searchQuery.trim().toLowerCase()
    return data.items.filter((row) => {
      if (filterPaidStatus === "paid" && row.statement?.status !== "paid") return false
      if (filterPaidStatus === "unpaid" && (!row.statement || row.statement.status === "paid")) {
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

  const load = async (background = false) => {
    const requestId = ++requestSeq.current
    const cached = billingMonthCache.get(month)
    if (cached && !background) {
      setData(cached)
      setLoading(false)
    } else if (!background) {
      setLoading(true)
    }
    const res = await trainingApi.previewBilling(month)
    if (requestId !== requestSeq.current) return
    if (res) {
      billingMonthCache.set(month, res)
      setData(res)
    } else if (!background && !cached) {
      setData(res)
    }
    setLoading(false)

    // Prefetch ngầm tháng còn lại (T10 <-> T11) để bấm chuyển tháng hiển thị tức thì 0ms
    const adjacentMonth = month === "2026-11" ? "2026-10" : month === "2026-10" ? "2026-11" : null
    if (adjacentMonth && !billingMonthCache.has(adjacentMonth)) {
      void trainingApi.previewBilling(adjacentMonth).then((adj) => {
        if (adj) billingMonthCache.set(adjacentMonth, adj)
      })
    }
  }

  useEffect(() => {
    load()
  }, [month])
  useLiveRefresh(() => load(true), 20000, !loading && !generating && !sepayTarget && !paymentTarget && !receiptTarget)

  const handleGenerateAll = async () => {
    setGenerating(true)
    await trainingApi.generateStatements(month, undefined, applyReserved)
    setGenerating(false)
    load()
  }

  const handleCancelStatement = async (st: TuitionStatementItem) => {
    const res = await trainingApi.cancelStatement(st.id)
    setActionError(res.success ? "" : res.message || "Không thể hủy bảng học phí.")
    load()
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Tính &amp; Chốt Học phí theo Lịch dương</h1>
          <p className="text-sm text-zinc-500 mt-1">
            <strong>Lớp theo tháng:</strong> Đếm số ngày thực tế trong tháng của các thứ học viên đăng ký (VD 8 buổi = 1tr2; tháng 5 tuần 9 buổi tính 9 buổi; vào giữa tháng tính từ ngày đi học đầu tiên đến hết tháng) + buổi lẻ phát sinh <strong>150k/buổi</strong> chưa thu.{" "}
            <strong>Lớp riêng:</strong> Tính theo gói 5 · 10 · 15 · 20 buổi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-white p-1">
            <button
              type="button"
              onClick={() => setMonth("2026-10")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                month === "2026-10"
                  ? "bg-red-600 text-white"
                  : "text-zinc-600 hover:bg-muted"
              }`}
            >
              Tháng 10 / 2026
            </button>
            <button
              type="button"
              onClick={() => setMonth("2026-11")}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                month === "2026-11"
                  ? "bg-red-600 text-white"
                  : "text-zinc-600 hover:bg-muted"
              }`}
            >
              Tháng 11 / 2026
            </button>
          </div>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-border px-3 py-2 text-sm bg-white font-semibold"
          />
          <Button variant="outline" onClick={() => load()}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          {month >= today.slice(0, 7) && (
            <>
              <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={applyReserved}
                  onChange={(e) => setApplyReserved(e.target.checked)}
                  className="accent-red-600"
                />
                Tự cấn trừ buổi bảo lưu
              </label>
              <Button
                onClick={handleGenerateAll}
                disabled={generating}
                className="bg-red-600 hover:bg-red-700 text-white"
              >
                <FileSpreadsheet className="h-4 w-4 mr-2" />
                {generating ? "Đang chốt bảng..." : `Chốt bảng học phí ${month}`}
              </Button>
            </>
          )}
        </div>
      </div>

      {/* KPI Summary */}
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
      <div className="rounded-2xl border border-border bg-white p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm mã HV hoặc họ tên..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full rounded-xl border border-border pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Lọc trạng thái đóng học phí"
          value={filterPaidStatus}
          onChange={(e) => setFilterPaidStatus(e.target.value as "all" | "paid" | "unpaid")}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
        >
          <option value="all">Tất cả (Đã đóng &amp; Chưa đóng)</option>
          <option value="paid">Đã đóng</option>
          <option value="unpaid">Chưa đóng</option>
        </select>
        <select
          aria-label="Lọc nhóm lớp"
          value={filterGroup}
          onChange={(e) => setFilterGroup(e.target.value as typeof filterGroup)}
          className="rounded-xl border border-border bg-white px-3 py-2 text-sm font-medium"
        >
          <option value="all">Tất cả nhóm lớp</option>
          {Object.entries(TRAINING_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
      </div>

      {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}
      <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-muted text-zinc-600 text-xs uppercase border-b border-border">
              <tr>
                <th className="px-4 py-3 text-left">Mã HV / Họ tên</th>
                <th className="px-4 py-3 text-left">Hình thức &amp; Lịch đăng ký</th>
                <th className="px-4 py-3 text-center">Số buổi lịch dương</th>
                <th className="px-4 py-3 text-right">Đơn giá</th>
                <th className="px-4 py-3 text-center">Điểm danh / Phát sinh</th>
                <th className="px-4 py-3 text-right">Thành tiền</th>
                <th className="px-4 py-3 text-center">Trạng thái</th>
                <th className="px-4 py-3 text-left">Nội dung chuyển khoản</th>
                <th className="px-4 py-3 text-left">Thời gian thanh toán</th>
                <th className="px-4 py-3 text-center">Ảnh bill</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-zinc-400">
                    Đang tính học phí {monthLabel}…
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-zinc-400">
                    Chưa có học viên nào có học phí phát sinh trong {monthLabel}.
                  </td>
                </tr>
              ) : (
                billingPager.paginatedItems.map((row) => {
                  const st = row.statement
                  return (
                    <tr key={row.studentId} className="hover:bg-muted/70">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-red-600">{row.studentCode}</p>
                        <p className="font-semibold text-zinc-900">{row.fullName}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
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
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="font-extrabold text-zinc-900">
                          {row.scheduledSessions} buổi
                        </span>
                        {row.reservedDeductedCount > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700">
                            −{row.reservedDeductedCount} buổi bảo lưu
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="inline-flex items-center gap-1 font-semibold text-red-700">
                          <Lock className="h-3 w-3" />
                          {formatCurrencyVND(row.lockedPricePerSession)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-center text-xs">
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
                      </td>
                      <td className="px-4 py-3 text-right font-extrabold text-red-600">
                        {formatCurrencyVND(st ? st.totalAmount : row.estimatedTotal)}
                      </td>
                      <td className="px-4 py-3 text-center">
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
                            {st.invoice && (
                              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                {st.invoice.code}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="min-w-44 px-4 py-3 text-xs text-zinc-700">
                        <div className="flex items-start gap-1.5">
                          <span className="min-w-0 break-words">{st?.transferContent ?? row.transferContent}</span>
                          <button type="button" aria-label={`Sao chép nội dung chuyển khoản của ${row.fullName}`}
                            className="shrink-0 rounded p-1 text-zinc-500 hover:bg-muted"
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
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-700">
                        {st?.status === "paid" && !st.paidAt ? (
                          <Button size="sm" variant="outline" onClick={() => setPaymentTarget(row)}>Bổ sung</Button>
                        ) : formatTuitionPaidAt(st?.paidAt ?? null)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        {st ? (
                          <Button size="sm" variant="outline" onClick={() => setReceiptTarget(st)}>
                            <ImageIcon className="h-3.5 w-3.5" />
                            {st.hasReceipt ? "Xem ảnh" : "Thêm ảnh"}
                          </Button>
                        ) : <span className="text-zinc-400">—</span>}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {st && st.status === "issued" && (
                          <div className="inline-flex items-center gap-1.5">
                            {st.invoice && (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setSepayTarget(st)}
                                title="Mở mã QR SePay"
                              >
                                <QrCode className="h-3.5 w-3.5 mr-1 text-red-600" />
                                QR SePay
                              </Button>
                            )}
                            <Button
                              size="sm"
                              className="bg-red-600 hover:bg-red-700 text-white"
                              onClick={() => setPaymentTarget(row)}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5 mr-1" />
                              Đã thu
                            </Button>
                            <button
                              onClick={() => handleCancelStatement(st)}
                              className="p-1.5 text-zinc-400 hover:text-red-600"
                              title="Hủy bảng chốt"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </td>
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

      {paymentTarget?.statement && (
        <TuitionPaymentDialog statement={paymentTarget.statement}
          transferContent={paymentTarget.statement.transferContent ?? paymentTarget.transferContent}
          onClose={() => setPaymentTarget(null)}
          onSaved={() => { setPaymentTarget(null); load() }}
        />
      )}
      {receiptTarget && (
        <TuitionReceiptDialog statement={receiptTarget}
          onClose={() => setReceiptTarget(null)}
          onSaved={() => { setReceiptTarget(null); load() }}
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
            load()
          }}
        />
      )}
    </div>
  )
}
