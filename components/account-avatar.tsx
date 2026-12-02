"use client"

import { useRef, useState, type ChangeEvent } from "react"
import { Camera, Loader2 } from "lucide-react"
import { toast } from "sonner"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { useAuth } from "@/lib/auth-context"
import { cn } from "@/lib/utils"

export function AccountAvatar({ editable = true, className }: { editable?: boolean; className?: string }) {
  const { user, uploadAvatar } = useAuth()
  const picker = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  if (!user || user.role === "guest") return null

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

  const portrait = (
    <Avatar className={cn("size-8 shrink-0", className)}>
      <AvatarImage src={user.avatarUrl ?? undefined} alt="" className="object-cover" />
      <AvatarFallback className="bg-primary/10 text-xs font-bold text-primary">
        {(user.fullName.trim() || user.username).charAt(0).toUpperCase()}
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
        title="Đổi ảnh đại diện"
        className="relative block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60"
      >
        {portrait}
        <span className="absolute -bottom-0.5 -right-0.5 grid size-4 place-items-center rounded-full bg-card text-foreground shadow-sm">
          {uploading ? <Loader2 aria-hidden className="size-2.5 animate-spin" /> : <Camera aria-hidden className="size-2.5" />}
        </span>
      </button>
    </div>
  )
}
