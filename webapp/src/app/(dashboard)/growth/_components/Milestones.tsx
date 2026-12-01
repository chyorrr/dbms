import { Flag, Rocket, TrendingDown } from 'lucide-react'
import PlatformBadge from '@/components/PlatformBadge'
import { formatDate, formatFull, formatNum } from '@/lib/format'

export interface Forecast {
  account_id: number
  platform: string
  username: string
  followers: number
  points: number
  per_day: number | null
  per_day_recent: number | null
  r2: number
  proj_30: number | null
  proj_60: number | null
  proj_90: number | null
  milestone: number | null
  eta_days: number | null
  eta_date: string | null
  accelerating: boolean
}

export const etaDate = (d: string | null) => (d ? formatDate(new Date(`${d}T00:00:00`), { day: 'numeric', month: 'short', year: 'numeric' }) : '—')

export function confidence(r2: number) {
  if (r2 >= 0.95) return { label: 'high confidence', cls: 'bg-lime' }
  if (r2 >= 0.8) return { label: 'medium confidence', cls: 'bg-yellow' }
  return { label: 'low confidence', cls: 'bg-pink-soft' }
}

export function MilestoneRow({ f }: { f: Forecast }) {
  const onTrack = f.per_day != null && f.per_day > 0 && f.milestone != null
  const pct = f.milestone ? Math.min(100, (f.followers / f.milestone) * 100) : 100
  const conf = confidence(f.r2)
  return (
    <div className="rounded-xl border-2 border-ink bg-paper p-3.5">
      <div className="flex items-center gap-2.5">
        <PlatformBadge platform={f.platform} iconOnly />
        <div className="min-w-0 flex-1">
          <p className="font-bold text-sm truncate">@{f.username}</p>
          <p className="text-[11px] font-semibold text-ink-muted tabular-nums">
            {formatFull(f.followers)} → <b className="text-ink">{f.milestone ? formatNum(f.milestone) : '—'}</b>
          </p>
        </div>
        {f.accelerating && <span className="sticker bg-pink text-white !text-[10px] !px-2 rotate-2"><Rocket size={10} />accelerating</span>}
      </div>
      <div className="h-3 mt-2.5 rounded-full border-2 border-ink bg-cream overflow-hidden">
        <div className="h-full bg-lime border-r-2 border-ink transition-all duration-700" style={{ width: `${pct}%` }} />
      </div>
      <div className="flex flex-wrap items-center gap-1.5 mt-2">
        {onTrack ? (
          <>
            <span className="chip bg-ink text-yellow tabular-nums"><Flag size={10} />{f.eta_days} days</span>
            <span className="text-[11px] font-bold">≈ {etaDate(f.eta_date)}</span>
          </>
        ) : (
          <span className="chip bg-pink-soft"><TrendingDown size={10} />not on track</span>
        )}
        <span className={`chip ${conf.cls} ml-auto`} title={`R² = ${f.r2}`}>R² {f.r2.toFixed(2)}</span>
      </div>
    </div>
  )
}

/** The account that will reach its next milestone soonest. */
export function nextMilestone(forecast: Forecast[]) {
  return forecast
    .filter(f => f.eta_days != null && f.eta_days > 0)
    .sort((a, b) => (a.eta_days as number) - (b.eta_days as number))[0] || null
}
