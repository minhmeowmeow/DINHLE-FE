"use client"

import { useEffect, useRef, useState } from "react"
import {
  CheckCircle2,
  Edit3,
  ImagePlus,
  Loader2,
  Receipt,
  Search,
  Trash2,
  Upload,
  UserCheck,
  X,
} from "lucide-react"
import { toast } from "sonner"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { bookingApi, fixedScheduleApi, resolveMediaUrl, type ApiUser } from "@/lib/api"
import { formatVND } from "@/lib/utils"

export interface FixedScheduleBillingTarget {
  id: string
  status: string
  customerName: string
  customerPhone: string
  customerEmail?: string
  userId?: string | null
  user?: {
    id: string
    fullName: string
    email: string
    phone: string
    username?: string
  } | null
  adjustmentLimit: number
  adjustmentUsed: number
  totalAmountSnapshot: number
  paymentMethod?: string
  paymentProofUrl?: string | null
  paidAt?: string | null
  paymentNote?: string | null
  invoice?: {
    id: string
    code: string
    status: string
    paymentMethod: string
    totalSnapshot: number
  } | null
}

export function FixedScheduleBillingPanel({
  schedule,
  onUpdated,
  onDeleted,
}: {
  schedule: FixedScheduleBillingTarget
  onUpdated: () => Promise<void> | void
  onDeleted: () => Promise<void> | void
}) {
  const isPaid = schedule.invoice?.status === "paid" || schedule.status === "confirmed" || schedule.status === "active"
  const proofUrl = resolveMediaUrl(schedule.paymentProofUrl)

  // Edit Info + Account state
  const [editingInfo, setEditingInfo] = useState(false)
  const [customerName, setCustomerName] = useState(schedule.customerName)
  const [customerPhone, setCustomerPhone] = useState(schedule.customerPhone)
  const [customerEmail, setCustomerEmail] = useState(schedule.customerEmail || "")
  const [selectedUser, setSelectedUser] = useState<Pick<ApiUser, "id" | "fullName" | "username" | "phone" | "email"> | null>(
    schedule.user
      ? {
          id: schedule.user.id,
          fullName: schedule.user.fullName,
          username: schedule.user.username || "",
          phone: schedule.user.phone,
          email: schedule.user.email,
        }
      : null,
  )
  const [accountQuery, setAccountQuery] = useState("")
  const [accountResults, setAccountResults] = useState<
    Array<Pick<ApiUser, "id" | "fullName" | "username" | "phone" | "email">>
  >([])
  const [savingInfo, setSavingInfo] = useState(false)

  // Invoice & Payment state
  const [invoiceStatus, setInvoiceStatus] = useState<"paid" | "unpaid">(isPaid ? "paid" : "unpaid")
  const [paymentMethod, setPaymentMethod] = useState(
    schedule.invoice?.paymentMethod || schedule.paymentMethod || "cash",
  )
  const [totalAmount, setTotalAmount] = useState(
    String(Number(schedule.invoice?.totalSnapshot ?? schedule.totalAmountSnapshot ?? 0)),
  )
  const [paidAtInput, setPaidAtInput] = useState(() => {
    if (!schedule.paidAt) return ""
    try {
      const dt = new Date(schedule.paidAt)
      if (Number.isNaN(dt.getTime())) return ""
      return new Date(dt.getTime() - dt.getTimezoneOffset() * 60000).toISOString().slice(0, 16)
    } catch {
      return ""
    }
  })
  const [paymentNote, setPaymentNote] = useState(schedule.paymentNote || "")
  const [savingInvoice, setSavingInvoice] = useState(false)

  // Bill upload & lightbox
  const [uploadingBill, setUploadingBill] = useState(false)
  const [previewOpen, setPreviewOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const billInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setCustomerName(schedule.customerName)
    setCustomerPhone(schedule.customerPhone)
    setCustomerEmail(schedule.customerEmail || "")
    setSelectedUser(
      schedule.user
        ? {
            id: schedule.user.id,
            fullName: schedule.user.fullName,
            username: schedule.user.username || "",
            phone: schedule.user.phone,
            email: schedule.user.email,
          }
        : null,
    )
    setInvoiceStatus(isPaid ? "paid" : "unpaid")
    setPaymentMethod(schedule.invoice?.paymentMethod || schedule.paymentMethod || "cash")
    setTotalAmount(String(Number(schedule.invoice?.totalSnapshot ?? schedule.totalAmountSnapshot ?? 0)))
    setPaymentNote(schedule.paymentNote || "")
  }, [schedule, isPaid])

  useEffect(() => {
    if (!editingInfo) return
    const q = accountQuery.trim()
    if (q.length < 2) {
      setAccountResults([])
      return
    }
    const timer = setTimeout(async () => {
      setAccountResults(await bookingApi.searchCustomers(q))
    }, 250)
    return () => clearTimeout(timer)
  }, [editingInfo, accountQuery])

  const handleSaveInfo = async () => {
    if (!customerName.trim() || !customerPhone.trim()) {
      toast.error("Tên khách và SĐT không được để trống")
      return
    }
    setSavingInfo(true)
    try {
      await fixedScheduleApi.update(schedule.id, {
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerEmail: customerEmail.trim(),
        userId: selectedUser ? selectedUser.id : null,
      })
      toast.success("Đã cập nhật thông tin gói lịch cố định")
      setEditingInfo(false)
      await onUpdated()
    } catch (err: any) {
      toast.error(err?.message || "Không thể cập nhật thông tin")
    } finally {
      setSavingInfo(false)
    }
  }

  const handleSaveInvoice = async () => {
    if (invoiceStatus === "paid" && !schedule.paymentProofUrl) {
      toast.error("Vui lòng tải ảnh bill thanh toán trước khi chuyển trạng thái sang Đã thanh toán!")
      return
    }
    setSavingInvoice(true)
    try {
      await fixedScheduleApi.updateInvoice(schedule.id, {
        status: invoiceStatus,
        paymentMethod,
        totalAmount: Number(totalAmount) >= 0 ? Number(totalAmount) : undefined,
        paidAt: invoiceStatus === "paid" && paidAtInput ? new Date(paidAtInput).toISOString() : undefined,
        paymentNote: paymentNote.trim(),
      })
      toast.success("Đã cập nhật trạng thái thanh toán & hóa đơn")
      await onUpdated()
    } catch (err: any) {
      toast.error(err?.message || "Không thể cập nhật hóa đơn")
    } finally {
      setSavingInvoice(false)
    }
  }

  const handleUploadBill = async (file?: File | null) => {
    if (!file) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh bill tối đa 5 MB")
      return
    }
    setUploadingBill(true)
    try {
      await fixedScheduleApi.uploadPaymentProof(schedule.id, file)
      toast.success("Đã tải lên ảnh bill thanh toán")
      await onUpdated()
    } catch (err: any) {
      toast.error(err?.message || "Không thể tải ảnh bill")
    } finally {
      setUploadingBill(false)
    }
  }

  const handleDeleteSchedule = async () => {
    if (!window.confirm("Bạn chắc chắn muốn xóa gói lịch cố định này? Toàn bộ buổi đặt trên sân và hóa đơn liên quan sẽ bị xóa.")) {
      return
    }
    setDeleting(true)
    try {
      await fixedScheduleApi.deleteTrash(schedule.id)
      toast.success("Đã xóa gói lịch cố định khỏi hệ thống và thời khóa biểu sân")
      await onDeleted()
    } catch (err: any) {
      toast.error(err?.message || "Không thể xóa gói lịch cố định")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Left: Thanh toán, Hóa đơn & Ảnh Bill */}
      <Card className="border-red-200/80 bg-white">
        <CardContent className="space-y-4 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Receipt className="h-4 w-4 text-red-600" />
              <h3 className="text-sm font-bold text-zinc-900">Hóa đơn &amp; Ảnh Bill thanh toán</h3>
            </div>
            <Badge
              className={
                isPaid
                  ? "bg-emerald-100 text-emerald-800 border-emerald-200"
                  : "bg-red-100 text-red-700 border-red-200"
              }
            >
              {isPaid ? "Đã thanh toán" : "Chưa thanh toán"}
            </Badge>
          </div>

          <div className="rounded-xl bg-muted/40 px-3 py-2 text-xs text-zinc-700 space-y-0.5">
            <p>
              Mã hóa đơn: <strong className="font-mono">{schedule.invoice?.code || "—"}</strong> · Tổng tiền:{" "}
              <strong className="text-red-700">
                {formatVND(Number(schedule.invoice?.totalSnapshot ?? schedule.totalAmountSnapshot ?? 0))}
              </strong>
            </p>
            <p>
              {schedule.user ? (
                <>
                  Tài khoản đứng sân:{" "}
                  <strong className="text-emerald-800">
                    {schedule.user.fullName} (@{schedule.user.username || schedule.user.email})
                  </strong>{" "}
                  — khách có thể thanh toán trực tiếp trên tài khoản.
                </>
              ) : (
                <span className="text-amber-800 font-medium">
                  Chưa gắn tài khoản đứng sân — Admin chủ động cập nhật trạng thái thanh toán &amp; hóa đơn tại đây.
                </span>
              )}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Trạng thái thanh toán</Label>
              <Select value={invoiceStatus} onValueChange={(v) => setInvoiceStatus(v as "paid" | "unpaid")}>
                <SelectTrigger className="bg-white h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="unpaid">Chưa thanh toán</SelectItem>
                  <SelectItem value="paid">Đã thanh toán</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Phương thức thanh toán</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger className="bg-white h-9 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="cash">Tiền mặt</SelectItem>
                  <SelectItem value="bank_transfer">Chuyển khoản</SelectItem>
                  <SelectItem value="sepay">SePay / VietQR</SelectItem>
                  <SelectItem value="momo">MoMo</SelectItem>
                  <SelectItem value="vnpay">VNPay</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Số tiền hóa đơn (VNĐ)</Label>
              <Input
                type="number"
                min={0}
                value={totalAmount}
                onChange={(e) => setTotalAmount(e.target.value)}
                className="h-9 text-xs bg-white"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-semibold">Thời gian thanh toán</Label>
              <Input
                type="datetime-local"
                value={paidAtInput}
                onChange={(e) => setPaidAtInput(e.target.value)}
                disabled={invoiceStatus !== "paid"}
                className="h-9 text-xs bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-semibold">Ghi chú hóa đơn</Label>
            <Input
              value={paymentNote}
              onChange={(e) => setPaymentNote(e.target.value)}
              placeholder="Nội dung chuyển khoản / ghi chú thu tiền..."
              className="h-9 text-xs bg-white"
            />
          </div>

          {/* Bill proof image */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-dashed bg-zinc-50/70 p-3">
            <input
              ref={billInputRef}
              type="file"
              hidden
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ""
                void handleUploadBill(f)
              }}
            />
            <div className="flex items-center gap-3">
              {proofUrl ? (
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  title="Bấm để xem ảnh bill phóng to"
                  className="size-16 shrink-0 overflow-hidden rounded-lg border bg-white shadow-xs hover:ring-2 hover:ring-red-400"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={proofUrl} alt="Ảnh bill thanh toán" className="h-full w-full object-cover" />
                </button>
              ) : (
                <div className="size-16 shrink-0 rounded-lg border bg-white flex items-center justify-center text-zinc-400">
                  <ImagePlus className="h-5 w-5" />
                </div>
              )}
              <div className="space-y-1">
                <p className="text-xs font-bold text-zinc-900">
                  Ảnh bill thanh toán{" "}
                  {invoiceStatus === "paid" && !proofUrl && (
                    <span className="text-red-600">(bắt buộc để lưu Đã thanh toán *)</span>
                  )}
                </p>
                <p className="text-[11px] text-zinc-500">
                  {proofUrl ? "Bấm vào ảnh để xem rõ · Hoặc tải ảnh mới để thay thế" : "Chưa có ảnh bill thanh toán"}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={uploadingBill}
              onClick={() => billInputRef.current?.click()}
              className="shrink-0 bg-white border-red-200 text-red-700 hover:bg-red-50"
            >
              {uploadingBill ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <Upload className="h-3.5 w-3.5 mr-1.5" />
              )}
              {proofUrl ? "Đổi ảnh bill" : "Tải ảnh bill"}
            </Button>
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              disabled={savingInvoice}
              onClick={handleSaveInvoice}
              className="bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              {savingInvoice ? (
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
              ) : (
                <CheckCircle2 className="h-3.5 w-3.5 mr-1.5" />
              )}
              Lưu hóa đơn &amp; trạng thái
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Right: Sửa thông tin, Gán tài khoản đứng sân & Xóa gói */}
      <Card className="bg-white">
        <CardContent className="space-y-4 p-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-red-600" />
              <h3 className="text-sm font-bold text-zinc-900">Thông tin khách &amp; Tài khoản đứng sân</h3>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setEditingInfo((v) => !v)}
            >
              <Edit3 className="h-3.5 w-3.5 mr-1" />
              {editingInfo ? "Đóng" : "Sửa gói"}
            </Button>
          </div>

          {editingInfo ? (
            <div className="space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Tên khách hàng *</Label>
                  <Input
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs font-semibold">Số điện thoại *</Label>
                  <Input
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs font-semibold">Email</Label>
                <Input
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="h-9 text-xs"
                />
              </div>

              <div className="space-y-1.5 rounded-xl border bg-muted/30 p-3">
                <Label className="text-xs font-semibold">Tài khoản đứng sân (tùy chọn)</Label>
                {selectedUser ? (
                  <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs">
                    <div>
                      <p className="font-bold text-emerald-950">
                        {selectedUser.fullName} {selectedUser.username ? `(@${selectedUser.username})` : ""}
                      </p>
                      <p className="text-emerald-800">{selectedUser.phone}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setSelectedUser(null)}
                      className="h-7 px-2 text-red-600 hover:bg-red-50"
                      title="Gỡ tài khoản đứng sân"
                    >
                      <X className="h-3.5 w-3.5 mr-1" /> Gỡ
                    </Button>
                  </div>
                ) : (
                  <p className="text-xs text-amber-800">Không gắn tài khoản (khách vãng lai)</p>
                )}

                <div className="relative mt-1.5">
                  <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={accountQuery}
                    onChange={(e) => setAccountQuery(e.target.value)}
                    placeholder="Tìm tài khoản khác để gán đứng sân..."
                    className="h-8 pl-8 text-xs bg-white"
                  />
                </div>
                {accountResults.length > 0 && (
                  <div className="max-h-32 overflow-y-auto divide-y rounded-lg border bg-white">
                    {accountResults.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => {
                          setSelectedUser(acc)
                          setCustomerName(acc.fullName || customerName)
                          setCustomerPhone(acc.phone || customerPhone)
                          setCustomerEmail(acc.email || customerEmail)
                          setAccountResults([])
                          setAccountQuery("")
                        }}
                        className="flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs hover:bg-muted/60"
                      >
                        <span>
                          <strong>{acc.fullName}</strong> (@{acc.username}) · {acc.phone}
                        </span>
                        <span className="font-bold text-red-600">Gán</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => setEditingInfo(false)}>
                  Hủy
                </Button>
                <Button
                  type="button"
                  size="sm"
                  disabled={savingInfo}
                  onClick={handleSaveInfo}
                  className="bg-red-600 hover:bg-red-700 text-white"
                >
                  {savingInfo ? "Đang lưu..." : "Lưu thông tin"}
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-2 text-xs text-zinc-700">
              <p>Họ tên khách: <strong className="text-zinc-900">{schedule.customerName}</strong></p>
              <p>Số điện thoại: <strong className="text-zinc-900">{schedule.customerPhone}</strong></p>
              <p>Email: <strong className="text-zinc-900">{schedule.customerEmail || "—"}</strong></p>
              <p>
                Tài khoản đứng sân:{" "}
                {schedule.user ? (
                  <strong className="text-emerald-800">
                    {schedule.user.fullName} (@{schedule.user.username || schedule.user.email})
                  </strong>
                ) : (
                  <strong className="text-amber-800">Chưa gắn tài khoản (Khách vãng lai)</strong>
                )}
              </p>
              {schedule.paymentNote && (
                <p>Ghi chú: <strong className="text-zinc-900">{schedule.paymentNote}</strong></p>
              )}
            </div>
          )}

          <div className="border-t pt-3 flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">
              Xóa gói sẽ đồng thời gỡ toàn bộ các buổi cố định khỏi thời khóa biểu sân.
            </span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={deleting}
              onClick={handleDeleteSchedule}
              className="shrink-0 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
            >
              {deleting ? (
                <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5 mr-1" />
              )}
              Xóa gói cố định
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Lightbox xem ảnh bill phóng to */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Ảnh bill thanh toán · {schedule.invoice?.code || schedule.customerName}</DialogTitle>
          </DialogHeader>
          {proofUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={proofUrl}
              alt="Ảnh bill thanh toán"
              className="mx-auto max-h-[75vh] w-full rounded-xl object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
