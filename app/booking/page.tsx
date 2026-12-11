"use client"

import { Navbar } from "@/components/navbar"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { PageHeading } from "@/components/ui/page-heading"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Checkbox } from "@/components/ui/checkbox"
import { Switch } from "@/components/ui/switch"
import {
  Check, Minus, Plus, Clock, CreditCard, Wallet, Building2,
  Smartphone, Lock, Loader2, AlertCircle, ChevronRight, Tag,
  Users, FileText, Bell, BadgePercent, QrCode, Copy,
} from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect, useRef } from "react"
import { formatVND, isSlotPast, resolveLegacyBookingDate } from "@/lib/utils"
import { bookingApi, getToken, paymentApi } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useAuth } from "@/lib/auth-context"
import { AddressInput } from "@/components/address-input"

// ─── Types ────────────────────────────────────────────────────────────────────
interface PendingBooking {
  courtId: number; courtName: string; courtType: string; branch: string
  courtAddress?: string; courtLat?: number; courtLng?: number
  price: number; date: string; timeRange: string; slots: string[]
  bookingDate?: string
  slotCount: number; totalPrice: number
}

interface SepayPaymentState {
  paymentId: string
  qrImageUrl: string
  bankCode: string
  accountNumber: string
  transferContent: string
  amount: number
}

interface RegularBookingData {
  id: string
  bookingCode?: string
  createdAt?: string
  courtName: string
  courtType: string
  branch: string
  courtAddress?: string
  courtLat?: number
  courtLng?: number
  date: string
  timeRange: string
  people: number
  amount: number
  paymentMethod: string
  status: string
  contact: {
    name: string
    phone: string
    email: string
    address: string
  }
  racketRental: boolean
  note?: string
}

const PENDING_PAYMENT_SESSION_KEY = 'pendingPaymentSession'
const BOOKING_FORM_DRAFT_KEY = 'bookingFormDraft'

interface PendingPaymentSession {
  bookingId: string
  invoiceId: string
  paymentId?: string
  bookingKey?: string
  restorePaymentStep?: boolean
  completedData: RegularBookingData
}

interface BookingFormDraft {
  bookingKey: string
  step: number
  people: number
  racketRental: boolean
  note: string
  bookForOther: boolean
  otherName: string
  otherPhone: string
  paymentMethod: string
  agreed: boolean
  contactName: string
  contactPhone: string
  contactEmail: string
  contactAddress: string
}

function getBookingDraftKey(booking: PendingBooking) {
  return `${booking.courtId}|${booking.date}|${booking.timeRange}|${booking.slots.join(',')}`
}

function paymentSessionMatchesBooking(session: PendingPaymentSession, booking: PendingBooking) {
  if (session.bookingKey) return session.bookingKey === getBookingDraftKey(booking)

  const data = session.completedData
  return (
    data.courtName === booking.courtName &&
    data.date === booking.date &&
    data.timeRange === booking.timeRange
  )
}

// ─── Stepper ──────────────────────────────────────────────────────────────────
function Stepper({ step }: { step: number }) {
  const steps = ["Xác nhận", "Thông tin", "Thanh toán"]
  return (
    <ol aria-label="Tiến độ đặt sân" className="grid w-full grid-cols-3 gap-1 rounded-xl border bg-card p-1.5">
      {steps.map((label, i) => (
        <li key={label} aria-current={i === step ? "step" : undefined} className={cn(
          "flex min-w-0 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 sm:flex-row sm:justify-start sm:gap-2 sm:px-3",
          i === step && "bg-accent",
        )}>
          <span aria-hidden className={cn(
            "grid size-7 shrink-0 place-items-center rounded-full border text-xs font-bold tabular-nums",
            i === step ? "border-primary bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
          )}>
            {i < step ? <Check className="size-4" /> : i + 1}
          </span>
          <span className={cn("text-center text-xs font-semibold sm:text-sm", i === step ? "text-primary" : "text-muted-foreground")}>
            {label}
          </span>
        </li>
      ))}
    </ol>
  )
}

// ─── Countdown (5 phút) ──────────────────────────────────────────────────────
function Countdown({ onExpire }: { onExpire?: () => void }) {
  const [seconds, setSeconds] = useState(300) // 5 phút
  const expiredRef = useRef(false)
  const onExpireRef = useRef(onExpire)

  useEffect(() => {
    onExpireRef.current = onExpire
  }, [onExpire])

  useEffect(() => {
    const t = setInterval(() => {
      setSeconds(s => (s <= 1 ? 0 : s - 1))
    }, 1000)
    return () => clearInterval(t)
  }, [])

  useEffect(() => {
    if (seconds !== 0 || expiredRef.current) return
    expiredRef.current = true
    onExpireRef.current?.()
  }, [seconds])

  const m = Math.floor(seconds / 60).toString().padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  const urgent = seconds <= 60
  return (
    <div className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-bold tabular-nums",
      urgent ? "border-red-200 bg-red-50 text-red-800" : "bg-muted text-foreground",
    )}>
      <Clock className="size-3.5" aria-hidden />
      {m}:{s}
    </div>
  )
}

// ─── Section card ─────────────────────────────────────────────────────────────
function Section({
  title, icon: Icon, children, className,
}: { title: string; icon?: React.ElementType; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn("rounded-xl border bg-card", className)}>
      <div className="flex items-center gap-2.5 border-b px-4 py-4 sm:px-6">
        {Icon && <Icon className="size-4 text-primary" aria-hidden />}
        <h2 className="font-heading text-base font-bold text-foreground">{title}</h2>
      </div>
      <div className="px-4 py-5 sm:px-6">{children}</div>
    </section>
  )
}

// ─── Info row ─────────────────────────────────────────────────────────────────
function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <p className="mt-0.5 break-words text-sm font-bold text-foreground tabular-nums">{value}</p>
    </div>
  )
}

// ─── Payment method option ────────────────────────────────────────────────────────────────────────────────────────────
function Field({
  name, label, required, error, children, className,
}: { name: string; label: string; required?: boolean; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={`booking-${name}`} className="block text-sm font-semibold text-foreground">
        {label}{required && <span className="ml-0.5 text-primary" aria-hidden>*</span>}
      </label>
      {children}
      {error && (
        <p id={`booking-${name}-error`} role="alert" className="flex items-center gap-1 text-xs text-red-700">
          <AlertCircle className="size-3" aria-hidden />{error}
        </p>
      )}
    </div>
  )
}

function TextInput({
  name, value, onChange, placeholder, type = "text", error, autoComplete,
}: {
  name: string; value: string; onChange: (v: string) => void; placeholder?: string
  type?: string; error?: string; autoComplete?: string
}) {
  return (
    <Input
      id={`booking-${name}`}
      name={name}
      type={type}
      inputMode={type === "tel" ? "tel" : undefined}
      spellCheck={type === "email" ? false : undefined}
      value={value}
      onChange={e => onChange(e.target.value)}
      placeholder={placeholder}
      autoComplete={autoComplete || "off"}
      required
      aria-invalid={Boolean(error)}
      aria-describedby={error ? `booking-${name}-error` : undefined}
      className="h-11 bg-card"
    />
  )
}

// ─── Payment method option ────────────────────────────────────────────────────
const PAY_METHODS = [
  { value: "sepay",  label: "SePay",            icon: Building2,   desc: "Cong thanh toan SePay / VietQR" },
  { value: "vnpay",  label: "VNPay",            icon: CreditCard,  desc: "Thanh toán qua cổng VNPay" },
  { value: "momo",   label: "MoMo",             icon: Smartphone,  desc: "Ví điện tử MoMo" },
  { value: "bank",   label: "Chuyển khoản",     icon: Building2,   desc: "Chuyển khoản ngân hàng" },
  { value: "wallet", label: "Ví ĐĨNH LÊ BADMINTON",  icon: Wallet,      desc: "Số dư: 500.000đ" },
]

// ─── Page ─────────────────────────────────────────────────────────────────────
export default function BookingPage() {
  const router = useRouter()
  const { user, isLoading: authLoading } = useAuth()
  const isGuest = user?.role === "guest"

  const [step, setStep]                     = useState(0)
  const [people, setPeople]                 = useState(2)
  const [racketRental, setRacketRental]     = useState(false)
  const [note, setNote]                     = useState("")
  const [bookForOther, setBookForOther]     = useState(false)
  const [notifPref, setNotifPref]           = useState("sms")
  const [paymentMethod, setPaymentMethod]   = useState("sepay")
  const [discountCode, setDiscountCode]     = useState("")
  const [discountApplied, setDiscountApplied] = useState(false)
  const [agreed, setAgreed]                 = useState(false)
  const [submitting, setSubmitting]         = useState(false)
  const [submitError, setSubmitError]       = useState("")
  const [booking, setBooking]               = useState<PendingBooking | null>(null)
  const [sessionExpired, setSessionExpired] = useState(false)
  const [sepayPayment, setSepayPayment]     = useState<SepayPaymentState | null>(null)
  const [sepayStatus, setSepayStatus]       = useState<'waiting' | 'failed' | 'expired'>('waiting')
  const [sepayCountdown, setSepayCountdown] = useState(600) // 10 minutes
  const [copied, setCopied]                 = useState(false)
  const [existingInvoiceId, setExistingInvoiceId] = useState<string | null>(null)
  const [existingBookingId, setExistingBookingId] = useState<string | null>(null)
  const [pendingPaymentData, setPendingPaymentData] = useState<RegularBookingData | null>(null)
  const [holdingSlot, setHoldingSlot]             = useState(false)
  const existingBookingIdRef = useRef<string | null>(null)
  const paymentRedirectingRef = useRef(false)
  const paymentCompletedRef = useRef(false)

  // Contact info
  const [contactName, setContactName]       = useState(user?.fullName === "Khách" ? "" : (user?.fullName || ""))
  const [contactPhone, setContactPhone]     = useState(user?.phone || "")
  const [contactEmail, setContactEmail]     = useState(user?.email || "")
  const [contactAddress, setContactAddress] = useState(user?.address || "")
  const [otherName, setOtherName]           = useState("")
  const [otherPhone, setOtherPhone]         = useState("")
  const [errors, setErrors]                 = useState<Record<string, string>>({})

  useEffect(() => {
    existingBookingIdRef.current = existingBookingId
  }, [existingBookingId])

  // Redirect unauthenticated users to login with message
  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/login?redirect=/booking&msg=Vui+lòng+đăng+nhập+để+đặt+sân')
    }
  }, [authLoading, user, router])

  useEffect(() => {
    const stored = localStorage.getItem('pendingBooking')
    let parsedBooking: PendingBooking | null = null
    if (stored) {
      try {
        parsedBooking = JSON.parse(stored)
        setBooking(parsedBooking)
      }
      catch { router.push('/courts') }
    } else { router.push('/courts') }

    if (!parsedBooking) return

    const savedPaymentSession = localStorage.getItem(PENDING_PAYMENT_SESSION_KEY)
    if (savedPaymentSession) {
      try {
        const session = JSON.parse(savedPaymentSession) as PendingPaymentSession
        if (!paymentSessionMatchesBooking(session, parsedBooking)) {
          localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
          return
        }
        const data = session.completedData
        setExistingBookingId(session.bookingId)
        setExistingInvoiceId(session.invoiceId)
        setPendingPaymentData(data)
        setPeople(data.people)
        setRacketRental(data.racketRental)
        setNote(data.note || '')
        setPaymentMethod(data.paymentMethod || 'momo')
        setContactName(data.contact.name || '')
        setContactPhone(data.contact.phone || '')
        setContactEmail(data.contact.email || '')
        setContactAddress(data.contact.address || '')
        setStep(session.restorePaymentStep === false ? 0 : 2)
        setErrors({})
      } catch {
        localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
      }
    }
  }, [router])

  useEffect(() => {
    if (!booking) return
    if (pendingPaymentData) return

    const savedDraft = localStorage.getItem(BOOKING_FORM_DRAFT_KEY)
    if (!savedDraft) return

    try {
      const draft = JSON.parse(savedDraft) as BookingFormDraft
      if (draft.bookingKey !== getBookingDraftKey(booking)) return

      setStep(draft.step >= 2 ? 1 : draft.step)
      setPeople(draft.people)
      setRacketRental(draft.racketRental)
      setNote(draft.note)
      setBookForOther(draft.bookForOther)
      setOtherName(draft.otherName)
      setOtherPhone(draft.otherPhone)
      setPaymentMethod(draft.paymentMethod)
      setAgreed(draft.agreed)
      setContactName(draft.contactName)
      setContactPhone(draft.contactPhone)
      setContactEmail(draft.contactEmail)
      setContactAddress(draft.contactAddress)
      setErrors({})
    } catch {
      localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
    }
  }, [booking, pendingPaymentData])

  useEffect(() => {
    if (!booking) return

    const draft: BookingFormDraft = {
      bookingKey: getBookingDraftKey(booking),
      step,
      people,
      racketRental,
      note,
      bookForOther,
      otherName,
      otherPhone,
      paymentMethod,
      agreed,
      contactName,
      contactPhone,
      contactEmail,
      contactAddress,
    }
    localStorage.setItem(BOOKING_FORM_DRAFT_KEY, JSON.stringify(draft))
  }, [
    agreed,
    booking,
    bookForOther,
    contactAddress,
    contactEmail,
    contactName,
    contactPhone,
    note,
    otherName,
    otherPhone,
    paymentMethod,
    people,
    racketRental,
    step,
  ])

  useEffect(() => {
    if (!user || user.role === 'guest') return

    let filled = false
    if (!contactName && user.fullName && user.fullName !== 'Khách') {
      setContactName(user.fullName)
      filled = true
    }
    if (!contactPhone && user.phone) {
      setContactPhone(user.phone)
      filled = true
    }
    if (!contactEmail && user.email) {
      setContactEmail(user.email)
      filled = true
    }
    if (!contactAddress && user.address) {
      setContactAddress(user.address)
      filled = true
    }
    if (filled) {
      setErrors(prev => ({
        ...prev,
        contactName: '',
        contactPhone: '',
        contactEmail: '',
        contactAddress: '',
      }))
    }
  }, [contactAddress, contactEmail, contactName, contactPhone, user])

  // ─── SePay polling: check payment status every 3s ──────────────
  useEffect(() => {
    if (!sepayPayment?.paymentId || sepayStatus !== 'waiting') return

    const checkStatus = async () => {
      try {
        const status = await paymentApi.getStatus(sepayPayment.paymentId)
        const paymentStatus = status.data?.status
        const invoiceStatus = status.data?.invoiceStatus
        if (status.success && (paymentStatus === 'success' || invoiceStatus === 'paid')) {
          paymentCompletedRef.current = true
          if (pendingPaymentData) {
            localStorage.setItem('completedBooking', JSON.stringify({
              ...pendingPaymentData,
              status: 'confirmed',
            }))
          }
          localStorage.removeItem('pendingBooking')
          localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
          localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
          router.push('/booking/success')
        } else if (status.success && paymentStatus === 'failed') {
          setSepayStatus('failed')
        }
      } catch {
        // Network error — keep polling silently
      }
    }

    checkStatus()
    const timer = window.setInterval(checkStatus, 3000)
    return () => window.clearInterval(timer)
  }, [pendingPaymentData, router, sepayPayment?.paymentId, sepayStatus])

  // ─── SePay countdown: 10 minute timeout ────────────────────────
  useEffect(() => {
    if (!sepayPayment || sepayStatus !== 'waiting') return

    const timer = window.setInterval(() => {
      setSepayCountdown(prev => {
        if (prev <= 1) {
          setSepayStatus('expired')
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [sepayPayment, sepayStatus])

  useEffect(() => {
    if (!sessionExpired) return

    fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}/bookings/release-expired`, { method: 'POST' }).catch(() => {})
    localStorage.removeItem('pendingBooking')
    localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
    localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
  }, [sessionExpired])

  useEffect(() => {
    const cancelPendingHoldOnExit = () => {
      if (paymentRedirectingRef.current || paymentCompletedRef.current) return

      const bookingId = existingBookingIdRef.current
      if (!bookingId) return

      const token = getToken()
      if (!token) return

      fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api'}/bookings/${bookingId}/cancel`, {
        method: 'PATCH',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ reason: 'Customer left checkout before payment' }),
      }).catch(() => {})

      localStorage.removeItem('pendingBooking')
      localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
      localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
    }

    window.addEventListener('pagehide', cancelPendingHoldOnExit)
    window.addEventListener('beforeunload', cancelPendingHoldOnExit)
    return () => {
      window.removeEventListener('pagehide', cancelPendingHoldOnExit)
      window.removeEventListener('beforeunload', cancelPendingHoldOnExit)
    }
  }, [])

  // Show loading while auth initialises or redirecting unauthenticated user
  if (authLoading || !user) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
            <p className="text-gray-500 mt-3 text-sm">Đang kiểm tra đăng nhập...</p>
          </div>
        </main>
      </div>
    )
  }

  if (!booking) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto" />
            <p className="text-gray-500 mt-3 text-sm">Đang tải thông tin đặt sân...</p>
          </div>
        </main>
      </div>
    )
  }

  // ── Màn hình hết hạn phiên ────────────────────────────────────────────────
  if (sessionExpired) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 flex items-center justify-center px-4">
          <div className="text-center max-w-sm mx-auto">
            <div className="h-20 w-20 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-6">
              <Clock className="h-10 w-10 text-red-500" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-gray-800 mb-2">Phiên đặt sân đã hết hạn</h2>
            <p className="text-gray-500 text-sm mb-6">
              Chỗ giữ của bạn đã được giải phóng sau 5 phút chưa thanh toán.
              Vui lòng chọn lại sân và thực hiện đặt sân mới.
            </p>
            <button
              onClick={() => router.push('/courts')}
              className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary-hover px-8 py-3 text-sm font-bold text-white shadow-lg"
            >
              Chọn sân mới
            </button>
          </div>
        </main>
      </div>
    )
  }

  const racketPrice    = racketRental ? 50000 : 0
  const discountAmount = discountApplied ? Math.floor(booking.totalPrice * 0.1) : 0
  const total          = booking.totalPrice + racketPrice - discountAmount

  // ─── SePay QR Payment Screen ───────────────────────────────────
  if (sepayPayment) {
    const copyTransferContent = () => {
      if (typeof navigator !== 'undefined') {
        navigator.clipboard?.writeText(sepayPayment.transferContent)
        setCopied(true)
        setTimeout(() => setCopied(false), 2000)
      }
    }

    const handleRetryPayment = () => {
      setSepayPayment(null)
      setSepayStatus('waiting')
      setSepayCountdown(600)
      setSubmitting(false)
      setSubmitError("")
      setErrors({})
      setStep(2)
    }

    const handleCancelHold = async () => {
      if (!existingBookingId) {
        localStorage.removeItem('pendingBooking')
        localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
        localStorage.removeItem('completedBooking')
        localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
        router.push('/courts')
        return
      }

      setSubmitting(true)
      const result = await bookingApi.cancel(existingBookingId, {
        reason: 'Khách hủy giao dịch SePay',
      })
      setSubmitting(false)

      if (!result.success) {
        setSubmitError(result.error || 'Không thể hủy giữ chỗ. Vui lòng thử lại.')
        return
      }

      localStorage.removeItem('pendingBooking')
      localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
      localStorage.removeItem('completedBooking')
      localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
      setExistingInvoiceId(null)
      setExistingBookingId(null)
      setPendingPaymentData(null)
      setSepayPayment(null)
      router.push('/courts')
    }

    const countdownMin = Math.floor(sepayCountdown / 60).toString().padStart(2, '0')
    const countdownSec = (sepayCountdown % 60).toString().padStart(2, '0')
    const isUrgent = sepayCountdown <= 60 && sepayStatus === 'waiting'

    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Navbar />
        <main className="flex-1 px-4 py-10">
          <div className="mx-auto max-w-2xl space-y-5">
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <QrCode className="h-7 w-7" />
              </div>
              <h1 className="font-serif text-2xl font-bold text-foreground">Thanh toán SePay</h1>
              <p className="mt-2 text-sm text-gray-500">
                Quét mã QR hoặc chuyển khoản đúng nội dung bên dưới. Hệ thống sẽ tự xác nhận khi SePay báo tiền về.
              </p>
              {sepayStatus === 'waiting' && (
                <div className={cn(
                  "inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold font-mono border mt-3",
                  isUrgent
                    ? "bg-red-50 text-red-600 border-red-200 animate-pulse"
                    : "bg-red-50 text-red-600 border-red-200",
                )}>
                  <Clock className="h-3.5 w-3.5" />
                  Còn lại: {countdownMin}:{countdownSec}
                </div>
              )}
            </div>

            {sepayStatus === 'failed' && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-red-800">Thanh toán không thành công</p>
                  <p className="text-xs text-red-700 mt-0.5">
                    Số tiền chuyển không đủ hoặc nội dung chuyển khoản không đúng. Vui lòng thử lại.
                  </p>
                </div>
              </div>
            )}

            {sepayStatus === 'expired' && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <Clock className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-red-800">Hết thời gian thanh toán</p>
                  <p className="text-xs text-red-700 mt-0.5">
                    Mã QR đã hết hạn sau 10 phút. Vui lòng thử lại thanh toán.
                  </p>
                </div>
              </div>
            )}

            {submitError && (
              <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm font-semibold text-red-700">{submitError}</p>
              </div>
            )}

            {sepayStatus === 'waiting' && (
              <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
                  <img
                    src={sepayPayment.qrImageUrl}
                    alt="SePay VietQR"
                    className="mx-auto aspect-square w-full rounded-xl border border-gray-100 bg-white object-contain"
                  />
                </div>

                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-4">
                  <InfoRow label="Số tiền" value={formatVND(sepayPayment.amount)} />
                  <InfoRow label="Ngân hàng" value={sepayPayment.bankCode || "SePay"} />
                  <InfoRow label="Tài khoản" value={sepayPayment.accountNumber || "Theo cấu hình SePay"} />
                  <div>
                    <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold">Nội dung chuyển khoản</p>
                    <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-primary/15 bg-accent px-3 py-2">
                      <span className="flex-1 break-all font-mono text-sm font-bold text-primary">
                        {sepayPayment.transferContent}
                      </span>
                      <button
                        type="button"
                        onClick={copyTransferContent}
                        className={cn(
                          "inline-flex h-9 w-9 items-center justify-center rounded-lg shadow-sm transition-colors",
                          copied
                            ? "bg-red-100 text-red-600"
                            : "bg-white text-gray-600 hover:text-primary"
                        )}
                        aria-label="Copy transfer content"
                      >
                        {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-700">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    Đang chờ SePay xác thực thanh toán...
                  </div>
                </div>
              </div>
            )}

            <div className="flex gap-3">
              {(sepayStatus === 'failed' || sepayStatus === 'expired') && (
                <button
                  type="button"
                  onClick={handleRetryPayment}
                  className="flex-1 flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-primary to-primary-hover py-3.5 text-sm font-bold text-white shadow-lg shadow-primary/30 hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200"
                >
                  Đổi phương thức thanh toán
                </button>
              )}
              <button
                type="button"
                onClick={handleCancelHold}
                disabled={submitting}
                className={cn(
                  "rounded-2xl border-2 border-red-100 bg-white px-5 py-3 text-sm font-bold text-red-600 hover:bg-red-50 disabled:opacity-60",
                  (sepayStatus === 'failed' || sepayStatus === 'expired') ? "flex-1" : "w-full"
                )}
              >
                {submitting ? 'Đang hủy...' : 'Hủy giữ chỗ'}
              </button>
            </div>
          </div>
        </main>
      </div>
    )
  }

  const validateStep1 = () => {
    const e: Record<string, string> = {}
    if (!contactName.trim())    e.contactName    = "Vui lòng nhập họ tên"
    if (!contactPhone.trim())   e.contactPhone   = "Vui lòng nhập số điện thoại"
    else if (!/^0\d{9}$/.test(contactPhone.trim())) e.contactPhone = "Số điện thoại không hợp lệ"
    if (!contactEmail.trim())   e.contactEmail   = "Vui lòng nhập email"
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail.trim())) e.contactEmail = "Email không hợp lệ"
    if (!contactAddress.trim()) e.contactAddress = "Vui lòng nhập địa chỉ"
    if (bookForOther) {
      if (!otherName.trim())  e.otherName  = "Vui lòng nhập họ tên người chơi"
      if (!otherPhone.trim()) e.otherPhone = "Vui lòng nhập SĐT người chơi"
    }
    setErrors(e)
    const firstInvalidField = Object.keys(e)[0]
    if (firstInvalidField) {
      requestAnimationFrame(() => document.getElementById(`booking-${firstInvalidField}`)?.focus())
    }
    return !firstInvalidField
  }

  const handleApplyDiscount = () => {
    const code = discountCode.toUpperCase()
    if (code === 'BADMINTON10' || code === 'GIAM10') setDiscountApplied(true)
  }

  const getBookingDateParts = () => {
    const bookingDate = booking.bookingDate ?? resolveLegacyBookingDate(booking.date)
    const [timeStart, timeEnd] = booking.timeRange.split(' - ').map((t: string) => t.trim())
    return { bookingDate, timeStart, timeEnd }
  }

  const buildCompletedData = (createdBooking: any): RegularBookingData => ({
    id: createdBooking.id,
    bookingCode: createdBooking.bookingCode,
    createdAt: createdBooking.createdAt,
    courtName: booking.courtName,
    courtType: booking.courtType,
    branch: booking.branch,
    courtAddress: booking.courtAddress,
    courtLat: booking.courtLat,
    courtLng: booking.courtLng,
    date: booking.date,
    timeRange: booking.timeRange,
    people,
    amount: total,
    paymentMethod,
    status: createdBooking.status,
    contact: { name: contactName, phone: contactPhone, email: contactEmail, address: contactAddress },
    racketRental,
    note,
  })

  const holdDataMatchesCurrentForm = (data: RegularBookingData) => (
    data.people === people &&
    data.amount === total &&
    data.paymentMethod === paymentMethod &&
    data.racketRental === racketRental &&
    (data.note || '') === (note || '') &&
    data.contact.name === contactName &&
    data.contact.phone === contactPhone &&
    data.contact.email === contactEmail &&
    data.contact.address === contactAddress
  )

  const ensureSlotHold = async () => {
    if (existingBookingId && existingInvoiceId && pendingPaymentData) {
      const completedData = {
        ...pendingPaymentData,
        people,
        amount: total,
        paymentMethod,
        contact: { name: contactName, phone: contactPhone, email: contactEmail, address: contactAddress },
        racketRental,
        note,
      }

      if (holdDataMatchesCurrentForm(pendingPaymentData)) {
        setPendingPaymentData(completedData)
        localStorage.setItem(
          PENDING_PAYMENT_SESSION_KEY,
          JSON.stringify({
            bookingId: existingBookingId,
            invoiceId: existingInvoiceId,
            bookingKey: getBookingDraftKey(booking),
            completedData,
          } satisfies PendingPaymentSession),
        )

        return {
          success: true as const,
          bookingId: existingBookingId,
          invoiceId: existingInvoiceId,
          completedData,
        }
      }

      const cancelResult = await bookingApi.cancel(existingBookingId, {
        reason: 'Customer edited hold details before payment',
      })
      if (!cancelResult.success) {
        return {
          success: false as const,
          error: cancelResult.error || 'Khong the cap nhat thong tin giu cho. Vui long chon lai lich trong.',
        }
      }

      setExistingBookingId(null)
      setExistingInvoiceId(null)
      setPendingPaymentData(null)
      localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
    }

    const { bookingDate, timeStart, timeEnd } = getBookingDateParts()
    if (!bookingDate || isSlotPast(bookingDate, timeStart)) {
      localStorage.removeItem('pendingBooking')
      localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
      return {
        success: false as const,
        error: 'Khung giờ đã qua, vui lòng chọn lại lịch trống',
      }
    }

    const bePaymentMethod = paymentMethod === 'bank' ? 'bank_transfer'
      : paymentMethod === 'wallet' ? 'cash'
      : paymentMethod

    const result = await bookingApi.createHold({
      court_id: booking.courtId,
      booking_date: bookingDate,
      time_start: timeStart,
      time_end: timeEnd,
      people,
      payment_method: bePaymentMethod,
      customer_name: contactName || 'Khách',
      customer_phone: contactPhone,
      customer_email: contactEmail || undefined,
      user_id: user?.role !== 'guest' ? user?.id : undefined,
      note: note || undefined,
    })

    if (!result.success || !result.booking) {
      return {
        success: false as const,
        error: result.error || 'Không thể giữ chỗ. Vui lòng chọn lại lịch trống.',
      }
    }

    const invoiceId = result.booking.invoice_id
    if (!invoiceId) {
      return {
        success: false as const,
        error: 'Không thể tạo hóa đơn giữ chỗ. Vui lòng thử lại.',
      }
    }

    const completedData = buildCompletedData(result.booking)
    setExistingInvoiceId(invoiceId)
    setExistingBookingId(result.booking.id)
    setPendingPaymentData(completedData)
    localStorage.setItem(
      PENDING_PAYMENT_SESSION_KEY,
      JSON.stringify({
        bookingId: result.booking.id,
        invoiceId,
        bookingKey: getBookingDraftKey(booking),
        completedData,
      } satisfies PendingPaymentSession),
    )

    return {
      success: true as const,
      bookingId: result.booking.id,
      invoiceId,
      completedData,
    }
  }

  const proceedToPaymentStep = async () => {
    if (!validateStep1()) return

    setHoldingSlot(true)
    setSubmitError("")
    try {
      const hold = await ensureSlotHold()
      if (!hold.success) {
        setSubmitError(hold.error)
        return
      }
      setStep(2)
    } catch {
      setSubmitError('Lỗi kết nối server. Vui lòng thử lại.')
    } finally {
      setHoldingSlot(false)
    }
  }

  // ─── Helper: xử lý kết quả payment gateway ────────────────────
  const handlePaymentGateway = async (invoiceId: string) => {
    const payResult = await paymentApi.create(invoiceId, paymentMethod as 'vnpay' | 'momo' | 'sepay')
    if (payResult.success && payResult.paymentId) {
      const savedPaymentSession = localStorage.getItem(PENDING_PAYMENT_SESSION_KEY)
      if (savedPaymentSession) {
        try {
          const session = JSON.parse(savedPaymentSession) as PendingPaymentSession
          localStorage.setItem(
            PENDING_PAYMENT_SESSION_KEY,
            JSON.stringify({ ...session, paymentId: payResult.paymentId } satisfies PendingPaymentSession),
          )
        } catch {
          localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
        }
      }
    }

    if (paymentMethod === 'sepay' && payResult.success && payResult.paymentId) {
      if (payResult.qrImageUrl) {
        setSepayPayment({
          paymentId: payResult.paymentId,
          qrImageUrl: payResult.qrImageUrl,
          bankCode: payResult.bankCode || '',
          accountNumber: payResult.accountNumber || '',
          transferContent: payResult.transferContent || invoiceId,
          amount: payResult.amount || total,
        })
        setSubmitting(false)
        return
      }
      if (payResult.checkoutUrl && payResult.formFields) {
        paymentRedirectingRef.current = true
        const form = document.createElement("form")
        form.method = "POST"
        form.action = payResult.checkoutUrl
        Object.entries(payResult.formFields).forEach(([name, value]) => {
          const input = document.createElement("input")
          input.type = "hidden"
          input.name = name
          input.value = String(value)
          form.appendChild(input)
        })
        document.body.appendChild(form)
        form.submit()
        return
      }
      setSubmitError('SePay chưa được cấu hình đầy đủ. Vui lòng chọn phương thức thanh toán khác.')
      setSubmitting(false)
      return
    } else if (payResult.success && payResult.payUrl) {
      paymentRedirectingRef.current = true
      window.location.href = payResult.payUrl
      return
    } else {
      const errorMessage = payResult.error || 'Không thể tạo liên kết thanh toán. Vui lòng thanh toán tại quầy.'
      const isExpiredOrCancelledInvoice =
        errorMessage.includes('Hóa đơn đã bị hủy') ||
        errorMessage.includes('Phiên giữ chỗ')

      if (isExpiredOrCancelledInvoice) {
        localStorage.removeItem('pendingBooking')
        localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
        localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
        setExistingBookingId(null)
        setExistingInvoiceId(null)
        setPendingPaymentData(null)
        setSubmitError('Phiên giữ chỗ đã hết hạn hoặc đã bị hủy. Vui lòng chọn lại lịch trống.')
      } else {
        setSubmitError(errorMessage)
      }
      setSubmitting(false)
      return
    }
  }

  const handleSubmit = async () => {
    setSubmitting(true)
    setSubmitError("")
    try {
      const hold = await ensureSlotHold()
      if (!hold.success) {
        setSubmitError(hold.error)
        setSubmitting(false)
        return
      }

      if (paymentMethod === 'vnpay' || paymentMethod === 'momo' || paymentMethod === 'sepay') {
        await handlePaymentGateway(hold.invoiceId)
        return
      }

      localStorage.setItem('completedBooking', JSON.stringify(hold.completedData))
      localStorage.removeItem('pendingBooking')
      localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
      localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
      setTimeout(() => router.push('/booking/success'), 1500)
      return
      /*
      // Nếu đã có booking + invoice từ lần trước (payment thất bại) → chỉ tạo payment mới
      if (existingInvoiceId && (paymentMethod === 'vnpay' || paymentMethod === 'momo' || paymentMethod === 'sepay')) {
        await handlePaymentGateway(existingInvoiceId)
        return
      }

      const dates     = booking.date.split(',').map((d: string) => d.trim())
      const [dayStr, monthStr] = dates[0].split('/')
      const year       = new Date().getFullYear()
      const bookingDate = `${year}-${monthStr.padStart(2, '0')}-${dayStr.padStart(2, '0')}`
      const [timeStart, timeEnd] = booking.timeRange.split(' - ').map((t: string) => t.trim())
      const slotDate = new Date(year, Number(monthStr) - 1, Number(dayStr))
      if (isSlotPast(slotDate, timeStart)) {
        localStorage.removeItem('pendingBooking')
        localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
        setSubmitError('Khung giờ đã qua, vui lòng chọn lại lịch trống')
        setSubmitting(false)
        return
      }

      if (existingBookingId && existingInvoiceId && !['vnpay', 'momo', 'sepay'].includes(paymentMethod)) {
        const cancelResult = await bookingApi.cancel(existingBookingId, {
          reason: 'Khách đổi phương thức thanh toán',
        })
        if (!cancelResult.success) {
          setSubmitError(cancelResult.error || 'Không thể đổi phương thức thanh toán. Vui lòng thử lại.')
          setSubmitting(false)
          return
        }
        setExistingBookingId(null)
        setExistingInvoiceId(null)
        setPendingPaymentData(null)
        localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
      }

      // Map FE payment method to BE payment_method
      const bePaymentMethod = paymentMethod === 'bank' ? 'bank_transfer'
        : paymentMethod === 'wallet' ? 'cash'
        : paymentMethod

      const result = await bookingApi.create({
        court_id: booking.courtId, booking_date: bookingDate,
        time_start: timeStart, time_end: timeEnd,
        people, payment_method: bePaymentMethod,
        customer_name:  contactName || 'Khách',
        customer_phone: contactPhone,
        customer_email: contactEmail || undefined,
        user_id:        user?.role !== 'guest' ? user?.id : undefined,
        note: note || undefined,
      })

      if (result.success && result.booking) {
        const completedData = {
          id: result.booking.id,
          bookingCode: result.booking.bookingCode,
          createdAt: result.booking.createdAt,
          courtName: booking.courtName,
          courtType: booking.courtType, branch: booking.branch,
          courtAddress: booking.courtAddress, courtLat: booking.courtLat, courtLng: booking.courtLng,
          date: booking.date, timeRange: booking.timeRange,
          people, amount: total, paymentMethod,
          status: result.booking.status,
          contact: { name: contactName, phone: contactPhone, email: contactEmail, address: contactAddress },
          racketRental, note,
        }
        const isOnlinePayment = paymentMethod === 'vnpay' || paymentMethod === 'momo' || paymentMethod === 'sepay'

        // Lưu invoice ID để retry payment nếu cần
        if (result.booking.invoice_id) {
          setExistingInvoiceId(result.booking.invoice_id)
        }
        setExistingBookingId(result.booking.id)
        setPendingPaymentData(completedData)
        if (isOnlinePayment && result.booking.invoice_id) {
          localStorage.setItem(
            PENDING_PAYMENT_SESSION_KEY,
            JSON.stringify({
              bookingId: result.booking.id,
              invoiceId: result.booking.invoice_id,
              completedData,
            } satisfies PendingPaymentSession),
          )
        }

        // For payment gateways: redirect or submit checkout form
        if (isOnlinePayment && result.booking.invoice_id) {
          if (result.booking.status === 'confirmed' || result.booking.invoice_status === 'paid') {
            localStorage.setItem('completedBooking', JSON.stringify(completedData))
            localStorage.removeItem('pendingBooking')
            localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
            localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
            setTimeout(() => router.push('/booking/success'), 800)
            return
          }
          await handlePaymentGateway(result.booking.invoice_id)
          return
        }

        // For cash / bank / wallet: go to success page
        localStorage.setItem('completedBooking', JSON.stringify(completedData))
        localStorage.removeItem('pendingBooking')
        localStorage.removeItem(BOOKING_FORM_DRAFT_KEY)
        localStorage.removeItem(PENDING_PAYMENT_SESSION_KEY)
        setTimeout(() => router.push('/booking/success'), 1500)
      } else {
        setSubmitError(result.error || 'Đặt sân thất bại. Vui lòng thử lại.')
        setSubmitting(false)
      }
      */
    } catch {
      setSubmitError('Lỗi kết nối server. Vui lòng thử lại.')
      setSubmitting(false)
    }
  }

  // ── Order summary sidebar (shared between desktop right & mobile bottom) ──
  const OrderSummary = ({ compact = false }: { compact?: boolean }) => (
    <div className={cn("space-y-4", compact && "space-y-2")}>
      {!compact && (
        <div className="space-y-3">
          <InfoRow label="Sân" value={booking.courtName} />
          <InfoRow label="Cơ sở" value={booking.branch} />
          <div className="grid grid-cols-2 gap-3">
            <InfoRow label="Ngày" value={booking.date} />
            <InfoRow label="Giờ" value={booking.timeRange} />
          </div>
          <InfoRow label="Số người" value={`${people} người`} />
          {booking.slots.length > 0 && (
            <div>
              <p className="mb-1.5 text-xs font-semibold text-muted-foreground">Khung giờ đã chọn</p>
              <div className="flex flex-wrap gap-1">
                {booking.slots.map(s => (
                  <span key={s} className="inline-flex items-center rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700">{s}</span>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-2 border-t pt-3 tabular-nums">
        <div className="flex flex-wrap justify-between gap-2 text-sm text-muted-foreground">
          <span>{booking.slotCount} giờ × {formatVND(booking.price)}</span>
          <span className="font-semibold text-gray-800">{formatVND(booking.totalPrice)}</span>
        </div>
        {racketRental && (
          <div className="flex justify-between text-sm text-gray-600">
            <span>Thuê vợt</span>
            <span className="font-semibold text-gray-800">{formatVND(racketPrice)}</span>
          </div>
        )}
        {discountApplied && (
          <div className="flex justify-between text-sm text-primary">
            <span>Giảm giá (10%)</span>
            <span className="font-semibold">−{formatVND(discountAmount)}</span>
          </div>
        )}
      </div>

      <div className="flex items-baseline justify-between gap-2 border-t pt-3">
        <span className="text-sm font-semibold text-foreground">Tổng cộng</span>
        <span className="font-heading text-xl font-extrabold text-primary tabular-nums">{formatVND(total)}</span>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen flex flex-col bg-background">
        <Navbar />

        <main className="flex-1 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-10">
          <div className="mx-auto max-w-5xl px-4 pt-5 sm:pt-7">
            <PageHeading title="Đặt sân cầu lông" description={`${booking.courtName} · ${booking.branch}`} />
          </div>

          <div className="mx-auto grid max-w-5xl grid-cols-1 gap-5 px-4 py-5 sm:py-7 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-6">

            {/* ── Main content ── */}
            <div className="min-w-0 space-y-5">
              <Stepper step={step} />

              {/* ── STEP 0: Confirm ── */}
              {step === 0 && (
                <>
                  {/* Guest warning */}
                  {isGuest && (
                    <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-5 py-4">
                      <AlertCircle className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-red-800">Bạn đang đặt sân với tư cách khách</p>
                        <p className="text-xs text-red-700 mt-0.5">
                          Nhập đầy đủ thông tin ở bước sau, hoặc{" "}
                          <a href="/register" className="font-bold underline text-primary">đăng ký tài khoản</a>{" "}
                          để đặt sân nhanh hơn.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Booking info */}
                  <Section title="Thông tin đặt sân" icon={FileText}>
                    <div className="flex items-center justify-between mb-5">
                      <p className="text-sm text-muted-foreground">Thời gian giữ chỗ (5 phút)</p>
                      <Countdown onExpire={() => setSessionExpired(true)} />
                    </div>
                    <div className="grid grid-cols-2 gap-x-6 gap-y-4">
                      <InfoRow label="Sân" value={booking.courtName} />
                      <InfoRow label="Loại sân" value={booking.courtType} />
                      <InfoRow label="Cơ sở" value={booking.branch} />
                      <InfoRow label="Thời gian" value={booking.timeRange} />
                      <InfoRow label="Ngày" value={booking.date} />
                      <InfoRow label="Thời lượng" value={`${booking.slotCount} giờ`} />
                    </div>

                    {booking.slots.length > 0 && (
                      <div className="mt-5 pt-4 border-t border-gray-100">
                        <p className="mb-2 text-xs font-semibold text-muted-foreground">Khung giờ đã chọn</p>
                        <div className="flex flex-wrap gap-1.5">
                          {booking.slots.map(s => (
                            <span key={s} className="inline-flex items-center rounded-lg bg-brand-surface/5 border border-brand-surface/10 px-2.5 py-1 text-xs font-semibold text-foreground">{s}</span>
                          ))}
                        </div>
                      </div>
                    )}
                  </Section>

                  {/* Options */}
                  <Section title="Tuỳ chọn thêm" icon={Users}>
                    {/* People */}
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-semibold text-gray-800">Số người chơi</p>
                        <p className="mt-0.5 text-xs text-muted-foreground">Tối đa 6 người/sân</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Giảm số người chơi"
                          onClick={() => setPeople(Math.max(1, people - 1))}
                          disabled={people <= 1}
                        >
                          <Minus className="size-4" aria-hidden />
                        </Button>
                        <output aria-label="Số người chơi" className="w-5 text-center text-lg font-bold tabular-nums">{people}</output>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          aria-label="Tăng số người chơi"
                          onClick={() => setPeople(Math.min(6, people + 1))}
                          disabled={people >= 6}
                        >
                          <Plus className="size-4" aria-hidden />
                        </Button>
                      </div>
                    </div>

                    {/* Racket rental */}
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <label className="flex items-center justify-between cursor-pointer">
                        <div>
                          <p className="text-sm font-semibold text-gray-800">Thuê vợt cầu lông</p>
                          <p className="mt-0.5 text-xs text-muted-foreground">+{formatVND(50000)}/bộ · Vợt chính hãng Yonex</p>
                        </div>
                        <Checkbox
                          checked={racketRental}
                          onCheckedChange={(v) => setRacketRental(!!v)}
                          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                        />
                      </label>
                    </div>

                    {/* Note */}
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <label htmlFor="booking-note" className="mb-1.5 block text-sm font-semibold text-foreground">
                        <FileText className="mr-1 inline size-3.5 text-muted-foreground" aria-hidden />
                        Ghi chú
                      </label>
                      <textarea
                        id="booking-note"
                        name="note"
                        placeholder="Ví dụ: Cần thêm nước uống…"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        rows={3}
                        className="w-full resize-y rounded-md border border-input bg-card px-3 py-2.5 text-base text-foreground placeholder:text-muted-foreground sm:text-sm"
                      />
                    </div>
                  </Section>

                  <Button
                    type="button"
                    onClick={() => setStep(1)}
                    className="hidden w-full lg:flex"
                  >
                    Tiếp tục <ChevronRight className="size-4" aria-hidden />
                  </Button>
                </>
              )}

              {/* ── STEP 1: Contact ── */}
              {step === 1 && (
                <>
                  {/* Info banner */}
                  <div className={cn(
                    "flex items-start gap-3 rounded-2xl border px-5 py-4",
                    isGuest
                      ? "border-red-200 bg-red-50"
                      : "border-red-100 bg-red-50/60",
                  )}>
                    <AlertCircle className={cn("h-5 w-5 shrink-0 mt-0.5", isGuest ? "text-red-500" : "text-red-500")} />
                    <div>
                      <p className={cn("text-sm font-bold", isGuest ? "text-red-800" : "text-red-800")}>
                        {isGuest ? "Nhập thông tin để xác nhận đặt sân" : "Kiểm tra thông tin liên hệ"}
                      </p>
                      <p className={cn("text-xs mt-0.5", isGuest ? "text-red-700" : "text-red-700")}>
                        {isGuest
                          ? <>Hoặc <a href="/register" className="font-bold underline text-primary">đăng ký tài khoản</a> để lưu thông tin và đặt sân nhanh hơn</>
                          : "Đảm bảo thông tin chính xác để nhận thông báo đặt sân"
                        }
                      </p>
                    </div>
                  </div>

                  <Section title="Thông tin liên hệ" icon={Users}>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <Field name="contactName" label="Họ và tên" required error={errors.contactName}>
                        <TextInput
                          name="contactName"
                          value={contactName}
                          onChange={v => { setContactName(v); setErrors(p => ({ ...p, contactName: '' })) }}
                          placeholder="Nguyễn Văn A"
                          error={errors.contactName}
                          autoComplete="name"
                        />
                      </Field>
                      <Field name="contactPhone" label="Số điện thoại" required error={errors.contactPhone}>
                        <TextInput
                          name="contactPhone"
                          type="tel"
                          value={contactPhone}
                          onChange={v => { setContactPhone(v); setErrors(p => ({ ...p, contactPhone: '' })) }}
                          placeholder="0901234567"
                          error={errors.contactPhone}
                          autoComplete="tel"
                        />
                      </Field>
                      <Field name="contactEmail" label="Email" required error={errors.contactEmail} className="sm:col-span-2">
                        <TextInput
                          name="contactEmail"
                          type="email"
                          value={contactEmail}
                          onChange={v => { setContactEmail(v); setErrors(p => ({ ...p, contactEmail: '' })) }}
                          placeholder="email@gmail.com"
                          error={errors.contactEmail}
                          autoComplete="email"
                        />
                      </Field>
                      <Field name="contactAddress" label="Địa chỉ" required error={errors.contactAddress} className="sm:col-span-2">
                        <AddressInput
                          inputProps={{
                            id: "booking-contactAddress",
                            name: "contactAddress",
                            autoComplete: "street-address",
                            required: true,
                            "aria-invalid": Boolean(errors.contactAddress),
                            "aria-describedby": errors.contactAddress ? "booking-contactAddress-error" : undefined,
                          }}
                          value={contactAddress}
                          onChange={(val) => { setContactAddress(val); setErrors(p => ({ ...p, contactAddress: '' })) }}
                          placeholder="Nhập địa chỉ của bạn…"
                          compact
                        />
                      </Field>
                    </div>

                    {/* Book for other */}
                    <div className="mt-5 pt-4 border-t border-gray-100 flex items-center gap-3">
                      <Switch id="booking-for-other" checked={bookForOther} onCheckedChange={setBookForOther} />
                      <div>
                        <label htmlFor="booking-for-other" className="flex min-h-11 items-center text-sm font-semibold text-foreground">Đặt hộ người khác</label>
                      </div>
                    </div>

                    {bookForOther && (
                      <div className="mt-4 pl-4 border-l-2 border-primary/30 grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <Field name="otherName" label="Họ tên người chơi" required error={errors.otherName}>
                          <TextInput
                            name="otherName"
                            value={otherName}
                            onChange={v => { setOtherName(v); setErrors(p => ({ ...p, otherName: '' })) }}
                            placeholder="Tên người chơi"
                            error={errors.otherName}
                          />
                        </Field>
                        <Field name="otherPhone" label="SĐT người chơi" required error={errors.otherPhone}>
                          <TextInput
                            name="otherPhone"
                            type="tel"
                            value={otherPhone}
                            onChange={v => { setOtherPhone(v); setErrors(p => ({ ...p, otherPhone: '' })) }}
                            placeholder="Số điện thoại"
                            error={errors.otherPhone}
                          />
                        </Field>
                      </div>
                    )}
                  </Section>

                  {/* Notification preference */}
                  <Section title="Nhận thông báo qua" icon={Bell}>
                    <RadioGroup aria-label="Nhận thông báo qua" value={notifPref} onValueChange={setNotifPref} className="grid grid-cols-3 gap-2">
                      {[
                        { value: "sms",   label: "SMS" },
                        { value: "email", label: "Email" },
                        { value: "zalo",  label: "Zalo" },
                      ].map(o => (
                        <label key={o.value} className={cn(
                          "flex min-h-11 items-center justify-center gap-2 rounded-md border py-2 text-sm font-semibold transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                          notifPref === o.value
                            ? "border-primary bg-primary/5 text-primary"
                            : "border-gray-200 text-gray-600 hover:border-gray-300",
                        )}>
                          <RadioGroupItem value={o.value} className="sr-only" />
                          {o.label}
                        </label>
                      ))}
                    </RadioGroup>
                  </Section>

                  {submitError && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      {submitError}
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(0)}
                    >
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      onClick={proceedToPaymentStep}
                      disabled={holdingSlot}
                      className="hidden flex-1 lg:flex"
                    >
                      {holdingSlot ? <><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> Đang giữ chỗ…</> : <>Tiếp tục <ChevronRight className="size-4" aria-hidden /></>}
                    </Button>
                  </div>
                </>
              )}

              {/* ── STEP 2: Payment ── */}
              {step === 2 && (
                <>
                  {isGuest && (
                    <div className="flex items-start gap-3 rounded-2xl border border-red-100 bg-red-50/60 px-5 py-4">
                      <CreditCard className="h-5 w-5 text-red-500 shrink-0 mt-0.5" />
                      <div>
                        <p className="text-sm font-bold text-red-800">Thanh toán 100% trước khi sử dụng sân</p>
                        <p className="text-xs text-red-700 mt-0.5">Tạo tài khoản để được thanh toán sau và nhận ưu đãi thành viên.</p>
                      </div>
                    </div>
                  )}

                  {/* Discount */}
                  <Section title="Mã giảm giá" icon={BadgePercent}>
                    <div className="flex flex-wrap gap-2">
                      <div className={cn(
                        "flex min-w-0 flex-1 items-center rounded-md border bg-card transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                        discountApplied
                          ? "border-primary bg-red-50/30"
                          : "border-gray-200 focus-within:border-primary",
                      )}>
                        <Tag className="ml-3 size-4 shrink-0 text-muted-foreground" aria-hidden />
                        <input
                          name="discountCode"
                          aria-label="Mã giảm giá"
                          autoComplete="off"
                          spellCheck={false}
                          placeholder="Ví dụ: GIAM10…"
                          value={discountCode}
                          onChange={e => setDiscountCode(e.target.value)}
                          disabled={discountApplied}
                          className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-base font-medium text-foreground outline-none placeholder:text-muted-foreground sm:text-sm"
                        />
                        {discountApplied && <Check className="h-4 w-4 mr-3 text-primary shrink-0" />}
                      </div>
                      <button
                        onClick={handleApplyDiscount}
                        disabled={discountApplied || !discountCode.trim()}
                        className={cn(
                          "rounded-xl px-4 text-sm font-bold transition-all",
                          discountApplied
                            ? "bg-primary/10 text-primary cursor-default"
                            : "bg-brand-surface text-white hover:bg-brand-surface/80 disabled:opacity-40",
                        )}
                      >
                        {discountApplied ? "Đã áp dụng" : "Áp dụng"}
                      </button>
                    </div>
                    {discountApplied && (
                      <p className="mt-2 text-xs font-semibold text-primary">
                        🎉 Giảm 10% · Tiết kiệm {formatVND(discountAmount)}
                      </p>
                    )}
                  </Section>

                  {/* Payment methods */}
                  <Section title="Phương thức thanh toán" icon={CreditCard}>
                    <RadioGroup aria-label="Phương thức thanh toán" value={paymentMethod} onValueChange={setPaymentMethod} className="gap-2">
                      {PAY_METHODS.map(m => {
                        const Icon = m.icon
                        const selected = paymentMethod === m.value
                        return (
                          <label key={m.value} className={cn(
                            "flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 transition-colors focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring sm:px-4",
                            selected
                              ? "border-primary bg-primary/5"
                              : "bg-card hover:border-primary",
                          )}>
                            <RadioGroupItem value={m.value} className="sr-only" />
                            <div className={cn(
                              "grid size-9 shrink-0 place-items-center rounded-md transition-colors",
                              selected ? "bg-primary text-white" : "bg-muted text-muted-foreground",
                            )}>
                              <Icon className="size-5" aria-hidden />
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className={cn("break-words text-sm font-bold", selected ? "text-primary" : "text-foreground")}>{m.label}</p>
                              <p className="break-words text-xs text-muted-foreground">{m.desc}</p>
                            </div>
                            <div className={cn(
                              "grid size-5 shrink-0 place-items-center rounded-full border-2 transition-colors",
                              selected ? "border-primary bg-primary" : "border-gray-300",
                            )}>
                              {selected && <Check className="size-3 text-white" aria-hidden />}
                            </div>
                          </label>
                        )
                      })}
                    </RadioGroup>

                    {paymentMethod === 'bank' && (
                      <div className="mt-4 rounded-xl bg-brand-surface/5 border border-brand-surface/10 p-4 text-sm space-y-1.5">
                        <p className="font-bold text-foreground">Thông tin chuyển khoản</p>
                        <div className="text-gray-600 space-y-1 text-xs">
                          <p>Ngân hàng: <span className="font-semibold text-gray-800">Vietcombank</span></p>
                          <p>Số TK: <span className="font-mono font-semibold text-gray-800">1234567890</span></p>
                          <p>Chủ TK: <span className="font-semibold text-gray-800">CÔNG TY TNHH BADMINTONHUB</span></p>
                          <p>Nội dung: <span className="font-mono font-bold text-primary">Đặt sân {booking.courtName}</span></p>
                        </div>
                      </div>
                    )}
                  </Section>

                  {/* Agreement */}
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border bg-card p-3">
                    <Checkbox
                      checked={agreed}
                      onCheckedChange={(v) => setAgreed(!!v)}
                      className="mt-0.5 data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                    />
                    <span className="text-sm leading-relaxed text-muted-foreground">
                      Tôi đồng ý với{" "}
                      <span className="font-semibold text-foreground">điều khoản sử dụng</span>
                      {" "}và{" "}
                      <span className="font-semibold text-foreground">chính sách hoàn tiền</span>
                    </span>
                  </label>

                  {/* Error */}
                  {submitError && (
                    <div role="alert" className="flex items-center gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3.5 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0" />
                      {submitError}
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(1)}
                    >
                      Quay lại
                    </Button>
                    <Button
                      type="button"
                      onClick={handleSubmit}
                      disabled={!agreed || submitting}
                      className="hidden flex-1 lg:flex"
                    >
                      {submitting
                        ? <><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> Đang xử lý…</>
                        : <><Lock className="size-4" aria-hidden /> Thanh toán {formatVND(total)}</>
                      }
                    </Button>
                  </div>
                </>
              )}
            </div>

            {/* ── Desktop sidebar ── */}
            <aside className="hidden lg:block" aria-label="Tóm tắt đơn đặt">
              <div className="sticky top-24 overflow-hidden rounded-xl border bg-card">
                  <div className="border-b bg-muted/45 px-6 py-4">
                    <h2 className="font-heading text-base font-bold">Tóm tắt đơn đặt</h2>
                  </div>
                  <div className="px-6 py-5">
                    <OrderSummary />
                  </div>
              </div>
            </aside>
          </div>
        </main>

        {/* ── Mobile price bar ── */}
        <div data-mobile-action-bar="" className="mobile-action-bar fixed inset-x-0 bottom-0 z-40 border-t bg-card shadow-lg lg:hidden">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <p className="break-words text-xs text-muted-foreground">{booking.slotCount} giờ · {booking.courtName}</p>
              <p className="font-heading text-lg font-extrabold text-primary tabular-nums">{formatVND(total)}</p>
            </div>
            {step < 2 ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 0) setStep(1)
                  else if (step === 1) proceedToPaymentStep()
                }}
                disabled={holdingSlot}
              >
                {holdingSlot ? <><Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> Đang giữ chỗ…</> : <>Tiếp tục <ChevronRight className="size-4" aria-hidden /></>}
              </Button>
            ) : (
              <Button
                type="button"
                onClick={handleSubmit}
                disabled={!agreed || submitting}
              >
                {submitting ? <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden /> : <Lock className="size-4" aria-hidden />}
                Thanh toán
              </Button>
            )}
          </div>
        </div>

        {/* Processing overlay */}
        {submitting && (
          <div className="fixed inset-0 z-50 flex items-center justify-center modal-backdrop backdrop-blur-sm">
            <div className="bg-white rounded-3xl p-10 flex flex-col items-center gap-5 shadow-2xl mx-4">
              <div className="relative">
                <div className="h-16 w-16 rounded-full border-4 border-gray-100 border-t-primary animate-spin" />
                <Lock className="absolute inset-0 m-auto h-6 w-6 text-primary" />
              </div>
              <div className="text-center">
                <p className="font-serif font-bold text-foreground text-lg">Đang xử lý thanh toán</p>
                <p className="text-sm text-gray-400 mt-1">Vui lòng không đóng trang này</p>
              </div>
            </div>
          </div>
        )}
    </div>
  )
}
