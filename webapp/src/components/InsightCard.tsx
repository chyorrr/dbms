import { Sparkles, Flame, Clock, TrendingUp, Target, Lightbulb } from 'lucide-react'
import { timeAgo } from '@/lib/format'

export const INSIGHT_STYLE: Record<string, { bg: string; icon: any }> = {
  'Breakout Alert': { bg: '#FF6B8A', icon: Flame },
  'Content Optimization': { bg: '#E9FF52', icon: Lightbulb },
  'Posting Schedule': { bg: '#9ED8FF', icon: Clock },
  'Trend Analysis': { bg: '#C9B6FF', icon: TrendingUp },
  'Growth Forecast': { bg: '#ABFF57', icon: TrendingUp },
  'Campaign Readiness': { bg: '#2EB8A0', icon: Target },
}

interface InsightCardProps {
  type: string
  text: string
  date: string
  creatorName?: string
  compact?: boolean
}

export default function InsightCard({ type, text, date, creatorName, compact = false }: InsightCardProps) {
  const style = INSIGHT_STYLE[type] || { bg: '#E9FF52', icon: Sparkles }
  const Icon = style.icon
  return (
    <article className={`card card-hover ${compact ? 'p-4' : 'p-5'} flex flex-col gap-3`}>
      <div className="flex items-center justify-between gap-2">
        <span className="sticker" style={{ background: style.bg }}>
          <Icon size={12} strokeWidth={2.75} />
          {type}
        </span>
        <span className="text-[11px] font-semibold text-ink-muted whitespace-nowrap">{timeAgo(date)}</span>
      </div>
      <p className={`${compact ? 'text-sm line-clamp-3' : 'text-[15px]'} leading-relaxed text-ink font-medium`}>{text}</p>
      {creatorName && <p className="text-xs font-bold text-ink-muted mt-auto">for {creatorName}</p>}
    </article>
  )
}
