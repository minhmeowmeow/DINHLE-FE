"use client"

import { Suspense, useEffect, useRef, useState } from "react"
import { useLiveRefresh } from "@/hooks/use-live-refresh"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import {
  Ban,
  Check,
  CheckCircle2,
  ExternalLink,
  FileText,
  RefreshCw,
  X,
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import {
  LeaveRequestItem,
  TrainingClassItem,
  trainingApi,
} from "@/lib/training-api"

export default function AdminLeaveRequestsPage() {
  return <Suspense><AdminLeaveRequests /></Suspense>
}

function AdminLeaveRequests() {
  const requestId = useSearchParams().get("id")
  const [items, setItems] = useState<LeaveRequestItem[]>([])
  const [classes, setClasses] = useState<TrainingClassItem[]>([])
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [classFilter, setClassFilter] = useState<string>("")
  const [loading, setLoading] = useState(true)
  const [actingId, setActingId] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<LeaveRequestItem | null>(null)
  const [cancelNote, setCancelNote] = useState("")
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null)
  const requestSeq = useRef(0)
  const leavePager = useTrainingPagination(items, 15)

  const load = async (background = false) => {
    const serial = ++requestSeq.current
    if (!background) setLoading(true)
    const [leaveList, clsList] = await Promise.all([
      trainingApi.getLeaveRequests(requestId ? { id: requestId } : {
        ...(statusFilter !== "all" ? { status: statusFilter } : {}),
        ...(classFilter ? { classId: Number(classFilter) } : {}),
      }),
      trainingApi.getClasses(),
    ])
    if (serial !== requestSeq.current) return
    setItems(leaveList)
    setClasses(clsList)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [statusFilter, classFilter, requestId])
  useLiveRefresh(() => load(true), 15000, !loading && !actingId && !cancelTarget)

  const handleReview = async (id: string, action: "approve" | "reject") => {
    setActingId(id)
    setFeedback(null)
    const res = await trainingApi.reviewLeaveRequest(id, action)
    setActingId(null)
    if (!res.success) {
      setFeedback({ type: "err", text: res.message || "Không thể xử lý phiếu xin nghỉ" })
      return
    }
    setFeedback({
      type: "ok",
      text:
        action === "approve"
          ? "Đã duyệt phiếu xin nghỉ! Sĩ số buổi học hôm đó đã tự động trừ đi 1 học viên."
          : "Đã từ chối phiếu xin nghỉ.",
    })
    load()
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bh-notifications-refresh"))
    }
  }

  const handleConfirmCancel = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!cancelTarget) return
    setActingId(cancelTarget.id)
    setFeedback(null)
    const wasApproved = cancelTarget.status === "approved"
    const res = await trainingApi.cancelLeaveRequest(
      cancelTarget.id,
      cancelNote.trim() || "Admin hủy phiếu xin nghỉ",
    )
    setActingId(null)
    if (!res.success) {
      setFeedback({ type: "err", text: res.message || "Hủy phiếu thất bại" })
      return
    }
    setCancelTarget(null)
    setCancelNote("")
    setFeedback({
      type: "ok",
      text: wasApproved
        ? "Đã hủy phiếu xin nghỉ ĐÃ DUYỆT và hoàn trả +1 vào sĩ số buổi học!"
        : "Đã hủy phiếu xin nghỉ thành công.",
    })
    load()
    if (typeof window !== "undefined") {
      window.dispatchEvent(new Event("bh-notifications-refresh"))
    }
  }

  const pendingCount = items.filter((i) => i.status === "pending").length
  const approvedCount = items.filter((i) => i.status === "approved").length
  const cancelledOrRejectedCount = items.filter(
    (i) => i.status === "cancelled" || i.status === "rejected",
  ).length

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">
            Quản lý Phiếu xin nghỉ phép học viên
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            Thông báo phiếu mới được gửi thẳng về Admin. Cả Admin và HLV đều duyệt được (trừ sĩ số
            buổi học); <strong>riêng quyền Hủy phiếu (kể cả đã duyệt) chỉ dành cho Admin</strong>.
          </p>
        </div>
        <Button variant="outline" onClick={() => load()}>
          <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
          Làm mới
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-border bg-white p-4">
          <p className="text-xs font-semibold text-zinc-500 uppercase">Tổng phiếu hiển thị</p>
          <p className="text-2xl font-extrabold text-zinc-900 mt-1">{items.length}</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
          <p className="text-xs font-semibold text-amber-800 uppercase">Đang chờ duyệt</p>
          <p className="text-2xl font-extrabold text-amber-800 mt-1">{pendingCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold text-emerald-800 uppercase">
            Đã duyệt (Đang trừ sĩ số)
          </p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{approvedCount}</p>
        </div>
        <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
          <p className="text-xs font-semibold text-zinc-600 uppercase">Đã hủy / Từ chối</p>
          <p className="text-2xl font-extrabold text-zinc-700 mt-1">{cancelledOrRejectedCount}</p>
        </div>
      </div>

      {/* Filters */}
      {requestId ? (
        <Button asChild variant="outline"><Link href="/admin/training/leave-requests">Xem tất cả phiếu</Link></Button>
      ) : <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-white p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "all", label: "Tất cả" },
            { id: "pending", label: "Chờ duyệt" },
            { id: "approved", label: "Đã duyệt" },
            { id: "rejected", label: "Từ chối" },
            { id: "cancelled", label: "Đã hủy" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition-all ${
                statusFilter === tab.id
                  ? "bg-red-600 text-white"
                  : "bg-muted text-zinc-600 hover:text-zinc-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="rounded-xl border border-border bg-white px-3 py-2 text-xs font-semibold"
        >
          <option value="">Tất cả lớp học</option>
          {classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </select>
      </div>}

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-semibold ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Table */}
      <div className="rounded-2xl border border-border bg-white shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-sm text-zinc-400">
            Đang tải danh sách phiếu xin nghỉ...
          </div>
        ) : items.length === 0 ? (
          <div className="p-12 text-center text-sm text-zinc-400 flex flex-col items-center gap-2">
            <FileText className="h-8 w-8 text-zinc-300" />
            Chưa có phiếu xin nghỉ phép nào phù hợp bộ lọc.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-muted text-zinc-500 uppercase border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">Học viên</th>
                  <th className="px-4 py-3 text-left">Lớp học &amp; Ngày nghỉ</th>
                  <th className="px-4 py-3 text-left">Lý do &amp; Nguyện vọng</th>
                  <th className="px-4 py-3 text-center">Trạng thái</th>
                  <th className="px-4 py-3 text-right">Thao tác Admin</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {leavePager.paginatedItems.map((lr) => (
                  <tr key={lr.id} className="hover:bg-muted/30">
                    <td className="px-4 py-3">
                      <span className="font-mono font-bold text-red-600 bg-red-50 px-2 py-0.5 rounded">
                        {lr.studentCode}
                      </span>
                      <p className="font-bold text-zinc-900 mt-1 text-sm">{lr.studentName}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        href={`/coach/classes/${lr.classId}?date=${lr.leaveDate}`}
                        className="font-bold text-zinc-900 hover:text-red-600 inline-flex items-center gap-1"
                      >
                        {lr.className}
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                      <p className="text-zinc-500 mt-0.5">
                        Ngày xin nghỉ: <strong className="text-zinc-800">{lr.leaveDate}</strong> (
                        {lr.timeStart} – {lr.timeEnd})
                      </p>
                    </td>
                    <td className="px-4 py-3 max-w-xs">
                      <p className="font-medium text-zinc-900">{lr.reason}</p>
                      <p className="text-zinc-500 mt-0.5">
                        Nguyện vọng:{" "}
                        <strong>
                          {lr.preference === "reserve" ? "Bảo lưu buổi học" : "Đi học bù buổi khác"}
                        </strong>
                      </p>
                      {lr.reviewedBy && (
                        <p className="text-[11px] text-zinc-400 mt-0.5">
                          Duyệt bởi: {lr.reviewedBy.fullName}
                        </p>
                      )}
                      {lr.cancelledBy && (
                        <p className="text-[11px] text-red-600 mt-0.5">
                          Hủy bởi {lr.cancelledBy.fullName}
                          {lr.cancelNote ? `: ${lr.cancelNote}` : ""}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {lr.status === "pending" && (
                        <span className="inline-flex rounded-full bg-amber-100 text-amber-900 px-2.5 py-1 font-bold">
                          Chờ duyệt
                        </span>
                      )}
                      {lr.status === "approved" && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 font-bold">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Đã duyệt (−1 sĩ số)
                        </span>
                      )}
                      {lr.status === "rejected" && (
                        <span className="inline-flex rounded-full bg-zinc-100 text-zinc-600 px-2.5 py-1 font-semibold">
                          Đã từ chối
                        </span>
                      )}
                      {lr.status === "cancelled" && (
                        <span className="inline-flex rounded-full bg-red-50 text-red-700 px-2.5 py-1 font-semibold">
                          Đã hủy phiếu
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        {lr.status === "pending" && (
                          <>
                            <Button
                              size="sm"
                              disabled={actingId === lr.id}
                              onClick={() => handleReview(lr.id, "approve")}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold h-8"
                            >
                              <Check className="h-3.5 w-3.5 mr-1" />
                              Duyệt
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              disabled={actingId === lr.id}
                              onClick={() => handleReview(lr.id, "reject")}
                              className="border-zinc-300 text-zinc-700 text-xs font-semibold h-8"
                            >
                              <X className="h-3.5 w-3.5 mr-1" />
                              Từ chối
                            </Button>
                          </>
                        )}
                        {(lr.status === "pending" || lr.status === "approved") && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actingId === lr.id}
                            onClick={() => {
                              setCancelTarget(lr)
                              setCancelNote("")
                            }}
                            className="border-red-300 text-red-700 hover:bg-red-50 text-xs font-bold h-8"
                          >
                            <Ban className="h-3.5 w-3.5 mr-1" />
                            {lr.status === "approved" ? "Hủy phiếu đã duyệt" : "Hủy phiếu"}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && leavePager.totalItems > 0 && (
          <TrainingPagination
            page={leavePager.page}
            totalPages={leavePager.totalPages}
            totalItems={leavePager.totalItems}
            pageSize={leavePager.pageSize}
            onPageChange={leavePager.setPage}
            onPageSizeChange={leavePager.setPageSize}
            itemLabel="phiếu xin nghỉ"
          />
        )}
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900">
                Xác nhận hủy phiếu xin nghỉ phép
              </h3>
              <button
                onClick={() => setCancelTarget(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs text-red-900 space-y-1">
              <p>
                Học viên: <strong>{cancelTarget.studentCode}</strong> —{" "}
                <strong>{cancelTarget.studentName}</strong>
              </p>
              <p>
                Lớp: <strong>{cancelTarget.className}</strong> · Ngày nghỉ:{" "}
                <strong>{cancelTarget.leaveDate}</strong>
              </p>
              {cancelTarget.status === "approved" && (
                <p className="font-bold text-red-700 pt-1">
                  ⚠️ Phiếu này ĐÃ ĐƯỢC DUYỆT trước đó. Khi hủy, sĩ số buổi học ngày{" "}
                  {cancelTarget.leaveDate} sẽ tự động được cộng hoàn lại (+1 học viên).
                </p>
              )}
            </div>
            <form onSubmit={handleConfirmCancel} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Ghi chú hủy phiếu (tùy chọn)
                </label>
                <input
                  type="text"
                  placeholder="VD: Học viên báo đi học lại bình thường..."
                  value={cancelNote}
                  onChange={(e) => setCancelNote(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                  Đóng
                </Button>
                <Button
                  type="submit"
                  disabled={actingId === cancelTarget.id}
                  className="bg-red-600 hover:bg-red-700 text-white font-bold"
                >
                  Xác nhận hủy phiếu
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
