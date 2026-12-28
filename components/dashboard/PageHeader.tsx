import Link from 'next/link'
import type { LucideIcon } from 'lucide-react'
import { ChevronLeft } from 'lucide-react'

type PageHeaderProps = {
  eyebrow?: string
  title: string
  description?: string
  backHref?: string
  backLabel?: string
  action?: {
    label: string
    href?: string
    icon?: LucideIcon
    onClick?: () => void
  }
}

export function PageHeader({ eyebrow, title, description, backHref, backLabel = 'Back', action }: PageHeaderProps) {
  const ActionIcon = action?.icon

  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {backHref && (
          <Link href={backHref} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-text-secondary hover:text-ink">
            <ChevronLeft className="h-4 w-4" />
            {backLabel}
          </Link>
        )}
        {eyebrow && <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue">{eyebrow}</p>}
        <h1 className="mt-1 font-display text-[clamp(1.75rem,3vw,2.25rem)] font-semibold leading-tight text-ink">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-text-secondary">{description}</p>}
      </div>
      {action && (action.href ? (
        <Link href={action.href} className="dashboard-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm">
          {ActionIcon && <ActionIcon className="h-4 w-4" />}
          {action.label}
        </Link>
      ) : (
        <button type="button" onClick={action.onClick} className="dashboard-primary inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm">
          {ActionIcon && <ActionIcon className="h-4 w-4" />}
          {action.label}
        </button>
      ))}
    </header>
  )
}
