'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeftRight, Trophy, Crown } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import StatusPill from '@/components/StatusPill'
import GrowthChart, { ChartLegend } from '@/components/GrowthChart'
import { ErrorState } from '@/components/States'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct } from '@/lib/format'

interface Creator {
  creator_id: number
  name: string
  category: string
  followers: number
  platforms: string | null
  platforms_count: number
  posts: number
  avg_views: number
  avg_likes: number
  engagement_rate: number
  growth_30d: number
  growth_90d: number
  total_views: number
  is_managed: boolean
  series: { month: string; label: string; followers: number }[]
}

const METRICS: { key: keyof Creator; label: string; fmt: (v: number) => string; hint: string }[] = [
  { key: 'followers', label: 'Total followers', fmt: v => formatNum(v), hint: 'SUM(social_accounts.followers)' },
  { key: 'growth_30d', label: '30-day growth', fmt: v => formatPct(v), hint: 'fn_creator_growth_pct(id, 30)' },
  { key: 'growth_90d', label: '90-day growth', fmt: v => formatPct(v), hint: 'fn_creator_growth_pct(id, 90)' },
  { key: 'total_views', label: 'Total views', fmt: v => formatNum(v), hint: 'latest snapshot per post' },
  { key: 'avg_views', label: 'Avg views / post', fmt: v => formatNum(v), hint: 'AVG over view_latest_metrics' },
  { key: 'avg_likes', label: 'Avg likes / post', fmt: v => formatNum(v), hint: 'AVG over view_latest_metrics' },
  { key: 'engagement_rate', label: 'Engagement rate', fmt: v => `${v.toFixed(2)}%`, hint: '(likes+comments+shares+saves) / views' },
  { key: 'posts', label: 'Posts published', fmt: v => String(v), hint: 'COUNT(content)' },
  { key: 'platforms_count', label: 'Active platforms', fmt: v => String(v), hint: 'COUNT(social_accounts)' },
]

const SIDE_COLORS = ['#2EB8A0', '#FF6B8A']

export default function ComparePage() {
  const { data, error, loading, reload, queries } = useApi<{ creators: Creator[] }>('/api/creators?sort=followers')
  const creators = data?.creators || []
  const [aId, setAId] = useState<number | null>(null)
  const [bId, setBId] = useState<number | null>(null)

  useEffect(() => {
    if (creators.length >= 2 && aId === null) {
      setAId(creators[0].creator_id)
      setBId(creators[1].creator_id)
    }
  }, [creators, aId])

  const a = creators.find(c => c.creator_id === aId)
  const b = creators.find(c => c.creator_id === bId)

  const rows = useMemo(() => {
    if (!a || !b) return []
    return METRICS.map(m => {
      const va = Number(a[m.key]) || 0
      const vb = Number(b[m.key]) || 0
      return { ...m, va, vb, winner: va === vb ? 0 : va > vb ? 1 : 2 }
    })
  }, [a, b])

  const winsA = rows.filter(r => r.winner === 1).length
  const winsB = rows.filter(r => r.winner === 2).length

  const chart = useMemo(() => {
    if (!a || !b) return []
    const map = new Map<string, Record<string, any>>()
    for (const c of [a, b]) {
      for (const s of c.series) {
        const row = map.get(s.month) || { month: s.month, label: s.label }
        row[c.name] = s.followers
        map.set(s.month, row)
      }
    }
    return Array.from(map.values()).sort((x, y) => x.month.localeCompare(y.month))
  }, [a, b])

  function pick(side: 'a' | 'b', id: number) {
    if (side === 'a') { if (id === bId) setBId(aId); setAId(id) }
    else { if (id === aId) setAId(bId); setBId(id) }
  }

  const verdict = !a || !b ? '' : winsA === winsB
    ? `Dead heat — ${winsA} metrics each.`
    : `${winsA > winsB ? a.name : b.name} wins ${Math.max(winsA, winsB)} of ${rows.length} metrics.`
  const leader = winsA > winsB ? a : winsB > winsA ? b : null
  const fasterGrower = a && b ? (a.growth_90d >= b.growth_90d ? a : b) : null

  return (
    <div>
      <PageHeader
        eyebrow="Scouting · side-by-side"
        title="Head-to-head"
        highlight="compare"
        subtitle="Pick any two creators. Every cell below comes from view_creator_discovery — the winner of each metric lights up."
        actions={<SqlPeek queries={queries} />}
      />

      {error && <ErrorState message={error} onRetry={reload} />}
      {loading && !data && <div className="skeleton h-96 rounded-2xl" />}

      {a && b && (
        <>
          {/* Fighters */}
          <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-3 sm:gap-5 mb-6 animate-fade-up">
            {([['a', a, winsA], ['b', b, winsB]] as const).map(([side, c, wins], i) => (
              <div key={side} className={`card p-4 sm:p-6 relative ${i === 1 ? 'order-3' : ''} ${leader?.creator_id === c.creator_id ? 'ring-4 ring-yellow' : ''}`}>
                {leader?.creator_id === c.creator_id && (
                  <span className="sticker bg-yellow absolute -top-3 left-1/2 -translate-x-1/2 rotate-[-3deg]"><Crown size={12} />Leader</span>
                )}
                <select
                  className="input font-bold mb-4 text-center"
                  value={c.creator_id}
                  onChange={e => pick(side, Number(e.target.value))}
                  aria-label={`Creator ${side.toUpperCase()}`}
                >
                  {creators.map(x => <option key={x.creator_id} value={x.creator_id}>{x.name}</option>)}
                </select>
                <div className="flex flex-col items-center text-center">
                  <div className="rounded-full p-1 border-2 border-ink" style={{ background: SIDE_COLORS[i] }}>
                    <Avatar name={c.name} id={c.creator_id} size={72} />
                  </div>
                  <Link href={`/discover/${c.creator_id}`} className="font-display font-extrabold text-xl sm:text-2xl mt-3 leading-tight hover:underline">{c.name}</Link>
                  <p className="text-xs font-semibold text-ink-muted">{c.category}</p>
                  <div className="flex flex-wrap justify-center gap-1 mt-2">
                    <StatusPill status={c.is_managed ? 'Signed' : 'Unsigned'} />
                    {(c.platforms || '').split(', ').filter(Boolean).map(p => <PlatformBadge key={p} platform={p} iconOnly />)}
                  </div>
                  <p className="font-display font-extrabold text-5xl mt-4 leading-none" style={{ color: SIDE_COLORS[i] }}>{wins}</p>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted">metrics won</p>
                </div>
              </div>
            ))}
            <div className="order-2 flex flex-col items-center justify-center gap-3">
              <span className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-ink text-yellow font-display font-extrabold text-lg sm:text-xl flex items-center justify-center border-2 border-ink shadow-brutal-pink -rotate-6">VS</span>
              <button onClick={() => { setAId(bId); setBId(aId) }} className="btn btn-ghost btn-sm !px-2" title="Swap sides"><ArrowLeftRight size={14} /></button>
            </div>
          </div>

          {/* Verdict */}
          <div className="card bg-ink text-white p-4 sm:p-5 mb-6 flex flex-col sm:flex-row sm:items-center gap-3">
            <Trophy className="text-yellow shrink-0" size={26} />
            <div className="flex-1">
              <p className="font-display font-extrabold text-xl sm:text-2xl text-yellow">{verdict}</p>
              {fasterGrower && (
                <p className="text-sm font-medium text-white/75 mt-0.5">
                  {fasterGrower.name} is growing faster ({formatPct(fasterGrower.growth_90d)} in 90 days)
                  {fasterGrower.creator_id !== leader?.creator_id && leader ? ` — watch them overtake ${leader.name}.` : '.'}
                </p>
              )}
            </div>
          </div>

          {/* Matrix */}
          <div className="card overflow-hidden mb-6">
            <div className="grid grid-cols-[1.3fr_1fr_1fr] bg-yellow border-b-2 border-ink px-4 sm:px-6 py-3 text-[11px] font-extrabold uppercase tracking-wider">
              <span>Metric</span>
              <span className="text-center truncate">{a.name}</span>
              <span className="text-center truncate">{b.name}</span>
            </div>
            {rows.map(r => (
              <div key={r.key} className="grid grid-cols-[1.3fr_1fr_1fr] items-center px-4 sm:px-6 py-3 border-b border-line last:border-0 hover:bg-cream transition-colors">
                <div>
                  <p className="text-sm font-bold">{r.label}</p>
                  <p className="text-[10px] font-mono text-ink-muted hidden sm:block">{r.hint}</p>
                </div>
                {[r.va, r.vb].map((v, i) => {
                  const won = r.winner === i + 1
                  const max = Math.max(Math.abs(r.va), Math.abs(r.vb)) || 1
                  return (
                    <div key={i} className="flex flex-col items-center gap-1 px-1">
                      <span className={`font-display font-extrabold text-base sm:text-lg tabular-nums px-2.5 py-0.5 rounded-lg border-2 ${won ? 'bg-lime border-ink' : 'border-transparent'}`}>
                        {r.fmt(v)}
                      </span>
                      <span className="h-1.5 w-full max-w-[120px] rounded-full bg-cream-dark overflow-hidden">
                        <span className="block h-full rounded-full transition-all duration-700" style={{ width: `${(Math.abs(v) / max) * 100}%`, background: SIDE_COLORS[i] }} />
                      </span>
                    </div>
                  )
                })}
              </div>
            ))}
          </div>

          {/* Overlay chart */}
          <section className="card p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <p className="eyebrow">Monthly total audience · DISTINCT ON + GROUP BY</p>
                <h2 className="h-display text-xl sm:text-2xl">Growth race</h2>
              </div>
              <ChartLegend series={[a.name, b.name]} />
            </div>
            <GrowthChart data={chart} series={[a.name, b.name]} height={300} />
          </section>
        </>
      )}
    </div>
  )
}
