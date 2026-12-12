"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import dynamic from "next/dynamic"
import { RefreshCw, ShieldCheck } from "lucide-react"
import { useIsMobile } from "@/hooks/use-mobile"
import { apiFetch } from "@/lib/api"
import { cn } from "@/lib/utils"

declare global {
  interface Window {
    turnstile?: {
      render: (container: HTMLElement, options: Record<string, unknown>) => string
      reset: (widgetId?: string) => void
      remove: (widgetId?: string) => void
    }
  }
}

const HCaptcha = dynamic(() => import("@hcaptcha/react-hcaptcha"), {
  ssr: false,
  loading: () => <p role="status" className="text-xs text-muted-foreground">Đang tải hCaptcha…</p>,
})

interface CaptchaChallengeResponse {
  mode: "svg" | "turnstile" | "hcaptcha"
  action: string
  challengeId?: string
  imageDataUrl?: string
  expiresIn?: number
  siteKey?: string
}

interface SecurityCaptchaProps {
  action: "login" | "register" | "forgot_password" | "consultation" | "general"
  onTokenChange: (token: string) => void
  resetSignal?: number
  disabled?: boolean
  compact?: boolean
  className?: string
}

export function SecurityCaptcha({
  action,
  onTokenChange,
  resetSignal = 0,
  disabled = false,
  compact = false,
  className,
}: SecurityCaptchaProps) {
  const isMobile = useIsMobile()
  const [mode, setMode] = useState<CaptchaChallengeResponse["mode"]>("svg")
  const [siteKey, setSiteKey] = useState("")
  const [challengeId, setChallengeId] = useState("")
  const [imageDataUrl, setImageDataUrl] = useState("")
  const [answer, setAnswer] = useState("")
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState("")
  const turnstileRef = useRef<HTMLDivElement | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const onTokenChangeRef = useRef(onTokenChange)
  onTokenChangeRef.current = onTokenChange

  const loadChallenge = useCallback(async () => {
    setLoading(true)
    setLoadError("")
    setAnswer("")
    onTokenChangeRef.current("")

    const res = await apiFetch<CaptchaChallengeResponse>(
      `/security/captcha?action=${encodeURIComponent(action)}&_t=${Date.now()}`,
    )
    setLoading(false)
    if (!res.success || !res.data) {
      setLoadError(res.message || "Không tải được mã bảo mật.")
      return
    }
    if (res.data.mode === "hcaptcha" || res.data.mode === "turnstile") {
      if (!res.data.siteKey) {
        setLoadError("Chưa tải được cấu hình xác minh bảo mật.")
        return
      }
      setMode(res.data.mode)
      setSiteKey(res.data.siteKey)
      if (res.data.mode === "turnstile" && widgetIdRef.current && window.turnstile) {
        window.turnstile.reset(widgetIdRef.current)
      }
      return
    }
    setMode("svg")
    setChallengeId(res.data.challengeId || "")
    setImageDataUrl(res.data.imageDataUrl || "")
  }, [action])

  useEffect(() => {
    void loadChallenge()
  }, [loadChallenge, resetSignal])

  // Render Cloudflare Turnstile khi có siteKey
  useEffect(() => {
    if (mode !== "turnstile" || !siteKey || !turnstileRef.current) return

    let cancelled = false
    const mountWidget = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile) return
      if (widgetIdRef.current) {
        window.turnstile.remove?.(widgetIdRef.current)
        widgetIdRef.current = null
      }
      widgetIdRef.current = window.turnstile.render(turnstileRef.current, {
        sitekey: siteKey,
        action,
        callback: (token: string) => onTokenChangeRef.current(token),
        "expired-callback": () => onTokenChangeRef.current(""),
        "error-callback": () => onTokenChangeRef.current(""),
      })
    }

    if (window.turnstile) {
      mountWidget()
    } else {
      const existingScript = document.querySelector<HTMLScriptElement>(
        'script[src^="https://challenges.cloudflare.com/turnstile/v0/api.js"]',
      )
      if (existingScript) {
        existingScript.addEventListener("load", mountWidget, { once: true })
      } else {
        const script = document.createElement("script")
        script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
        script.async = true
        script.defer = true
        script.onload = mountWidget
        document.head.appendChild(script)
      }
    }

    return () => {
      cancelled = true
      if (widgetIdRef.current && window.turnstile) {
        window.turnstile.remove?.(widgetIdRef.current)
        widgetIdRef.current = null
      }
    }
  }, [mode, siteKey, action])

  const handleAnswerChange = (raw: string) => {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 5)
    setAnswer(cleaned)
    if (challengeId && cleaned.length === 5) {
      onTokenChange(`${challengeId}::${cleaned}`)
    } else {
      onTokenChange("")
    }
  }

  if (mode === "hcaptcha" && siteKey) {
    const invalidateChallenge = (message: string) => {
      onTokenChangeRef.current("")
      setLoadError(message)
    }

    return (
      <div className={cn("rounded-xl border border-border bg-card p-2.5", className)}>
        {loading ? (
          <p role="status" className="text-xs text-muted-foreground">Đang tải hCaptcha…</p>
        ) : loadError ? (
          <div className="space-y-1">
            <p role="alert" className="text-sm text-destructive">{loadError}</p>
            <button type="button" className="min-h-11 font-semibold text-primary hover:underline" disabled={disabled} onClick={() => void loadChallenge()}>
              Tải lại xác minh
            </button>
          </div>
        ) : (
          <div className="flex justify-center" inert={disabled}>
            <HCaptcha
              key={`${action}:${siteKey}:${resetSignal}`}
              sitekey={siteKey}
              size={compact || isMobile ? "compact" : "normal"}
              languageOverride="vi"
              reCaptchaCompat={false}
              sentry={false}
              onVerify={(token) => onTokenChangeRef.current(token)}
              onExpire={() => invalidateChallenge("Xác minh đã hết hạn. Vui lòng thử lại.")}
              onError={() => invalidateChallenge("Không tải được hCaptcha. Vui lòng thử lại.")}
            />
          </div>
        )}
      </div>
    )
  }

  if (mode === "turnstile" && siteKey && !loadError) {
    return (
      <div className={cn("rounded-xl border border-zinc-200 bg-zinc-50/70 p-2.5", className)}>
        <div ref={turnstileRef} className="flex justify-center" />
      </div>
    )
  }

  return (
    <div
      className={cn(
        "rounded-xl border border-zinc-200 bg-zinc-50/80 p-3 space-y-2",
        compact && "p-2.5 space-y-1.5",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-700">
          <ShieldCheck className="h-3.5 w-3.5 text-red-600 shrink-0" />
          Mã xác minh bảo mật *
        </span>
        <button
          type="button"
          disabled={loading || disabled}
          onClick={() => void loadChallenge()}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:text-red-800 disabled:opacity-50"
          title="Đổi mã CAPTCHA khác"
        >
          <RefreshCw className={cn("h-3 w-3", loading && "animate-spin")} />
          Đổi mã
        </button>
      </div>

      {loadError ? (
        <p className="text-xs text-red-600">{loadError}</p>
      ) : (
        <div className="flex items-center gap-2.5">
          <div
            onClick={() => !disabled && !loading && void loadChallenge()}
            title="Bấm để đổi mã khác"
            className="h-[46px] w-[150px] shrink-0 cursor-pointer overflow-hidden rounded-lg border border-zinc-200 bg-white flex items-center justify-center select-none"
          >
            {imageDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={imageDataUrl}
                alt="Mã xác minh CAPTCHA"
                className="h-full w-full object-cover"
                draggable={false}
              />
            ) : (
              <span className="text-[11px] text-zinc-400">Đang tải...</span>
            )}
          </div>
          <input
            type="text"
            inputMode="text"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            disabled={disabled || loading || !challengeId}
            maxLength={5}
            value={answer}
            onChange={(e) => handleAnswerChange(e.target.value)}
            placeholder="Nhập 5 ký tự"
            aria-label="Nhập 5 ký tự mã xác minh bảo mật"
            className="h-[46px] min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 text-center font-mono text-base font-extrabold tracking-widest text-zinc-900 uppercase outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-600/15 placeholder:font-sans placeholder:text-xs placeholder:font-normal placeholder:tracking-normal placeholder:normal-case"
          />
        </div>
      )}
    </div>
  )
}
