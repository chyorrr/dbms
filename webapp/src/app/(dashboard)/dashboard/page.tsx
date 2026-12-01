'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Users, Eye, Zap, FileText, ArrowUpRight, Sparkles, Megaphone, Trophy, TrendingUp, Flag, Rocket, CalendarClock } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct, formatDate, timeAgo } from '@/lib/format'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import GrowthChart, { ChartLegend } from '@/components/GrowthChart'
import PlatformBadge from '@/components/PlatformBadge'
import InsightCard from '@/components/InsightCard'
import StatusPill from '@/components/StatusPill'
import { ErrorState, EmptyState, SkeletonRows } from '@/components/States'
import BestTimeHeatmap from './_components/BestTimeHeatmap'
import { nextMilestone, etaDate, type Forecast } from '../growth/_components/Milestones'

const FORMAT_COLORS: Record<string, string> = {
  Short: '#ABFF57', Reel: '#FF6B8A', Video: '#2EB8A0', Carousel: '#C9B6FF', Post: '#E9FF52',
}

type Range = '3M' | '6M'

export default function DashboardPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/dashboard')
  const [range, setRange] = useState<Range>('6M')

  const s = data?.summary
  const { chartRows, series } = useMemo(() => {
    const rows: Record<string, any> = {}
    const order: string[] = []
    const platforms = new Set<string>()
    for (const h of data?.history || []) {
      if (!rows[h.month]) { rows[h.month] = { label: h.label }; order.push(h.month) }
      rows[h.month][h.platform] = h.follower_count
      platforms.add(h.platform)
    }
    const all = order.map(m => rows[m])
    return { chartRows: range === '3M' ? all.slice(-4) : all, series: Array.from(platforms) }
  }, [data, range])

  const maxFormatViews = Math.max(1, ...(data?.formats || []).map((f: any) => f.views))
  const bestPlatform = data?.platforms?.[0]
  const invites = (data?.campaigns || []).filter((c: any) => c.my_status === 'Invited').length
  const forecast: Forecast[] = data?.forecast || []
  const next = nextMilestone(forecast)

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader
        eyebrow="Creator Studio"
        title={loading ? 'Loading your studio…' : `Hey ${data?.name} 👋`}
        subtitle={
          s ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="sticker bg-lavender">{s.category}</span>
              <span>
                {s.total_social_accounts} connected accounts · {s.total_posts} posts tracked
                {s.growth_90d > 0 && <> · audience <b className="text-ink">{formatPct(s.growth_90d)}</b> in 90 days</>}
              </span>
            </span>
          ) : undefined
        }
        actions={<SqlPeek queries={queries} />}
      />

      {/* ── KPI ROW ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5 stagger">
        <StatCard label="Total followers" value={s?.total_followers} delta={s?.growth_30d} deltaLabel="last 30 days" icon={Users} accent="#E9FF52" loading={loading} />
        <StatCard label="Total views" value={s?.total_views} hint="latest snapshot per post" icon={Eye} accent="#9ED8FF" loading={loading} />
        <StatCard label="Avg engagement" value={s?.avg_engagement_rate} format={n => n.toFixed(2) + '%'} hint="(likes+comments+shares+saves) / views" icon={Zap} accent="#FF6B8A" loading={loading} />
        <StatCard label="Posts" value={s?.total_posts} format={n => String(Math.round(n))} hint={s ? `${formatNum(s.total_saves)} saves total` : undefined} icon={FileText} accent="#ABFF57" loading={loading} />
      </div>

      {/* ── GROWTH CHART + FORMATS ──────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 mt-5">
        <section className="card p-5 sm:p-6 xl:col-span-3 animate-fade-up">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <h2 className="h-display text-xl">Follower trajectory</h2>
              <p className="text-xs text-ink-muted font-semibold mt-0.5">Monthly snapshots from <code className="font-mono text-ink">account_growth_history</code></p>
            </div>
            <div className="flex border-2 border-ink rounded-xl overflow-hidden shadow-brutal-sm">
              {(['3M', '6M'] as Range[]).map(r => (
                <button key={r} onClick={() => setRange(r)}
                  className={`px-3.5 py-1.5 text-xs font-extrabold transition-colors ${range === r ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}>
                  {r}
                </button>
              ))}
            </div>
          </div>
          {loading ? <div className="skeleton h-[260px]" /> : <GrowthChart data={chartRows} series={series} height={270} />}
          <div className="mt-3"><ChartLegend series={series} /></div>
        </section>

        <section className="card p-5 sm:p-6 xl:col-span-2 flex flex-col animate-fade-up">
          <h2 className="h-display text-xl">Engagement by format</h2>
          <p className="text-xs text-ink-muted font-semibold mt-0.5 mb-5">Views and avg engagement rate per content type</p>
          {loading ? <SkeletonRows rows={4} className="h-10" /> : (
            <div className="space-y-4 flex-1">
              {(data?.formats || []).map((f: any) => (
                <div key={f.content_type}>
                  <div className="flex items-baseline justify-between text-sm mb-1.5">
                    <span className="font-extrabold">{f.content_type}<span className="text-ink-muted font-semibold text-xs"> · {f.posts} post{f.posts === 1 ? '' : 's'}</span></span>
                    <span className="font-bold tabular-nums text-xs">{formatNum(f.views)} views · <span className="text-teal">{f.avg_engagement_rate}%</span></span>
                  </div>
                  <div className="h-4 rounded-full border-2 border-ink bg-cream overflow-hidden">
                    <div className="h-full rounded-full transition-all duration-700 border-r-2 border-ink"
                      style={{ width: `${Math.max(6, (f.views / maxFormatViews) * 100)}%`, background: FORMAT_COLORS[f.content_type] || '#E9FF52' }} />
                  </div>
                </div>
              ))}
            </div>
          )}
          {bestPlatform && (
            <div className="mt-6 bg-yellow border-2 border-ink rounded-xl p-4 flex items-center gap-3 -rotate-1 shadow-brutal-sm">
              <Trophy size={22} className="shrink-0" />
              <p className="text-sm font-semibold leading-snug">
                <b>{bestPlatform.platform}</b> is your best platform — {bestPlatform.avg_engagement_rate}% average engagement across {bestPlatform.posts} posts.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* ── PREDICTIONS: NEXT MILESTONE + BEST TIME ─────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 mt-5">
        <section className="xl:col-span-2 card bg-ink text-white p-5 sm:p-6 relative overflow-hidden animate-fade-up">
          <div className="absolute -right-8 -bottom-10 w-40 h-40 rounded-full bg-lime/15" />
          <p className="eyebrow !text-white/60 flex items-center gap-1.5"><Flag size={12} />Next milestone · regression forecast</p>
          {loading ? <div className="skeleton h-28 mt-3 !bg-white/10" /> : next ? (
            <>
              <div className="flex items-center gap-2 mt-3">
                <PlatformBadge platform={next.platform} iconOnly />
                <span className="font-bold">@{next.username}</span>
                {next.accelerating && <span className="sticker bg-pink text-white !text-[10px] !px-2 rotate-2"><Rocket size={10} />accelerating</span>}
              </div>
              <p className="font-display font-extrabold text-4xl sm:text-5xl mt-3 leading-none">
                <span className="text-lime">{formatNum(next.milestone)}</span>
                <span className="text-lg text-white/70 font-bold"> in {next.eta_days} days</span>
              </p>
              <p className="text-sm text-white/70 font-semibold mt-2 flex items-center gap-1.5">
                <CalendarClock size={14} />around {etaDate(next.eta_date)} · gaining {formatNum(next.per_day)} / day
              </p>
              <div className="h-3.5 mt-4 rounded-full border-2 border-white/40 bg-white/10 overflow-hidden">
                <div className="h-full bg-lime transition-all duration-700" style={{ width: `${Math.min(100, (next.followers / (next.milestone || 1)) * 100)}%` }} />
              </div>
              <p className="text-[11px] text-white/50 font-semibold mt-2 tabular-nums">{formatNum(next.followers)} of {formatNum(next.milestone)} · R² {next.r2.toFixed(2)}</p>
              <Link href="/growth" className="btn btn-yellow btn-sm mt-5">All forecasts <ArrowUpRight size={13} /></Link>
            </>
          ) : (
            <p className="text-sm text-white/70 font-medium mt-3">Not enough growth history to forecast yet — sync your accounts a few times.</p>
          )}
        </section>

        <section className="xl:col-span-3 card p-5 sm:p-6 animate-fade-up">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div>
              <h2 className="h-display text-xl">Best time to post</h2>
              <p className="text-xs text-ink-muted font-semibold mt-0.5">Where your engagement rate peaks</p>
            </div>
            <Link href="/insights" className="text-xs font-extrabold underline decoration-2 decoration-pink">Details</Link>
          </div>
          {loading ? <div className="skeleton h-[260px]" /> : (
            <BestTimeHeatmap mine={data?.heatmap?.mine || []} everyone={data?.heatmap?.everyone || []} compact />
          )}
        </section>
      </div>

      {/* ── TOP POSTS + SIDE COLUMN ─────────────────────────────── */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 mt-5">
        <section className="card p-5 sm:p-6 xl:col-span-3 animate-fade-up">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="h-display text-xl">Top posts</h2>
              <p className="text-xs text-ink-muted font-semibold mt-0.5">Ranked with <code className="font-mono text-ink">DENSE_RANK() OVER (PARTITION BY creator)</code></p>
            </div>
            <Link href="/content" className="btn btn-sm btn-ghost">All posts <ArrowUpRight size={13} /></Link>
          </div>
          {loading ? <SkeletonRows rows={5} /> : !data?.topPosts?.length ? (
            <EmptyState title="No posts yet" message="Sync your accounts or publish a post to see rankings." />
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="table-brutal min-w-[520px]">
                <thead><tr><th>#</th><th>Post</th><th>Platform</th><th className="!text-right">Views</th><th className="!text-right">Eng.</th></tr></thead>
                <tbody>
                  {data.topPosts.map((p: any) => (
                    <tr key={p.content_id}>
                      <td>
                        <span className={`inline-flex w-7 h-7 rounded-lg border-2 border-ink items-center justify-center font-display font-extrabold text-xs ${p.creator_rank === 1 ? 'bg-yellow' : 'bg-paper'}`}>{p.creator_rank}</span>
                      </td>
                      <td className="max-w-[260px]">
                        <Link href={`/content/${p.content_id}`} className="font-bold hover:underline decoration-2 decoration-pink line-clamp-1">{p.caption}</Link>
                        <span className="text-[11px] text-ink-muted font-semibold">{p.content_type} · {timeAgo(p.posted_at)}</span>
                      </td>
                      <td><PlatformBadge platform={p.platform} /></td>
                      <td className="text-right font-bold tabular-nums">{formatNum(p.views)}</td>
                      <td className="text-right"><span className="chip bg-lime tabular-nums">{p.engagement_rate}%</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="xl:col-span-2 space-y-5">
          <section className="card p-5 animate-fade-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="h-display text-lg">Accounts</h2>
              <Link href="/accounts/add" className="text-xs font-extrabold underline decoration-2 decoration-pink">+ Connect</Link>
            </div>
            {loading ? <SkeletonRows rows={2} /> : (
              <div className="space-y-2.5">
                {(data?.accounts || []).map((a: any) => {
                  const pct = a.followers_30d_ago ? ((a.followers - a.followers_30d_ago) / a.followers_30d_ago) * 100 : null
                  return (
                    <div key={a.account_id} className="flex items-center gap-3 p-2.5 rounded-xl border-2 border-ink bg-cream">
                      <PlatformBadge platform={a.platform} iconOnly />
                      <span className="font-bold text-sm truncate flex-1">@{a.username}</span>
                      {pct !== null && <span className={`text-[11px] font-extrabold ${pct >= 0 ? 'text-teal' : 'text-coral'}`}>{formatPct(pct)}</span>}
                      <span className="font-display font-extrabold tabular-nums">{formatNum(a.followers)}</span>
                    </div>
                  )
                })}
              </div>
            )}
          </section>

          <section className="card p-5 animate-fade-up">
            <div className="flex items-center justify-between mb-3">
              <h2 className="h-display text-lg flex items-center gap-2"><Megaphone size={18} />Campaigns</h2>
              {invites > 0 && <span className="sticker bg-pink text-white animate-wiggle">{invites} new invite{invites > 1 ? 's' : ''}</span>}
            </div>
            {loading ? <SkeletonRows rows={2} /> : !data?.campaigns?.length ? (
              <p className="text-sm text-ink-muted font-medium">No brand campaigns yet — keep growing, brands are watching.</p>
            ) : (
              <div className="space-y-2">
                {data.campaigns.slice(0, 3).map((c: any) => (
                  <Link key={c.campaign_id} href="/campaigns" className="flex items-center gap-3 p-2.5 rounded-xl border-2 border-ink bg-paper hover:bg-yellow/40 transition-colors">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-sm truncate">{c.campaign_name}</p>
                      <p className="text-[11px] text-ink-muted font-semibold">{c.brand_name} · {c.campaign_status} · ends {formatDate(c.end_date, { day: 'numeric', month: 'short' })}</p>
                    </div>
                    <StatusPill status={c.my_status} />
                  </Link>
                ))}
              </div>
            )}
          </section>

          {data?.insights?.[0] && (
            <section className="animate-fade-up">
              <div className="flex items-center justify-between mb-2 px-1">
                <h2 className="h-display text-lg flex items-center gap-2"><Sparkles size={18} />Latest insight</h2>
                <Link href="/insights" className="text-xs font-extrabold underline decoration-2 decoration-pink">See all</Link>
              </div>
              <InsightCard type={data.insights[0].insight_type} text={data.insights[0].insight_text} date={data.insights[0].generated_at} compact />
            </section>
          )}
        </div>
      </div>

      {s && s.growth_90d !== null && (
        <div className="mt-5 card bg-forest text-white p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-4 animate-fade-up">
          <span className="w-12 h-12 rounded-xl bg-lime border-2 border-ink flex items-center justify-center shrink-0 text-ink"><TrendingUp size={22} /></span>
          <p className="text-sm sm:text-base font-medium leading-relaxed flex-1">
            Your audience changed <b className="text-lime">{formatPct(s.growth_30d)}</b> in 30 days and <b className="text-lime">{formatPct(s.growth_90d)}</b> in 90 days —
            computed live by the stored function <code className="font-mono text-yellow">fn_creator_growth_pct()</code> over the weak entity <code className="font-mono text-yellow">account_growth_history</code>.
          </p>
          <Link href="/growth" className="btn btn-yellow btn-sm self-start sm:self-auto">Growth details <ArrowUpRight size={13} /></Link>
        </div>
      )}
    </div>
  )
}
