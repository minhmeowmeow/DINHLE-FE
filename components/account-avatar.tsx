"use client"

import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { Camera, Loader2, Upload, X } from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { getApiBase } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

export function resolveAvatarUrl(raw?: string | null): string | undefined {
  if (!raw) return undefined
  if (raw.startsWith("http://") || raw.startsWith("https://") || raw.startsWith("data:") || raw.startsWith("blob:")) {
    return raw
  }
  return `${getApiBase()}${raw.startsWith("/") ? raw : `/${raw}`}`
}

export function AccountAvatar({
  editable = true,
  size = "sm",
  variant = "default",
  fallbackName,
  srcOverride,
  className,
}: {
  editable?: boolean
  size?: "sm" | "md" | "lg" | "hero"
  variant?: "default" | "hero"
  fallbackName?: string
  srcOverride?: string | null
  className?: string
}) {
  const { user, uploadAvatar } = useAuth()
  const picker = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  if (!user || user.role === "guest") return null

  const displayName = (fallbackName || user.fullName || user.username || "U").trim()
  const initial = displayName.charAt(0).toUpperCase()
  const avatarSrc = resolveAvatarUrl(srcOverride ?? user.avatarUrl)

  async function onPick(event: ChangeEvent<HTMLInputElement>) {
    const image = event.target.files?.[0]
    event.target.value = ""
    if (!image || uploading) return
    if (image.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 5 MB")
      return
    }
    setUploading(true)
    const result = await uploadAvatar(image)
    setUploading(false)
    if (result.success) toast.success("Đã cập nhật ảnh đại diện")
    else toast.error(result.error)
  }

  const sizeClass =
    size === "hero"
      ? "size-24 sm:size-28 rounded-2xl"
      : size === "lg"
        ? "size-20 sm:size-24 rounded-2xl"
        : size === "md"
          ? "size-14 rounded-xl"
          : "size-8 rounded-full"

  const isHero = variant === "hero" || size === "hero"

  const portrait = (
    <Avatar
      className={cn(
        "shrink-0 overflow-hidden",
        sizeClass,
        isHero
          ? "ring-4 ring-white/25 bg-white/15 shadow-xl"
          : size === "lg"
            ? "ring-2 ring-zinc-200 bg-zinc-50 shadow-sm"
            : "",
        className,
      )}
    >
      <AvatarImage src={avatarSrc} alt={`Ảnh đại diện ${displayName}`} className="h-full w-full object-cover" />
      <AvatarFallback
        className={cn(
          "font-extrabold",
          isHero
            ? "rounded-2xl bg-white/15 text-3xl sm:text-4xl text-white"
            : size === "lg"
              ? "rounded-2xl bg-red-50 text-2xl sm:text-3xl text-red-700"
              : size === "md"
                ? "rounded-xl bg-red-50 text-lg text-red-700"
                : "bg-primary/10 text-xs text-primary",
        )}
      >
        {initial}
      </AvatarFallback>
    </Avatar>
  )

  if (!editable) return portrait

  return (
    <div className="shrink-0">
      <input ref={picker} type="file" hidden accept="image/jpeg,image/png,image/webp" onChange={onPick} />
      <button
        type="button"
        onClick={() => picker.current?.click()}
        disabled={uploading}
        aria-label="Đổi ảnh đại diện"
        title="Bấm để tải / đổi ảnh đại diện"
        className={cn(
          "group relative block focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60",
          size === "sm" ? "rounded-full" : "rounded-2xl",
        )}
      >
        {portrait}
        {size === "hero" || size === "lg" ? (
          <>
            <span className="pointer-events-none absolute inset-0 flex items-end justify-center rounded-2xl bg-black/0 pb-2 text-[11px] font-bold text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
              {uploading ? "Đang tải..." : "Đổi ảnh AVT"}
            </span>
            <span
              className={cn(
                "absolute -bottom-1.5 -right-1.5 grid place-items-center rounded-xl shadow-md border",
                isHero
                  ? "size-8 bg-white text-red-700 border-red-100"
                  : "size-7 bg-red-600 text-white border-white",
              )}
            >
              {uploading ? <Loader2 aria-hidden className="size-4 animate-spin" /> : <Camera aria-hidden className="size-4" />}
            </span>
          </>
        ) : (
          <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-card text-foreground shadow-sm">
            {uploading ? <Loader2 aria-hidden className="size-2.5 animate-spin" /> : <Camera aria-hidden className="size-2.5" />}
          </span>
        )}
      </button>
    </div>
  )
}

export interface AvatarUploadFieldProps {
  currentUrl?: string | null
  fallbackName?: string
  label?: string
  hint?: string
  file?: File | null
  onFileSelect?: (file: File | null) => void
  onUploadImmediate?: (file: File) => Promise<{ success: boolean; avatarUrl?: string; error?: string }>
  disabled?: boolean
  className?: string
}

export function AvatarUploadField({
  currentUrl,
  fallbackName = "?",
  label = "Ảnh đại diện (AVT)",
  hint = "Ảnh hiển thị to, rõ trên hồ sơ tài khoản · JPG, PNG, WebP tối đa 5 MB",
  file = null,
  onFileSelect,
  onUploadImmediate,
  disabled = false,
  className,
}: AvatarUploadFieldProps) {
  const picker = useRef<HTMLInputElement>(null)
  const [localPreview, setLocalPreview] = useState<string | null>(null)
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  useEffect(() => {
    setUploadedUrl(null)
  }, [currentUrl])

  useEffect(() => {
    if (!file) {
      setLocalPreview(null)
      return
    }
    const url = URL.createObjectURL(file)
    setLocalPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  const displaySrc = localPreview || resolveAvatarUrl(uploadedUrl ?? currentUrl)
  const initial = (fallbackName.trim() || "?").charAt(0).toUpperCase()

  async function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const picked = event.target.files?.[0]
    event.target.value = ""
    if (!picked || uploading) return
    if (picked.size > 5 * 1024 * 1024) {
      toast.error("Ảnh đại diện tối đa 5 MB")
      return
    }
    if (onUploadImmediate) {
      setUploading(true)
      const res = await onUploadImmediate(picked)
      setUploading(false)
      if (res.success) {
        if (res.avatarUrl) setUploadedUrl(res.avatarUrl)
        toast.success("Đã cập nhật ảnh đại diện")
      } else {
        toast.error(res.error || "Không thể tải lên ảnh đại diện")
      }
      return
    }
    onFileSelect?.(picked)
  }

  return (
    <div
      className={cn(
        "flex flex-col sm:flex-row items-start sm:items-center gap-4 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-4",
        className,
      )}
    >
      <input
        ref={picker}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp"
        disabled={disabled || uploading}
        onChange={handleChange}
      />

      <button
        type="button"
        onClick={() => picker.current?.click()}
        disabled={disabled || uploading}
        title="Bấm để chọn ảnh đại diện"
        className="group relative size-24 sm:size-28 shrink-0 overflow-hidden rounded-2xl border-2 border-zinc-200 bg-white shadow-sm transition hover:border-red-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:opacity-60"
      >
        {displaySrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={displaySrc}
            alt={`Ảnh đại diện ${fallbackName}`}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-red-50/60 text-red-700">
            <span className="text-3xl font-extrabold">{initial}</span>
            <span className="mt-0.5 text-[10px] font-semibold text-red-600/80">Chưa có AVT</span>
          </div>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/0 text-white opacity-0 transition group-hover:bg-black/35 group-hover:opacity-100">
          {uploading ? <Loader2 className="size-6 animate-spin" /> : <Camera className="size-6" />}
        </span>
      </button>

      <div className="min-w-0 flex-1 space-y-2">
        <div>
          <p className="text-sm font-bold text-zinc-900">{label}</p>
          <p className="text-xs text-zinc-500 mt-0.5">{hint}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={disabled || uploading}
            onClick={() => picker.current?.click()}
            className="border-red-200 bg-white text-red-700 hover:bg-red-50 font-semibold"
          >
            {uploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" />
                Đang tải ảnh...
              </>
            ) : (
              <>
                <Upload className="h-3.5 w-3.5 mr-1.5" />
                {displaySrc ? "Đổi ảnh AVT" : "Chọn ảnh AVT"}
              </>
            )}
          </Button>
          {file && onFileSelect && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={disabled}
              onClick={() => onFileSelect(null)}
              className="text-zinc-500 hover:text-red-600"
            >
              <X className="h-3.5 w-3.5 mr-1" />
              Bỏ chọn
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
