import type { ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow?: string
  title: string
  highlight?: string
  subtitle?: ReactNode
  actions?: ReactNode
}

export default function PageHeader({ eyebrow, title, highlight, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6 sm:mb-8 animate-fade-up">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h1 className="h-display text-3xl sm:text-4xl lg:text-[2.75rem] leading-[1.05]">
          {title}{' '}
          {highlight && <span className="highlight">{highlight}</span>}
        </h1>
        {subtitle && <p className="text-sm sm:text-base text-ink-muted font-medium mt-2 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  )
}
