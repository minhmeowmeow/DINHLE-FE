"use client"

import { useEffect, useRef, useState } from "react"
import {
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  QrCode,
  RefreshCw,
  RotateCcw,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { SepayTuitionModal } from "@/components/training/sepay-tuition-modal"
import {
  BillingPreviewResponse,
  formatCurrencyVND,
  formatWeekdays,
  trainingApi,
  TuitionStatementItem,
} from "@/lib/training-api"

import { useBusinessDate, useLiveRefresh } from "@/hooks/use-live-refresh"

export default function AdminTrainingBillingPage() {
  const [chosenMonth, setMonth] = useState<string | null>(null)
  const today = useBusinessDate()
  const month = chosenMonth || today.slice(0, 7)
  const [data, setData] = useState<BillingPreviewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [generating, setGenerating] = useState(false)
  const [applyReserved, setApplyReserved] = useState(true)
  const [sepayTarget, setSepayTarget] = useState<TuitionStatementItem | null>(null)
  const requestSeq = useRef(0)

  const load = async (background = false) => {
    const requestId = ++requestSeq.current
    if (!background) setLoading(true)
    const res = await trainingApi.previewBilling(month)
    if (requestId !== requestSeq.current) return
    if (res || !background) setData(res)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [month])
  useLiveRefresh(() => load(true), 20000, !loading && !generating && !sepayTarget)

  const handleGenerateAll = async () => {
    setGenerating(true)
    await trainingApi.generateStatements(month, undefined, applyReserved)
    setGenerating(false)
    load()
  }

  const handleMarkPaid = async (st: TuitionStatementItem) => {
    await trainingApi.markStatementPaid(st.id, "cash")
    load()
  }

  const handleCancelStatement = async (st: TuitionStatementItem) => {
    await trainingApi.cancelStatement(st.id)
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
          <label className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-3 py-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={applyReserved}
              onChange={(e) => setApplyReserved(e.target.checked)}
              className="accent-red-600"
            />
            Tự cấn trừ buổi bảo lưu
          </label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="rounded-xl border border-border px-3 py-2 text-sm bg-white font-semibold"
          />
          <Button variant="outline" onClick={() => load()}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
          <Button
            onClick={handleGenerateAll}
            disabled={generating}
            className="bg-red-600 hover:bg-red-700 text-white"
          >
            <FileSpreadsheet className="h-4 w-4 mr-2" />
            {generating ? "Đang chốt bảng..." : `Chốt bảng học phí ${month}`}
          </Button>
        </div>
      </div>

      {/* KPI Summary */}
      {data && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">
              Tổng buổi tính phí lịch dương
            </p>
            <p className="text-2xl font-extrabold text-zinc-900 mt-1">
              {data.summary.totalScheduledSessions} buổi
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Đi học thực tế: {data.summary.totalAttendedSessions} ({data.summary.totalMakeupSessions} bù)
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">
              Buổi lẻ phát sinh (150k)
            </p>
            <p className="text-2xl font-extrabold text-amber-700 mt-1">
              {data.summary.totalExtraSessions} buổi
            </p>
            <p className="text-xs text-zinc-400 mt-0.5">
              Đã thu cuối giờ: {formatCurrencyVND(data.summary.totalExtraPaidAtCourt)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">
              Tổng học phí kỳ {month}
            </p>
            <p className="text-2xl font-extrabold text-red-600 mt-1">
              {formatCurrencyVND(data.summary.totalAmount)}
            </p>
          </div>
          <div className="rounded-2xl border border-border bg-white p-4">
            <p className="text-xs font-semibold text-zinc-500 uppercase">Đã thu thành công</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">
              {formatCurrencyVND(data.summary.paidAmount)}
            </p>
          </div>
        </div>
      )}

      {/* Table */}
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
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    Đang tính toán lịch dương cho kỳ {month}...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-zinc-400">
                    Chưa có dữ liệu học viên trong kỳ {month}.
                  </td>
                </tr>
              ) : (
                data.items.map((row) => {
                  const st = row.statement
                  return (
                    <tr key={row.studentId} className="hover:bg-muted/70">
                      <td className="px-4 py-3">
                        <p className="font-mono text-xs font-bold text-red-600">{row.studentCode}</p>
                        <p className="font-semibold text-zinc-900">{row.fullName}</p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <p className="font-bold text-zinc-800">{row.packageName}</p>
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
                            Đã thu ({st.paymentMethod || "paid"})
                          </span>
                        ) : st.status === "cancelled" ? (
                          <span className="rounded-full bg-zinc-100 text-zinc-500 px-2.5 py-0.5 text-xs font-medium">
                            Đã hủy chốt
                          </span>
                        ) : (
                          <div>
                            <span className="rounded-full bg-red-100 text-red-800 px-2.5 py-0.5 text-xs font-bold">
                              Chờ thanh toán
                            </span>
                            {st.invoice && (
                              <p className="text-[11px] font-mono text-zinc-400 mt-0.5">
                                {st.invoice.code}
                              </p>
                            )}
                          </div>
                        )}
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
                              onClick={() => handleMarkPaid(st)}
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
      </div>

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
