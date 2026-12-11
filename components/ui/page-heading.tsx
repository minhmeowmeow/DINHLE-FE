import type { ReactNode } from 'react'

import { cn } from '@/lib/utils'

export function PageHeading({ title, description, actions, className }: {
  title: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}) {
  return (
    <header className={cn('flex min-w-0 flex-col gap-4 border-b border-border pb-4 sm:pb-5 xl:flex-row xl:items-end xl:justify-between', className)}>
      <div className="min-w-0 border-s-[3px] border-primary ps-3 sm:ps-4">
        <h1 className="text-balance break-words font-heading text-2xl leading-tight font-extrabold tracking-tight text-foreground sm:text-3xl">
          {title}
        </h1>
        {description && (
          <div className="mt-1.5 max-w-[72ch] text-sm leading-relaxed text-muted-foreground">{description}</div>
        )}
      </div>
      {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}
