'use client'

import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import { Bot, Loader2, MessageCircle, Send, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { aiApi, type AiChatMessage } from '@/lib/api'
import { cn } from '@/lib/utils'

type ChatMessage = AiChatMessage & {
  id: string
}

const starterMessages: ChatMessage[] = [
  {
    id: 'welcome',
    role: 'assistant',
    content:
      'Xin chào, mình là trợ lý ĐĨNH LÊ BADMINTON. Bạn có thể hỏi về đặt sân, lịch cố định, đổi lịch, thanh toán, check-in hoặc cách dùng hệ thống.',
  },
]

const defaultQuickReplies = [
  'Cách đặt sân thường?',
  'Lịch cố định hoạt động thế nào?',
  'Cách đổi lịch cố định?',
  'Thanh toán và check-in ra sao?',
]

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`
}

export function AiChatbox() {
  const [open, setOpen] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const [messages, setMessages] = useState<ChatMessage[]>(starterMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [quickReplies, setQuickReplies] = useState(defaultQuickReplies)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)

  useEffect(() => {
    const viewport = window.visualViewport
    const container = panelRef.current
    if (!open || !container || !viewport) return
    const update = () => {
      container.style.setProperty('--chat-viewport-height', `${viewport.height}px`)
      const keyboardOffset = Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
      container.style.setProperty('--chat-keyboard-offset', `${keyboardOffset + 12}px`)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => {
      viewport.removeEventListener('resize', update)
      viewport.removeEventListener('scroll', update)
      container.style.removeProperty('--chat-viewport-height')
      container.style.removeProperty('--chat-keyboard-offset')
    }
  }, [open])

  const apiHistory = useMemo<AiChatMessage[]>(
    () =>
      messages
        .filter((message) => message.id !== 'welcome')
        .slice(-8)
        .map(({ role, content }) => ({ role, content })),
    [messages],
  )

  const submit = async (value?: string) => {
    const text = (value ?? input).trim()
    if (!text || loading) return

    const userMessage: ChatMessage = {
      id: createId(),
      role: 'user',
      content: text,
    }
    setMessages((current) => [...current, userMessage])
    setInput('')
    setLoading(true)

    try {
      const response = await aiApi.chat(text, apiHistory)
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          content: response.reply,
        },
      ])
      if (response.quickReplies?.length) setQuickReplies(response.quickReplies)
    } catch (error: any) {
      setMessages((current) => [
        ...current,
        {
          id: createId(),
          role: 'assistant',
          content:
            error?.message ||
            'Mình chưa kết nối được trợ lý AI. Bạn thử lại sau ít phút nhé.',
        },
      ])
    } finally {
      setLoading(false)
      window.setTimeout(() => inputRef.current?.focus(), 0)
    }
  }

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void submit()
  }

  return (
    <div ref={panelRef} data-open={open} className="ai-chatbox pointer-events-none fixed z-50 flex flex-col items-end">
      {open && (
        <div role="region" aria-label="Trợ lý Đĩnh Lê Badminton" className="ai-chatbox-panel pointer-events-auto flex flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-2xl shadow-zinc-900/18">
          <div className="flex items-center gap-3 border-b border-border bg-brand-surface px-4 py-3 text-white">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/12">
              <Bot className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">Trợ lý ĐĨNH LÊ BADMINTON</p>
              <p className="text-xs text-white/70">Hỏi nhanh về đặt sân và hệ thống</p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Đóng trợ lý"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-muted px-4 py-4">
            {messages.map((message) => (
              <div
                key={message.id}
                className={cn(
                  'flex',
                  message.role === 'user' ? 'justify-end' : 'justify-start',
                )}
              >
                <div
                  className={cn(
                    'min-w-0 max-w-[85%] whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl px-3 py-2 text-sm leading-relaxed',
                    message.role === 'user'
                      ? 'bg-brand-surface text-white'
                      : 'border border-border bg-white text-zinc-700',
                  )}
                >
                  {message.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex justify-start">
                <div className="flex items-center gap-2 rounded-2xl border border-border bg-white px-3 py-2 text-sm text-zinc-500">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang trả lời...
                </div>
              </div>
            )}
          </div>

          <div className="border-t border-border bg-white p-3">
            <div className="mb-2 flex gap-2 overflow-x-auto pb-1">
              {quickReplies.map((reply) => (
                <button
                  key={reply}
                  type="button"
                  disabled={loading}
                  onClick={() => void submit(reply)}
                  className="min-h-10 shrink-0 rounded-full border border-border px-3 py-1.5 text-xs font-semibold text-zinc-600 transition-colors hover:border-primary/50 hover:bg-primary/10 disabled:opacity-50"
                >
                  {reply}
                </button>
              ))}
            </div>
            <form onSubmit={handleSubmit} className="flex items-end gap-2">
              <Textarea
                ref={inputRef}
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void submit()
                  }
                }}
                placeholder="Nhập câu hỏi..."
                className="max-h-28 min-h-11 min-w-0 resize-none rounded-xl text-base sm:text-sm"
                disabled={loading}
              />
              <Button
                type="submit"
                size="icon"
                className="h-11 w-11 shrink-0 rounded-xl bg-primary text-white hover:bg-primary-hover"
                disabled={loading || !input.trim()}
                aria-label="Gửi câu hỏi"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              </Button>
            </form>
          </div>
        </div>
      )}

      {!open && <button
        type="button"
        onClick={() => setOpen(true)}
        className="ai-chatbox-trigger pointer-events-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary text-white shadow-xl shadow-red-600/30 transition-transform hover:scale-105 sm:h-14 sm:w-14"
        aria-label="Mở trợ lý ĐĨNH LÊ BADMINTON"
      >
        <MessageCircle className="h-6 w-6" />
      </button>}
    </div>
  )
}
