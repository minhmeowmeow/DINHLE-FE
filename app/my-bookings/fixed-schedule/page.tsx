'use client';

import { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft, Clock, MapPin, CheckCircle2,
  XCircle, SkipForward, RefreshCw, Receipt,
  AlertCircle, Loader2, Home, Settings2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/page-heading';
import { fixedScheduleApi } from '@/lib/api';
import { cn, formatVND } from '@/lib/utils';

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

interface OccurrenceDetail {
  id: string;
  date: string;
  dayLabel: string;
  timeStart: string;
  timeEnd: string;
  status: string;
  courtId: number;
  courtName: string;
  amountSnapshot: number;
  bookingId: string | null;
  bookingStatus: string | null;
}

interface ScheduleDetail {
  id: string;
  status: string;
  cycle: string;
  startDate: string;
  endDate: string;
  timeStart: string;
  timeEnd: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  paymentMethod: string;
  occurrenceCount: number;
  adjustmentLimit: number;
  adjustmentUsed: number;
  pricePerHourSnapshot: number;
  totalAmountSnapshot?: number | null;
  courtNames?: string[];
  hasVariableHours?: boolean;
  createdAt: string;
  court: {
    id: number;
    name: string;
    type: string;
    price: number;
    branch: { name: string; address: string };
  };
  occurrences: OccurrenceDetail[];
  adjustments?: AdjustmentNotice[];
  invoice: {
    id: string;
    code: string;
    totalSnapshot: number;
    status: string;
    paymentMethod: string;
  } | null;
}

interface AdjustmentNotice {
  id: string;
  occurrenceId?: string | null;
  type: string;
  note?: string | null;
  createdAt?: string;
}

// ═══════════════════════════════════════════════════════════════
// OCCURRENCE STATUS CONFIG
// ═══════════════════════════════════════════════════════════════

const OCC_STATUS: Record<string, {
  label: string;
  icon: React.ReactNode;
  rowClass: string;
  badgeClass: string;
}> = {
  scheduled: {
    label: 'Sắp diễn ra',
    icon: <Clock className="h-3.5 w-3.5" />,
    rowClass: 'bg-white',
    badgeClass: 'bg-red-50 text-red-700 border-red-100',
  },
  completed: {
    label: 'Hoàn thành',
    icon: <CheckCircle2 className="h-3.5 w-3.5" />,
    rowClass: 'bg-gray-50/50',
    badgeClass: 'bg-red-50 text-red-600 border-red-100',
  },
  skipped: {
    label: 'Đã bỏ qua',
    icon: <SkipForward className="h-3.5 w-3.5" />,
    rowClass: 'bg-gray-50/50 opacity-60',
    badgeClass: 'bg-gray-100 text-gray-500 border-gray-200',
  },
  rescheduled: {
    label: 'Đổi lịch',
    icon: <RefreshCw className="h-3.5 w-3.5" />,
    rowClass: 'bg-red-50/30',
    badgeClass: 'bg-red-50 text-red-600 border-red-100',
  },
  cancelled: {
    label: 'Đã hủy',
    icon: <XCircle className="h-3.5 w-3.5" />,
    rowClass: 'bg-red-50/30 opacity-60',
    badgeClass: 'bg-red-50 text-red-500 border-red-100',
  },
};

const ADJUST_REJECTED_MARKER = '[CUSTOMER_ADJUST_REQUEST_REJECTED]';

function extractRejectedReason(note?: string | null) {
  return (note || '').replace(ADJUST_REJECTED_MARKER, '').trim();
}

// ═══════════════════════════════════════════════════════════════
// PAGE
// ═══════════════════════════════════════════════════════════════

function canRequestBefore3Days(occurrence: { date: string; timeStart: string }) {
  const startAt = new Date(`${occurrence.date}T${occurrence.timeStart}:00+07:00`);
  return startAt.getTime() - Date.now() >= 3 * 24 * 60 * 60 * 1000;
}

function canAdjustOccurrence(occurrence: OccurrenceDetail, adjustmentLeft: number) {
  return (
    ['scheduled', 'rescheduled'].includes(occurrence.status) &&
    adjustmentLeft > 0 &&
    canRequestBefore3Days(occurrence)
  );
}

function ScheduleLoading() {
  return (
    <main className="grid min-h-screen place-items-center bg-background px-4">
      <div role="status" className="flex items-center gap-3 text-sm text-muted-foreground">
        <Loader2 aria-hidden className="size-5 text-primary motion-safe:animate-spin" />
        Đang tải chi tiết lịch cố định…
      </div>
    </main>
  );
}

function ScheduleUnavailable({ message }: { message: string }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-4">
      <div className="w-full max-w-sm space-y-4 rounded-xl border bg-card p-5 sm:p-6">
        <AlertCircle aria-hidden className="size-7 text-primary" />
        <PageHeading title="Không thể mở lịch cố định" description={message} />
        <Button asChild variant="outline">
          <Link href="/my-bookings">Về lịch đặt của tôi</Link>
        </Button>
      </div>
    </main>
  );
}

function ScheduleDetail({ scheduleId }: { scheduleId: string }) {
  const [schedule, setSchedule] = useState<ScheduleDetail | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<'all' | 'scheduled' | 'completed' | 'skipped'>('all');

  useEffect(() => {
    let active = true;
    fixedScheduleApi.getScheduleDetail(scheduleId)
      .then((detail) => {
        if (active) setSchedule(detail);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Không thể tải thông tin gói.');
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => { active = false; };
  }, [scheduleId]);

  if (!loaded) return <ScheduleLoading />;
  if (!schedule) return <ScheduleUnavailable message={loadError || 'Mở lại gói từ danh sách lịch đặt hoặc kiểm tra bạn đã đăng nhập đúng tài khoản.'} />;

  const filteredOccurrences = filter === 'all'
    ? schedule.occurrences
    : schedule.occurrences.filter((o) => o.status === filter);

  const adjustmentLeft = schedule.adjustmentLimit - schedule.adjustmentUsed;
  const hasAdjustableOccurrences = schedule.occurrences.some((occ) =>
    canAdjustOccurrence(occ, adjustmentLeft),
  );
  const rejectedAdjustments = (schedule.adjustments || []).filter((item) =>
    item.note?.startsWith(ADJUST_REJECTED_MARKER),
  );
  const courtNames = schedule.courtNames?.join(' / ') || schedule.court.name;
  const totalAmount = schedule.totalAmountSnapshot ?? schedule.invoice?.totalSnapshot;

  return (
    <main className="mx-auto min-h-screen max-w-3xl space-y-5 bg-background px-4 py-5 sm:py-7">
        <Button asChild variant="ghost" className="-ms-2 px-2 text-muted-foreground">
          <Link href="/my-bookings">
            <ArrowLeft aria-hidden className="size-4" />
            Lịch đặt của tôi
          </Link>
        </Button>
        <PageHeading
          title="Chi tiết lịch sân cố định"
          description={courtNames}
          actions={
            <span className={cn(
              'rounded-md border px-2.5 py-1.5 text-xs font-semibold',
              schedule.status === 'confirmed' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' :
              schedule.status === 'pending' ? 'border-amber-200 bg-amber-50 text-amber-900' :
              'bg-muted text-muted-foreground',
            )}>
              {schedule.status === 'confirmed' ? 'Đã xác nhận' :
               schedule.status === 'pending' ? 'Chờ thanh toán' :
               schedule.status}
            </span>
          }
        />
        {/* ── Thông tin gói ── */}
        <div className="space-y-4 rounded-xl border bg-card p-4 sm:p-5">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center shrink-0">
              <MapPin aria-hidden className="size-5 text-primary" />
            </div>
            <div className="min-w-0">
              <h2 className="font-semibold">Thông tin gói</h2>
              <p className="mt-0.5 break-words text-sm text-muted-foreground">{schedule.court.branch.name} · {schedule.court.type}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-sm tabular-nums sm:grid-cols-3">
            <InfoRow label="Chu kỳ" value={schedule.cycle === 'weekly' ? 'Hàng tuần' : 'Hàng tháng'} />
            <InfoRow label="Khung giờ" value={schedule.hasVariableHours ? 'Theo từng buổi' : `${schedule.timeStart} – ${schedule.timeEnd}`} />
            <InfoRow label="Từ ngày" value={schedule.startDate} />
            <InfoRow label="Đến ngày" value={schedule.endDate} />
            <InfoRow label="Tổng tiền" value={totalAmount == null ? 'Chưa có thông tin' : formatVND(totalAmount)} highlight />
            <InfoRow
              label="Điều chỉnh còn lại"
              value={`${adjustmentLeft}/${schedule.adjustmentLimit} lần`}
              highlight={adjustmentLeft > 0}
            />
          </dl>
        </div>

        {rejectedAdjustments.length > 0 && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-5 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-2">
                <p className="font-semibold">Yêu cầu đổi lịch của bạn đã bị từ chối</p>
                {rejectedAdjustments.slice(0, 3).map((item) => (
                  <div key={item.id} className="rounded-xl bg-white/70 p-3 text-xs">
                    <p>
                      <span className="font-semibold">Lý do: </span>
                      {extractRejectedReason(item.note) || 'Nhân viên chưa nhập lý do cụ thể.'}
                    </p>
                    {item.createdAt && (
                      <p className="mt-1 text-red-500/80">
                        {new Date(item.createdAt).toLocaleString('vi-VN')}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── Invoice ── */}
        {schedule.invoice && (
          <div className="rounded-xl border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Receipt aria-hidden className="size-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold">Hóa đơn</h2>
              </div>
              <span className={cn(
                'text-xs px-2.5 py-1 rounded-full border font-medium',
                schedule.invoice.status === 'paid'
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-200 bg-amber-50 text-amber-900',
              )}>
                {schedule.invoice.status === 'paid' ? 'Đã thanh toán' :
                 schedule.invoice.status === 'deposited' ? 'Đã cọc' : 'Chưa thanh toán'}
              </span>
            </div>
            <p translate="no" className="mt-2 break-words text-sm tabular-nums text-muted-foreground">{schedule.invoice.code}</p>
          </div>
        )}

        {/* ── Occurrences ── */}
        <section aria-labelledby="schedule-occurrences" className="overflow-hidden rounded-xl border bg-card">
          {/* Header + filter */}
          <div className="border-b px-4 pb-3 pt-4 sm:px-5">
            <h2 className="mb-3 text-base font-bold" id="schedule-occurrences">
              Danh sách buổi ({schedule.occurrences.length} buổi)
            </h2>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc buổi đặt sân">
              {(['all', 'scheduled', 'completed', 'skipped'] as const).map((f) => (
                <Button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  variant={filter === f ? 'default' : 'outline'}
                  onClick={() => setFilter(f)}
                  className="tabular-nums"
                >
                  {f === 'all'       ? `Tất cả (${schedule.occurrences.length})` :
                   f === 'scheduled' ? `Sắp tới (${schedule.occurrences.filter(o => o.status === 'scheduled').length})` :
                   f === 'completed' ? `Hoàn thành (${schedule.occurrences.filter(o => o.status === 'completed').length})` :
                   `Bỏ qua (${schedule.occurrences.filter(o => o.status === 'skipped').length})`}
                </Button>
              ))}
            </div>
          </div>

          {/* List */}
          <div className="divide-y sm:max-h-[500px] sm:overflow-y-auto">
            {filteredOccurrences.length === 0 ? (
              <p role="status" className="py-10 text-center text-sm text-muted-foreground">
                Không có buổi nào
              </p>
            ) : (
              filteredOccurrences.map((occ, idx) => {
                const cfg = OCC_STATUS[occ.status] || OCC_STATUS.scheduled;
                const isOriginalCourt = occ.courtId === schedule.court.id;
                return (
                  <div key={occ.id} className={cn('flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:px-5', cfg.rowClass)}>
                    {/* Index */}
                    <div className="grid size-7 shrink-0 place-items-center rounded-full bg-muted text-xs font-bold tabular-nums text-muted-foreground">
                      {idx + 1}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1 basis-32 tabular-nums">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-sm font-semibold text-gray-800">{occ.dayLabel}</span>
                        <span className="text-xs text-muted-foreground">{occ.date}</span>
                        {!isOriginalCourt && (
                          <span className="text-xs px-1.5 py-0.5 bg-red-50 text-red-500 rounded border border-red-100">
                            {occ.courtName}
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-muted-foreground">
                        {occ.timeStart} – {occ.timeEnd}
                        {occ.amountSnapshot > 0 && (
                          <span className="ml-2">{formatVND(occ.amountSnapshot)}</span>
                        )}
                      </p>
                    </div>

                    {/* Status badge */}
                    <span className={cn('inline-flex items-center gap-1 px-2 py-1 rounded-lg text-xs font-medium border shrink-0', cfg.badgeClass)}>
                      {cfg.icon}
                      {cfg.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </section>

        {/* ── Actions ── */}
        <div className="flex flex-wrap gap-2 pb-6">
          {/* ✨ Nút điều chỉnh - chỉ hiện khi gói còn active và còn quota */}
          {['pending', 'deposited', 'confirmed'].includes(schedule.status) &&
           adjustmentLeft > 0 && !hasAdjustableOccurrences && (
            <p className="min-h-11 basis-full rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              Không còn buổi nào đủ điều kiện điều chỉnh trước 3 ngày
            </p>
          )}

          {['pending', 'deposited', 'confirmed'].includes(schedule.status) &&
           hasAdjustableOccurrences && (
            <Button asChild>
              <Link href={`/my-bookings/adjust?scheduleId=${encodeURIComponent(scheduleId)}`}>
                <Settings2 className="size-4" aria-hidden />
                Điều chỉnh lịch
              </Link>
            </Button>
          )}

          <Button asChild variant="outline">
            <Link href="/">
              <Home className="size-4" aria-hidden />
              Trang chủ
            </Link>
          </Button>
        </div>
    </main>
  );
}

function ScheduleDetailRoute() {
  const scheduleId = useSearchParams().get('scheduleId')?.trim();
  if (!scheduleId) return <ScheduleUnavailable message="Chọn một gói trong danh sách lịch đặt để xem chi tiết." />;
  return <ScheduleDetail key={scheduleId} scheduleId={scheduleId} />;
}

export default function ScheduleDetailPage() {
  return (
    <Suspense fallback={<ScheduleLoading />}>
      <ScheduleDetailRoute />
    </Suspense>
  );
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

function InfoRow({ label, value, highlight }: { label: string; value: string; highlight?: boolean }) {
  return (
    <div>
      <dt className="mb-0.5 text-xs text-muted-foreground">{label}</dt>
      <dd className={cn('text-sm font-semibold', highlight ? 'text-primary' : 'text-foreground')}>
        {value}
      </dd>
    </div>
  );
}
