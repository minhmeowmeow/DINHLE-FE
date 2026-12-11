'use client'

import { useEffect, useEffectEvent, useRef, type KeyboardEvent, type ReactNode } from 'react'
import { X } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const workspaceNavigationId = 'workspace-navigation'

export function WorkspaceSidebar({ open, onClose, className, children }: {
  open: boolean
  onClose: () => void
  className?: string
  children: ReactNode
}) {
  const closeButton = useRef<HTMLButtonElement>(null)
  const closeAtDesktop = useEffectEvent(() => onClose())

  useEffect(() => {
    if (!open) return

    const desktop = window.matchMedia('(min-width: 64rem)')
    const onResize = () => { if (desktop.matches) closeAtDesktop() }
    const opener = document.querySelector<HTMLElement>(`[aria-controls="${workspaceNavigationId}"]`)
    closeButton.current?.focus()
    desktop.addEventListener('change', onResize)

    return () => {
      desktop.removeEventListener('change', onResize)
      if (!desktop.matches) opener?.focus()
    }
  }, [open])

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (!open) return
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (event.key !== 'Tab') return

    const controls = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('a[href], button:not(:disabled)'))
      .filter((element) => element.getClientRects().length > 0)
    const first = controls[0]
    const last = controls.at(-1)
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last?.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first?.focus()
    }
  }

  return (
    <>
      {open && (
        <button type="button" tabIndex={-1} aria-hidden="true" className="modal-backdrop fixed inset-0 z-40 lg:hidden" onClick={onClose} />
      )}
      <aside
        id={workspaceNavigationId}
        role={open ? 'dialog' : undefined}
        aria-modal={open || undefined}
        aria-label={open ? 'Menu điều hướng' : undefined}
        onKeyDown={handleKeyDown}
        className={cn(
          'workspace-sidebar fixed inset-y-0 left-0 z-50 flex max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] text-sidebar-foreground transition-[translate,width] duration-200',
          open ? 'translate-x-0 [&>div:first-of-type]:pe-12' : '-translate-x-full max-lg:invisible lg:translate-x-0',
          className,
        )}
      >
        {open && (
          <Button ref={closeButton} type="button" variant="ghost" size="icon" aria-label="Đóng menu" onClick={onClose} className="absolute right-2 top-[max(0.5rem,env(safe-area-inset-top))] z-10 bg-card lg:hidden">
            <X aria-hidden />
          </Button>
        )}
        {children}
      </aside>
    </>
  )
}
