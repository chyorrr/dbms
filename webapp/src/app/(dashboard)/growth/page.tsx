'use client'

import { useMemo, useState } from 'react'
import { Users, TrendingUp, CalendarRange, Zap, DatabaseZap } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatFull, formatPct, formatDate } from '@/lib/format'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import GrowthChart, { ChartLegend } from '@/components/GrowthChart'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState, SkeletonRows } from '@/components/States'

interface HistoryRow {
  account_id: number
  platform: string
  username: string
  recorded_at: string
  label: string
  follower_count: number
  delta: number | null
  delta_pct: number | null
}

export default function GrowthPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/growth')
  const [platform, setPlatform] = useState<string>('All')

  const history: HistoryRow[] = data?.history || []
  const platforms: string[] = Array.from(new Set(history.map(h => h.platform)))
  const visible = platform === 'All' ? history : history.filter(h => h.platform === platform)

  const { chartRows, series } = useMemo(() => {
    // latest snapshot per account per month label, summed per platform (stacked)
    const byLabel = new Map<string, { order: string; perAccount: Map<number, HistoryRow> }>()
    for (const h of visible) {
      const entry = byLabel.get(h.label) || { order: h.recorded_at, perAccount: new Map() }
      const prev = entry.perAccount.get(h.account_id)
      if (!prev || prev.recorded_at < h.recorded_at) entry.perAccount.set(h.account_id, h)
      if (h.recorded_at < entry.order) entry.order = h.recorded_at
      byLabel.set(h.label, entry)
    }
    const rows = Array.from(byLabel.entries())
      .sort((a, b) => a[1].order.localeCompare(b[1].order))
      .map(([label, { perAccount }]) => {
        const row: Record<string, any> = { label: label.split(' ')[0] }
        perAccount.forEach(h => { row[h.platform] = (row[h.platform] || 0) + h.follower_count })
        return row
      })
    return { chartRows: rows, series: Array.from(new Set(visible.map(h => h.platform))) }
  }, [visible])

  const table = [...visible].sort((a, b) => b.recorded_at.localeCompare(a.recorded_at))
  const t = data?.totals
  const bestMonth = visible.filter(h => h.delta_pct !== null).sort((a, b) => (b.delta_pct ?? 0) - (a.delta_pct ?? 0))[0]

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader
        eyebrow="Growth history"
        title="Every follower,"
        highlight="on the record"
        subtitle="Month-over-month change per account, calculated with the LAG() window function over the weak entity account_growth_history."
        actions={<SqlPeek queries={queries} />}
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
        <StatCard label="Audience now" value={t?.total_followers} icon={Users} loading={loading} hint="sum of all accounts" />
        <StatCard label="30-day growth" value={t?.growth_30d} format={n => formatPct(n)} icon={Zap} accent="#ABFF57" loading={loading} hint="fn_creator_growth_pct(id, 30)" />
        <StatCard label="90-day growth" value={t?.growth_90d} format={n => formatPct(n)} icon={TrendingUp} accent="#FF6B8A" loading={loading} hint="fn_creator_growth_pct(id, 90)" />
        <StatCard label="6-month growth" value={t?.growth_180d} format={n => formatPct(n)} icon={CalendarRange} accent="#C9B6FF" loading={loading} hint="fn_creator_growth_pct(id, 180)" />
      </div>

      <section className="card p-5 sm:p-6 mt-5 animate-fade-up">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="h-display text-xl">Total audience, stacked by platform</h2>
            <p className="text-xs text-ink-muted font-semibold mt-0.5">One point per monthly snapshot</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', ...platforms].map(p => (
              <button key={p} onClick={() => setPlatform(p)}
                className={`chip !py-1 !px-3 text-xs transition-colors ${platform === p ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}>
                {p}
              </button>
            ))}
          </div>
        </div>
        {loading ? <div className="skeleton h-[300px]" /> : <GrowthChart data={chartRows} series={series} height={300} stacked />}
        <div className="mt-3"><ChartLegend series={series} /></div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5 mt-5">
        <section className="xl:col-span-1 space-y-4">
          {loading ? <SkeletonRows rows={2} className="h-36" /> : (data?.accounts || [])
            .filter((a: any) => platform === 'All' || a.platform === platform)
            .map((a: any) => (
              <div key={a.account_id} className="card card-hover p-5 animate-fade-up">
                <div className="flex items-center justify-between gap-2">
                  <PlatformBadge platform={a.platform} size="md" />
                  <span className="text-[11px] font-bold text-ink-muted">{a.snapshots} snapshots</span>
                </div>
                <p className="font-bold mt-3">@{a.username}</p>
                <div className="flex items-end justify-between mt-1">
                  <p className="font-display font-extrabold text-3xl tabular-nums">{formatNum(a.followers)}</p>
                  {a.growth_30d !== null && (
                    <span className={`chip ${a.growth_30d >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{formatPct(a.growth_30d)} · 30d</span>
                  )}
                </div>
              </div>
            ))}

          <div className="card bg-yellow p-5 -rotate-[0.6deg]">
            <div className="flex items-center gap-2 mb-2">
              <DatabaseZap size={18} />
              <p className="font-display font-extrabold">Nobody types these rows</p>
            </div>
            <p className="text-sm font-medium leading-relaxed">
              Whenever <code className="font-mono font-bold">social_accounts.followers</code> changes, the trigger{' '}
              <code className="font-mono font-bold">trg_log_follower_snapshot</code> inserts a snapshot into the weak entity automatically.
              Try <b>Sync Data</b> and watch a new row appear here.
            </p>
          </div>

          {bestMonth && (
            <div className="card bg-forest text-white p-5">
              <p className="eyebrow !text-white/60">Best month</p>
              <p className="font-display font-extrabold text-2xl mt-1 text-lime">{formatPct(bestMonth.delta_pct)}</p>
              <p className="text-sm text-white/80 font-medium mt-1">@{bestMonth.username} in {bestMonth.label} (+{formatFull(bestMonth.delta)} followers)</p>
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6 xl:col-span-2 animate-fade-up">
          <h2 className="h-display text-xl">Month-over-month</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-4">
            <code className="font-mono text-ink">follower_count - LAG(follower_count) OVER (PARTITION BY account_id ORDER BY recorded_at)</code>
          </p>
          {loading ? <SkeletonRows rows={8} className="h-10" /> : (
            <div className="overflow-x-auto -mx-2 max-h-[560px] overflow-y-auto">
              <table className="table-brutal min-w-[520px]">
                <thead className="sticky top-0 bg-paper z-10">
                  <tr><th>Snapshot</th><th>Account</th><th className="!text-right">Followers</th><th className="!text-right">Change</th><th className="!text-right">%</th></tr>
                </thead>
                <tbody>
                  {table.map(h => (
                    <tr key={`${h.account_id}-${h.recorded_at}`}>
                      <td className="font-semibold whitespace-nowrap">{formatDate(h.recorded_at)}</td>
                      <td><span className="inline-flex items-center gap-2"><PlatformBadge platform={h.platform} iconOnly /><span className="font-bold text-xs">@{h.username}</span></span></td>
                      <td className="text-right font-bold tabular-nums">{formatFull(h.follower_count)}</td>
                      <td className={`text-right font-bold tabular-nums ${h.delta === null ? 'text-ink-muted' : h.delta >= 0 ? 'text-teal' : 'text-coral'}`}>
                        {h.delta === null ? '—' : `${h.delta >= 0 ? '▲' : '▼'} ${formatFull(Math.abs(h.delta))}`}
                      </td>
                      <td className="text-right">
                        {h.delta_pct === null ? <span className="text-ink-muted">first</span> : (
                          <span className={`chip tabular-nums ${h.delta_pct >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{formatPct(h.delta_pct)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
