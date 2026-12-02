'use client'

import { useState } from 'react'
import { Loader2, MessageCircle } from 'lucide-react'
import type { AiChatboxPanel } from './ai-chatbox'

export function AiChatboxLauncher() {
  const [Panel, setPanel] = useState<typeof AiChatboxPanel | null>(null)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState(false)

  async function openChat() {
    if (Panel) {
      setOpen(true)
      return
    }

    setLoading(true)
    setLoadError(false)
    try {
      const { AiChatboxPanel } = await import('./ai-chatbox')
      setPanel(() => AiChatboxPanel)
      setOpen(true)
    } catch {
      setLoadError(true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      {Panel && <Panel open={open} onClose={() => setOpen(false)} />}
      {!open && (
        <div className="ai-chatbox pointer-events-none fixed z-50 flex flex-col items-end gap-2">
          {loadError && (
            <p role="status" className="rounded-lg bg-card px-3 py-2 text-sm text-foreground shadow">
              Chưa tải được trợ lý. Vui lòng thử lại.
            </p>
          )}
          <button
            type="button"
            onClick={openChat}
            disabled={loading}
            aria-busy={loading}
            className="ai-chatbox-trigger pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-xl shadow-red-600/30 transition-transform hover:scale-105 sm:h-14 sm:w-14"
            aria-label="Mở trợ lý ĐĨNH LÊ BADMINTON"
          >
            {loading ? <Loader2 className="h-6 w-6 animate-spin" /> : <MessageCircle className="h-6 w-6" />}
          </button>
        </div>
      )}
    </>
  )
}
