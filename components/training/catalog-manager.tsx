"use client"

import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react"
import { CalendarPlus, Edit3, Loader2, RefreshCw, Trash2 } from "lucide-react"
import { formatCurrencyVND, trainingApi, type CoachItem, type TrainingScheduleRequest } from "@/lib/training-api"
import { branchApi, courtApi, type ApiBranch, type ApiCourt } from "@/lib/api"
import { ClassScheduleTimeline, trainingWeekStart, useTrainingSchedulePreview } from "@/components/training/class-schedule-timeline"
import { TrainingPagination, useTrainingPagination } from "@/components/training/training-pagination"
import { getBusinessDate } from "@/lib/utils"
import {
  formatTrialDate,
  toVietnamLocalInput,
  trialLessonApi,
  type ManagedTrialLesson,
} from "@/lib/training-consultations"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { useCurrentTime, useLiveRefresh } from "@/hooks/use-live-refresh"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"

const selectStyle = "h-12 w-full rounded-xl border border-input bg-white px-3 text-base"

export function TrainingCatalogManager({
  onChanged,
  openCreateInitially = false,
  heading: Heading = "h2",
}: {
  onChanged?: () => Promise<void>
  openCreateInitially?: boolean
  heading?: "h1" | "h2"
}) {
  const [lessons, setLessons] = useState<ManagedTrialLesson[]>([])
  const [editorOpen, setEditorOpen] = useState(openCreateInitially)
  const [editingItem, setEditingItem] = useState<ManagedTrialLesson | undefined>(undefined)
  const [removal, setRemoval] = useState<{ id: number; name: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [deleteError, setDeleteError] = useState("")
  const [notice, setNotice] = useState("")
  const now = useCurrentTime()
  const lessonPager = useTrainingPagination(lessons, 10)

  const load = useCallback(async (background = false) => {
    if (!background) setLoading(true)
    const trial = await trialLessonApi.list()
    if (trial.success && trial.data) {
      setLessons(trial.data)
      setError("")
    } else if (!background) {
      setError(trial.message || "Không tải được danh sách lịch học thử.")
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useLiveRefresh(() => load(true), 15000, !editorOpen && !removal && !saving && !loading)

  const saved = async () => {
    setEditorOpen(false)
    setEditingItem(undefined)
    setNotice("Đã lưu lịch học thử.")
    await Promise.all([load(), onChanged?.()])
  }

  const remove = async () => {
    if (!removal || saving) return
    setSaving(true)
    setDeleteError("")
    const result = await trialLessonApi.remove(removal.id)
    if (result.success) {
      setRemoval(null)
      setNotice("Đã xóa lịch học thử khỏi tuyển sinh.")
      await Promise.all([load(), onChanged?.()])
    } else {
      setDeleteError(result.message || "Không xóa được lịch học thử.")
    }
    setSaving(false)
  }

  return (
    <section aria-labelledby="training-admin-title">
      <div className="rounded-2xl border bg-card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <Heading id="training-admin-title" className="text-2xl font-bold">
              Quản lý lịch học thử
            </Heading>
            <p className="mt-1 text-sm text-muted-foreground">
              Lịch sắp diễn ra đã công bố sẽ xuất hiện trên trang Đăng ký học.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button
              className="h-12 text-base"
              disabled={loading}
              onClick={() => {
                setEditingItem(undefined)
                setEditorOpen(true)
              }}
            >
              <CalendarPlus className="mr-2 h-5 w-5" />
              Thêm lịch học thử
            </Button>
            <Button variant="outline" disabled={loading} onClick={() => load()} className="h-12 bg-white text-base">
              <RefreshCw className={`mr-2 h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Làm mới
            </Button>
          </div>
        </div>

        {notice && <p role="status" className="mt-4 text-primary font-semibold">{notice}</p>}
        {error && (
          <p role="alert" className="mt-4 rounded-xl border border-primary/20 bg-white p-4 text-primary">
            {error}
          </p>
        )}
        {loading && (
          <p className="mt-5 flex items-center gap-2">
            <Loader2 className="h-5 w-5 animate-spin" />
            Đang tải lịch học thử…
          </p>
        )}

        {!loading && (
          <div className="mt-5 grid gap-4 xl:grid-cols-2">
            {!error && !lessons.length && (
              <p className="rounded-2xl bg-white p-6">
                Chưa có lịch học thử nào. Bấm <strong>Thêm lịch học thử</strong> để công bố buổi trải nghiệm.
              </p>
            )}
            {lessonPager.paginatedItems.map((lesson) => (
              <article key={lesson.id} className="space-y-3 rounded-2xl border bg-white p-5">
                <div className="flex flex-wrap justify-between gap-3">
                  <h3 className="text-xl font-bold">{lesson.title}</h3>
                  <span className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-primary">
                    {!lesson.isPublished
                      ? "Bản nháp"
                      : Date.parse(lesson.endsAt) <= now
                        ? "Đã kết thúc"
                        : Date.parse(lesson.startsAt) <= now
                          ? "Đang diễn ra"
                          : "Đang công bố"}
                  </span>
                </div>
                <p className="font-semibold text-primary">{formatTrialDate(lesson.startsAt)}</p>
                <p className="text-muted-foreground">Kết thúc: {formatTrialDate(lesson.endsAt)}</p>
                <p>
                  {lesson.package.name} · {lesson.location}
                </p>
                <p className="text-base">
                  Tối đa {lesson.capacity} học viên ·{" "}
                  {lesson.fee ? formatCurrencyVND(lesson.fee) : "Miễn phí"} ·{" "}
                  {lesson._count.consultations} đăng ký
                </p>
                <div className="flex flex-wrap gap-3">
                  <Button
                    variant="outline"
                    className="h-11"
                    onClick={() => {
                      setEditingItem(lesson)
                      setEditorOpen(true)
                    }}
                  >
                    <Edit3 className="mr-2 h-4 w-4" />
                    Sửa lịch
                  </Button>
                  <Button
                    variant="ghost"
                    className="h-11 text-primary"
                    onClick={() => {
                      setDeleteError("")
                      setRemoval({ id: lesson.id, name: lesson.title })
                    }}
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Xóa lịch
                  </Button>
                </div>
              </article>
            ))}
          </div>
        )}
        {!loading && lessonPager.totalItems > 0 && (
          <div className="mt-5 rounded-xl border bg-white overflow-hidden">
            <TrainingPagination
              page={lessonPager.page}
              totalPages={lessonPager.totalPages}
              totalItems={lessonPager.totalItems}
              pageSize={lessonPager.pageSize}
              onPageChange={lessonPager.setPage}
              onPageSizeChange={lessonPager.setPageSize}
              itemLabel="lịch học thử"
              pageSizeOptions={[6, 10, 20, 50]}
            />
          </div>
        )}
      </div>

      <Dialog
        open={editorOpen}
        onOpenChange={(open) => {
          if (!open && !saving) setEditorOpen(false)
        }}
      >
        <DialogContent className="max-h-[90svh] overflow-y-auto sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle>
              {editingItem ? "Chỉnh sửa lịch học thử" : "Thêm lịch học thử mới"}
            </DialogTitle>
            <DialogDescription>
              Giờ Việt Nam (UTC+7). Khi công bố, lịch học thử sẽ giữ sân và xuất hiện trên trang đăng ký vào thời gian tuyển sinh.
            </DialogDescription>
          </DialogHeader>
          <TrialForm
            key={`trial-${editingItem?.id || "new"}`}
            item={editingItem}
            onSaved={saved}
            onBusy={setSaving}
          />
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={!!removal}
        onOpenChange={(open) => {
          if (!open && !saving) setRemoval(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Xóa {removal?.name}?</AlertDialogTitle>
            <AlertDialogDescription>
              Lịch học thử sẽ không còn hiển thị cho khách. Các yêu cầu đăng ký đã gửi vẫn được giữ trong Tư vấn tuyển sinh.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deleteError && <p role="alert" className="text-primary">{deleteError}</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={saving}>Quay lại</AlertDialogCancel>
            <AlertDialogAction
              disabled={saving}
              onClick={(event) => {
                event.preventDefault()
                void remove()
              }}
            >
              {saving ? "Đang xóa…" : "Xóa khỏi tuyển sinh"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  )
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-base font-semibold">
        {label}
      </label>
      {children}
    </div>
  )
}

function TrialForm({
  item,
  onSaved,
  onBusy,
}: {
  item?: ManagedTrialLesson
  onSaved: () => Promise<void>
  onBusy: (busy: boolean) => void
}) {
  const [audience, setAudience] = useState<"kid" | "adult">(item?.audience || "kid")
  const [title, setTitle] = useState(item?.title || "")
  const [startsAt, setStartsAt] = useState(item ? toVietnamLocalInput(item.startsAt) : "")
  const [endsAt, setEndsAt] = useState(item ? toVietnamLocalInput(item.endsAt) : "")
  const [branchId, setBranchId] = useState(item?.court?.branchId ?? 0)
  const [courtId, setCourtId] = useState(item?.courtId ?? 0)
  const [coachId, setCoachId] = useState(item?.coachId ?? "")
  const [resources, setResources] = useState<{ branches: ApiBranch[]; courts: ApiCourt[]; coaches: CoachItem[] }>()
  const [weekSelection, setWeekSelection] = useState<{ date: string; weekStart: string }>()
  const [capacity, setCapacity] = useState(String(item?.capacity || 12))
  const [fee, setFee] = useState(String(item?.fee ?? 0))
  const [description, setDescription] = useState(item?.description || "")
  const [published, setPublished] = useState(item?.isPublished ?? true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const now = useCurrentTime()
  const today = getBusinessDate(new Date(now))
  const date = startsAt.slice(0, 10)
  const timeStart = startsAt.slice(11)
  const timeEnd = endsAt.slice(11)
  const validHours = Boolean(date && date === endsAt.slice(0, 10) && timeStart && timeEnd && timeStart < timeEnd)
  const firstWeek = trainingWeekStart(date && date < today ? date : today)
  const weekStart = weekSelection?.date === date ? weekSelection.weekStart : trainingWeekStart(date || today)
  const scheduleRequest = useMemo<TrainingScheduleRequest | null>(() => (
    branchId && courtId && validHours ? {
      branchId, courtId, coachId: coachId || undefined, trialLessonId: item?.id,
      date, weekdays: [], timeStart, timeEnd, weekStart,
    } : null
  ), [branchId, courtId, coachId, item?.id, date, timeStart, timeEnd, weekStart, validHours])
  const schedule = useTrainingSchedulePreview(scheduleRequest)
  const needsCourt = !item || courtId !== (item.courtId ?? 0) || coachId !== (item.coachId ?? "") ||
    startsAt !== toVietnamLocalInput(item.startsAt) || endsAt !== toVietnamLocalInput(item.endsAt) ||
    (published && !item.isPublished)
  const enforceConflicts = published && needsCourt
  const scheduleBlocked = enforceConflicts && (schedule.loading || Boolean(schedule.error || schedule.data?.conflictCount))

  useEffect(() => {
    let active = true
    void Promise.all([branchApi.getAll(), courtApi.getAll({ includeUnavailable: true }), trainingApi.getCoaches()])
      .then(([branches, courts, coaches]) => {
        if (active) setResources({ branches: branches.filter((branch) => branch.code), courts, coaches })
      })
    return () => { active = false }
  }, [])

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (saving || scheduleBlocked) return
    setError("")
    const start = new Date(`${startsAt}+07:00`)
    const end = new Date(`${endsAt}+07:00`)
    if (
      title.trim().length < 2 ||
      !Number.isFinite(start.getTime()) ||
      !Number.isFinite(end.getTime()) ||
      end <= start
    ) {
      setError("Vui lòng nhập tiêu đề và giờ kết thúc sau giờ bắt đầu.")
      return
    }
    if (needsCourt && (!courtId || !validHours)) {
      setError("Chọn sân tập và giờ bắt đầu, kết thúc trong cùng một ngày.")
      return
    }
    if ((!item || startsAt !== toVietnamLocalInput(item.startsAt)) && start.getTime() <= Date.now()) {
      setError("Vui lòng chọn giờ bắt đầu trong tương lai theo giờ Việt Nam.")
      return
    }
    setSaving(true)
    onBusy(true)
    const selectedCourt = resources?.courts.find((court) => court.id === courtId)
    const selectedBranch = resources?.branches.find((branch) => branch.id === branchId)
    const selectedCoach = resources?.coaches.find((coach) => coach.id === coachId)
    const location = selectedCourt && selectedBranch && courtId !== item?.courtId
      ? `${selectedBranch.name} · ${selectedCourt.name}`
      : item?.location ?? ""
    const coachName = selectedCoach?.fullName ?? (coachId === (item?.coachId ?? "") ? item?.coachName : null)
    const payload = {
      audience,
      title: title.trim(),
      startsAt: item && startsAt === toVietnamLocalInput(item.startsAt) ? item.startsAt : start.toISOString(),
      endsAt: item && endsAt === toVietnamLocalInput(item.endsAt) ? item.endsAt : end.toISOString(),
      location,
      courtId: courtId || undefined,
      coachId: coachId || null,
      coachName: coachName || "",
      capacity: Number(capacity) || 12,
      fee: Number(fee) || 0,
      description: description.trim() || undefined,
      isPublished: published,
    }
    const result = item
      ? await trialLessonApi.update(item.id, payload)
      : await trialLessonApi.create(payload)
    if (result.success) await onSaved()
    else {
      setError(result.message || "Không lưu được lịch học thử.")
      if (result.status === 409) schedule.refresh()
    }
    setSaving(false)
    onBusy(false)
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <fieldset disabled={saving} className="space-y-4">
        <Field id="trial-audience" label="Nhóm đối tượng *">
          <select
            id="trial-audience"
            value={audience}
            onChange={(e) => setAudience(e.target.value as "kid" | "adult")}
            className={selectStyle}
          >
            <option value="kid">Lớp Nhí (Trẻ em)</option>
            <option value="adult">Lớp Lớn (Thanh thiếu niên &amp; Người lớn)</option>
          </select>
        </Field>
        <Field id="trial-title" label="Tiêu đề buổi học thử *">
          <Input
            id="trial-title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="VD: Học thử Lớp Nhí sáng Chủ nhật"
            className="h-12 text-base"
          />
        </Field>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field id="trial-start" label="Bắt đầu *">
            <Input
              id="trial-start"
              type="datetime-local"
              min={item ? undefined : toVietnamLocalInput(new Date(now + 60000).toISOString())}
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="h-12 text-base"
            />
          </Field>
          <Field id="trial-end" label="Kết thúc *">
            <Input
              id="trial-end"
              type="datetime-local"
              min={startsAt || undefined}
              required
              value={endsAt}
              onChange={(e) => setEndsAt(e.target.value)}
              className="h-12 text-base"
            />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field id="trial-branch" label="Cơ sở">
            <select id="trial-branch" value={branchId} className={selectStyle}
              onChange={(e) => { setBranchId(Number(e.target.value)); setCourtId(0); setError("") }}>
              <option value={0}>Chọn cơ sở</option>
              {resources?.branches.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}
            </select>
          </Field>
          <Field id="trial-court" label="Sân tập *">
            <select id="trial-court" value={courtId} required={needsCourt} disabled={!branchId} className={selectStyle}
              onChange={(e) => { setCourtId(Number(e.target.value)); setError("") }}>
              <option value={0}>Chọn sân</option>
              {resources?.courts.filter((court) => court.branchId === branchId).map((court) =>
                <option key={court.id} value={court.id}>{court.name}</option>)}
            </select>
          </Field>
        </div>
        {item && !item.courtId && (
          <p className="text-sm text-muted-foreground">Địa điểm đã ghi: {item.location}. Chọn sân để kiểm tra trùng lịch.</p>
        )}
        <div className="grid sm:grid-cols-3 gap-3">
          <Field id="trial-coach" label="HLV phụ trách">
            <select id="trial-coach" value={coachId} className={selectStyle}
              onChange={(e) => { setCoachId(e.target.value); setError("") }}>
              <option value="">{item?.coachName && !item.coachId ? item.coachName : "Chưa phân công"}</option>
              {resources?.coaches.map((coach) => <option key={coach.id} value={coach.id}>{coach.fullName}</option>)}
            </select>
          </Field>
          <Field id="trial-cap" label="Sĩ số tối đa">
            <Input
              id="trial-cap"
              type="number"
              min={1}
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
              className="h-12 text-base"
            />
          </Field>
          <Field id="trial-fee" label="Phí học thử (VNĐ)">
            <Input
              id="trial-fee"
              type="number"
              min={0}
              value={fee}
              onChange={(e) => setFee(e.target.value)}
              className="h-12 text-base"
            />
          </Field>
        </div>
        <Field id="trial-desc" label="Mô tả chi tiết">
          <Textarea
            id="trial-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="text-base"
          />
        </Field>
        <label className="flex items-center gap-3 text-base">
          <input
            type="checkbox"
            checked={published}
            onChange={(e) => setPublished(e.target.checked)}
            className="h-5 w-5 accent-primary"
          />
          Công bố lịch học thử trên trang đăng ký
        </label>
        {scheduleRequest && (
          <ClassScheduleTimeline
            weekStart={weekStart} currentWeekStart={firstWeek} today={today} date={date}
            timeStart={timeStart} timeEnd={timeEnd} weekdays={[]}
            preview={schedule.data} loading={schedule.loading} error={schedule.error}
            onWeekChange={(nextWeek) => setWeekSelection({ date, weekStart: nextWeek })}
            onRetry={schedule.refresh} enforceConflicts={enforceConflicts}
          />
        )}
      </fieldset>
      {error && <p role="alert" className="rounded-xl bg-accent p-4 text-primary">{error}</p>}
      <Button type="submit" disabled={saving || scheduleBlocked || (needsCourt && (!courtId || !validHours))} className="h-12 w-full text-base">
        {saving && <Loader2 className="mr-2 h-5 w-5 animate-spin" />}
        Lưu lịch học thử
      </Button>
    </form>
  )
}
