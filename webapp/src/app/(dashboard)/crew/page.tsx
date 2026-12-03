'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Users, Radio, TrendingUp, Heart, Search, UserMinus, ArrowUpRight, Megaphone, Loader2, Bell, Bot } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import ExportButton from '@/components/ExportButton'
import StatCard from '@/components/StatCard'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState, EmptyState } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatNum, formatPct, formatDate } from '@/lib/format'

interface CrewMember {
  creator_id: number
  name: string
  category: string
  bio: string
  followers: number
  platforms: string | null
  posts: number
  avg_views: number
  engagement_rate: number
  growth_30d: number
  growth_90d: number
  assigned_at: string
  co_managers: string | null
  active_campaigns: number
}

interface CrewResponse {
  crew: CrewMember[]
  totals: { crew_size: number; combined_reach: number; avg_growth_30d: number; avg_engagement: number }
  alerts: { creator_id: number; name: string; level: 'risk' | 'watch' | 'action' | 'good'; title: string; detail: string }[]
}

const ALERT_STYLE = {
  risk: { chip: 'bg-pink text-white', label: 'Act now' },
  action: { chip: 'bg-yellow', label: 'Waiting on you' },
  watch: { chip: 'bg-sky', label: 'Watch' },
  good: { chip: 'bg-lime', label: 'Opportunity' },
}

export default function CrewPage() {
  const { data, error, loading, reload, queries } = useApi<CrewResponse>('/api/crew')
  const [releasing, setReleasing] = useState<number | null>(null)

  async function release(m: CrewMember) {
    if (!confirm(`Release ${m.name} from your crew?`)) return
    setReleasing(m.creator_id)
    try {
      await send(`/api/crew?creatorId=${m.creator_id}`, 'DELETE')
      toast(`${m.name} released`, { kind: 'sql', detail: `DELETE FROM manager_creators WHERE creator_id = ${m.creator_id}` })
      reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setReleasing(null)
    }
  }

  const crew = data?.crew || []
  const t = data?.totals
  const star = crew[0]

  return (
    <div>
      <PageHeader
        eyebrow="Manager HQ · manager_creators (M:N)"
        title="Your"
        highlight="crew"
        subtitle="Every creator you handle, ranked by 90-day growth. Shared creators show their co-managers — the many-to-many relationship in action."
        actions={<>
          <ExportButton dataset="creators" params={{ crew: 1 }} />
          <SqlPeek queries={queries} />
          <Link href="/discover" className="btn btn-primary btn-sm"><Search size={14} />Scout talent</Link>
        </>}
      />

      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 stagger">
        <StatCard label="Crew size" value={t?.crew_size} format={n => String(Math.round(n))} icon={Users} accent="#E9FF52" loading={loading && !data} hint="creators handled" />
        <StatCard label="Combined reach" value={t?.combined_reach} icon={Radio} accent="#FF6B8A" loading={loading && !data} hint="followers across all accounts" />
        <StatCard label="Avg 30-day growth" value={t?.avg_growth_30d} format={n => formatPct(n)} icon={TrendingUp} accent="#ABFF57" loading={loading && !data} hint="fn_creator_growth_pct()" />
        <StatCard label="Avg engagement" value={t?.avg_engagement} format={n => `${n.toFixed(1)}%`} icon={Heart} accent="#C9B6FF" loading={loading && !data} hint="per post, latest snapshot" />
      </div>

      {data && (
        <section className="card p-5 sm:p-6 mb-8 animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <div>
              <p className="eyebrow">recency · engagement trend · growth · open invites</p>
              <h2 className="h-display text-xl sm:text-2xl flex items-center gap-2"><Bell size={18} />Roster alerts</h2>
            </div>
            <Link href="/strategist?scope=crew" className="btn btn-sm btn-primary"><Bot size={13} />Ask the Strategist</Link>
          </div>
          {data.alerts.length === 0 ? (
            <p className="text-sm font-semibold text-ink-muted">All quiet: everyone posted recently, engagement is steady and no invites are waiting.</p>
          ) : (
            <ul className="divide-y divide-line">
              {data.alerts.map((a, i) => (
                <li key={i} className="py-2.5 flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3">
                  <span className={`chip ${ALERT_STYLE[a.level].chip} w-fit`}>{ALERT_STYLE[a.level].label}</span>
                  <Link href={`/discover/${a.creator_id}`} className="font-bold hover:underline shrink-0">{a.name}</Link>
                  <span className="font-bold">{a.title}</span>
                  <span className="text-sm font-medium text-ink-muted">{a.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {star && (
        <div className="card bg-forest text-white p-5 sm:p-6 mb-8 flex flex-col md:flex-row md:items-center gap-5 relative overflow-hidden animate-fade-up">
          <div className="absolute inset-0 bg-dots opacity-[0.07]" />
          <span className="sticker bg-yellow text-ink self-start relative -rotate-2">⭐ Fastest in your crew</span>
          <div className="flex items-center gap-4 relative flex-1 min-w-0">
            <Avatar name={star.name} id={star.creator_id} size={56} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-2xl truncate">{star.name}</p>
              <p className="text-sm text-white/70 font-semibold">{star.category}</p>
            </div>
          </div>
          <div className="relative flex gap-6">
            <div>
              <p className="font-display font-extrabold text-4xl text-lime leading-none">{formatPct(star.growth_90d)}</p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/60 mt-1">90-day growth</p>
            </div>
            <div>
              <p className="font-display font-extrabold text-4xl leading-none">{formatNum(star.followers)}</p>
              <p className="text-[11px] font-bold uppercase tracking-wider text-white/60 mt-1">followers</p>
            </div>
          </div>
        </div>
      )}

      {loading && !data && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[0, 1, 2].map(i => <div key={i} className="skeleton h-72 rounded-2xl" />)}
        </div>
      )}

      {data && crew.length === 0 && (
        <EmptyState
          title="No creators in your crew yet"
          message="Head to Talent Discovery and sign someone — it inserts a row into manager_creators."
          action={<Link href="/discover" className="btn btn-yellow btn-sm"><Search size={14} />Find creators</Link>}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 stagger">
        {crew.map((m, idx) => (
          <article key={m.creator_id} className="card card-hover p-5 flex flex-col">
            <div className="flex items-start gap-3">
              <Avatar name={m.name} id={m.creator_id} size={48} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Link href={`/discover/${m.creator_id}`} className="font-display font-extrabold text-lg leading-tight hover:underline truncate">{m.name}</Link>
                  <span className="text-[10px] font-extrabold text-ink-muted">#{idx + 1}</span>
                </div>
                <p className="text-xs font-semibold text-ink-muted truncate">{m.category}</p>
              </div>
              {m.co_managers && (
                <span className="sticker bg-lavender rotate-3 text-[10px] !px-2" title={`Also managed by ${m.co_managers}`}>Co-managed</span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3 mt-5">
              <div className="rounded-xl border-2 border-ink bg-cream p-3">
                <p className="eyebrow !text-[10px]">Followers</p>
                <p className="font-display font-extrabold text-2xl leading-none mt-1">{formatNum(m.followers)}</p>
              </div>
              <div className="rounded-xl border-2 border-ink bg-lime p-3">
                <p className="eyebrow !text-[10px] !text-ink">90-day</p>
                <p className="font-display font-extrabold text-2xl leading-none mt-1">{formatPct(m.growth_90d)}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-4">
              <span className={`chip ${m.growth_30d >= 0 ? 'bg-yellow' : 'bg-pink text-white'}`}>30d {formatPct(m.growth_30d)}</span>
              <span className="chip bg-paper">♥ {m.engagement_rate.toFixed(1)}% eng.</span>
              <span className="chip bg-paper">{m.posts} posts</span>
              {m.active_campaigns > 0 && <span className="chip bg-teal text-white"><Megaphone size={10} />{m.active_campaigns} live deal{m.active_campaigns > 1 ? 's' : ''}</span>}
            </div>

            <div className="flex flex-wrap gap-1.5 mt-3">
              {(m.platforms || '').split(', ').filter(Boolean).map(p => <PlatformBadge key={p} platform={p} />)}
            </div>

            {m.co_managers && <p className="text-[11px] font-semibold text-ink-muted mt-3">Shared with <b className="text-ink">{m.co_managers}</b></p>}

            <div className="mt-auto pt-5 flex items-center justify-between gap-2 border-t-2 border-dashed border-line mt-5">
              <span className="text-[11px] font-semibold text-ink-muted">Signed {formatDate(m.assigned_at, { day: 'numeric', month: 'short', year: 'numeric' })}</span>
              <div className="flex gap-1.5">
                <button onClick={() => release(m)} disabled={releasing === m.creator_id} className="btn btn-sm btn-ghost !px-2.5" title="Release from crew">
                  {releasing === m.creator_id ? <Loader2 size={13} className="animate-spin" /> : <UserMinus size={13} />}
                </button>
                <Link href={`/discover/${m.creator_id}`} className="btn btn-sm btn-primary">Profile <ArrowUpRight size={13} /></Link>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
