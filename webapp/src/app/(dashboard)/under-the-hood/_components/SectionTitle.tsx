import type { ReactNode } from 'react'

export default function SectionTitle({ id, num, title, highlight, subtitle, right }: {
  id: string
  num: string
  title: string
  highlight?: string
  subtitle?: ReactNode
  right?: ReactNode
}) {
  return (
    <div id={id} className="scroll-mt-32 lg:scroll-mt-24 flex flex-col md:flex-row md:items-end justify-between gap-3 mb-5">
      <div>
        <p className="eyebrow mb-1.5 flex items-center gap-2">
          <span className="font-mono bg-ink text-yellow px-1.5 py-0.5 rounded">{num}</span>
          {title}
        </p>
        <h2 className="h-display text-2xl sm:text-3xl">{highlight}</h2>
        {subtitle && <p className="text-sm text-ink-muted font-medium mt-1.5 max-w-3xl">{subtitle}</p>}
      </div>
      {right}
    </div>
  )
}
