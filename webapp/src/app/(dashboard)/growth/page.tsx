'use client'

import { useMemo, useState } from 'react'
import { Users, TrendingUp, CalendarRange, Zap, DatabaseZap, Telescope, Flag, Rocket } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatFull, formatPct, formatDate } from '@/lib/format'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import { ChartLegend } from '@/components/GrowthChart'
import ExportButton from '@/components/ExportButton'
import ForecastChart from './_components/ForecastChart'
import { MilestoneRow, confidence, type Forecast } from './_components/Milestones'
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

  const forecast: Forecast[] = (data?.forecast || []).filter((f: Forecast) => platform === 'All' || f.platform === platform)
  const projection: any[] = (data?.projection || []).filter((p: any) => platform === 'All' || p.platform === platform)
  const trend = data?.trend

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
    const names = Array.from(new Set(visible.map(h => h.platform)))
    // Dashed continuation: the last real point starts the forecast line so they join up.
    const last = rows[rows.length - 1]
    if (last) names.forEach(n => { if (last[n] != null) last[`${n}__f`] = last[n] })
    const future = new Map<string, Record<string, any>>()
    for (const p of projection) {
      const key = `${p.label} →`
      const row = future.get(key) || { label: key }
      row[`${p.platform}__f`] = (row[`${p.platform}__f`] || 0) + p.projected
      future.set(key, row)
    }
    return { chartRows: [...rows, ...Array.from(future.values())], series: names }
  }, [visible, projection])
  const todayLabel = chartRows.filter(r => !String(r.label).includes('→')).slice(-1)[0]?.label ?? null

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
        actions={<><ExportButton dataset="growth" /><SqlPeek queries={queries} /></>}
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
            <h2 className="h-display text-xl flex items-center gap-2">Audience trend <span className="sticker bg-lavender !text-[10px] -rotate-2"><Telescope size={11} />+ 3-month forecast</span></h2>
            <p className="text-xs text-ink-muted font-semibold mt-0.5">
              Solid = monthly snapshots · dashed = linear regression (<code className="font-mono text-ink">regr_slope</code>) projected forward
            </p>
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
        {loading ? <div className="skeleton h-[320px]" /> : <ForecastChart data={chartRows} series={series} todayLabel={todayLabel} />}
        <div className="mt-3"><ChartLegend series={series} /></div>
      </section>

      {trend && !loading && (
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-5 mt-5">
          <div className="lg:col-span-2 card bg-ink text-white p-5 sm:p-6 relative overflow-hidden animate-fade-up">
            <div className="absolute -right-6 -top-6 w-28 h-28 rounded-full bg-lavender/30" />
            <p className="eyebrow !text-white/60 flex items-center gap-1.5"><Telescope size={12} />Forecast · {platform === 'All' ? 'whole audience' : platform}</p>
            <p className="font-display font-extrabold text-4xl text-lime mt-2 tabular-nums">
              +{formatFull(platform === 'All' ? trend.per_day : forecast.reduce((s, f) => s + (f.per_day || 0), 0))}
              <span className="text-base text-white/70 font-bold"> followers / day</span>
            </p>
            <div className="grid grid-cols-3 gap-2 mt-5">
              {(['proj_30', 'proj_60', 'proj_90'] as const).map((k, i) => (
                <div key={k} className="rounded-xl border-2 border-white/20 bg-white/5 p-2.5">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-white/60">in {(i + 1) * 30} days</p>
                  <p className="font-display font-extrabold text-xl tabular-nums">{formatNum(forecast.reduce((s, f) => s + (f[k] || 0), 0))}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5 mt-4">
              {forecast.length > 0 && (() => {
                const r2 = Math.min(...forecast.map(f => f.r2))
                const c = confidence(r2)
                return <span className={`chip ${c.cls} !text-ink`}>{c.label} · R² {r2.toFixed(2)}</span>
              })()}
              {forecast.some(f => f.accelerating) && <span className="chip bg-pink text-white"><Rocket size={10} />growth is accelerating</span>}
            </div>
            <p className="text-[11px] text-white/50 font-medium mt-4 leading-relaxed">
              Fitted in PostgreSQL with <span className="font-mono text-yellow">regr_slope(follower_count, days)</span> over the last 3 months of the weak entity.
              “Accelerating” = last month&apos;s slope beats the 3-month slope by 15%+.
            </p>
          </div>

          <div className="lg:col-span-3 card p-5 sm:p-6 animate-fade-up">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="h-display text-xl flex items-center gap-2"><Flag size={18} />Milestones</h2>
              <span className="text-[11px] font-bold text-ink-muted">ETA = (milestone − followers) ÷ slope</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {forecast.map(f => <MilestoneRow key={f.account_id} f={f} />)}
            </div>
          </div>
        </section>
      )}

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
