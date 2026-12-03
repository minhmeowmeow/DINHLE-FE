"use client"

import { useEffect, useRef, useState } from "react"
import Link from "next/link"
import { Award, Calendar, Camera, Check, ChevronLeft, ChevronRight, Copy, Edit3, KeyRound, Loader2, Plus, RefreshCw, Trash2, X } from "lucide-react"
import { toast } from "sonner"
import { AvatarUploadField, resolveAvatarUrl } from "@/components/account-avatar"
import { Button } from "@/components/ui/button"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { authApi } from "@/lib/api"
import {
  CoachItem,
  CoachTimetableResponse,
  formatClassHours,
  trainingApi,
  WEEKDAY_LABELS,
} from "@/lib/training-api"

export default function AdminTrainingCoachesPage() {
  const [coaches, setCoaches] = useState<CoachItem[]>([])
  const [loading, setLoading] = useState(true)
  const coachPager = useTrainingPagination(coaches, 9)

  const [openCreate, setOpenCreate] = useState(false)
  const [username, setUsername] = useState("")
  const [fullName, setFullName] = useState("")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [createAvatarFile, setCreateAvatarFile] = useState<File | null>(null)
  const [uploadingCoachAvatarId, setUploadingCoachAvatarId] = useState<string | null>(null)
  const coachAvatarInputRef = useRef<HTMLInputElement | null>(null)
  const avatarTargetCoachIdRef = useRef<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")

  const [issued, setIssued] = useState<{ username: string; password: string; fullName: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const [resetCoach, setResetCoach] = useState<CoachItem | null>(null)
  const [newPw, setNewPw] = useState("")
  const [resetMsg, setResetMsg] = useState("")

  const [editCoach, setEditCoach] = useState<CoachItem | null>(null)
  const [editFullName, setEditFullName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editEmail, setEditEmail] = useState("")
  const [savingEditCoach, setSavingEditCoach] = useState(false)
  const [editCoachError, setEditCoachError] = useState("")

  const [timetableCoach, setTimetableCoach] = useState<CoachItem | null>(null)
  const [timetableData, setTimetableData] = useState<CoachTimetableResponse | null>(null)
  const [loadingTt, setLoadingTt] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<CoachItem | null>(null)
  const [coachDeleteMode, setCoachDeleteMode] = useState<"transfer" | "delete_classes">("transfer")
  const [transferCoachId, setTransferCoachId] = useState("")
  const [deletingCoach, setDeletingCoach] = useState(false)
  const [deleteCoachErr, setDeleteCoachErr] = useState("")

  const openDeleteCoach = (coach: CoachItem) => {
    const otherCoaches = coaches.filter((x) => x.id !== coach.id)
    setDeleteTarget(coach)
    setDeleteCoachErr("")
    if (otherCoaches.length > 0) {
      setCoachDeleteMode("transfer")
      setTransferCoachId(otherCoaches[0].id)
    } else {
      setCoachDeleteMode("delete_classes")
      setTransferCoachId("")
    }
  }

  const handleConfirmDeleteCoach = async () => {
    if (!deleteTarget) return
    if (deleteTarget.classesCount > 0 && coachDeleteMode === "transfer" && !transferCoachId) {
      setDeleteCoachErr("Vui lòng chọn HLV thay thế để nhận các lớp đang dạy")
      return
    }
    setDeletingCoach(true)
    setDeleteCoachErr("")
    const res = await trainingApi.deleteCoach(
      deleteTarget.id,
      deleteTarget.classesCount > 0
        ? coachDeleteMode === "transfer"
          ? { transferToCoachId: transferCoachId }
          : { deleteClasses: true }
        : undefined,
    )
    setDeletingCoach(false)
    if (!res.success) {
      setDeleteCoachErr(res.message || "Không thể xóa huấn luyện viên")
      return
    }
    setDeleteTarget(null)
    load()
  }

  const openCoachTimetable = async (coach: CoachItem, weekStart?: string) => {
    setTimetableCoach(coach)
    setLoadingTt(true)
    const tt = await trainingApi.getCoachTimetable(weekStart, coach.id)
    setTimetableData(tt)
    setLoadingTt(false)
  }

  const shiftWeekStr = (dateStr: string, days: number) => {
    const [y, m, d] = dateStr.split("-").map(Number)
    return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10)
  }

  const load = async () => {
    setLoading(true)
    setCoaches(await trainingApi.getCoaches())
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setSaving(true)
    const res = await trainingApi.createCoach({
      username: username.trim(),
      fullName: fullName.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      password: password.trim() || undefined,
    })
    if (!res.success || !res.data) {
      setSaving(false)
      setError(res.message || "Không thể tạo tài khoản HLV")
      return
    }
    if (createAvatarFile) {
      const up = await authApi.uploadUserAvatar(res.data.coach.id, createAvatarFile)
      if (!up.success) {
        toast.error(up.error || "Đã tạo HLV nhưng chưa tải được ảnh đại diện")
      }
    }
    setSaving(false)
    setOpenCreate(false)
    setIssued({
      username: res.data.issuedCredentials.username,
      password: res.data.issuedCredentials.password,
      fullName: res.data.coach.fullName,
    })
    setUsername("")
    setFullName("")
    setPhone("")
    setEmail("")
    setPassword("")
    setCreateAvatarFile(null)
    load()
  }

  const handlePickCoachCardAvatar = (coachId: string) => {
    avatarTargetCoachIdRef.current = coachId
    coachAvatarInputRef.current?.click()
  }

  const handleCoachCardAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ""
    const coachId = avatarTargetCoachIdRef.current
    if (!file || !coachId) return
    if (file.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 5 MB")
      return
    }
    setUploadingCoachAvatarId(coachId)
    const up = await authApi.uploadUserAvatar(coachId, file)
    setUploadingCoachAvatarId(null)
    if (up.success) {
      toast.success("Đã cập nhật ảnh đại diện HLV")
      load()
    } else {
      toast.error(up.error || "Không thể cập nhật ảnh đại diện")
    }
  }

  const openEditCoach = (coach: CoachItem) => {
    setEditCoach(coach)
    setEditFullName(coach.fullName)
    setEditPhone(coach.phone || "")
    setEditEmail(coach.email || "")
    setEditCoachError("")
  }

  const handleSaveEditCoach = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editCoach) return
    const nextName = editFullName.trim()
    if (!nextName) {
      setEditCoachError("Tên huấn luyện viên không được để trống")
      return
    }
    setSavingEditCoach(true)
    setEditCoachError("")
    const res = await trainingApi.updateCoach(editCoach.id, {
      fullName: nextName,
      phone: editPhone.trim() || undefined,
      email: editEmail.trim() || undefined,
    })
    setSavingEditCoach(false)
    if (!res.success) {
      setEditCoachError(res.message || "Không thể cập nhật thông tin huấn luyện viên")
      return
    }
    toast.success("Đã cập nhật thông tin huấn luyện viên")
    setEditCoach(null)
    load()
  }

  const handleResetPw = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!resetCoach || newPw.trim().length < 6) return
    const res = await trainingApi.updateCoach(resetCoach.id, { newPassword: newPw.trim() })
    if (res.success) {
      setResetMsg("Đã cập nhật mật khẩu mới!")
      setNewPw("")
    } else {
      setResetMsg(res.message || "Lỗi cập nhật mật khẩu")
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Quản lý Huấn luyện viên (HLV)</h1>
          <p className="text-sm text-zinc-500 mt-1">
            Tạo tài khoản HLV để phân công phụ trách các lớp Nhí / Lớp Lớn và thực hiện điểm danh buổi học.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" onClick={load}>
            <RefreshCw className={`h-4 w-4 mr-2 ${loading ? "animate-spin" : ""}`} />
            Làm mới
          </Button>
          <Button onClick={() => setOpenCreate(true)} className="bg-red-600 hover:bg-red-700 text-white">
            <Plus className="h-4 w-4 mr-2" />
            Thêm Huấn luyện viên
          </Button>
        </div>
      </div>

      <input
        ref={coachAvatarInputRef}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        onChange={handleCoachCardAvatarChange}
      />

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {coachPager.paginatedItems.map((c) => {
          const coachAvatarSrc = resolveAvatarUrl(c.avatarUrl)
          const isUploadingAvatar = uploadingCoachAvatarId === c.id
          return (
          <div key={c.id} className="rounded-2xl border border-border bg-white p-5 shadow-sm flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5 min-w-0">
                  <button
                    type="button"
                    onClick={() => handlePickCoachCardAvatar(c.id)}
                    disabled={isUploadingAvatar}
                    title="Bấm để tải / đổi ảnh đại diện HLV"
                    className="group relative size-16 shrink-0 overflow-hidden rounded-2xl border-2 border-red-100 bg-red-50 text-red-600 shadow-xs transition hover:border-red-400"
                  >
                    {coachAvatarSrc ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={coachAvatarSrc}
                        alt={`Ảnh đại diện ${c.fullName}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center font-extrabold text-xl">
                        {c.fullName.trim().charAt(0).toUpperCase() || <Award className="h-6 w-6" />}
                      </div>
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
                      {isUploadingAvatar ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                    </span>
                  </button>
                  <div className="min-w-0">
                    <h3 className="font-bold text-zinc-900 truncate">{c.fullName}</h3>
                    <p className="text-xs text-zinc-500 font-mono truncate">@{c.username} · {c.phone}</p>
                    <button
                      type="button"
                      onClick={() => handlePickCoachCardAvatar(c.id)}
                      disabled={isUploadingAvatar}
                      className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-red-600 hover:underline"
                    >
                      <Camera className="h-3 w-3" />
                      {coachAvatarSrc ? "Đổi ảnh AVT" : "Thêm ảnh AVT"}
                    </button>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-red-50 text-red-700 px-2.5 py-0.5 text-xs font-bold">
                  {c.classesCount} lớp
                </span>
              </div>

              <div className="mt-4 space-y-2">
                {c.classes.length === 0 ? (
                  <p className="text-xs text-zinc-400 italic">Chưa được phân lớp nào.</p>
                ) : (
                  c.classes.map((cls) => (
                    <div key={cls.id} className="rounded-xl bg-muted border border-border px-3 py-2 text-xs">
                      <p className="font-semibold text-zinc-800">{cls.name}</p>
                      <p className="text-zinc-500 mt-0.5">
                        {formatClassHours(cls)}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => openCoachTimetable(c)}
                className="text-red-700 border-red-200 hover:bg-red-50 font-semibold"
              >
                <Calendar className="h-3.5 w-3.5 mr-1.5" />
                Thời khóa biểu tuần
              </Button>
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openEditCoach(c)}
                >
                  <Edit3 className="h-3.5 w-3.5 mr-1" />
                  Sửa tên
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setResetCoach(c)
                    setResetMsg("")
                    setNewPw("")
                  }}
                >
                  <KeyRound className="h-3.5 w-3.5 mr-1.5" />
                  Đổi MK
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => openDeleteCoach(c)}
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1" />
                  Xóa
                </Button>
              </div>
            </div>
          </div>
          )
        })}
      </div>

      {coachPager.totalItems > 0 && (
        <div className="rounded-2xl border border-border bg-white overflow-hidden shadow-sm">
          <TrainingPagination
            page={coachPager.page}
            totalPages={coachPager.totalPages}
            totalItems={coachPager.totalItems}
            pageSize={coachPager.pageSize}
            onPageChange={coachPager.setPage}
            onPageSizeChange={coachPager.setPageSize}
            itemLabel="huấn luyện viên"
            pageSizeOptions={[6, 9, 15, 30]}
          />
        </div>
      )}

      {/* Edit Coach Modal */}
      {editCoach && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-zinc-900">Sửa thông tin Huấn luyện viên</h2>
              <button type="button" onClick={() => setEditCoach(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEditCoach} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Tên hiển thị HLV *</label>
                <input
                  type="text"
                  required
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="VD: HLV Lê Hoàng Minh"
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Số điện thoại</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="09xxxxxxxx"
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Email</label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              {editCoachError && (
                <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{editCoachError}</p>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setEditCoach(null)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={savingEditCoach} className="bg-red-600 hover:bg-red-700 text-white">
                  {savingEditCoach ? "Đang lưu..." : "Lưu thay đổi"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Coach Modal */}
      {openCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-zinc-900">Tạo tài khoản Huấn luyện viên</h2>
              <button onClick={() => setOpenCreate(false)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="space-y-3.5">
              <AvatarUploadField
                label="Ảnh đại diện HLV (AVT)"
                hint="Ảnh hiển thị to, rõ trên trang Cổng HLV & danh sách HLV · Tối đa 5 MB"
                fallbackName={fullName || username || "H"}
                file={createAvatarFile}
                onFileSelect={setCreateAvatarFile}
                disabled={saving}
              />
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Username đăng nhập *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: hlv_minh"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Họ và tên HLV *</label>
                <input
                  type="text"
                  required
                  placeholder="VD: HLV Lê Hoàng Minh"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Số điện thoại *</label>
                <input
                  type="text"
                  required
                  placeholder="09xxxxxxxx"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">Email (tùy chọn)</label>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-700 mb-1">
                  Mật khẩu (để trống sẽ tự sinh)
                </label>
                <input
                  type="text"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-border px-3 py-2 text-sm font-mono"
                />
              </div>
              {error && <p className="text-xs text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                  Hủy
                </Button>
                <Button type="submit" disabled={saving} className="bg-red-600 hover:bg-red-700 text-white">
                  {saving ? "Đang tạo..." : "Tạo HLV"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Issued Coach Credentials */}
      {issued && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border-2 border-red-500">
            <h3 className="text-lg font-bold text-zinc-900 mb-2">Đã tạo tài khoản {issued.fullName}</h3>
            <div className="rounded-xl bg-muted border p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-zinc-500">Username:</span>
                <span className="font-mono font-bold text-red-600">{issued.username}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-zinc-500">Mật khẩu:</span>
                <span className="font-mono font-bold">{issued.password}</span>
              </div>
            </div>
            <div className="mt-4 flex gap-2">
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700 text-white"
                onClick={() => {
                  navigator.clipboard.writeText(
                    `HLV: ${issued.fullName}\nUsername: ${issued.username}\nPassword: ${issued.password}`,
                  )
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
              >
                {copied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
                {copied ? "Đã chép" : "Sao chép"}
              </Button>
              <Button variant="outline" onClick={() => setIssued(null)}>
                Đóng
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Coach Weekly Timetable Modal */}
      {timetableCoach && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-6xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
              <div>
                <h3 className="text-lg font-bold text-zinc-900">
                  Thời khóa biểu tuần · {timetableCoach.fullName}
                </h3>
                {timetableData && (
                  <p className="text-xs text-zinc-500">
                    Tuần từ <strong>{timetableData.weekStart}</strong> đến{" "}
                    <strong>{timetableData.weekEnd}</strong> (Sĩ số đã trừ học viên có phiếu xin nghỉ
                    được duyệt)
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {timetableData && (
                  <>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openCoachTimetable(
                          timetableCoach,
                          shiftWeekStr(timetableData.weekStart, -7),
                        )
                      }
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => openCoachTimetable(timetableCoach)}
                    >
                      Tuần này
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        openCoachTimetable(
                          timetableCoach,
                          shiftWeekStr(timetableData.weekStart, 7),
                        )
                      }
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </>
                )}
                <button
                  onClick={() => {
                    setTimetableCoach(null)
                    setTimetableData(null)
                  }}
                  className="text-zinc-400 hover:text-zinc-600 p-1"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {loadingTt || !timetableData ? (
              <div className="py-12 text-center text-sm text-zinc-400">
                Đang tải thời khóa biểu của {timetableCoach.fullName}...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-7 gap-2.5">
                {timetableData.days.map((day) => (
                  <div
                    key={day.date}
                    className={`rounded-xl border p-3 min-h-[180px] ${day.isToday ? "border-red-400 bg-red-50/30" : "border-border bg-muted/30"
                      }`}
                  >
                    <div className="pb-2 mb-2 border-b border-border flex items-center justify-between">
                      <span className="text-xs font-extrabold text-zinc-800">
                        {WEEKDAY_LABELS[day.weekday]}
                      </span>
                      <span className="text-[11px] font-mono text-zinc-500">
                        {day.date.slice(8, 10)}/{day.date.slice(5, 7)}
                      </span>
                    </div>
                    {day.slots.length === 0 ? (
                      <p className="text-xs text-zinc-300 italic text-center py-6">Trống</p>
                    ) : (
                      <div className="space-y-2">
                        {day.slots.map((slot) => (
                          <Link
                            key={`${slot.classId}-${slot.date}`}
                            href={`/coach/classes/${slot.classId}?date=${slot.date}`}
                            className="block rounded-lg border border-border bg-white p-2 text-xs hover:border-red-400"
                          >
                            <p className="font-bold text-red-700">
                              {slot.timeStart} – {slot.timeEnd}
                            </p>
                            <p className="font-semibold text-zinc-900 mt-0.5">{slot.className}</p>
                            {(slot.sessionStatus === "cancelled" || slot.sessionStatus === "moved") && (
                              <p className="text-red-700">
                                {slot.movedTo ? `Dời sang ${slot.movedTo.split("-").reverse().join("/")}` : "Đã hủy"}
                              </p>
                            )}
                            <p className="text-[11px] text-zinc-600 mt-1">
                              Sĩ số: <strong>{slot.effectiveHeadcount}</strong>
                              {slot.approvedLeaveCount > 0
                                ? ` (−${slot.approvedLeaveCount} nghỉ)`
                                : ""}
                            </p>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Delete Coach Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-zinc-900">Xác nhận xóa Huấn luyện viên</h3>
              <button
                onClick={() => setDeleteTarget(null)}
                className="text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-zinc-800 space-y-1">
              <p>
                Huấn luyện viên: <strong>{deleteTarget.fullName}</strong> (
                <span className="font-mono">@{deleteTarget.username}</span>)
              </p>
              <p>
                Số lớp đang phụ trách: <strong>{deleteTarget.classesCount} lớp</strong>
              </p>
            </div>

            {deleteTarget.classesCount > 0 && (
              <div className="space-y-2.5 rounded-xl border border-border bg-muted/40 p-3.5 text-xs">
                <p className="font-bold text-zinc-800">
                  HLV này đang phụ trách {deleteTarget.classesCount} lớp học. Chọn cách xử lý:
                </p>

                {coaches.filter((x) => x.id !== deleteTarget.id).length > 0 && (
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="coachDeleteMode"
                      checked={coachDeleteMode === "transfer"}
                      onChange={() => setCoachDeleteMode("transfer")}
                      className="mt-0.5 accent-red-600"
                    />
                    <div className="flex-1 space-y-1.5">
                      <span className="font-semibold text-zinc-900">
                        Chuyển các lớp đang dạy sang HLV khác
                      </span>
                      {coachDeleteMode === "transfer" && (
                        <select
                          value={transferCoachId}
                          onChange={(e) => setTransferCoachId(e.target.value)}
                          className="w-full rounded-xl border border-border bg-white px-3 py-1.5 text-xs font-medium"
                        >
                          {coaches
                            .filter((x) => x.id !== deleteTarget.id)
                            .map((other) => (
                              <option key={other.id} value={other.id}>
                                {other.fullName} (@{other.username})
                              </option>
                            ))}
                        </select>
                      )}
                    </div>
                  </label>
                )}

                <label className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="coachDeleteMode"
                    checked={coachDeleteMode === "delete_classes"}
                    onChange={() => setCoachDeleteMode("delete_classes")}
                    className="mt-0.5 accent-red-600"
                  />
                  <span className="font-semibold text-red-700">
                    Xóa luôn tất cả {deleteTarget.classesCount} lớp học do HLV này phụ trách
                  </span>
                </label>
              </div>
            )}

            {deleteCoachErr && (
              <p className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-600">
                {deleteCoachErr}
              </p>
            )}

            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTarget(null)}>
                Hủy
              </Button>
              <Button
                disabled={deletingCoach}
                onClick={handleConfirmDeleteCoach}
                className="bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                <Trash2 className="h-4 w-4 mr-1.5" />
                {deletingCoach ? "Đang xóa..." : "Xác nhận xóa HLV"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {resetCoach && (
        <div className="fixed inset-0 z-50 flex items-center justify-center training-modal-backdrop p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-zinc-900">Đổi mật khẩu · {resetCoach.fullName}</h3>
              <button onClick={() => setResetCoach(null)} className="text-zinc-400 hover:text-zinc-600">
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleResetPw} className="space-y-3">
              <input
                type="text"
                required
                minLength={6}
                placeholder="Mật khẩu mới (>= 6 ký tự)"
                value={newPw}
                onChange={(e) => setNewPw(e.target.value)}
                className="w-full rounded-xl border border-border px-3 py-2 text-sm font-mono"
              />
              {resetMsg && <p className="text-xs font-medium text-red-600">{resetMsg}</p>}
              <div className="flex justify-end gap-2">
                <Button type="submit" className="bg-red-600 hover:bg-red-700 text-white">
                  Cập nhật
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
