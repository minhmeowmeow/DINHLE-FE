"use client"
import { BrandLogo, BrandWordmark } from "@/components/brand"

import { Suspense, useEffect, useRef, useState, type FormEvent } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import Link from "next/link"
import { AnimatePresence, MotionConfig, motion } from "framer-motion"
import {
  CalendarDays,
  Check,
  Eye,
  EyeOff,
  GraduationCap,
  Home,
  Loader2,
  LogIn,
  ShoppingBag,
  Users,
} from "lucide-react"
import { useAuth } from "@/lib/auth-context"
import { SecurityCaptcha } from "@/components/security-captcha"
import { getLoginDestination, isTrainingPath, type LoginPortal } from "@/lib/login-portals"
import "./login.css"

const portals = {
  training: {
    label: "Đào tạo",
    audience: "Học viên · Huấn luyện viên",
    eyebrow: "CÙNG BẠN TIẾN BỘ MỖI NGÀY",
    title: (
      <>
        Nâng trình cầu lông.
        <br />
        Vững vàng từng buổi tập.
      </>
    ),
    description: "Một không gian dành riêng cho hành trình học và dạy cầu lông của bạn.",
    benefits: [
      "Theo dõi lịch học và lịch dạy",
      "Điểm danh, đăng ký buổi học bù",
      "Xem và thanh toán học phí",
    ],
    formTitle: "Đăng nhập đào tạo",
    formHint: "Dành cho học viên, huấn luyện viên và quản trị viên.",
    icon: GraduationCap,
  },
  sales: {
    label: "Bán hàng",
    audience: "Khách hàng · Nhân viên",
    eyebrow: "SẴN SÀNG CHO TRẬN CẦU TIẾP THEO",
    title: (
      <>
        Ra sân hôm nay.
        <br />
        Trang bị chất chơi.
      </>
    ),
    description: "Đặt sân yêu thích, chọn phụ kiện phù hợp và quản lý mọi đơn hàng trong một nơi.",
    benefits: [
      "Đặt sân, nhận mã QR nhanh chóng",
      "Khám phá phụ kiện cầu lông",
      "Quản lý đơn hàng và hoạt động bán hàng",
    ],
    formTitle: "Đăng nhập bán hàng",
    formHint: "Dành cho khách hàng, nhân viên và quản trị viên.",
    icon: ShoppingBag,
  },
}

const EASE_OUT_SILK: [number, number, number, number] = [0.22, 1, 0.36, 1]
const EASE_IN_CLEAN: [number, number, number, number] = [0.4, 0, 1, 1]

// Biến mất hẳn ở bên cũ (blur + fade về 0) -> sau đó mới hiện mượt từ mờ sang nét căng ở bên mới
const panelSwitchVariants = {
  initial: {
    opacity: 0,
    filter: "blur(16px)",
    scale: 0.965,
    y: 12,
  },
  animate: {
    opacity: 1,
    filter: "blur(0px)",
    scale: 1,
    y: 0,
    transition: {
      duration: 0.36,
      ease: EASE_OUT_SILK,
    },
    transitionEnd: {
      filter: "none",
    },
  },
  exit: {
    opacity: 0,
    filter: "blur(16px)",
    scale: 0.965,
    y: -10,
    transition: {
      duration: 0.2,
      ease: EASE_IN_CLEAN,
    },
  },
}

export default function LoginPage() {
  return (
    <MotionConfig reducedMotion="never">
      <Suspense fallback={<LoginLoader />}>
        <LoginContent />
      </Suspense>
    </MotionConfig>
  )
}

function LoginLoader() {
  return (
    <div className="grid min-h-screen place-items-center bg-background">
      <Loader2 className="h-10 w-10 animate-spin text-primary" aria-label="Đang tải" />
    </div>
  )
}

interface CredentialsMap {
  training: { username: string; password: string }
  sales: { username: string; password: string }
}

function LoginContent() {
  const router = useRouter()
  const params = useSearchParams()
  const redirect = params.get("redirect")
  const requestedPortal = params.get("portal")
  const initialPortal: LoginPortal =
    requestedPortal === "training" || (requestedPortal !== "sales" && isTrainingPath(redirect || ""))
      ? "training"
      : "sales"

  const [activePortal, setActivePortal] = useState<LoginPortal>(initialPortal)
  const [pendingPortal, setPendingPortal] = useState<LoginPortal | null>(null)
  const [creds, setCreds] = useState<CredentialsMap>({
    training: { username: "", password: "" },
    sales: { username: "", password: "" },
  })
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { user, isLoading, login, loginAsGuest } = useAuth()

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    }
  }, [])

  useEffect(() => {
    if (!isLoading && user && user.role !== "guest") {
      router.replace(getLoginDestination(user, activePortal, redirect))
    }
  }, [user, isLoading, activePortal, redirect, router])

  const selectPortal = (portal: LoginPortal, focusForm = false) => {
    if (pendingPortal) return
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    setActivePortal(portal)
    if (focusForm) {
      setTimeout(() => document.getElementById(`${portal}-username`)?.focus(), 260)
    }
  }

  const handlePointerEnter = (portal: LoginPortal) => {
    if (pendingPortal || activePortal === portal) return
    if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    hoverTimerRef.current = setTimeout(() => selectPortal(portal), 70)
  }

  const handlePointerLeave = () => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }

  const submit = async (portal: LoginPortal, username: string, password: string, captchaToken: string) => {
    if (pendingPortal) return { success: false, error: "Đang xử lý yêu cầu đăng nhập." }
    setPendingPortal(portal)
    try {
      return await login(username, password, portal, captchaToken)
    } catch {
      return { success: false, error: "Không thể đăng nhập lúc này. Vui lòng thử lại." }
    } finally {
      setPendingPortal(null)
    }
  }

  if (isLoading || (user && user.role !== "guest")) return <LoginLoader />

  return (
    <div className="login-split" data-portal={activePortal}>
      <h1 className="sr-only">Đăng nhập ĐĨNH LÊ BADMINTON — Đào tạo và Bán hàng</h1>

      <header className="login-split-header">
        <Link href="/" className="login-split-brand">
          <BrandLogo className="h-14 w-14 sm:h-20 sm:w-20" priority />
          <BrandWordmark />
        </Link>
        <Link href="/" className="login-home-link">
          <Home className="h-5 w-5" />
          <span>Trang chủ</span>
        </Link>
      </header>

      {/* Chuyển tab trên Mobile */}
      <nav className="login-mobile-switch" aria-label="Chọn khu vực đăng nhập">
        {(["training", "sales"] as const).map((portal) => {
          const Icon = portals[portal].icon
          const isSelected = activePortal === portal
          return (
            <button
              key={portal}
              type="button"
              disabled={!!pendingPortal}
              aria-pressed={isSelected}
              onClick={() => selectPortal(portal)}
            >
              <Icon className="h-5 w-5" />
              {portals[portal].label}
            </button>
          )
        })}
      </nav>

      <main className="login-split-panels">
        {(["training", "sales"] as const).map((portal) => {
          const content = portals[portal]
          const Icon = content.icon
          const active = activePortal === portal

          return (
            <section
              key={portal}
              className={`login-split-panel login-panel-${portal}`}
              data-active={active}
              aria-label={`Khu vực ${content.label}`}
              onPointerEnter={(event) => {
                if (event.pointerType === "mouse") handlePointerEnter(portal)
              }}
              onPointerLeave={(event) => {
                if (event.pointerType === "mouse") handlePointerLeave()
              }}
            >
              <div className="login-panel-dimmer" aria-hidden="true" />
              <div className="login-panel-decoration" aria-hidden="true">
                <span />
                <span />
                <span />
              </div>

              {/* mode="wait": Form/Promo cũ mờ dần biến mất HẲN rồi bên mới mới hiện lên sắc nét */}
              <AnimatePresence mode="wait" initial={false}>
                {active ? (
                  <motion.div
                    key={`form-${portal}`}
                    className="login-form-stage"
                    variants={panelSwitchVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <div className="login-active-label">
                      <Icon className="h-5 w-5" />
                      <span>{content.label}</span>
                      <span className="login-active-audience">{content.audience}</span>
                    </div>

                    <PortalForm
                      portal={portal}
                      busy={!!pendingPortal}
                      submitting={pendingPortal === portal}
                      notice={params.get("msg")}
                      values={creds[portal]}
                      onChangeValues={(next) =>
                        setCreds((prev) => ({ ...prev, [portal]: next }))
                      }
                      onSubmit={submit}
                      onGuest={() => {
                        loginAsGuest()
                        router.push(getLoginDestination({ role: "guest" }, "sales", redirect))
                      }}
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={`promo-${portal}`}
                    className="login-promo"
                    variants={panelSwitchVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <div className="login-portal-label">
                      <Icon className="h-6 w-6" />
                      <span>{content.label}</span>
                    </div>
                    <p className="login-promo-eyebrow">{content.eyebrow}</p>
                    <h2>{content.title}</h2>
                    <p className="login-promo-description">{content.description}</p>
                    <ul className="login-promo-benefits">
                      {content.benefits.map((benefit) => (
                        <li key={benefit}>
                          <Check className="h-5 w-5 shrink-0" />
                          {benefit}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      className="login-choose-button"
                      onClick={() => selectPortal(portal, true)}
                      disabled={!!pendingPortal}
                    >
                      <LogIn className="h-5 w-5" />
                      Đăng nhập {content.label.toLowerCase()}
                    </button>
                    <p className="login-hover-hint">
                      Rê chuột vào nửa màn hình này hoặc chọn đăng nhập
                    </p>
                    <div className="login-promo-footer">
                      <Users className="h-4 w-4" />
                      {content.audience}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>
          )
        })}
      </main>
    </div>
  )
}

function PortalForm({
  portal,
  busy,
  submitting,
  notice,
  values,
  onChangeValues,
  onSubmit,
  onGuest,
}: {
  portal: LoginPortal
  busy: boolean
  submitting: boolean
  notice: string | null
  values: { username: string; password: string }
  onChangeValues: (next: { username: string; password: string }) => void
  onSubmit: (
    portal: LoginPortal,
    username: string,
    password: string,
    captchaToken: string,
  ) => Promise<{ success: boolean; error?: string }>
  onGuest: () => void
}) {
  const content = portals[portal]
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState("")
  const [captchaToken, setCaptchaToken] = useState("")
  const [captchaReset, setCaptchaReset] = useState(0)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (busy) return
    setError("")
    if (!values.username.trim() || !values.password) {
      setError("Vui lòng nhập tên tài khoản và mật khẩu.")
      return
    }
    if (!captchaToken) {
      setError("Vui lòng nhập đủ 5 ký tự mã xác minh bảo mật (CAPTCHA).")
      return
    }
    const result = await onSubmit(portal, values.username.trim(), values.password, captchaToken)
    if (!result.success) {
      setError(result.error || "Đăng nhập thất bại.")
      setCaptchaReset((n) => n + 1)
    }
  }

  return (
    <div className="login-form-card">
      <div className="login-form-icon">
        {portal === "training" ? (
          <GraduationCap className="h-7 w-7" />
        ) : (
          <ShoppingBag className="h-7 w-7" />
        )}
      </div>
      <h2>{content.formTitle}</h2>
      <p className="login-form-description">{content.formHint}</p>
      {notice && <p className="login-form-notice">{notice}</p>}
      <form onSubmit={handleSubmit} className="login-form" aria-label={content.formTitle}>
        <div>
          <label htmlFor={`${portal}-username`}>
            {portal === "training" ? "Tài khoản / Mã học viên" : "Tên tài khoản / Email"}
          </label>
          <input
            id={`${portal}-username`}
            name={`${portal}-username`}
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            required
            disabled={busy}
            value={values.username}
            onChange={(event) => {
              onChangeValues({ ...values, username: event.target.value })
              setError("")
            }}
            placeholder={
              portal === "training"
                ? "Tên tài khoản hoặc mã HV-2026-0001"
                : "Nhập tên tài khoản hoặc email"
            }
          />
        </div>
        <div>
          <div className="login-password-label">
            <label htmlFor={`${portal}-password`}>Mật khẩu</label>
            <Link href={`/forgot-password?portal=${portal}`}>Quên mật khẩu?</Link>
          </div>
          <div className="login-password-input">
            <input
              id={`${portal}-password`}
              name={`${portal}-password`}
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={busy}
              value={values.password}
              onChange={(event) => {
                onChangeValues({ ...values, password: event.target.value })
                setError("")
              }}
              placeholder="Nhập mật khẩu"
            />
            <button
              type="button"
              disabled={busy}
              aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((value) => !value)}
            >
              {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
            </button>
          </div>
        </div>
        <SecurityCaptcha
          action="login"
          compact
          disabled={busy}
          resetSignal={captchaReset}
          onTokenChange={(tok) => {
            setCaptchaToken(tok)
            if (tok) setError("")
          }}
        />
        {error && (
          <p className="login-form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="login-submit-button" disabled={busy}>
          {submitting ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <LogIn className="h-5 w-5" />
          )}
          {submitting ? "Đang đăng nhập…" : content.formTitle}
        </button>
      </form>
      {portal === "sales" ? (
        <>
          <div className="login-form-divider">
            <span>hoặc</span>
          </div>
          <button type="button" className="login-guest-button" disabled={busy} onClick={onGuest}>
            Khám phá với vai trò khách
          </button>
          <p className="login-register-link">
            Chưa có tài khoản? <Link href="/register">Đăng ký khách hàng</Link>
          </p>
        </>
      ) : (
        <p className="login-training-note">
          <CalendarDays className="h-5 w-5 shrink-0" />
          Tài khoản học viên và huấn luyện viên được quản trị viên cấp khi tham gia đào tạo.
        </p>
      )}
    </div>
  )
}
