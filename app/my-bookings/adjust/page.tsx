'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft, Calendar, Clock, MapPin, CheckCircle2,
  XCircle, SkipForward, RefreshCw, AlertTriangle,
  Loader2, ChevronLeft, ChevronRight, Info, Shield,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn, formatSlotRange, generateTimeSlots, getBusinessDate } from '@/lib/utils';
import { useCurrentTime } from '@/hooks/use-live-refresh';
import { courtApi, fixedScheduleApi, type CourtSlotStatus } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { PageHeading } from '@/components/ui/page-heading';

// ═══════════════════════════════════════════════════════════════
// TYPES
// ═══════════════════════════════════════════════════════════════

type AdjustmentType = 'skip' | 'reschedule' | 'change_court';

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
  pricePerHourSnapshot?: number;
  latestAdjustment?: {
    type: string;
    oldDate?: string | null;
    newDate?: string | null;
    oldTimeStart?: string | null;
    oldTimeEnd?: string | null;
    newTimeStart?: string | null;
    newTimeEnd?: string | null;
    createdAt?: string;
  } | null;
}

interface ScheduleDetail {
  id: string;
  status: string;
  cycle: string;
  startDate: string;
  endDate: string;
  timeStart: string;
  timeEnd: string;
  occurrenceCount: number;
  adjustmentLimit: number;
  adjustmentUsed: number;
  pricePerHourSnapshot: number;
  courtNames?: string[];
  court: {
    id: number;
    name: string;
    type: string;
    branchId: number;
    branch: { name: string };
  };
  occurrences: OccurrenceDetail[];
  adjustments?: AdjustmentNotice[];
}

interface AdjustmentNotice {
  id: string;
  occurrenceId?: string | null;
  type: string;
  note?: string | null;
  createdAt?: string;
}

interface CourtOption {
  id: number;
  name: string;
  type: string;
  price: number;
  available: boolean;
}

// ═══════════════════════════════════════════════════════════════
// HELPERS
// ═══════════════════════════════════════════════════════════════

const OCC_STATUS_MAP: Record<string, { label: string; canAdjust: boolean; class: string }> = {
  scheduled:   { label: 'Sắp tới',    canAdjust: true,  class: 'bg-red-50 text-red-700 border-red-100' },
  rescheduled: { label: 'Đổi lịch',   canAdjust: true,  class: 'bg-red-50 text-red-700 border-red-100' },
  completed:   { label: 'Hoàn thành', canAdjust: false, class: 'bg-gray-100 text-gray-500 border-gray-200' },
  skipped:     { label: 'Bỏ qua',     canAdjust: false, class: 'bg-gray-100 text-gray-400 border-gray-200' },
  cancelled:   { label: 'Đã hủy',     canAdjust: false, class: 'bg-red-50 text-red-500 border-red-100' },
};

const ADJUST_PENDING_MARKER = '[CUSTOMER_ADJUST_REQUEST_PENDING]';
const ADJUST_REJECTED_MARKER = '[CUSTOMER_ADJUST_REQUEST_REJECTED]';
const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const monthFormatter = new Intl.DateTimeFormat('vi-VN', {
  month: 'long',
  year: 'numeric',
});

const compactDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  day: '2-digit',
  month: '2-digit',
});

function extractAdjustmentMessage(note?: string | null, marker = ADJUST_REJECTED_MARKER) {
  return (note || '').replace(marker, '').trim();
}

function parseDateKey(value: string) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getMonthStartKey(value: string) {
  const date = parseDateKey(value);
  return formatDateKey(new Date(date.getFullYear(), date.getMonth(), 1));
}

function shiftMonthKey(value: string, offset: number) {
  const date = parseDateKey(value);
  return formatDateKey(new Date(date.getFullYear(), date.getMonth() + offset, 1));
}

function buildCalendarDays(monthKey: string) {
  const firstDay = parseDateKey(monthKey);
  const calendarStart = new Date(firstDay);
  const mondayOffset = (firstDay.getDay() + 6) % 7;
  calendarStart.setDate(firstDay.getDate() - mondayOffset);

  return Array.from({ length: 42 }, (_, index) => {
    const day = new Date(calendarStart);
    day.setDate(calendarStart.getDate() + index);
    return day;
  });
}

function isSameMonth(date: Date, monthKey: string) {
  const anchor = parseDateKey(monthKey);
  return date.getMonth() === anchor.getMonth() && date.getFullYear() === anchor.getFullYear();
}

function canRequestBefore3Days(occurrence: OccurrenceDetail) {
  const startAt = new Date(`${occurrence.date}T${occurrence.timeStart}:00+07:00`);
  return startAt.getTime() - Date.now() >= 3 * 24 * 60 * 60 * 1000;
}

function canAdjustOccurrence(occurrence: OccurrenceDetail, adjustmentLeft: number) {
  return (
    OCC_STATUS_MAP[occurrence.status]?.canAdjust &&
    adjustmentLeft > 0 &&
    canRequestBefore3Days(occurrence)
  );
}

function timeToHour(value: string) {
  return Number(value.split(':')[0]) || 0;
}

function addHours(value: string, hours: number) {
  const nextHour = timeToHour(value) + hours;
  return `${String(nextHour).padStart(2, '0')}:00`;
}

function isTimeInRange(time: string, start: string, end: string) {
  const hour = timeToHour(time);
  return hour >= timeToHour(start) && hour < timeToHour(end);
}

function getMonday(date: Date) {
  const next = new Date(date);
  const mondayOffset = (next.getDay() + 6) % 7;
  next.setHours(0, 0, 0, 0);
  next.setDate(next.getDate() - mondayOffset);
  return next;
}

function shortDate(date: Date) {
  return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function AvailabilityWeekGrid({
  courtId,
  selectedOcc,
  lockedOccurrences = [],
  newDate,
  newTimeStart,
  newTimeEnd,
  minDate,
  onSelectSlot,
}: {
  courtId: number;
  selectedOcc: OccurrenceDetail;
  lockedOccurrences?: OccurrenceDetail[];
  newDate: string;
  newTimeStart: string;
  newTimeEnd: string;
  minDate: string;
  onSelectSlot: (date: string, start: string, end: string) => void;
}) {
  const originalDuration = Math.max(1, timeToHour(selectedOcc.timeEnd) - timeToHour(selectedOcc.timeStart));
  const [weekStart, setWeekStart] = useState(() => getMonday(parseDateKey(newDate || selectedOcc.date)));
  const [mobileDate, setMobileDate] = useState('');
  const [slotsByDate, setSlotsByDate] = useState<Record<string, Record<string, CourtSlotStatus>>>({});
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = new Date(weekStart);
    date.setDate(weekStart.getDate() + index);
    return date;
  }), [weekStart]);
  const weekEnd = days[6];
  const timeSlots = generateTimeSlots();
  const dayKeys = days.map(formatDateKey);
  const mobileDateKey = dayKeys.includes(mobileDate) ? mobileDate
    : dayKeys.includes(newDate) ? newDate
    : dayKeys.includes(selectedOcc.date) ? selectedOcc.date
    : dayKeys[0];

  useEffect(() => {
    if (!newDate) return;
    const selected = parseDateKey(newDate);
    setWeekStart((current) => {
      const selectedWeek = getMonday(selected);
      return selectedWeek.getTime() === current.getTime() ? current : selectedWeek;
    });
  }, [newDate]);

  useEffect(() => {
    let cancelled = false;

    const loadSlots = async () => {
      setLoading(true);
      setLoadError('');
      const next: Record<string, Record<string, CourtSlotStatus>> = {};
      let hadLoadError = false;

      for (const day of days) {
        const dateKey = formatDateKey(day);
        try {
          const slots = await courtApi.getSlots(courtId, dateKey);
          next[dateKey] = Object.fromEntries(slots.map(({ time, status }) => [time, status]));
        } catch {
          hadLoadError = true;
        }

      }

      lockedOccurrences.forEach((occurrence) => {
        if (
          occurrence.id === selectedOcc.id ||
          occurrence.courtId !== courtId ||
          !next[occurrence.date]
        ) {
          return;
        }

        for (
          let hour = timeToHour(occurrence.timeStart);
          hour < timeToHour(occurrence.timeEnd);
          hour += 1
        ) {
          const time = `${String(hour).padStart(2, '0')}:00`;
          if (next[occurrence.date]?.[time] && next[occurrence.date][time] !== 'training') {
            next[occurrence.date][time] = 'booked';
          }
        }
      });

      if (!cancelled) {
        setSlotsByDate(next);
        setLoadError(
          hadLoadError
            ? 'Một số ngày chưa tải được lịch trống.'
            : '',
        );
        setLoading(false);
      }
    };

    loadSlots();
    return () => { cancelled = true; };
  }, [courtId, days, lockedOccurrences, selectedOcc.id]);

  const isOriginalSlot = (dateKey: string, time: string) => (
    dateKey === selectedOcc.date &&
    isTimeInRange(time, selectedOcc.timeStart, selectedOcc.timeEnd)
  );

  const isSelectedSlot = (dateKey: string, time: string) => (
    dateKey === newDate &&
    Boolean(newTimeStart && newTimeEnd) &&
    isTimeInRange(time, newTimeStart, newTimeEnd)
  );

  const canSelectStart = (dateKey: string, start: string) => {
    const end = addHours(start, originalDuration);
    if (dateKey < minDate || timeToHour(end) > 22) return false;

    for (let hour = timeToHour(start); hour < timeToHour(end); hour += 1) {
      const time = `${String(hour).padStart(2, '0')}:00`;
      const status = slotsByDate[dateKey]?.[time];
      if (!status || status === 'training') return false;
      if (!isOriginalSlot(dateKey, time) && status !== 'available') return false;
    }
    return true;
  };

  const handleSelect = (dateKey: string, start: string) => {
    if (!canSelectStart(dateKey, start)) return;
    onSelectSlot(dateKey, start, addHours(start, originalDuration));
  };

  const renderSlot = (dateKey: string, time: string, mobile = false) => {
    const status = slotsByDate[dateKey]?.[time];
    const original = isOriginalSlot(dateKey, time);
    const selected = isSelectedSlot(dateKey, time);
    const selectable = canSelectStart(dateKey, time);
    const disabled = loading || !selectable;
    const label = status === 'training' ? 'Lịch học'
      : selected ? 'Đã chọn'
      : original ? 'Lịch gốc'
      : status === 'hold' ? 'Giữ chỗ'
      : status === 'past' ? 'Đã qua'
      : status === 'booked' ? 'Đã đặt'
      : selectable ? 'Trống'
      : 'Không khả dụng';

    return (
      <button
        key={`${dateKey}-${time}`}
        type="button"
        disabled={disabled}
        aria-pressed={selectable ? selected : undefined}
        aria-label={`${dateKey}, ${formatSlotRange(time)}, ${label}`}
        onClick={() => handleSelect(dateKey, time)}
        className={cn(
          'flex min-h-11 min-w-0 items-center justify-center rounded-md border px-1.5 py-1 text-xs font-semibold transition-colors disabled:cursor-not-allowed',
          mobile && 'flex-col gap-1 py-2',
          status === 'training' ? 'border-teal-300 bg-teal-50 text-teal-900'
            : selected ? 'border-primary bg-primary text-primary-foreground'
            : original ? 'border-sky-300 bg-sky-50 text-sky-950'
            : selectable ? 'border-emerald-200 bg-emerald-50 text-emerald-950 hover:border-emerald-600 hover:bg-emerald-100'
            : status === 'hold' ? 'border-amber-300 bg-court-hold text-amber-900'
            : status === 'booked' ? 'border-red-200 bg-red-50 text-red-900'
            : 'border-border bg-muted text-muted-foreground',
        )}
      >
        {mobile && <span className="text-sm tabular-nums">{formatSlotRange(time)}</span>}
        <span>{status === undefined && !mobile && !original && !selected ? '—' : label}</span>
      </button>
    );
  };

  return (
    <div className="min-w-0 rounded-xl border bg-card p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm font-bold">Lịch trống theo tuần</h3>
          <p className="mt-1 text-xs text-muted-foreground tabular-nums">{shortDate(weekStart)} – {shortDate(weekEnd)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setWeekStart((current) => {
              const next = new Date(current);
              next.setDate(current.getDate() - 7);
              return next;
            })}
            aria-label="Tuần trước"
          >
            <ChevronLeft className="size-4" aria-hidden />
          </Button>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setWeekStart((current) => {
              const next = new Date(current);
              next.setDate(current.getDate() + 7);
              return next;
            })}
            aria-label="Tuần sau"
          >
            <ChevronRight className="size-4" aria-hidden />
          </Button>
        </div>
      </div>

      {loadError && (
        <div role="alert" className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
          {loadError}
        </div>
      )}

      <div className="space-y-3 md:hidden">
        <div role="group" aria-label="Chọn ngày xem lịch điều chỉnh" className="grid grid-cols-4 gap-2 min-[530px]:grid-cols-7">
          {days.map((day, index) => (
            <Button
              key={dayKeys[index]}
              type="button"
              variant={mobileDateKey === dayKeys[index] ? 'default' : 'outline'}
              aria-pressed={mobileDateKey === dayKeys[index]}
              className="h-auto min-h-11 min-w-0 flex-col gap-0.5 px-1 py-1 text-xs tabular-nums"
              onClick={() => setMobileDate(dayKeys[index])}
            >
              <span>{WEEKDAY_LABELS[(day.getDay() + 6) % 7]}</span>
              <span>{shortDate(day)}</span>
            </Button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {timeSlots.map((time) => renderSlot(mobileDateKey, time, true))}
        </div>
      </div>
      <div className="hidden overflow-x-auto overscroll-x-contain md:block">
        <div className="min-w-[545px]">
          <div className="mb-1 grid grid-cols-[5rem_repeat(7,minmax(0,1fr))] gap-1">
            <div />
            {days.map((day) => {
              const dateKey = formatDateKey(day);
              return (
                <div key={dateKey} className="rounded-md bg-muted/65 py-1.5 text-center text-xs font-semibold text-muted-foreground tabular-nums">
                  <div>{WEEKDAY_LABELS[(day.getDay() + 6) % 7]}</div>
                  <div className={cn(dateKey === newDate ? 'text-red-700' : 'text-gray-900')}>{shortDate(day)}</div>
                </div>
              );
            })}
          </div>

          {timeSlots.map((time) => (
            <div key={time} className="mb-1 grid grid-cols-[5rem_repeat(7,minmax(0,1fr))] gap-1">
              <div className="flex items-center justify-end pr-1.5 text-xs text-muted-foreground tabular-nums">
                {formatSlotRange(time)}
              </div>
              {dayKeys.map((dateKey) => renderSlot(dateKey, time))}
            </div>
          ))}
        </div>
      </div>

      {loading && (
        <div role="status" className="mt-3 flex items-center gap-2 text-xs font-medium text-muted-foreground">
          <Loader2 className="size-3.5 motion-safe:animate-spin" aria-hidden />
          Đang tải lịch trống…
        </div>
      )}

      {newDate && newTimeStart && newTimeEnd && (
        <div role="status" className="mt-3 rounded-md border border-red-200 bg-accent px-3 py-2 text-xs text-muted-foreground">
          <span className="font-semibold">Đang chọn</span>
          <span className="ml-2 font-bold text-primary tabular-nums">{newDate} · {newTimeStart} – {newTimeEnd}</span>
        </div>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// PAGE
// ═══════════════════════════════════════════════════════════════

export default function AdjustSchedulePage() {
  const now = useCurrentTime(5000);
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const scheduleId = (searchParams.get('scheduleId') || params.id) as string;
  const initialOccurrenceId = searchParams.get('occurrenceId');

  const [schedule, setSchedule] = useState<ScheduleDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Occurrence đang được chọn để adjust
  const [selectedOcc, setSelectedOcc] = useState<OccurrenceDetail | null>(null);
  const [adjustType, setAdjustType] = useState<AdjustmentType | null>(null);

  // Form state cho reschedule/change_court
  const [newDate, setNewDate] = useState('');
  const [calendarMonth, setCalendarMonth] = useState('');
  const [newTimeStart, setNewTimeStart] = useState('');
  const [newTimeEnd, setNewTimeEnd] = useState('');
  const [newCourtId, setNewCourtId] = useState<number | null>(null);
  const [courtOptions, setCourtOptions] = useState<CourtOption[]>([]);
  const [loadingCourts, setLoadingCourts] = useState(false);
  const [checkingSlot, setCheckingSlot] = useState(false);
  const [slotAvailable, setSlotAvailable] = useState<boolean | null>(null);

  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [handledInitialOccurrenceId, setHandledInitialOccurrenceId] = useState('');

  useEffect(() => {
    if (scheduleId) fetchSchedule();
  }, [scheduleId]);

  useEffect(() => {
    if (!schedule || !initialOccurrenceId || selectedOcc || handledInitialOccurrenceId === initialOccurrenceId) return;
    setHandledInitialOccurrenceId(initialOccurrenceId);
    const occ = schedule.occurrences.find((item) => item.id === initialOccurrenceId);
    if (!occ) return;
    const adjustmentLeft = schedule.adjustmentLimit - schedule.adjustmentUsed;
    if (!canAdjustOccurrence(occ, adjustmentLeft)) {
      toast.error('Buổi này đã quá hạn 3 ngày hoặc không còn đủ điều kiện điều chỉnh');
      return;
    }
    setSelectedOcc(occ);
    setAdjustType('reschedule');
    setNewDate(occ.date);
    setCalendarMonth(getMonthStartKey(occ.date));
    setNewTimeStart(occ.timeStart);
    setNewTimeEnd(occ.timeEnd);
    setNewCourtId(null);
    setSlotAvailable(null);
    setReason('');
  }, [schedule, initialOccurrenceId, selectedOcc, handledInitialOccurrenceId]);

  // Khi chọn change_court → load danh sách sân cùng type
  useEffect(() => {
    if (adjustType === 'change_court' && schedule) {
      fetchSameCourts();
    }
  }, [adjustType]);

  const fetchSchedule = async () => {
    try {
      setLoading(true);
      const detail = await fixedScheduleApi.getScheduleDetail(scheduleId);
      if (!detail) throw new Error('Không tìm thấy gói đặt lịch');
      setSchedule(detail);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const fetchSameCourts = async () => {
    if (!schedule) return;
    try {
      setLoadingCourts(true);
      const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await fetch(
        `${API}/courts?branchId=${schedule.court.branchId}&type=${schedule.court.type}`,
      );
      const data = await res.json();
      const courts = (Array.isArray(data) ? data : data.data || []).map((c: any) => ({
        id: c.id,
        name: c.name,
        type: c.type,
        price: Number(c.price),
        available: c.available,
      }));
      setCourtOptions(courts.filter((c: CourtOption) => c.id !== schedule.court.id));
    } catch {
      toast.error('Không thể tải danh sách sân');
    } finally {
      setLoadingCourts(false);
    }
  };

  const handleSelectOccurrence = (occ: OccurrenceDetail) => {
    if (schedule && !canAdjustOccurrence(occ, schedule.adjustmentLimit - schedule.adjustmentUsed)) {
      toast.error('Buổi này phải được điều chỉnh trước giờ chơi ít nhất 3 ngày');
      return;
    }
    setSelectedOcc(occ);
    setAdjustType('reschedule');
    setNewDate(occ.date);
    setCalendarMonth(getMonthStartKey(occ.date));
    setNewTimeStart(occ.timeStart);
    setNewTimeEnd(occ.timeEnd);
    setNewCourtId(null);
    setSlotAvailable(null);
    setReason('');
  };

  const handleNewDateChange = (value: string) => {
    setNewDate(value);
    if (value) {
      setCalendarMonth(getMonthStartKey(value));
    }
    setSlotAvailable(null);
  };

  const handleCheckSlot = async (showToast = true) => {
    if (!selectedOcc || !newTimeStart || !newTimeEnd) return;
    const targetCourtId = adjustType === 'change_court'
      ? (newCourtId ?? selectedOcc.courtId)
      : selectedOcc.courtId;
    const targetDate = newDate || selectedOcc.date;
    const hasChosenTargetCourt = adjustType !== 'change_court' || Boolean(newCourtId);

    if (
      hasChosenTargetCourt &&
      targetCourtId === selectedOcc.courtId &&
      targetDate === selectedOcc.date &&
      newTimeStart === selectedOcc.timeStart &&
      newTimeEnd === selectedOcc.timeEnd
    ) {
      setSlotAvailable(true);
      return;
    }

    try {
      setCheckingSlot(true);
      setSlotAvailable(null);
      const data = await fixedScheduleApi.checkSlot({
        courtId: targetCourtId,
        date: targetDate,
        timeStart: newTimeStart,
        timeEnd: newTimeEnd,
      });
      if (adjustType === 'change_court' && Array.isArray(data.courts)) {
        setCourtOptions((prev) =>
          prev.map((court) => {
            const checked = data.courts.find((item: any) => item.id === court.id);
            return checked
              ? { ...court, available: Boolean(checked.available) }
              : court;
          }),
        );
      }

      if (!hasChosenTargetCourt) {
        setSlotAvailable(null);
        return;
      }

      const selectedCourt = data.courts?.find((court: any) => court.id === targetCourtId);
      const available = Boolean(selectedCourt?.available);
      data.conflicts ??= [{ time: 'Khung gio nay da bi dat' }];
      setSlotAvailable(available);
      if (showToast && available) {
        toast.success('Khung giờ này còn trống!');
      } else if (showToast) {
        toast.error(`Đã có người đặt: ${data.conflicts.map((c: any) => c.time).join(', ')}`);
      }
    } catch {
      setSlotAvailable(false);
      if (showToast) toast.error('Không thể kiểm tra slot');
    } finally {
      setCheckingSlot(false);
    }
  };

  useEffect(() => {
    if (!selectedOcc || !adjustType || adjustType === 'skip') {
      setSlotAvailable(null);
      setCheckingSlot(false);
      return;
    }

    if (schedule && !canAdjustOccurrence(selectedOcc, schedule.adjustmentLimit - schedule.adjustmentUsed)) {
      setSlotAvailable(null);
      setCheckingSlot(false);
      return;
    }

    if (!newDate || !newTimeStart || !newTimeEnd) {
      setSlotAvailable(null);
      setCheckingSlot(false);
      return;
    }

    const timer = window.setTimeout(() => {
      void handleCheckSlot(false);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [
    selectedOcc?.id,
    adjustType,
    newDate,
    newTimeStart,
    newTimeEnd,
    newCourtId,
    courtOptions.length,
  ]);

  const handleSubmit = async () => {
    if (!selectedOcc || !adjustType || !schedule) return;
    if (!canRequestBefore3Days(selectedOcc)) {
      toast.error('Yêu cầu đổi/hủy lịch cố định phải gửi trước buổi chơi ít nhất 3 ngày');
      return;
    }

    // Validate
    if (adjustType !== 'skip') {
      if (!newTimeStart || !newTimeEnd) {
        toast.error('Vui lòng nhập giờ mới');
        return;
      }
      if (adjustType === 'change_court' && !newCourtId) {
        toast.error('Vui lòng chọn sân mới');
        return;
      }
      if (slotAvailable === false) {
        toast.error('Khung giờ này đã bị đặt, vui lòng chọn ngày/giờ hoặc sân khác');
        return;
      }
      if (slotAvailable === null) {
        toast.error('Vui lòng chờ hệ thống tự kiểm tra lịch trùng trước khi xác nhận');
        return;
      }
    }

    try {
      setSubmitting(true);
      const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const token = localStorage.getItem('bh_token');
      const res = await fetch(
        `${API}/bookings/fixed/${scheduleId}/occurrences/${selectedOcc.id}/adjust-request`,
        {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            type: adjustType,
            ...(adjustType !== 'skip' && {
              newCourtId: adjustType === 'change_court' ? newCourtId : undefined,
              newDate: adjustType === 'reschedule' ? newDate : undefined,
              newTimeStart,
              newTimeEnd,
            }),
            reason: reason || undefined,
          }),
        },
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.message || 'Có lỗi xảy ra');
      }

      const typeLabel = {
        skip: 'Báo nghỉ',
        reschedule: 'Đổi ngày/giờ',
        change_court: 'Đổi sân',
      }[adjustType];

      toast.success(
        `Đã gửi yêu cầu ${typeLabel.toLowerCase()}. Nhân viên sẽ kiểm tra và xác nhận trước khi áp dụng.`,
      );

      // Reload + reset
      await fetchSchedule();
      setSelectedOcc(null);
      setAdjustType(null);
    } catch (err: any) {
      toast.error(err.message || 'Không thể điều chỉnh. Vui lòng thử lại!');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Loading / Error states ──
  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 text-red-600 animate-spin" />
      </div>
    );
  }

  if (error || !schedule) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center max-w-sm w-full">
          <AlertTriangle className="h-10 w-10 text-red-400 mx-auto mb-3" />
          <p className="text-sm text-gray-600 mb-4">{error || 'Không tìm thấy gói'}</p>
          <button
            onClick={() => router.push('/my-bookings')}
            className="text-sm text-red-600 font-medium hover:underline"
          >
            ← Quay về danh sách
          </button>
        </div>
      </div>
    );
  }

  const adjustmentLeft = schedule.adjustmentLimit - schedule.adjustmentUsed;
  const selectedOccCanAdjust = selectedOcc
    ? canAdjustOccurrence(selectedOcc, adjustmentLeft)
    : false;
  const adjustableOccs = schedule.occurrences.filter(
    (o) => canAdjustOccurrence(o, adjustmentLeft),
  );
  const rejectedAdjustments = (schedule.adjustments || []).filter((item) =>
    item.note?.startsWith(ADJUST_REJECTED_MARKER),
  );
  const pendingAdjustments = (schedule.adjustments || []).filter((item) =>
    item.note?.startsWith(ADJUST_PENDING_MARKER),
  );
  const minRescheduleDate = getBusinessDate(new Date(now));
  const activeCalendarMonth = calendarMonth || getMonthStartKey(newDate || selectedOcc?.date || schedule.startDate);
  const calendarDays = buildCalendarDays(activeCalendarMonth);
  const directRescheduleMode = Boolean(initialOccurrenceId && selectedOcc);
  const occurrencesByDate = schedule.occurrences.reduce((map, occurrence) => {
    const current = map.get(occurrence.date) || [];
    current.push(occurrence);
    map.set(occurrence.date, current);
    return map;
  }, new Map<string, OccurrenceDetail[]>());

  return (
    <main className="mx-auto min-h-screen max-w-7xl space-y-4 bg-background px-4 py-5 sm:py-7">
        <PageHeading
          title="Điều chỉnh lịch"
          description={`${schedule.courtNames?.join(' / ') || schedule.court.name} · ${schedule.court.branch.name}`}
          actions={
            <Button variant="outline" asChild>
              <Link href="/my-bookings">
                <ArrowLeft className="size-4" aria-hidden />
                Về trang lịch đặt
              </Link>
            </Button>
          }
        />
        {/* ── Quota info ── */}
        <div className={cn(
          'flex items-start gap-3 rounded-xl border p-4 text-sm',
          adjustmentLeft > 0
            ? 'bg-card text-foreground'
            : 'border-red-200 bg-red-50 text-red-800',
        )}>
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <div>
            {adjustmentLeft > 0 ? (
              <>
                <p className="font-semibold tabular-nums">Bạn còn {adjustmentLeft}/{schedule.adjustmentLimit} lượt điều chỉnh</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Mỗi lần điều chỉnh (báo nghỉ, đổi ngày, đổi sân) tính 1 lượt.
                  Phải gửi yêu cầu trước buổi chơi ít nhất 3 ngày để nhân viên có thời gian xác nhận.
                </p>
              </>
            ) : (
              <>
                <p className="font-semibold">Đã hết lượt điều chỉnh</p>
                <p className="text-xs mt-0.5 opacity-80">
                  Bạn đã dùng hết {schedule.adjustmentLimit} lần điều chỉnh của gói này.
                  Liên hệ nhân viên để được hỗ trợ.
                </p>
              </>
            )}
          </div>
        </div>

        {rejectedAdjustments.length > 0 && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div className="space-y-2">
                <p className="font-semibold">Yêu cầu đổi lịch của bạn đã bị từ chối</p>
                {rejectedAdjustments.slice(0, 3).map((item) => (
                  <div key={item.id} className="rounded-xl bg-white/70 p-3 text-xs">
                    <p>
                      <span className="font-semibold">Lý do: </span>
                      {extractAdjustmentMessage(item.note) || 'Nhân viên chưa nhập lý do cụ thể.'}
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

        {pendingAdjustments.length > 0 && (
          <div className="rounded-2xl border border-red-100 bg-red-50 p-4 text-sm text-red-700">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Bạn có {pendingAdjustments.length} yêu cầu đang chờ nhân viên duyệt</p>
                <p className="mt-0.5 text-xs opacity-80">
                  Khi nhân viên duyệt hoặc từ chối, trạng thái và lý do sẽ hiển thị tại đây.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className={cn("grid grid-cols-1 items-start gap-4", directRescheduleMode ? "lg:grid-cols-1" : "lg:grid-cols-12")}>
          {/* ── LEFT: Danh sách buổi ── */}
          {!directRescheduleMode && (
          <div className="min-w-0 lg:col-span-4">
            <div className="overflow-hidden rounded-xl border bg-card">
              <div className="border-b px-4 py-4 sm:px-5">
                <h2 className="flex items-center gap-2 font-heading text-base font-bold">
                  <Calendar className="size-4 shrink-0 text-primary" aria-hidden />
                  Chọn buổi muốn điều chỉnh
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {adjustableOccs.length} buổi có thể điều chỉnh
                </p>
              </div>

              <div className="divide-y divide-gray-50 max-h-[500px] overflow-y-auto">
                {schedule.occurrences.map((occ) => {
                  const cfg = OCC_STATUS_MAP[occ.status] || OCC_STATUS_MAP.scheduled;
                  const isSelected = selectedOcc?.id === occ.id;
                  const noticeOk = canRequestBefore3Days(occ);
                  const canAdjustOcc = canAdjustOccurrence(occ, adjustmentLeft);
                  return (
                    <button
                      key={occ.id}
                      type="button"
                      disabled={!canAdjustOcc}
                      aria-pressed={isSelected}
                      onClick={() => canAdjustOcc && handleSelectOccurrence(occ)}
                      className={cn(
                        'flex w-full items-center gap-3 border-l-2 border-transparent px-4 py-3 text-left transition-colors sm:px-5',
                        isSelected
                            ? 'border-l-primary bg-accent'
                          : canAdjustOcc
                          ? 'hover:bg-gray-50 cursor-pointer'
                            : 'cursor-not-allowed bg-muted/50',
                      )}
                    >
                      {/* Date badge */}
                      <div className={cn(
                        'w-10 h-10 rounded-xl flex flex-col items-center justify-center text-center shrink-0',
                        isSelected ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-600',
                      )}>
                        <span className="text-[10px] font-medium">{occ.dayLabel}</span>
                        <span className="text-sm font-bold leading-none">
                          {occ.date.split('-')[2]}
                        </span>
                      </div>

                      {/* Info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-sm font-semibold text-gray-800">{occ.date}</span>
                          <span className={cn(
                            'text-xs px-1.5 py-0.5 rounded border',
                            cfg.class,
                          )}>
                            {cfg.label}
                          </span>
                        </div>
                        <p className="mt-0.5 break-words text-xs text-muted-foreground tabular-nums">
                          {occ.courtName} · {occ.timeStart}–{occ.timeEnd}
                          {!noticeOk ? ' · Không thể đổi/hủy vì còn dưới 3 ngày' : ''}
                        </p>
                      </div>

                      {canAdjustOcc && (
                        <ChevronRight className={cn(
                          'h-4 w-4 shrink-0 transition-colors',
                          isSelected ? 'text-red-500' : 'text-gray-300',
                        )} />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
          )}

          {/* ── RIGHT: Form điều chỉnh ── */}
          <div className={cn("min-w-0", directRescheduleMode ? "lg:col-span-1" : "lg:col-span-8")}>
            {!selectedOcc ? (
              <div className="rounded-xl border bg-card p-8 text-center">
                <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                  <Calendar className="h-6 w-6 text-gray-400" />
                </div>
                <p className="text-sm text-gray-500">
                  Chọn một buổi trong danh sách để điều chỉnh.
                </p>
              </div>
            ) : (
              <div className="overflow-hidden rounded-xl border bg-card">
                {/* Selected occ header */}
                <div className="border-b bg-muted/45 px-4 py-4 sm:px-5">
                  <h2 className="font-heading text-base font-bold">Buổi đã chọn</h2>
                  <p className="mt-1 font-semibold tabular-nums">
                    {selectedOcc.dayLabel} · {selectedOcc.date}
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">
                    {selectedOcc.courtName} · {selectedOcc.timeStart}–{selectedOcc.timeEnd}
                  </p>
                  {selectedOcc.latestAdjustment && (
                    <div className="mt-3 grid gap-2 rounded-xl border border-red-100 bg-white/80 p-3 text-xs sm:grid-cols-2">
                      <div>
                        <p className="font-semibold uppercase text-gray-400">Lịch gốc</p>
                        <p className="mt-1 font-bold text-gray-800">
                          {selectedOcc.latestAdjustment.oldDate || selectedOcc.date}
                        </p>
                        <p className="text-gray-500">
                          {selectedOcc.latestAdjustment.oldTimeStart || selectedOcc.timeStart}
                          {' - '}
                          {selectedOcc.latestAdjustment.oldTimeEnd || selectedOcc.timeEnd}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold uppercase text-red-500">Đã đổi sang</p>
                        <p className="mt-1 font-bold text-red-700">
                          {selectedOcc.latestAdjustment.newDate || selectedOcc.date}
                        </p>
                        <p className="text-red-600">
                          {selectedOcc.latestAdjustment.newTimeStart || selectedOcc.timeStart}
                          {' - '}
                          {selectedOcc.latestAdjustment.newTimeEnd || selectedOcc.timeEnd}
                        </p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="space-y-4 p-4 sm:p-5">
                  {!selectedOccCanAdjust && (
                    <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <div>
                        <p className="font-semibold">Buổi này đã bị khóa điều chỉnh</p>
                        <p className="mt-0.5">
                          Yêu cầu đổi/hủy lịch cố định phải gửi trước giờ chơi ít nhất 3 ngày.
                        </p>
                      </div>
                    </div>
                  )}
                  {/* Chọn loại điều chỉnh */}
                  {!directRescheduleMode && (
                  <div className="space-y-2">
                    <h3 className="text-sm font-semibold text-foreground">
                      Loại điều chỉnh
                    </h3>
                    <div className="grid gap-2 md:grid-cols-3">
                      {[
                        {
                          type: 'skip' as AdjustmentType,
                          icon: <SkipForward className="size-4" aria-hidden />,
                          label: 'Báo nghỉ',
                          desc: 'Bỏ buổi này, không cần bù',
                          color: 'border-gray-300 text-gray-700',
                          activeColor: 'border-gray-500 bg-gray-50',
                        },
                        {
                          type: 'reschedule' as AdjustmentType,
                          icon: <RefreshCw className="size-4" aria-hidden />,
                          label: 'Đổi ngày/giờ',
                          desc: 'Chuyển sang ngày hoặc giờ khác',
                          color: 'border-red-200 text-red-700',
                          activeColor: 'border-red-500 bg-red-50',
                        },
                        {
                          type: 'change_court' as AdjustmentType,
                          icon: <MapPin className="size-4" aria-hidden />,
                          label: 'Đổi sân',
                          desc: `Đổi sang sân khác (cùng hạng ${schedule.court.type})`,
                          color: 'border-red-200 text-red-700',
                          activeColor: 'border-red-500 bg-red-50',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.type}
                          type="button"
                          disabled={!selectedOccCanAdjust}
                          aria-pressed={adjustType === opt.type}
                          onClick={() => {
                            if (!selectedOccCanAdjust) return;
                            setAdjustType(opt.type);
                            setSlotAvailable(null);
                          }}
                          className={cn(
                            'flex w-full items-start gap-3 rounded-lg border p-3 text-left transition-colors',
                            !selectedOccCanAdjust
                              ? 'cursor-not-allowed border-gray-100 bg-gray-50 opacity-60'
                              : adjustType === opt.type ? opt.activeColor : 'border-border hover:border-primary',
                          )}
                        >
                          <span className={cn(
                            'mt-0.5 shrink-0',
                            adjustType === opt.type ? opt.color : 'text-gray-400',
                          )}>
                            {opt.icon}
                          </span>
                          <div>
                            <p className={cn(
                              'text-sm font-semibold',
                              adjustType === opt.type ? '' : 'text-gray-700',
                            )}>
                              {opt.label}
                            </p>
                            <p className="text-xs text-gray-400 mt-0.5">{opt.desc}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                  )}

                  {/* Form theo loại */}
                  {adjustType === 'reschedule' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Ngày & giờ mới
                      </p>
                      <div className="space-y-3">
                        {!directRescheduleMode && (
                        <div className="rounded-2xl border border-gray-200 bg-white p-3">
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setCalendarMonth(shiftMonthKey(activeCalendarMonth, -1))}
                              className="h-8 w-8 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 flex items-center justify-center"
                              aria-label="Tháng trước"
                            >
                              <ChevronLeft className="h-4 w-4" />
                            </button>
                            <div className="text-center">
                              <p className="text-sm font-bold text-gray-900 capitalize">
                                {monthFormatter.format(parseDateKey(activeCalendarMonth))}
                              </p>
                              <p className="text-[11px] text-gray-400">Chọn ngày mới trên lịch</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => setCalendarMonth(shiftMonthKey(activeCalendarMonth, 1))}
                              className="h-8 w-8 rounded-xl border border-gray-200 text-gray-500 hover:bg-gray-50 flex items-center justify-center"
                              aria-label="Tháng sau"
                            >
                              <ChevronRight className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="mt-3 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-gray-400">
                            {WEEKDAY_LABELS.map((label) => (
                              <div key={label} className="py-1">{label}</div>
                            ))}
                          </div>

                          <div className="grid grid-cols-7 gap-1">
                            {calendarDays.map((day) => {
                              const dateKey = formatDateKey(day);
                              const dayOccurrences = occurrencesByDate.get(dateKey) || [];
                              const isCurrentMonth = isSameMonth(day, activeCalendarMonth);
                              const isSelectedDate = dateKey === newDate;
                              const isOriginalDate = dateKey === selectedOcc?.date;
                              const isPast = dateKey < minRescheduleDate;
                              const firstOccurrence = dayOccurrences[0];

                              return (
                                <button
                                  key={dateKey}
                                  type="button"
                                  disabled={isPast}
                                  onClick={() => handleNewDateChange(dateKey)}
                                  className={cn(
                                    'relative min-h-[58px] rounded-xl border p-1.5 text-left transition-colors',
                                    isSelectedDate && isOriginalDate
                                      ? 'border-red-500 bg-red-50 text-red-700 ring-2 ring-red-200'
                                      : isSelectedDate
                                      ? 'border-red-500 bg-red-50 text-red-700'
                                      : isOriginalDate
                                      ? 'border-red-500 bg-red-50 text-red-700'
                                      : dayOccurrences.length > 0
                                      ? 'border-red-200 bg-red-50 text-red-700 hover:border-red-300'
                                      : 'border-gray-100 bg-white text-gray-700 hover:border-gray-200 hover:bg-gray-50',
                                    !isCurrentMonth && 'opacity-45',
                                    isPast && 'cursor-not-allowed opacity-35 hover:bg-white',
                                  )}
                                >
                                  <span className="text-xs font-bold">{day.getDate()}</span>
                                  {dayOccurrences.length > 0 && (
                                    <span className="mt-1 flex items-center gap-1 text-[10px] font-semibold">
                                      <Clock className="h-2.5 w-2.5" />
                                      {firstOccurrence.timeStart}
                                    </span>
                                  )}
                                  {isOriginalDate && (
                                    <span className="mt-1 block text-[9px] font-bold uppercase tracking-wide">
                                      Lịch gốc
                                    </span>
                                  )}
                                  {isSelectedDate && !isOriginalDate && (
                                    <span className="mt-1 block text-[9px] font-bold uppercase tracking-wide">
                                      Ngày mới
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-gray-500">
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-red-500" /> Lịch gốc
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-red-500" /> Ngày mới
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <span className="h-2 w-2 rounded-full bg-red-400" /> Có lịch cố định
                            </span>
                          </div>
                        </div>
                        )}

                        <div className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
                          <label className="space-y-1">
                            <span className="text-xs font-semibold text-gray-500">Ngày mới</span>
                            <input
                              type="date"
                              value={newDate}
                              min={minRescheduleDate}
                              onChange={(e) => handleNewDateChange(e.target.value)}
                              className="w-full h-10 px-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                            />
                          </label>
                          {newDate && (
                            <div className="rounded-xl bg-gray-50 px-3 py-2 text-xs text-gray-500">
                              <p className="font-semibold text-gray-700">
                                {compactDateFormatter.format(parseDateKey(newDate))}
                              </p>
                              <p>Ngày đang chọn</p>
                            </div>
                          )}
                        </div>

                        {selectedOcc && (
                          <AvailabilityWeekGrid
                            courtId={selectedOcc.courtId}
                            selectedOcc={selectedOcc}
                            lockedOccurrences={schedule.occurrences}
                            newDate={newDate}
                            newTimeStart={newTimeStart}
                            newTimeEnd={newTimeEnd}
                            minDate={minRescheduleDate}
                            onSelectSlot={(date, start, end) => {
                              handleNewDateChange(date);
                              setNewTimeStart(start);
                              setNewTimeEnd(end);
                              setSlotAvailable(null);
                            }}
                          />
                        )}

                        <div className="flex gap-2">
                          <input
                            type="time"
                            value={newTimeStart}
                            onChange={(e) => { setNewTimeStart(e.target.value); setSlotAvailable(null); }}
                            className="flex-1 h-10 px-3 border border-gray-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                          />
                          <span className="flex items-center text-gray-400 text-xs">đến</span>
                          <input
                            type="time"
                            value={newTimeEnd}
                            onChange={(e) => { setNewTimeEnd(e.target.value); setSlotAvailable(null); }}
                            className="flex-1 h-10 px-3 border border-gray-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/30 focus:border-red-500"
                          />
                        </div>
                      </div>
                      {checkingSlot && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-medium">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Đang tự kiểm tra lịch trùng...
                        </div>
                      )}
                      {slotAvailable !== null && (
                        <div className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium',
                          slotAvailable
                            ? 'bg-red-50 text-red-700'
                            : 'bg-red-50 text-red-600',
                        )}>
                          {slotAvailable
                            ? <><CheckCircle2 className="h-3.5 w-3.5" /> Khung giờ này còn trống!</>
                            : <><XCircle className="h-3.5 w-3.5" /> Khung giờ này đã bị đặt</>
                          }
                        </div>
                      )}
                    </div>
                  )}

                  {adjustType === 'change_court' && (
                    <div className="space-y-3">
                      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                        Chọn sân mới (cùng hạng {schedule.court.type})
                      </p>

                      {/* Giờ mới (optional khi change_court) */}
                      <div className="flex gap-2">
                        <input
                          type="time"
                          value={newTimeStart}
                          onChange={(e) => { setNewTimeStart(e.target.value); setSlotAvailable(null); }}
                          className="flex-1 h-9 px-3 border border-gray-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/30"
                          placeholder="Giờ bắt đầu"
                        />
                        <span className="flex items-center text-gray-400 text-xs">-</span>
                        <input
                          type="time"
                          value={newTimeEnd}
                          onChange={(e) => { setNewTimeEnd(e.target.value); setSlotAvailable(null); }}
                          className="flex-1 h-9 px-3 border border-gray-200 rounded-xl text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-red-500/30"
                          placeholder="Giờ kết thúc"
                        />
                      </div>

                      {/* Danh sách sân */}
                      {loadingCourts ? (
                        <div className="flex items-center justify-center py-4">
                          <Loader2 className="h-5 w-5 text-gray-400 animate-spin" />
                        </div>
                      ) : courtOptions.length === 0 ? (
                        <p className="text-xs text-gray-400 text-center py-3">
                          Không có sân nào khác cùng hạng trong chi nhánh
                        </p>
                      ) : (
                        <div className="space-y-2">
                          {courtOptions.map((court) => (
                            <button
                              key={court.id}
                              onClick={() => {
                                setNewCourtId(court.id);
                                setSlotAvailable(null);
                              }}
                              disabled={!court.available}
                              className={cn(
                                'w-full flex items-center justify-between p-3 rounded-xl border-2 text-left transition-all',
                                !court.available
                                  ? 'opacity-40 cursor-not-allowed border-gray-100'
                                  : newCourtId === court.id
                                  ? 'border-red-500 bg-red-50'
                                  : 'border-gray-200 hover:border-red-300',
                              )}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className={cn(
                                  'w-4 h-4 rounded-full border-2 flex items-center justify-center',
                                  newCourtId === court.id
                                    ? 'border-red-600 bg-red-600'
                                    : 'border-gray-300',
                                )}>
                                  {newCourtId === court.id && (
                                    <div className="w-1.5 h-1.5 rounded-full bg-white" />
                                  )}
                                </div>
                                <span className="text-sm font-medium text-gray-800">
                                  {court.name}
                                </span>
                              </div>
                              <span className={cn(
                                'text-xs px-2 py-0.5 rounded-full border',
                                court.available
                                  ? 'bg-red-50 text-red-600 border-red-100'
                                  : 'bg-red-50 text-red-400 border-red-100',
                              )}>
                                {court.available ? 'Trống' : 'Đã đặt'}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      {newCourtId && checkingSlot && (
                        <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 text-red-700 text-xs font-medium">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Đang tự kiểm tra sân và giờ...
                        </div>
                      )}

                      {slotAvailable !== null && (
                        <div className={cn(
                          'flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium',
                          slotAvailable ? 'bg-red-50 text-red-700' : 'bg-red-50 text-red-600',
                        )}>
                          {slotAvailable
                            ? <><CheckCircle2 className="h-3.5 w-3.5" /> Sân và giờ này còn trống!</>
                            : <><XCircle className="h-3.5 w-3.5" /> Sân này đã có người đặt giờ đó</>
                          }
                        </div>
                      )}
                    </div>
                  )}

                  {/* Lý do (tùy chọn) */}
                  {adjustType && (
                    <div className="space-y-1.5">
                      <label htmlFor="schedule-adjustment-reason" className="text-sm font-semibold">
                        Lý do <span className="font-normal text-muted-foreground">(tùy chọn)</span>
                      </label>
                      <textarea
                        id="schedule-adjustment-reason"
                        name="reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Ví dụ: Bận việc đột xuất…"
                        rows={2}
                        className="w-full resize-y rounded-md border border-input bg-card px-3 py-2 text-base placeholder:text-muted-foreground sm:text-sm"
                      />
                    </div>
                  )}

                  {/* Note giá */}
                  {adjustType && adjustType !== 'skip' && (
                    <div className="flex items-start gap-2 p-3 bg-gray-50 rounded-xl text-xs text-gray-500">
                      <Shield className="h-3.5 w-3.5 mt-0.5 shrink-0 text-gray-400" />
                      Giá hiện tại của buổi ({(selectedOcc.pricePerHourSnapshot ?? schedule.pricePerHourSnapshot).toLocaleString('vi-VN')}đ/giờ)
                    </div>
                  )}

                  {/* Submit */}
                  {adjustType && (
                    <Button
                      type="button"
                      onClick={handleSubmit}
                      disabled={
                        submitting ||
                        !selectedOccCanAdjust ||
                        (adjustType !== 'skip' && slotAvailable !== true)
                      }
                      className="w-full"
                    >
                      {submitting ? (
                        <><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> Đang xử lý…</>
                      ) : adjustType === 'skip' ? (
                        <><SkipForward className="h-4 w-4" /> Xác nhận báo nghỉ</>
                      ) : adjustType === 'reschedule' ? (
                        <><RefreshCw className="h-4 w-4" /> Xác nhận đổi lịch</>
                      ) : (
                        <><MapPin className="h-4 w-4" /> Xác nhận đổi sân</>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
    </main>
  );
}
