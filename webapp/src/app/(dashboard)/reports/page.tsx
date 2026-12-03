'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Cell } from 'recharts'
import { Trophy, Hash, Layers, Rocket, Scale, Crown } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct } from '@/lib/format'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import ExportButton from '@/components/ExportButton'
import PlatformBadge, { PLATFORM } from '@/components/PlatformBadge'
import StatusPill from '@/components/StatusPill'
import Avatar from '@/components/Avatar'
import { ErrorState, SkeletonRows } from '@/components/States'

const FORMAT_COLORS: Record<string, string> = {
  Short: '#ABFF57', Reel: '#FF6B8A', Video: '#2EB8A0', Carousel: '#C9B6FF', Post: '#E9FF52',
}

function BarTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-paper border-2 border-ink rounded-xl shadow-brutal-sm px-3 py-2 text-xs">
      <p className="font-extrabold">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} className="font-semibold">{p.name}: <b>{p.dataKey === 'avg_engagement_rate' ? p.value + '%' : formatNum(p.value)}</b></p>
      ))}
    </div>
  )
}

export default function ReportsPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/reports')
  const [metric, setMetric] = useState<'total_views' | 'avg_engagement_rate'>('total_views')
  const [showMe, setShowMe] = useState(true)

  if (error) return <ErrorState message={error} onRetry={reload} />

  const avg = data?.platformAvg
  const scope: 'mine' | 'crew' | 'all' = data?.scope || 'all'
  // until the data arrives we don't know whose numbers these are, so keep the heading neutral
  const HEAD = !data ? { title: 'Your reports,', highlight: 'in numbers', sub: 'Loading your numbers…' } : {
    mine: { title: 'Your content,', highlight: 'in numbers', sub: avg ? `${avg.posts} posts · how your formats, platforms and hashtags perform — plus the best posts on socAil for inspiration.` : 'How your formats, platforms and hashtags perform.' },
    crew: { title: 'Your roster,', highlight: 'in numbers', sub: avg ? `${avg.creators} creators · ${avg.posts} posts across your roster, always up to date.` : 'How your creators are performing.' },
    all: { title: 'The whole market,', highlight: 'in numbers', sub: avg ? `${avg.creators} creators · ${avg.posts} posts · ${avg.avg_engagement_rate}% average engagement, always up to date.` : 'How creators, platforms, formats and hashtags are performing.' },
  }[scope]
  const me = data?.me
  const maxHashtag = Math.max(1, ...(data?.hashtags || []).map((h: any) => h.avg_engagement_rate))

  return (
    <div>
      <PageHeader
        eyebrow="Reports & analytics"
        title={HEAD.title}
        highlight={HEAD.highlight}
        subtitle={HEAD.sub}
        actions={
          <>
            {me && (
              <button onClick={() => setShowMe(v => !v)} className={`btn btn-sm ${showMe ? 'btn-pink' : 'btn-ghost'}`}>
                <Scale size={14} /> Me vs platform
              </button>
            )}
            <ExportButton dataset="leaderboard" />
            <SqlPeek queries={queries} />
          </>
        }
      />

      {me && showMe && avg && (
        <section className="card bg-forest text-white p-5 sm:p-6 mb-5 grid grid-cols-1 md:grid-cols-3 gap-5 animate-fade-up">
          <div>
            <p className="eyebrow !text-white/60">You vs the average creator</p>
            <p className="font-display font-extrabold text-2xl mt-1">
              {me.avg_engagement_rate >= avg.avg_engagement_rate ? 'Above' : 'Below'} average
              <span className={`ml-2 sticker ${me.avg_engagement_rate >= avg.avg_engagement_rate ? 'bg-lime text-ink' : 'bg-pink'}`}>
                {formatPct(((me.avg_engagement_rate - avg.avg_engagement_rate) / avg.avg_engagement_rate) * 100)}
              </span>
            </p>
            {me.best_format && <p className="text-sm text-white/75 font-medium mt-2">Your best format is <b className="text-yellow">{me.best_format}</b> at {me.best_format_rate}% engagement.</p>}
          </div>
          {[
            { label: 'Avg engagement rate', mine: me.avg_engagement_rate, all: avg.avg_engagement_rate, fmt: (n: number) => n.toFixed(2) + '%' },
            { label: 'Avg views per post', mine: me.avg_views, all: avg.avg_views, fmt: (n: number) => formatNum(n) },
          ].map(row => {
            const max = Math.max(row.mine, row.all, 1)
            return (
              <div key={row.label} className="space-y-2">
                <p className="text-xs font-extrabold uppercase tracking-wider text-white/60">{row.label}</p>
                {[['You', row.mine, '#E9FF52'], ['Platform', row.all, '#FFFDF8']].map(([name, v, c]) => (
                  <div key={name as string} className="flex items-center gap-2">
                    <span className="w-16 text-xs font-bold">{name}</span>
                    <div className="flex-1 h-5 rounded-full border-2 border-white/80 overflow-hidden bg-white/10">
                      <div className="h-full rounded-full transition-all duration-700" style={{ width: `${((v as number) / max) * 100}%`, background: c as string }} />
                    </div>
                    <span className="w-16 text-right text-xs font-extrabold tabular-nums">{row.fmt(v as number)}</span>
                  </div>
                ))}
              </div>
            )
          })}
        </section>
      )}

      {/* ── PLATFORMS ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5">
        <div className="xl:col-span-2 grid grid-cols-1 sm:grid-cols-3 xl:grid-cols-1 gap-4 stagger">
          {loading ? <SkeletonRows rows={3} className="h-28" /> : (data?.platforms || []).map((p: any, i: number) => (
            <div key={p.platform} className="card card-hover p-4 flex items-center gap-4">
              <span className="font-display font-extrabold text-4xl text-stroke w-8 text-center">{i + 1}</span>
              <div className="flex-1 min-w-0">
                <PlatformBadge platform={p.platform} size="md" />
                <p className="text-xs font-semibold text-ink-muted mt-2">{p.total_accounts} accounts · {p.total_posts_published} posts · {formatNum(p.total_audience_reach)} audience</p>
              </div>
              <div className="text-right">
                <p className="font-display font-extrabold text-2xl tabular-nums leading-none">{formatNum(p.total_views)}</p>
                <p className="text-[11px] font-bold text-teal mt-1">{p.avg_engagement_rate}% eng.</p>
              </div>
            </div>
          ))}
        </div>

        <section className="card p-5 sm:p-6 xl:col-span-3 animate-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="h-display text-xl">Platform head-to-head</h2>
              <p className="text-xs text-ink-muted font-semibold mt-0.5">Audience, posts and results on each platform</p>
            </div>
            <div className="flex border-2 border-ink rounded-xl overflow-hidden shadow-brutal-sm">
              {([['total_views', 'Views'], ['avg_engagement_rate', 'Engagement']] as const).map(([k, l]) => (
                <button key={k} onClick={() => setMetric(k)} className={`px-3 py-1.5 text-xs font-extrabold ${metric === k ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}>{l}</button>
              ))}
            </div>
          </div>
          {loading ? <div className="skeleton h-[260px]" /> : (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={data?.platforms || []} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid stroke="#1C1A17" strokeOpacity={0.08} strokeDasharray="4 4" vertical={false} />
                <XAxis dataKey="platform" tickLine={false} axisLine={{ stroke: '#1C1A17', strokeWidth: 2 }} tick={{ fontSize: 12, fill: '#1C1A17', fontWeight: 800 }} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 600 }} tickFormatter={v => metric === 'total_views' ? formatNum(v, 0) : v + '%'} width={48} />
                <Tooltip content={<BarTooltip />} cursor={{ fill: '#E9FF52', fillOpacity: 0.25 }} />
                <Bar dataKey={metric} name={metric === 'total_views' ? 'Total views' : 'Avg engagement'} radius={[10, 10, 0, 0]} stroke="#1C1A17" strokeWidth={2} animationDuration={800}>
                  {(data?.platforms || []).map((p: any) => (
                    <Cell key={p.platform} fill={PLATFORM[p.platform]?.color || '#2EB8A0'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </section>
      </div>

      {/* ── FORMATS + HASHTAGS ───────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
        <section className="card p-5 sm:p-6 animate-fade-up">
          <h2 className="h-display text-xl flex items-center gap-2"><Layers size={19} />Format performance</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-4">How each post format performs</p>
          {loading ? <SkeletonRows rows={4} /> : (
            <div className="overflow-x-auto -mx-2">
              <table className="table-brutal min-w-[420px]">
                <thead><tr><th>Format</th><th className="!text-right">Posts</th><th className="!text-right">Avg views</th><th className="!text-right">Avg saves</th><th className="!text-right">Eng.</th></tr></thead>
                <tbody>
                  {(data?.formats || []).map((f: any, i: number) => (
                    <tr key={f.content_type}>
                      <td><span className="chip" style={{ background: FORMAT_COLORS[f.content_type] || '#FFFDF8' }}>{i === 0 && <Crown size={11} />}{f.content_type}</span></td>
                      <td className="text-right font-semibold tabular-nums">{f.posts}</td>
                      <td className="text-right font-bold tabular-nums">{formatNum(f.avg_views)}</td>
                      <td className="text-right font-semibold tabular-nums">{formatNum(f.avg_saves)}</td>
                      <td className="text-right font-extrabold tabular-nums text-teal">{f.avg_engagement_rate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="card p-5 sm:p-6 animate-fade-up">
          <h2 className="h-display text-xl flex items-center gap-2"><Hash size={19} />Hashtags that work</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-4">Average engagement for hashtags used on 2+ posts</p>
          {loading ? <SkeletonRows rows={6} className="h-8" /> : (
            <div className="space-y-2.5">
              {(data?.hashtags || []).map((h: any) => (
                <div key={h.keyword} className="flex items-center gap-3">
                  <span className="w-28 sm:w-32 font-mono font-semibold text-sm truncate">{h.keyword}</span>
                  <div className="flex-1 h-4 rounded-full border-2 border-ink bg-cream overflow-hidden">
                    <div className="h-full bg-yellow border-r-2 border-ink rounded-full" style={{ width: `${(h.avg_engagement_rate / maxHashtag) * 100}%` }} />
                  </div>
                  <span className="w-28 text-right text-xs font-bold tabular-nums whitespace-nowrap">{h.avg_engagement_rate}% · {h.posts} posts</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* ── LEADERBOARDS ─────────────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 mt-5">
        <section className="card p-5 sm:p-6 xl:col-span-3 animate-fade-up">
          <h2 className="h-display text-xl flex items-center gap-2"><Trophy size={19} />Top 10 posts</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-4">
            {scope === 'crew' ? 'Best posts from your roster' : scope === 'mine' ? 'The best posts on socAil right now — see what works for other creators' : 'The best posts by engagement'}
          </p>
          {loading ? <SkeletonRows rows={10} className="h-10" /> : (
            <div className="space-y-2">
              {(data?.topPosts || []).map((p: any) => (
                <div key={p.content_id} className={`flex items-center gap-3 p-2.5 rounded-xl border-2 border-ink ${p.global_rank === 1 ? 'bg-yellow shadow-brutal-sm' : 'bg-paper'}`}>
                  <span className="w-8 h-8 rounded-lg bg-ink text-yellow font-display font-extrabold flex items-center justify-center shrink-0">{p.global_rank}</span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{p.caption}</p>
                    <p className="text-[11px] font-semibold text-ink-muted">
                      <Link href={`/discover/${p.creator_id}`} className="hover:underline">{p.creator_name}</Link> · {p.content_type}
                    </p>
                  </div>
                  <PlatformBadge platform={p.platform} iconOnly />
                  <div className="text-right w-20 shrink-0">
                    <p className="font-display font-extrabold tabular-nums">{formatNum(p.engagement_score)}</p>
                    <p className="text-[10px] font-bold text-ink-muted">{formatNum(p.views)} views</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {scope !== 'mine' && <section className="card p-5 sm:p-6 xl:col-span-2 animate-fade-up">
          <h2 className="h-display text-xl flex items-center gap-2"><Rocket size={19} />{scope === 'crew' ? 'Your roster by growth' : 'Fastest-growing creators'}</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-4">Follower growth over the last 90 days</p>
          {loading ? <SkeletonRows rows={8} className="h-12" /> : (
            <div className="space-y-2">
              {(data?.creators || []).map((c: any, i: number) => (
                <Link key={c.creator_id} href={`/discover/${c.creator_id}`} className="flex items-center gap-3 p-2 rounded-xl hover:bg-yellow/30 transition-colors">
                  <span className="w-5 text-xs font-extrabold text-ink-muted tabular-nums">{i + 1}</span>
                  <Avatar name={c.creator_name} id={c.creator_id} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-sm truncate">{c.creator_name}</p>
                    <p className="text-[11px] font-semibold text-ink-muted truncate">{c.category} · {formatNum(c.followers)}</p>
                  </div>
                  <StatusPill status={c.is_managed ? 'Signed' : 'Unsigned'} />
                  <span className={`chip tabular-nums ${i === 0 ? 'bg-pink text-white' : 'bg-lime'}`}>{formatPct(c.growth_90d_pct)}</span>
                </Link>
              ))}
            </div>
          )}
        </section>}
      </div>
    </div>
  )
}
