"use client"

import { Suspense, useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { CheckCircle2, Loader2, Mail, MessageCircle, Phone, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { TrainingPagination } from "@/components/training/training-pagination"
import { useLiveRefresh } from "@/hooks/use-live-refresh"
import { consultationApi, consultationLabels, formatTrialDate, type Consultation, type ConsultationStatus } from "@/lib/training-consultations"

export default function TrainingConsultationsPage() {
  return <Suspense><TrainingConsultations /></Suspense>
}

function TrainingConsultations() {
  const requestId = useSearchParams().get("id")
  const [items, setItems] = useState<Consultation[]>([])
  const [status, setStatus] = useState("")
  const [type, setType] = useState("")
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const generation = useRef(0)
  const load = useCallback(async (background = false) => {
    const request = ++generation.current
    if (!background) { setLoading(true); setError("") }
    const result = requestId
      ? await consultationApi.list(1, "", "", requestId)
      : await consultationApi.list(page, status, type)
    if (request !== generation.current) return
    if (result.success && result.data) { setItems(result.data.items); setTotal(result.data.total); setPageSize(result.data.pageSize); setError("") }
    else if (!background) setError(result.message || "Không tải được yêu cầu tư vấn.")
    setLoading(false)
  }, [page, status, type, requestId])
  useEffect(() => { void load() }, [load])
  useLiveRefresh(() => load(true), 15000, !loading && page === 1)
  return <div className="space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div><h1 className="text-3xl font-bold">Tư vấn tuyển sinh</h1><p className="mt-2 text-base text-muted-foreground">Yêu cầu đăng ký từ website và tài khoản học thử, kèm thông tin học viên và người liên hệ.</p></div>
      <Button variant="outline" onClick={() => load()} disabled={loading} className="h-12 text-base"><RefreshCw className={`mr-2 h-5 w-5 ${loading ? "animate-spin" : ""}`} />Làm mới</Button>
    </div>
    {requestId ? (
      <Button asChild variant="outline"><Link href="/admin/training/consultations">Xem tất cả yêu cầu</Link></Button>
    ) : <div className="flex flex-wrap items-center gap-4 rounded-2xl border bg-white p-5">
      <label htmlFor="consultation-status" className="font-semibold">Tình trạng</label>
      <select id="consultation-status" value={status} onChange={e => { setStatus(e.target.value); setPage(1) }} className="h-12 rounded-xl border border-input bg-white px-4 text-base"><option value="">Tất cả yêu cầu</option>{Object.entries(consultationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      <span className="text-base text-muted-foreground">{total} yêu cầu</span>
      <label htmlFor="consultation-type" className="font-semibold">Loại đăng ký</label><select id="consultation-type" value={type} onChange={e => { setType(e.target.value); setPage(1) }} className="h-12 rounded-xl border border-input bg-white px-4 text-base"><option value="">Tất cả</option><option value="trial">Đăng ký học thử</option><option value="course">Gói học chính thức / tư vấn chung</option></select>
    </div>}
    {error && <p role="alert" className="rounded-xl border border-primary/20 bg-accent p-4 text-primary">{error}</p>}
    {loading && <p className="flex items-center gap-3 py-4 text-muted-foreground"><Loader2 className="h-5 w-5 animate-spin" />Đang tải yêu cầu…</p>}
    {!loading && !error && items.length === 0 && <div className="rounded-2xl border bg-white p-12 text-center"><MessageCircle className="mx-auto mb-4 h-10 w-10 text-primary" /><p className="text-lg font-semibold">Chưa có yêu cầu trong danh sách này</p><p className="mt-2 text-muted-foreground">Yêu cầu gửi thành công trên website sẽ xuất hiện tại đây.</p></div>}
    <div className="grid gap-5 xl:grid-cols-2">{items.map(item => <ConsultationCard key={item.id} item={item} onSaved={load} />)}</div>
    {!requestId && total > 0 && (
      <div className="rounded-2xl border bg-white overflow-hidden">
        <TrainingPagination
          page={page}
          totalPages={Math.max(1, Math.ceil(total / pageSize))}
          totalItems={total}
          pageSize={pageSize}
          onPageChange={setPage}
          itemLabel="yêu cầu tư vấn"
        />
      </div>
    )}
  </div>
}

function ConsultationCard({ item, onSaved }: { item: Consultation; onSaved: () => Promise<void> }) {
  const [status, setStatus] = useState<ConsultationStatus>(item.status)
  const [note, setNote] = useState(item.internalNote || "")
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [saved, setSaved] = useState(false)
  const save = async () => {
    setSaving(true); setError(""); setSaved(false)
    const result = await consultationApi.update(item.id, { status, internalNote: note })
    if (result.success) { setSaved(true); await onSaved(); window.dispatchEvent(new Event("bh-notifications-refresh")) }
    else setError(result.message || "Không lưu được thay đổi.")
    setSaving(false)
  }
  return <article className="min-w-0 space-y-5 rounded-2xl border bg-white p-6">
    <div className="flex flex-wrap items-center gap-2"><span className="rounded-full bg-primary px-3 py-1 text-sm font-bold text-white">{item.isTrial ? "ĐĂNG KÝ HỌC THỬ" : "TƯ VẤN KHÓA HỌC"}</span><span className="text-sm text-muted-foreground">{item.source === 'account_creation' ? 'Admin cấp tài khoản học thử' : item.source === 'package_change' ? 'Chuyển tài khoản sang gói học thử' : 'Đăng ký từ website'}</span></div>
    <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-4"><p><span className="text-muted-foreground">Học viên: </span><strong>{item.studentName || "Chưa cung cấp"}</strong></p>{item.studentDateOfBirth && <p>Ngày sinh: <strong>{new Date(item.studentDateOfBirth).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}</strong></p>}<p><span className="text-muted-foreground">Tài khoản đăng ký: </span><strong>{item.accountUsername || "Khách chưa đăng nhập"}</strong></p><p><span className="text-muted-foreground">Người liên hệ: </span><strong>{item.fullName}</strong>{item.contactRelationship && ` · ${{ self: 'Học viên', parent: 'Phụ huynh', guardian: 'Người giám hộ', other: 'Người liên hệ khác' }[item.contactRelationship]}`}</p></div>
    <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{item.fullName}</h2><p className="mt-1 text-sm text-muted-foreground">{new Date(item.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" })}</p></div><span className={`rounded-full px-3 py-1 text-sm font-semibold ${item.status === "new" ? "bg-primary text-white" : "bg-accent text-primary"}`}>{consultationLabels[item.status]}</span></div>
    <div className="space-y-3"><a href={`tel:${item.phone}`} className="flex min-h-11 items-center gap-3 font-bold text-primary"><Phone className="h-5 w-5" />{item.phone}</a>{item.email && <a href={`mailto:${item.email}`} className="flex min-h-11 items-center gap-3 break-all text-primary"><Mail className="h-5 w-5 shrink-0" />{item.email}</a>}</div>
    <div className="space-y-2 rounded-xl bg-muted p-4"><p><span className="text-muted-foreground">Gói: </span><strong>{item.packageName || "Cần tư vấn chọn gói"}</strong></p>{item.trialTitle ? <div className="rounded-xl border border-primary/20 bg-white p-4"><p className="font-bold text-primary">Đăng ký học thử: {item.trialTitle}</p>{item.trialStartsAt && <p className="mt-2">Lịch khách đã chọn: {formatTrialDate(item.trialStartsAt)}</p>}</div> : <p><span className="text-muted-foreground">Lớp: </span><strong>{item.className || "Cần tư vấn chọn lớp"}</strong></p>}{item.message && <p className="whitespace-pre-wrap break-words border-t pt-3 leading-relaxed">{item.message}</p>}</div>
    <label className="block font-semibold">Cập nhật tình trạng<select value={status} onChange={e => { setStatus(e.target.value as ConsultationStatus); setSaved(false) }} disabled={saving} className="mt-2 h-12 w-full rounded-xl border border-input bg-white px-3 text-base">{Object.entries(consultationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
    <label className="block font-semibold">Ghi chú tư vấn nội bộ<Textarea value={note} onChange={e => { setNote(e.target.value); setSaved(false) }} maxLength={2000} disabled={saving} rows={3} className="mt-2 text-base md:text-base font-normal" placeholder="Kết quả liên hệ, lịch hẹn hoặc nhu cầu đã trao đổi…" /></label>
    {error && <p role="alert" className="text-primary">{error}</p>}
    <div className="flex flex-wrap items-center gap-4"><Button onClick={save} disabled={saving} className="h-12 text-base">{saving && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}Lưu tư vấn</Button>{saved && <span role="status" className="flex items-center gap-2 text-primary"><CheckCircle2 className="h-5 w-5" />Đã lưu</span>}</div>
    <p className="break-all text-xs text-muted-foreground">Mã yêu cầu: {item.id}</p>
  </article>
}
