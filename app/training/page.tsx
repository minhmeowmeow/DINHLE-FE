"use client"

import { useCallback, useEffect, useRef, useState, type FormEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  ArrowDown,
  CalendarDays,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  ShieldCheck,
} from "lucide-react"
import { Navbar } from "@/components/navbar"
import { Footer } from "@/components/footer"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  consultationApi,
  createConsultationRequestId,
  formatTrialDate,
  type TrainingCatalog,
} from "@/lib/training-consultations"
import { formatClassHours, formatCurrencyVND, PRIVATE_QUOTA_OPTIONS, trainingApi, trainingCategoryLabel } from "@/lib/training-api"
import { useAuth } from "@/lib/auth-context"
import { TrainingCatalogManager } from "@/components/training/catalog-manager"
import { OpenClassCatalog } from "@/components/training/open-class-catalog"
import { SecurityCaptcha } from "@/components/security-captcha"
import { useCurrentTime, useLiveRefresh } from "@/hooks/use-live-refresh"
import trainingHero from "@/assets/training/training-hero.webp"
import trainingHeroSmall from "@/assets/training/training-hero-640.webp"
import trainingHeroMedium from "@/assets/training/training-hero-960.webp"
import kidsPhoto from "@/assets/training/kids-class.webp"
import adultsPhoto from "@/assets/training/adults-class.webp"

const selectClass =
  "h-12 w-full min-w-0 rounded-xl border border-input bg-white px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-primary"

export default function TrainingRegistrationPage() {
  const { user } = useAuth()
  const [catalog, setCatalog] = useState<TrainingCatalog>({
    packages: [],
    classes: [],
    trialLessons: [],
  })
  const [loading, setLoading] = useState(true)
  const [catalogError, setCatalogError] = useState("")
  const [classId, setClassId] = useState("")
  const [trialLessonId, setTrialLessonId] = useState("")
  const [fullName, setFullName] = useState("")
  const [studentName, setStudentName] = useState("")
  const [studentDateOfBirth, setStudentDateOfBirth] = useState("")
  const [contactRelationship, setContactRelationship] = useState<
    "self" | "parent" | "guardian" | "other"
  >("self")
  const [phone, setPhone] = useState("")
  const [email, setEmail] = useState("")
  const [message, setMessage] = useState("")
  const [consent, setConsent] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const [receiptId, setReceiptId] = useState("")
  const [captchaToken, setCaptchaToken] = useState("")
  const [captchaReset, setCaptchaReset] = useState(0)
  const request = useRef<{ id: string; signature: string } | null>(null)
  const receiptHeading = useRef<HTMLHeadingElement>(null)
  const catalogRequest = useRef(0)
  const now = useCurrentTime()

  const load = useCallback(async (background = false) => {
    const requestId = ++catalogRequest.current
    if (!background) setLoading(true)
    const result = await consultationApi.catalog()
    if (requestId !== catalogRequest.current) return
    if (result.success && result.data) {
      const data = result.data
      setCatalogError("")
      setCatalog(data)
      setClassId((v) => (data.classes.some((cls) => String(cls.id) === v) ? v : ""))
    } else {
      setCatalogError(
        result.message || "Chưa tải được danh sách lớp. Bạn vẫn có thể gửi thông tin để được tư vấn.",
      )
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    void load()
  }, [load])
  useLiveRefresh(() => load(true), 15000)

  useEffect(() => {
    if (!receiptId) return
    receiptHeading.current?.focus({ preventScroll: true })
    receiptHeading.current?.scrollIntoView({ block: "center" })
  }, [receiptId])

  useEffect(() => {
    if (!user || user.role === "guest") return
    let active = true
    setEmail((v) => v || (user.email.endsWith(".badmintonhub.local") ? "" : user.email))
    if (user.role === "student") {
      setStudentName((v) => v || user.fullName)
      void trainingApi.getMyPortal().then((result) => {
        if (!active || !result.success || !result.data) return
        const profile = result.data.profile
        setFullName((v) => v || profile.guardianName || profile.fullName)
        setPhone(
          (v) =>
            v ||
            (profile.guardianPhone && /^0[35789]\d{8}$/.test(profile.guardianPhone)
              ? profile.guardianPhone
              : ""),
        )
        if (profile.guardianName) setContactRelationship("parent")
      })
    } else {
      setFullName((v) => v || user.fullName)
      setPhone((v) => v || (/^0[35789]\d{8}$/.test(user.phone) ? user.phone : ""))
    }
    return () => {
      active = false
    }
  }, [user?.id])

  const upcomingTrials = catalog.trialLessons.filter((lesson) => Date.parse(lesson.startsAt) > now)
  const selectedTrialUnavailable = Boolean(trialLessonId && !upcomingTrials.some((lesson) => String(lesson.id) === trialLessonId))
  const isTrialRegistration = Boolean(trialLessonId)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    setError("")
    if (trialLessonId && !catalog.trialLessons.some((lesson) =>
      String(lesson.id) === trialLessonId && Date.parse(lesson.startsAt) > Date.now(),
    )) {
      setError("Lịch học thử đã bắt đầu hoặc ngừng nhận đăng ký. Vui lòng chọn lịch khác.")
      return
    }
    const normalizedPhone = phone.replace(/[\s().-]/g, "").replace(/^\+84/, "0")
    if (fullName.trim().length < 2) {
      setError("Vui lòng nhập họ tên người liên hệ.")
      return
    }
    if (!/^0[35789]\d{8}$/.test(normalizedPhone)) {
      setError("Vui lòng nhập số điện thoại di động Việt Nam hợp lệ.")
      return
    }
    if (isTrialRegistration && studentName.trim().length < 2) {
      setError("Vui lòng nhập họ tên học viên đăng ký học thử.")
      return
    }
    if (!consent) {
      setError("Vui lòng đồng ý để bộ phận đào tạo liên hệ tư vấn.")
      return
    }
    const data = {
      fullName: fullName.trim(),
      phone: normalizedPhone,
      email: email.trim() || undefined,
      studentName: studentName.trim() || undefined,
      studentDateOfBirth: studentDateOfBirth || undefined,
      contactRelationship,
      classId: classId ? Number(classId) : undefined,
      trialLessonId: trialLessonId ? Number(trialLessonId) : undefined,
      message: message.trim() || undefined,
      consent,
    }
    const signature = JSON.stringify({ ...data, account: user?.id ?? null })
    if (request.current?.signature !== signature) {
      request.current = { id: createConsultationRequestId(), signature }
    }
    if (!captchaToken) {
      setError("Vui lòng nhập đủ 5 ký tự mã xác minh bảo mật (CAPTCHA).")
      return
    }
    setSaving(true)
    const result = await consultationApi.submit({ ...data, requestId: request.current.id }, captchaToken)
    if (result.success && result.data) {
      setReceiptId(result.data.receiptId)
      setCaptchaReset((n) => n + 1)
    } else {
      setError(result.message || "Chưa gửi được yêu cầu. Vui lòng thử lại.")
      setCaptchaReset((n) => n + 1)
    }
    setSaving(false)
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <main id="main-content" className="flex-1">
        <div className="mx-auto grid max-w-[1440px] items-start gap-5 px-4 pt-5 sm:gap-7 sm:px-8 sm:pt-8 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)] lg:grid-rows-[auto_1fr] lg:gap-8">
          <section
            id="training-contact"
            aria-labelledby="training-contact-title"
            className="min-w-0 scroll-mt-24 rounded-3xl border border-border bg-card p-4 text-card-foreground shadow-lg shadow-red-950/5 sm:scroll-mt-40 sm:p-7"
          >
            {receiptId ? (
              <div className="space-y-5 py-8" role="status">
                <CheckCircle2 className="h-14 w-14 text-primary" />
                <h1 ref={receiptHeading} id="training-contact-title" tabIndex={-1} className="font-serif text-2xl font-bold">
                  Đã tiếp nhận đăng ký của bạn
                </h1>
                <p className="text-base leading-relaxed">
                  Cảm ơn {fullName}. Bộ phận đào tạo sẽ liên hệ qua số <strong>{phone}</strong> để chốt các thứ đi học cố định trong tuần (hoặc gói 5/10/15/20 buổi cho lớp riêng).
                </p>
                <p className="break-all rounded-xl bg-accent p-4 text-sm text-primary">
                  Mã yêu cầu: {receiptId}
                </p>
                <Button
                  variant="outline"
                  className="h-12 text-base"
                  onClick={() => {
                    setReceiptId("")
                    setMessage("")
                    setConsent(false)
                    request.current = null
                  }}
                >
                  Gửi yêu cầu khác
                </Button>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-3">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-primary">
                    <MessageCircle aria-hidden="true" className="size-5" />
                  </span>
                  <h1 id="training-contact-title" className="font-serif text-2xl font-extrabold leading-tight sm:text-3xl">
                    Đăng ký lịch học
                  </h1>
                </div>
                <p className="mt-3 text-sm text-muted-foreground">
                  Chọn lớp hoặc để lại thông tin để được tư vấn lịch học phù hợp.
                </p>
                <a href="#training-classes" className="mt-1 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary underline-offset-4 hover:underline lg:hidden">
                  Xem lớp đang mở <ArrowDown aria-hidden="true" className="size-4" />
                </a>
                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                  <fieldset disabled={saving} className="min-w-0 space-y-4 disabled:opacity-70">
                    <div>
                      <label htmlFor="contact-fullname" className="mb-1.5 block text-sm font-semibold">
                        Họ tên người liên hệ <span className="text-primary">*</span>
                      </label>
                      <Input
                        id="contact-fullname"
                        required
                        minLength={2}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="h-11 rounded-xl"
                        placeholder="Tên học viên hoặc phụ huynh"
                      />
                    </div>
                    <div>
                      <label htmlFor="contact-student" className="mb-1.5 block text-sm font-semibold">
                        Họ tên học viên {isTrialRegistration ? "*" : "(nếu đăng ký cho con)"}
                      </label>
                      <Input
                        id="contact-student"
                        required={isTrialRegistration}
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        className="h-11 rounded-xl"
                        placeholder="Tên người trực tiếp tham gia học"
                      />
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="contact-phone" className="mb-1.5 block text-sm font-semibold">
                          Số điện thoại <span className="text-primary">*</span>
                        </label>
                        <Input
                          id="contact-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="h-11 rounded-xl"
                          placeholder="09xxxxxxxx"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="contact-relationship"
                          className="mb-1.5 block text-sm font-semibold"
                        >
                          Vai trò liên hệ
                        </label>
                        <select
                          id="contact-relationship"
                          value={contactRelationship}
                          onChange={(e) =>
                            setContactRelationship(e.target.value as typeof contactRelationship)
                          }
                          className={selectClass}
                        >
                          <option value="self">Học viên tự đăng ký</option>
                          <option value="parent">Phụ huynh</option>
                          <option value="guardian">Người giám hộ</option>
                          <option value="other">Khác</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label htmlFor="contact-class" className="mb-1.5 block text-sm font-semibold">
                        Lớp học mong muốn
                      </label>
                      <select
                        id="contact-class"
                        value={classId}
                        onChange={(e) => {
                          setClassId(e.target.value)
                          if (e.target.value) setTrialLessonId("")
                        }}
                        className={selectClass}
                      >
                        <option value="">Cần tư vấn xếp lớp phù hợp</option>
                        {catalog.classes.map((cls) => (
                          <option key={cls.id} value={cls.id}>
                            {cls.name} · {cls.branch.name}{cls.court ? ` · ${cls.court.name}` : ""}{cls.groupType ? ` · ${trainingCategoryLabel(cls.classType, cls.audience, cls.groupType)}` : ""} · {formatClassHours(cls)}
                          </option>
                        ))}
                      </select>
                    </div>
                    {(upcomingTrials.length > 0 || selectedTrialUnavailable) && (
                      <div>
                        <label htmlFor="contact-trial" className="mb-1.5 block text-sm font-semibold">
                          Hoặc chọn buổi học thử
                        </label>
                        <select
                          id="contact-trial"
                          value={trialLessonId}
                          onChange={(e) => {
                            setTrialLessonId(e.target.value)
                            if (e.target.value) setClassId("")
                          }}
                          className={selectClass}
                        >
                          <option value="">Không đăng ký học thử</option>
                          {selectedTrialUnavailable && (
                            <option value={trialLessonId} disabled>Lịch đã ngừng nhận đăng ký</option>
                          )}
                          {upcomingTrials.map((lesson) => (
                            <option key={lesson.id} value={lesson.id}>
                              {lesson.title} · {formatTrialDate(lesson.startsAt)}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                    <div>
                      <label htmlFor="contact-message" className="mb-1.5 block text-sm font-semibold">
                        Thứ muốn đăng ký học / Gói lớp riêng quan tâm
                      </label>
                      <Textarea
                        id="contact-message"
                        rows={3}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        className="rounded-xl"
                        placeholder="VD: Muốn đăng ký lịch Thứ 3 & Thứ 5 lớp Nhí, hoặc kèm riêng gói 10 buổi..."
                      />
                    </div>
                    <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-zinc-600">
                      <input
                        type="checkbox"
                        required
                        checked={consent}
                        onChange={(e) => setConsent(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
                      />
                      <span>
                        Tôi đồng ý để Trung tâm Cầu lông Đĩnh Lê liên hệ tư vấn lịch học phù hợp.
                      </span>
                    </label>
                    <SecurityCaptcha
                      action="consultation"
                      disabled={saving}
                      resetSignal={captchaReset}
                      onTokenChange={(tok) => {
                        setCaptchaToken(tok)
                        if (tok) setError("")
                      }}
                    />
                  </fieldset>
                  {error && (
                    <p role="alert" className="rounded-xl bg-accent p-3 text-sm text-primary">
                      {error}
                    </p>
                  )}
                  <Button type="submit" disabled={saving} className="h-12 w-full rounded-xl font-bold">
                    {saving ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Phone className="mr-2 h-4 w-4" />
                    )}
                    {saving ? "Đang gửi..." : "Gửi đăng ký lịch học"}
                  </Button>
                  <p className="text-center text-xs text-muted-foreground">
                    Đã có mã học viên / tài khoản HLV?{" "}
                    <Link
                      href="/login?portal=training"
                      className="font-semibold text-primary underline underline-offset-4"
                    >
                      Đăng nhập tại đây
                    </Link>
                  </p>
                </form>
              </>
            )}
          </section>

          <section aria-labelledby="training-trials" className="min-w-0 space-y-4">
            <h2 id="training-trials" className="flex items-center gap-2.5 font-serif text-xl font-bold sm:text-2xl">
              <CalendarDays aria-hidden="true" className="size-6 shrink-0 text-primary" />
              Lịch học thử sắp tới
            </h2>
            {upcomingTrials.length > 0 ? (
              <div className="grid gap-4">
                {upcomingTrials.map((lesson) => (
                  <article
                    key={lesson.id}
                    className={`grid overflow-hidden rounded-3xl border-2 sm:grid-cols-[minmax(0,0.75fr)_minmax(0,1fr)] ${
                      trialLessonId === String(lesson.id)
                        ? "border-primary bg-accent"
                        : "border-border bg-card"
                    }`}
                  >
                    <figure className="relative isolate aspect-[16/9] bg-muted sm:aspect-auto">
                      <Image src={lesson.audience === "kid" ? kidsPhoto : lesson.audience === "adult" ? adultsPhoto : trainingHero} alt="" fill sizes="(max-width: 639px) 100vw, 275px" placeholder="blur" className="object-cover" />
                      <figcaption className="absolute bottom-2 left-2 rounded bg-black/70 px-2 py-1 text-[11px] font-medium text-white">Ảnh minh họa AI</figcaption>
                    </figure>
                    <div className="min-w-0 p-4 sm:p-5">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm font-semibold text-primary">
                        <span>{lesson.package.name}</span>
                        <span>{lesson.fee ? formatCurrencyVND(lesson.fee) : "Miễn phí"}</span>
                      </div>
                      <h3 className="mt-2 break-words text-lg font-bold">{lesson.title}</h3>
                      <p className="mt-2 text-sm font-semibold">{formatTrialDate(lesson.startsAt)}</p>
                      <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                        <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
                        {lesson.location}
                      </p>
                      <a
                        href="#training-contact"
                        onClick={() => {
                          setTrialLessonId(String(lesson.id))
                          setClassId("")
                          setReceiptId("")
                        }}
                        className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground hover:bg-primary-hover"
                      >
                        Đăng ký buổi học thử này
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <p role="status" className="rounded-2xl border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
                {loading ? "Đang tải lịch học thử…" : catalogError ? "Chưa tải được lịch học thử." : "Hiện chưa có lịch học thử sắp tới."}
              </p>
            )}
          </section>

          <aside aria-labelledby="training-overview-title" className="min-w-0 overflow-hidden rounded-3xl bg-gradient-to-br from-brand-surface-dark to-brand-surface text-white lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <div className="p-5 sm:p-7">
              <h2 id="training-overview-title" className="font-serif text-2xl font-extrabold leading-tight tracking-tight sm:text-3xl xl:text-4xl">
                Lớp học cầu lông Đĩnh Lê
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-white/90 sm:text-base">
                Lớp Nhí và Lớp Lớn học theo lịch tuần. Lớp kèm riêng đăng ký theo gói 5, 10, 15 hoặc 20 buổi.
              </p>
              <a href="#training-classes" className="mt-5 hidden min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-bold text-brand-surface-dark hover:bg-rose-50 lg:inline-flex">
                Xem lớp đang mở <ArrowDown aria-hidden="true" className="size-4" />
              </a>
            </div>
            <figure className="relative isolate aspect-[16/10] overflow-hidden bg-brand-surface-dark">
              <img
                src={trainingHero.src}
                srcSet={`${trainingHeroSmall.src} 640w, ${trainingHeroMedium.src} 960w, ${trainingHero.src} 1440w`}
                sizes="(max-width: 1023px) 100vw, (max-width: 1439px) 47vw, 640px"
                alt="Huấn luyện viên Đĩnh Lê mặc polo đen hướng dẫn học viên mặc áo trắng phối đỏ tập di chuyển trên sân"
                decoding="async"
                loading="lazy"
                className="absolute inset-0 h-full w-full object-cover"
              />
              <figcaption className="absolute bottom-2.5 left-2.5 rounded bg-black/70 px-2.5 py-1 text-xs font-medium text-white sm:bottom-4 sm:left-4">
                Ảnh minh họa AI
              </figcaption>
            </figure>
          </aside>
        </div>

        {user?.role === "admin" && (
          <div className="mx-auto max-w-[1440px] px-5 pt-10 sm:px-8">
            <TrainingCatalogManager onChanged={load} />
          </div>
        )}

        <OpenClassCatalog
          classes={catalog.classes}
          loading={loading}
          error={catalogError}
          selectedClassId={classId}
          onSelectClass={(id) => {
            setClassId(String(id))
            setTrialLessonId("")
            setReceiptId("")
          }}
        />

        <div className="mx-auto max-w-[1440px] space-y-7 px-4 py-7 sm:space-y-10 sm:px-8 sm:py-12">
          {/* Quy tắc chung */}
          <section className="space-y-4 rounded-3xl border border-primary/20 bg-white p-4 sm:p-8">
            <h2 className="flex items-center gap-2.5 font-serif text-2xl font-bold text-foreground">
              <ShieldCheck className="size-7 shrink-0 text-primary" />
              Quy tắc học phí &amp; Xếp lịch tại Trung tâm
            </h2>
            <div className="space-y-3 text-base leading-relaxed text-zinc-700">
              <p>
                • <strong>1. Lớp học theo tháng (Không dùng gói):</strong> Học viên đăng ký các thứ đi học cố định trong tuần (VD: <strong>Thứ 2 &amp; Thứ 4</strong> hoặc <strong>Thứ 3 &amp; Thứ 5</strong>). Trung tâm đếm trong tháng dương lịch có bao nhiêu ngày thứ đó để tính tổng số buổi thực tế (VD: tháng 8 buổi = <strong>1.200.000đ</strong>; tháng 5 tuần có 9 buổi tính đúng 9 buổi).
              </p>
              <p>
                • <strong>Lịch học bù linh hoạt:</strong> Ví dụ Lớp Nhí mở Thứ 3, Thứ 5, Thứ 7, Chủ nhật — học viên đăng ký Thứ 3 &amp; Thứ 5 nếu bận nghỉ sẽ được đi <strong>học bù vào Thứ 7 hoặc Chủ nhật</strong> (hoặc <strong>bảo lưu</strong> buổi học để không mất quyền lợi).
              </p>
              <p>
                • <strong>Vào học từ giữa tháng:</strong> Học phí tính từ ngày thứ đầu tiên đi học kéo dài đến hết tháng theo lịch dương.
              </p>
              <p>
                • <strong>Buổi học phát sinh ngoài lịch cố định:</strong> Hỗ trợ đăng ký tập thêm buổi lẻ với chi phí <strong>150.000đ/buổi</strong> (hoàn thành vào cuối giờ học).
              </p>
              <p>
                • <strong>2. Lớp kèm riêng:</strong> Đăng ký theo các gói cố định{" "}
                <strong>{PRIVATE_QUOTA_OPTIONS.join(" · ")} buổi</strong>, theo dõi sát số buổi đã học và còn lại.
              </p>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </div>
  )
}
