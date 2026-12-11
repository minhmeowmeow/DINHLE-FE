'use client'

import type { MouseEvent } from 'react'

function skipToContent(event: MouseEvent<HTMLAnchorElement>) {
  const target = document.querySelector<HTMLElement>('#main-content, main, [role="main"]')
    ?? document.querySelector<HTMLElement>('h1')
  if (!target) return

  event.preventDefault()
  if (!target.hasAttribute('tabindex')) target.tabIndex = -1
  target.focus()
  target.scrollIntoView({ block: 'start' })
}

export function SkipLink() {
  return (
    <a
      href="#main-content"
      onClick={skipToContent}
      className="sr-only focus:not-sr-only focus:fixed focus:top-[max(0.75rem,env(safe-area-inset-top))] focus:left-3 focus:z-[100] focus:rounded-md focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:text-foreground"
    >
      Đến nội dung chính
    </a>
  )
}
