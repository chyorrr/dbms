'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Search, Flame, SlidersHorizontal, X, ArrowUpRight } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import ExportButton from '@/components/ExportButton'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import StatusPill from '@/components/StatusPill'
import { ErrorState, EmptyState } from '@/components/States'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct } from '@/lib/format'
import Sparkline from './_components/Sparkline'
import { CreatorActions, type Viewer } from './_components/CreatorActions'

interface Creator {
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
  is_managed: boolean
  in_my_crew: boolean
  series: { label: string; followers: number }[]
}

interface DiscoverResponse {
  creators: Creator[]
  categories: string[]
  platforms: string[]
  viewer: Viewer
}

const SORTS = [
  { key: 'growth', label: '90-day growth' },
  { key: 'growth30', label: '30-day growth' },
  { key: 'followers', label: 'Followers' },
  { key: 'engagement', label: 'Engagement rate' },
  { key: 'views', label: 'Avg views' },
]

export default function DiscoverPage() {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [category, setCategory] = useState('')
  const [platform, setPlatform] = useState('')
  const [unsigned, setUnsigned] = useState(false)
  const [sort, setSort] = useState('growth')

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search.trim()), 250)
    return () => clearTimeout(t)
  }, [search])

  const url = useMemo(() => {
    const p = new URLSearchParams({ sort })
    if (debounced) p.set('search', debounced)
    if (category) p.set('category', category)
    if (platform) p.set('platform', platform)
    if (unsigned) p.set('unsigned', '1')
    return `/api/creators?${p}`
  }, [debounced, category, platform, unsigned, sort])

  const { data, error, loading, reload, queries } = useApi<DiscoverResponse>(url)
  const creators = data?.creators || []
  const breakout = creators.length > 1 ? [...creators].sort((a, b) => b.growth_90d - a.growth_90d)[0] : null
  const filtersOn = !!(debounced || category || platform || unsigned)
  const role = data?.viewer.role

  return (
    <div>
      <PageHeader
        eyebrow={`Talent discovery · view_creator_discovery${role ? ` · ${role === 'Brand / Marketing Professional' ? 'Brand' : role}` : ''}`}
        title="Find the next"
        highlight="breakout"
        subtitle="Every creator ranked by real follower growth, computed live by the fn_creator_growth_pct() stored function over the account_growth_history weak entity."
        actions={<>
          <ExportButton dataset="creators" params={{ search: debounced, category, platform, unsigned: unsigned ? '1' : undefined }} />
          <SqlPeek queries={queries} />
        </>}
      />

      {breakout && breakout.growth_90d > 0 && (
        <Link
          href={`/discover/${breakout.creator_id}`}
          className="group block card card-hover bg-pink text-white p-5 sm:p-7 mb-8 relative overflow-hidden animate-fade-up"
        >
          <div className="absolute inset-0 bg-dots opacity-10" />
          <div className="absolute -right-6 -bottom-10 font-display font-extrabold text-[9rem] leading-none text-white/10 select-none">
            {formatPct(breakout.growth_90d, true, 0)}
          </div>
          <div className="relative flex flex-col md:flex-row md:items-center gap-5">
            <div className="flex-1 min-w-0">
              <span className="sticker bg-yellow text-ink -rotate-2 animate-wiggle"><Flame size={13} strokeWidth={3} />Breakout alert</span>
              <div className="flex items-center gap-4 mt-4">
                <Avatar name={breakout.name} id={breakout.creator_id} size={60} />
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-3xl sm:text-4xl leading-none truncate">{breakout.name}</p>
                  <p className="text-sm font-semibold text-white/85 mt-1">
                    {breakout.category} · {breakout.is_managed ? 'signed' : 'unsigned — no manager yet'}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex items-end gap-6">
              <div>
                <p className="font-display font-extrabold text-5xl sm:text-6xl leading-none text-yellow">{formatPct(breakout.growth_90d, true, 0)}</p>
                <p className="text-[11px] font-bold uppercase tracking-wider text-white/80 mt-1">followers in 90 days</p>
              </div>
              <div className="hidden sm:block bg-paper rounded-xl border-2 border-ink p-2">
                <Sparkline values={breakout.series.map(s => s.followers)} width={150} height={56} color="#FF6B8A" />
              </div>
              <ArrowUpRight className="hidden md:block group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" size={30} />
            </div>
          </div>
        </Link>
      )}

      {/* Filter bar */}
      <div className="card p-4 mb-6 flex flex-col gap-3">
        <div className="flex flex-col md:flex-row gap-3">
          <label className="relative flex-1">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
            <input className="input pl-10" placeholder="Search by name or category…" value={search} onChange={e => setSearch(e.target.value)} />
          </label>
          <select className="input md:w-56" value={category} onChange={e => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            {data?.categories.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
          <select className="input md:w-48" value={sort} onChange={e => setSort(e.target.value)} aria-label="Sort by">
            {SORTS.map(s => <option key={s.key} value={s.key}>Sort: {s.label}</option>)}
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SlidersHorizontal size={14} className="text-ink-muted" />
          {['', 'Instagram', 'YouTube', 'TikTok'].map(p => (
            <button
              key={p || 'all'}
              onClick={() => setPlatform(p)}
              className={`chip transition-colors ${platform === p ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}
            >
              {p || 'All platforms'}
            </button>
          ))}
          <span className="w-px h-5 bg-line mx-1" />
          <button onClick={() => setUnsigned(u => !u)} className={`chip transition-colors ${unsigned ? 'bg-pink text-white' : 'bg-paper hover:bg-pink-soft'}`}>
            Unsigned only
          </button>
          {filtersOn && (
            <button
              onClick={() => { setSearch(''); setCategory(''); setPlatform(''); setUnsigned(false) }}
              className="chip bg-paper hover:bg-cream-dark ml-auto"
            >
              <X size={11} /> Clear
            </button>
          )}
          <span className="text-xs font-bold text-ink-muted ml-auto">{loading ? 'Querying…' : `${creators.length} creator${creators.length === 1 ? '' : 's'}`}</span>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={reload} />}

      {loading && !data && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-80 rounded-2xl" />)}
        </div>
      )}

      {data && creators.length === 0 && (
        <EmptyState title="No creators match" message="Loosen the filters — the WHERE clause is filtering everyone out." />
      )}

      <div className={`grid sm:grid-cols-2 xl:grid-cols-3 gap-5 stagger transition-opacity ${loading && data ? 'opacity-60' : ''}`}>
        {creators.map((c, i) => {
          const up = c.growth_90d >= 0
          return (
            <article key={c.creator_id} className="card card-hover p-5 flex flex-col group relative">
              <Link href={`/discover/${c.creator_id}`} className="absolute inset-0 rounded-2xl" aria-label={`Open ${c.name}`} />
              <div className="flex items-start gap-3">
                <div className="relative pointer-events-none">
                  <Avatar name={c.name} id={c.creator_id} size={50} />
                  <span className="absolute -top-2 -left-2 w-6 h-6 rounded-full bg-ink text-yellow text-[10px] font-extrabold flex items-center justify-center border-2 border-paper">
                    {i + 1}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-extrabold text-lg leading-tight truncate group-hover:underline">{c.name}</p>
                  <p className="text-xs font-semibold text-ink-muted truncate">{c.category}</p>
                  <div className="flex flex-wrap gap-1 mt-1.5">
                    <StatusPill status={c.is_managed ? 'Signed' : 'Unsigned'} />
                    {c.in_my_crew && <span className="chip bg-yellow">Your crew</span>}
                  </div>
                </div>
              </div>

              <div className="flex items-end justify-between gap-3 mt-5">
                <div>
                  <p className={`font-display font-extrabold text-4xl leading-none ${up ? 'text-ink' : 'text-coral'}`}>{formatPct(c.growth_90d, true, c.growth_90d >= 100 ? 0 : 1)}</p>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted mt-1">90-day growth</p>
                </div>
                <Sparkline values={c.series.map(s => s.followers)} color={up ? '#2EB8A0' : '#E85546'} />
              </div>

              <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                {[
                  ['Followers', formatNum(c.followers)],
                  ['Avg views', formatNum(c.avg_views)],
                  ['Engage', `${c.engagement_rate.toFixed(1)}%`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-cream border-2 border-ink/10 py-2">
                    <p className="font-display font-extrabold text-base leading-none">{v}</p>
                    <p className="text-[10px] font-bold text-ink-muted mt-1">{k}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-1.5 mt-4">
                {(c.platforms || '').split(', ').filter(Boolean).map(p => <PlatformBadge key={p} platform={p} />)}
              </div>

              {(data?.viewer.canSign || data?.viewer.canInvite) && (
                <div className="mt-auto pt-4 relative z-10">
                  <CreatorActions viewer={data?.viewer} creatorId={c.creator_id} name={c.name} inCrew={c.in_my_crew} onDone={reload} block />
                </div>
              )}
            </article>
          )
        })}
      </div>
    </div>
  )
}
