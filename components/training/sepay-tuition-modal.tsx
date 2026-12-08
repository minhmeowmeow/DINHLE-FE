"use client"

import { useEffect, useState } from "react"
import { Check, CheckCircle2, Copy, FlaskConical, Loader2, QrCode, X, AlertCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { paymentApi } from "@/lib/api"
import { enqueueNotificationSequence } from "@/lib/notification-sound"
import { formatCurrencyVND } from "@/lib/training-api"

interface SepayTuitionModalProps {
  open: boolean
  invoiceId: string
  invoiceCode: string
  studentName: string
  periodMonth: string
  amount: number
  title?: string
  subtitle?: string
  successMessage?: string
  onClose: () => void
  onPaid: () => void
}

export function SepayTuitionModal({
  open,
  invoiceId,
  invoiceCode,
  studentName,
  periodMonth,
  amount,
  title,
  subtitle,
  successMessage,
  onClose,
  onPaid,
}: SepayTuitionModalProps) {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)
  const [paid, setPaid] = useState(false)
  const [simulating, setSimulating] = useState(false)
  const [qrData, setQrData] = useState<{
    paymentId: string
    sepayEnv?: string
    qrImageUrl: string
    bankCode: string
    accountNumber: string
    transferContent: string
    amount: number
  } | null>(null)

  useEffect(() => {
    if (!open || !invoiceId) return
    let active = true
    setLoading(true)
    setError("")
    setPaid(false)
    setQrData(null)

    paymentApi.create(invoiceId, "sepay").then((res) => {
      if (!active) return
      setLoading(false)
      if (!res.success || !res.paymentId) {
        setError(res.error || "Không thể khởi tạo thanh toán SePay")
        return
      }
      if (res.qrImageUrl) {
        setQrData({
          paymentId: res.paymentId,
          sepayEnv: res.sepayEnv,
          qrImageUrl: res.qrImageUrl,
          bankCode: res.bankCode || "MB",
          accountNumber: res.accountNumber || "",
          transferContent: res.transferContent || invoiceCode,
          amount: res.amount || amount,
        })
        return
      }
      if (res.checkoutUrl && res.formFields) {
        const form = document.createElement("form")
        form.method = "POST"
        form.action = res.checkoutUrl
        Object.entries(res.formFields).forEach(([k, v]) => {
          const input = document.createElement("input")
          input.type = "hidden"
          input.name = k
          input.value = String(v)
          form.appendChild(input)
        })
        document.body.appendChild(form)
        form.submit()
        return
      }
      setError("SePay chưa cấu hình mã ngân hàng / số tài khoản trong file .env của Backend.")
    })

    return () => {
      active = false
    }
  }, [open, invoiceId, invoiceCode, amount])

  useEffect(() => {
    if (!open || !qrData?.paymentId || paid) return
    const timer = setInterval(async () => {
      const st = await paymentApi.getStatus(qrData.paymentId)
      if (st.success && (st.data?.status === "success" || st.data?.invoiceStatus === "paid")) {
        setPaid(true)
        enqueueNotificationSequence([
          {
            id: `sepay-paid-${invoiceId}-${Date.now()}`,
            title: "✅ Đã thanh toán học phí SePay thành công!",
            message: `${studentName} · Kỳ ${periodMonth}: Đã gạch nợ ${formatCurrencyVND(qrData.amount)}.`,
            soundType: "attendance",
            severity: "info",
          },
        ])
        setTimeout(() => {
          onPaid()
        }, 1300)
      }
    }, 2500)
    return () => clearInterval(timer)
  }, [open, qrData, paid, onPaid, invoiceId, studentName, periodMonth])

  if (!open) return null

  const copyContent = () => {
    if (!qrData?.transferContent) return
    navigator.clipboard.writeText(qrData.transferContent)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleSimulatePaid = async () => {
    setSimulating(true)
    await paymentApi.simulateSepay(invoiceId)
    setSimulating(false)
  }

  return (
    <Dialog open={open} onOpenChange={(next) => { if (!next) onClose() }}>
      <DialogContent
        showCloseButton={false}
        className="w-full max-w-lg sm:max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 z-[120]"
      >
        <DialogTitle className="sr-only">
          {title || "Thanh toán Học phí qua SePay VietQR"}
        </DialogTitle>
        <DialogDescription className="sr-only">
          {subtitle || `${studentName} · Kỳ ${periodMonth}`}
        </DialogDescription>
        <button
          type="button"
          aria-label="Đóng"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#FF6B35]">
            <QrCode className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900">
              {title || "Thanh toán Học phí qua SePay VietQR"}
            </h3>
            <p className="text-xs text-slate-500">
              {subtitle || `${studentName} · Kỳ ${periodMonth}`}
            </p>
          </div>
        </div>

        {loading && (
          <div className="py-12 flex flex-col items-center justify-center gap-3 text-slate-500">
            <Loader2 className="h-8 w-8 animate-spin text-[#FF6B35]" />
            <p className="text-sm">Đang tạo mã VietQR SePay...</p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 space-y-3">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">{error}</p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="button" size="sm" variant="outline" onClick={onClose}>
                Đóng
              </Button>
            </div>
          </div>
        )}

        {!loading && paid && (
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-emerald-600">
            <CheckCircle2 className="h-14 w-14" />
            <p className="text-lg font-bold">Đã thanh toán thành công!</p>
            <p className="text-sm text-slate-500">
              {successMessage || "SePay đã xác nhận và tự động gạch nợ bảng học phí."}
            </p>
          </div>
        )}

        {!loading && !error && !paid && qrData && (
          <div className="space-y-4">
            <div className="grid gap-5 sm:grid-cols-[205px_1fr] items-center">
              <div className="rounded-xl border border-slate-200 p-3 bg-white shadow-xs">
                <img
                  src={qrData.qrImageUrl}
                  alt="SePay VietQR"
                  className="w-full aspect-square object-contain rounded-lg"
                />
              </div>

              <div className="space-y-3 text-sm">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">{title ? "Số tiền thanh toán" : "Số tiền học phí"}</span>
                  <span className="font-extrabold text-[#FF6B35] text-base">
                    {formatCurrencyVND(qrData.amount)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Ngân hàng</span>
                  <span className="font-semibold text-slate-800">{qrData.bankCode}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Số tài khoản</span>
                  <span className="font-mono font-semibold text-slate-800">{qrData.accountNumber}</span>
                </div>
                <div>
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                    Nội dung chuyển khoản
                  </span>
                  <div className="mt-1 flex items-center gap-2 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2">
                    <span className="flex-1 font-mono text-sm font-bold text-[#FF6B35] break-words">
                      {qrData.transferContent}
                    </span>
                    <button
                      type="button"
                      aria-label="Sao chép nội dung chuyển khoản"
                      onClick={copyContent}
                      className="rounded-lg bg-white p-1.5 text-slate-600 shadow-sm hover:text-[#FF6B35]"
                    >
                      {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">Giữ nguyên nội dung và số tiền để SePay đối soát.</p>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-700">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  Đang chờ SePay xác thực chuyển khoản tự động...
                </div>
              </div>
            </div>

            {qrData.sepayEnv !== "production" && (
              <div className="rounded-xl border border-dashed border-indigo-200 bg-indigo-50/60 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-indigo-800">
                  <strong>Chế độ Sandbox (Localhost):</strong> Bấm nút bên cạnh để giả lập SePay bắn IPN xác nhận đã nhận tiền.
                </p>
                <Button
                  size="sm"
                  onClick={handleSimulatePaid}
                  disabled={simulating}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white shrink-0"
                >
                  <FlaskConical className="h-3.5 w-3.5 mr-1.5" />
                  {simulating ? "Đang gửi IPN..." : "Giả lập đã chuyển khoản"}
                </Button>
              </div>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
