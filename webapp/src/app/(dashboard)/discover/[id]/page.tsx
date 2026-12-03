'use client'

import Link from 'next/link'
import { ArrowLeft, Users, TrendingUp, Eye, Heart, Radio, Megaphone, Briefcase, Trophy, Sparkles } from 'lucide-react'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import StatusPill from '@/components/StatusPill'
import InsightCard from '@/components/InsightCard'
import GrowthChart, { ChartLegend } from '@/components/GrowthChart'
import { ErrorState, EmptyState } from '@/components/States'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct, formatDate, timeAgo, creatorSlug } from '@/lib/format'
import { CreatorActions, type Viewer } from '../_components/CreatorActions'

interface ProfileResponse {
  creator: {
    creator_id: number; name: string; email: string; category: string; bio: string
    followers: number; platforms_count: number; platforms: string; posts: number
    avg_likes: number; avg_views: number; engagement_rate: number
    growth_30d: number; growth_90d: number; is_managed: boolean; in_my_crew: boolean
    total_views: number; total_likes: number
  }
  accounts: { account_id: number; platform: string; username: string; followers: number; last_delta: number | null; last_delta_pct: number | null }[]
  chart: Record<string, any>[]
  platforms: string[]
  topPosts: { content_id: number; platform: string; content_type: string; caption: string; posted_at: string; views: number; likes: number; engagement_score: number; engagement_rate: number; creator_rank: number }[]
  campaigns: { campaign_id: number; campaign_name: string; brand_name: string; campaign_status: string; start_date: string; end_date: string; participation: string }[]
  managers: { manager_id: number; name: string; email: string; assigned_at: string }[]
  insights: { insight_id: number; insight_type: string; insight_text: string; generated_at: string }[]
  viewer: Viewer
}

export default function CreatorProfilePage({ params }: { params: { id: string } }) {
  const { data, error, loading, reload, queries } = useApi<ProfileResponse>(`/api/creators/${params.id}`)
  const c = data?.creator

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/discover" className="btn btn-ghost btn-sm"><ArrowLeft size={14} />Back to discovery</Link>
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }

  if (loading && !data) {
    return (
      <div className="space-y-5">
        <div className="skeleton h-56 rounded-2xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-28 rounded-2xl" />)}</div>
        <div className="skeleton h-80 rounded-2xl" />
      </div>
    )
  }
  if (!data || !c) return null

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/discover" className="btn btn-ghost btn-sm"><ArrowLeft size={14} />Discovery</Link>
        <div className="flex items-center gap-2">
          <a href={`/c/${creatorSlug(c.creator_id, c.name)}`} target="_blank" rel="noreferrer" className="btn btn-yellow btn-sm">Media kit ↗</a>
          <SqlPeek queries={queries} />
        </div>
      </div>

      {/* Hero */}
      <section className="card overflow-hidden animate-fade-up">
        <div className="h-24 sm:h-28 bg-yellow border-b-2 border-ink relative overflow-hidden">
          <div className="absolute inset-0 bg-dots opacity-15" />
          <p className="absolute right-4 bottom-1 font-display font-extrabold text-6xl sm:text-7xl text-ink/10 select-none truncate max-w-[70%]">{c.category}</p>
        </div>
        <div className="px-5 sm:px-7 pb-6 relative">
          <div className="flex flex-col md:flex-row md:items-end gap-4">
            <div className="rounded-full bg-paper p-1 w-fit shadow-brutal border-2 border-ink -mt-12 shrink-0">
              <Avatar name={c.name} id={c.creator_id} size={92} />
            </div>
            <div className="flex-1 min-w-0 md:pb-1 md:pt-4">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="h-display text-3xl sm:text-4xl leading-none">{c.name}</h1>
                <StatusPill status={c.is_managed ? 'Signed' : 'Unsigned'} />
                {c.in_my_crew && <span className="chip bg-yellow">Your crew</span>}
              </div>
              <p className="text-sm font-bold text-ink-muted mt-1.5">{c.category} · {c.email}</p>
            </div>
            <div className="md:pb-1 md:w-64">
              <CreatorActions viewer={data.viewer} creatorId={c.creator_id} name={c.name} inCrew={c.in_my_crew} onDone={reload} block />
            </div>
          </div>
          <p className="text-[15px] font-medium leading-relaxed mt-4 max-w-3xl">{c.bio}</p>
          <div className="flex flex-wrap gap-2 mt-4">
            {data.accounts.map(a => (
              <span key={a.account_id} className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-paper pl-1 pr-3 py-1">
                <PlatformBadge platform={a.platform} iconOnly />
                <span className="text-xs font-bold">@{a.username}</span>
                <span className="text-xs font-extrabold tabular-nums">{formatNum(a.followers)}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger">
        <StatCard label="Followers" value={c.followers} icon={Users} accent="#E9FF52" hint={`${c.platforms_count} platform${c.platforms_count === 1 ? '' : 's'}`} />
        <StatCard label="90-day growth" value={c.growth_90d} format={n => formatPct(n)} icon={TrendingUp} accent="#ABFF57" delta={c.growth_30d} deltaLabel="in last 30 days" />
        <StatCard label="Total views" value={c.total_views} icon={Eye} accent="#9ED8FF" hint={`${formatNum(c.avg_views)} avg / post`} />
        <StatCard label="Engagement rate" value={c.engagement_rate} format={n => `${n.toFixed(1)}%`} icon={Heart} accent="#FF6B8A" hint={`${c.posts} posts · ${formatNum(c.avg_likes)} avg likes`} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Growth chart */}
        <section className="min-w-0 card p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div>
              <p className="eyebrow">Stacked by platform</p>
              <h2 className="h-display text-xl sm:text-2xl">Audience growth</h2>
            </div>
            <ChartLegend series={data.platforms} />
          </div>
          {data.chart.length > 1
            ? <GrowthChart data={data.chart} series={data.platforms} stacked height={280} />
            : <EmptyState title="Not enough history yet" message="Growth shows up here as follower counts are updated over time." />}
        </section>

        {/* Accounts + managers */}
        <div className="space-y-6">
          <section className="card p-5">
            <div className="flex items-center gap-2 mb-3"><Radio size={16} /><h2 className="font-display font-extrabold text-lg">Accounts</h2></div>
            <div className="space-y-2">
              {data.accounts.map(a => (
                <div key={a.account_id} className="flex items-center gap-3 rounded-xl border-2 border-ink/10 bg-cream px-3 py-2.5">
                  <PlatformBadge platform={a.platform} iconOnly />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">@{a.username}</p>
                    <p className="text-[11px] font-semibold text-ink-muted">{formatNum(a.followers)} followers</p>
                  </div>
                  {a.last_delta_pct !== null && (
                    <span className={`chip ${a.last_delta_pct >= 0 ? 'bg-lime' : 'bg-pink text-white'}`} title="Latest month-over-month change">
                      {formatPct(a.last_delta_pct)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="card p-5">
            <div className="flex items-center gap-2 mb-3"><Briefcase size={16} /><h2 className="font-display font-extrabold text-lg">Managed by</h2></div>
            {data.managers.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-pink bg-pink-soft p-3">
                <p className="text-sm font-bold">No manager yet</p>
                <p className="text-xs font-semibold text-ink-muted">Unsigned talent, open to representation.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {data.managers.map(m => (
                  <div key={m.manager_id} className="flex items-center gap-3">
                    <Avatar name={m.name} id={`m${m.manager_id}`} size={34} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold">{m.name}</p>
                      <p className="text-[11px] font-semibold text-ink-muted">since {formatDate(m.assigned_at, { month: 'short', year: 'numeric' })}</p>
                    </div>
                  </div>
                ))}
                {data.managers.length > 1 && <p className="text-[11px] font-bold text-ink-muted pt-1">↳ Co-managed by more than one manager</p>}
              </div>
            )}
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top posts */}
        <section className="min-w-0 card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4"><Trophy size={16} /><h2 className="font-display font-extrabold text-lg">Top posts</h2><span className="eyebrow ml-auto">By engagement</span></div>
          {data.topPosts.length === 0 ? <EmptyState title="No posts yet" /> : (
            <ol className="space-y-2.5">
              {data.topPosts.map(p => (
                <li key={p.content_id} className="flex items-center gap-3 rounded-xl border-2 border-ink/10 hover:border-ink bg-paper px-3 py-2.5 transition-colors">
                  <span className={`w-8 h-8 shrink-0 rounded-lg border-2 border-ink flex items-center justify-center font-display font-extrabold text-sm ${p.creator_rank === 1 ? 'bg-yellow' : 'bg-cream'}`}>
                    {p.creator_rank}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{p.caption}</p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <PlatformBadge platform={p.platform} />
                      <span className="text-[11px] font-semibold text-ink-muted">{p.content_type} · {timeAgo(p.posted_at)}</span>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-display font-extrabold leading-none">{formatNum(p.views)}</p>
                    <p className="text-[10px] font-bold text-ink-muted">views</p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        {/* Campaigns */}
        <section className="min-w-0 card p-5 sm:p-6">
          <div className="flex items-center gap-2 mb-4"><Megaphone size={16} /><h2 className="font-display font-extrabold text-lg">{data.viewer.privileged ? 'Campaign history' : data.viewer.canInvite ? 'Your campaigns with them' : 'Campaign history'}</h2><span className="eyebrow ml-auto">Brand deals</span></div>
          {data.campaigns.length === 0 ? (
            data.viewer.privileged
              ? <EmptyState title="No brand deals yet" />
              : data.viewer.canInvite
                ? <EmptyState title="You haven't worked together yet" message="Invite them to one of your campaigns. Deals with other brands stay private." />
                : <EmptyState title="Deals are private" message="Only the creator, their manager and the brands they work with can see their deals." />
          ) : (
            <div className="space-y-2.5">
              {data.campaigns.map(cp => (
                <div key={cp.campaign_id} className="rounded-xl border-2 border-ink/10 bg-paper px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-tight">{cp.campaign_name}</p>
                      <p className="text-[11px] font-semibold text-ink-muted mt-0.5">
                        {cp.brand_name} · {formatDate(cp.start_date, { day: 'numeric', month: 'short' })} → {formatDate(cp.end_date, { day: 'numeric', month: 'short' })}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1 shrink-0">
                      <StatusPill status={cp.participation} />
                      <span className="text-[10px] font-bold text-ink-muted uppercase">{cp.campaign_status}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {data.insights.length > 0 && (
        <section>
          <div className="flex items-center gap-2 mb-3"><Sparkles size={16} /><h2 className="font-display font-extrabold text-lg">Latest AI insights</h2></div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 stagger">
            {data.insights.map(i => <InsightCard key={i.insight_id} type={i.insight_type} text={i.insight_text} date={i.generated_at} compact />)}
          </div>
        </section>
      )}

    </div>
  )
}
