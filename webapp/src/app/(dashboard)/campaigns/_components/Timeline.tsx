import { formatDate } from '@/lib/format'

export interface CampaignLike {
  campaign_status: string
  start_date: string
  end_date: string
  total_days: number
  elapsed_days: number
  starts_in_days: number
}

const FILL: Record<string, string> = { Active: '#ABFF57', Upcoming: '#9ED8FF', Completed: '#1C1A17' }

export default function Timeline({ c, big = false }: { c: CampaignLike; big?: boolean }) {
  const pct = Math.min(100, Math.round((c.elapsed_days / Math.max(1, c.total_days)) * 100))
  const caption =
    c.campaign_status === 'Upcoming' ? `Starts in ${c.starts_in_days} day${c.starts_in_days === 1 ? '' : 's'}`
      : c.campaign_status === 'Completed' ? `Ran ${c.total_days} days`
        : `Day ${c.elapsed_days} of ${c.total_days} · ${c.total_days - c.elapsed_days} left`
  return (
    <div>
      <div className={`relative ${big ? 'h-5' : 'h-3'} rounded-full border-2 border-ink bg-paper overflow-hidden`}>
        <div className="absolute inset-y-0 left-0 transition-all duration-700" style={{ width: `${pct}%`, background: FILL[c.campaign_status] || '#E9FF52' }} />
        {c.campaign_status === 'Active' && (
          <div className="absolute inset-y-0 w-0.5 bg-pink" style={{ left: `${pct}%` }} title="Today" />
        )}
      </div>
      <div className="flex justify-between items-center mt-1.5 text-[11px] font-bold text-ink-muted">
        <span>{formatDate(c.start_date, { day: 'numeric', month: 'short' })}</span>
        <span className="text-ink">{caption}</span>
        <span>{formatDate(c.end_date, { day: 'numeric', month: 'short', year: '2-digit' })}</span>
      </div>
    </div>
  )
}
