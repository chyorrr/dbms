'use client'

import type { LucideIcon } from 'lucide-react'
import CountUp from './CountUp'
import { formatNum } from '@/lib/format'

interface StatCardProps {
  label: string
  value: number | null | undefined
  format?: (n: number) => string
  /** Real computed change, e.g. +12.4. Positive = lime, negative = pink. */
  delta?: number | null
  deltaLabel?: string
  hint?: string
  icon?: LucideIcon
  accent?: string
  loading?: boolean
}

export default function StatCard({ label, value, format = n => formatNum(n), delta, deltaLabel, hint, icon: Icon, accent = '#E9FF52', loading }: StatCardProps) {
  return (
    <div className="card card-hover p-4 sm:p-5 relative overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow">{label}</p>
        {Icon && (
          <span className="w-8 h-8 rounded-lg border-2 border-ink flex items-center justify-center shrink-0" style={{ background: accent }}>
            <Icon size={15} strokeWidth={2.5} />
          </span>
        )}
      </div>
      {loading ? (
        <div className="skeleton h-9 w-28 mt-2" />
      ) : (
        <p className="font-display font-extrabold text-3xl sm:text-[2.1rem] leading-none mt-2 tracking-tight">
          <CountUp value={Number(value) || 0} format={format} />
        </p>
      )}
      <div className="flex flex-wrap items-center gap-1.5 mt-3 min-h-[22px]">
        {delta !== undefined && delta !== null && !loading && (
          <span className={`chip ${delta >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>
            {delta >= 0 ? '▲' : '▼'} {Math.abs(delta).toFixed(1).replace(/\.0$/, '')}%
          </span>
        )}
        {(deltaLabel || hint) && <span className="text-[11px] font-semibold text-ink-muted">{deltaLabel || hint}</span>}
      </div>
    </div>
  )
}
