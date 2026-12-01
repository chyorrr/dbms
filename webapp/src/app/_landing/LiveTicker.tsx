'use client'

import Link from 'next/link'
import { ArrowUpRight, Database } from 'lucide-react'
import CountUp from '@/components/CountUp'
import DbStatus from '@/components/DbStatus'
import { PLATFORM } from '@/components/PlatformBadge'
import { formatNum } from '@/lib/format'

export default function LiveTicker({ stats, error }: { stats: any; error: string | null }) {
  const t = stats?.totals
  const rows: [string, number | undefined][] = [
    ['Creators', t?.creators],
    ['Social accounts', t?.accounts],
    ['Posts tracked', t?.posts],
    ['Metric snapshots', t?.metric_snapshots],
    ['Growth snapshots', t?.growth_snapshots],
    ['Live campaigns', t?.active_campaigns],
  ]
  const platforms: any[] = stats?.platforms || []
  const totalFollowers = platforms.reduce((s, p) => s + p.followers, 0) || 1

  return (
    <div className="card bg-paper p-5 sm:p-6 w-full relative">
      <div className="flex items-center justify-between gap-2 border-b-2 border-ink pb-3">
        <span className="flex items-center gap-2 font-display font-extrabold">
          <span className="w-7 h-7 rounded-lg bg-ink text-yellow flex items-center justify-center"><Database size={14} /></span>
          live_db_ticker
        </span>
        <span className="bg-ink rounded-full px-2.5 py-1"><DbStatus /></span>
      </div>

      {error ? (
        <p className="py-8 text-sm font-semibold text-coral">Database offline: {error}</p>
      ) : (
        <>
          <div className="mt-4">
            <p className="eyebrow">Total audience tracked</p>
            <p className="font-display font-extrabold text-5xl sm:text-6xl tracking-tight leading-none mt-1">
              {t ? <CountUp value={t.total_followers} /> : <span className="skeleton inline-block h-12 w-56" />}
            </p>
            <p className="text-xs font-semibold text-ink-muted mt-1.5">
              followers across {t ? t.accounts : '—'} accounts · {t ? formatNum(t.total_views) : '—'} views measured
            </p>
          </div>

          <div className="mt-4 h-4 flex rounded-full border-2 border-ink overflow-hidden" aria-label="Audience by platform">
            {platforms.map(p => (
              <div key={p.platform} style={{ width: `${(p.followers / totalFollowers) * 100}%`, background: PLATFORM[p.platform]?.color }} title={`${p.platform}: ${formatNum(p.followers)}`} />
            ))}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 mt-2">
            {platforms.map(p => (
              <span key={p.platform} className="text-[11px] font-bold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full border border-ink" style={{ background: PLATFORM[p.platform]?.color }} />
                {p.platform} {Math.round((p.followers / totalFollowers) * 100)}%
              </span>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-2 mt-5">
            {rows.map(([label, v]) => (
              <div key={label} className="rounded-xl border-2 border-ink bg-cream px-2.5 py-2">
                <p className="font-display font-extrabold text-xl leading-none">
                  {v === undefined ? <span className="skeleton inline-block h-5 w-10" /> : <CountUp value={v} />}
                </p>
                <p className="text-[10px] font-bold uppercase tracking-wide text-ink-muted mt-1 leading-tight">{label}</p>
              </div>
            ))}
          </div>
        </>
      )}

      <Link href="/under-the-hood" className="mt-4 flex items-center justify-between text-xs font-bold bg-yellow border-2 border-ink rounded-xl px-3 py-2 hover:shadow-brutal-sm transition-shadow">
        <span>Every number here is a live SQL query</span>
        <ArrowUpRight size={14} />
      </Link>
    </div>
  )
}
