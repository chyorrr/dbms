'use client'

import Link from 'next/link'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import {
  ScanSearch, Loader2, RefreshCw, BadgeCheck, Bookmark, BookmarkCheck, Bot, ExternalLink, AlertTriangle,
  ShieldAlert, ThumbsUp, Heart, MessageCircle, CalendarClock, Gauge, IndianRupee, Lightbulb, Hash, TrendingUp, TrendingDown, Info, Clock3, Eye,
} from 'lucide-react'
import PlatformBadge, { PLATFORM } from '@/components/PlatformBadge'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import Avatar from '@/components/Avatar'
import { ErrorState, EmptyState } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatNum, formatMoney, timeAgo } from '@/lib/format'
import type { QueryLog } from '@/lib/db'
import type { Audit } from '@/lib/audit'

type FullAudit = Audit & { watching: boolean; note: string | null; creator_id: number | null }

type Platform = 'Instagram' | 'YouTube'
type Live = Record<Platform, boolean>

interface Recent {
  profile_id: number; platform: Platform; username: string; full_name: string | null; category: string | null; is_verified: boolean
  followers: number; median_er: number | null; posts_per_week: number | null; sponsored_pct: number | null
  median_views: number | null; view_rate: number | null
  last_scraped_at: string; last_post_at: string | null; watching: boolean
}

const LOADING_STEPS: Record<Platform, string[]> = {
  Instagram: ['Reaching Instagram…', 'Reading the profile…', 'Pulling the latest posts…', 'Scoring engagement vs the tier norm…', 'Checking audience quality…', 'Almost there…'],
  YouTube: ['Reaching YouTube…', 'Reading the channel…', 'Pulling the latest videos and Shorts…', 'Measuring views vs subscribers…', 'Scoring engagement per view…', 'Pricing integrations…', 'Almost there…'],
}

// Light platform signatures on top of the socAil palette: a brand stripe, a tint, an avatar ring, bar colour.
const THEME: Record<Platform, { band: string; tint: string; bar: string; tab: string }> = {
  Instagram: {
    band: 'linear-gradient(90deg, #FEDA75, #FA7E1E, #D62976, #962FBF, #4F5BD5)',
    tint: 'linear-gradient(135deg, #FFF4E8 0%, #FFEFF5 55%, #F4EEFF 100%)',
    bar: 'linear-gradient(90deg, #FA7E1E, #D62976, #962FBF)',
    tab: 'linear-gradient(90deg, #FA7E1E, #D62976 55%, #962FBF)',
  },
  YouTube: {
    band: '#FF0033',
    tint: 'linear-gradient(135deg, #FFF3F1 0%, #FFFDF8 70%)',
    bar: '#FF0033',
    tab: '#FF0033',
  },
}

const toPlatform = (p: string | null): Platform => (/^(yt|youtube)$/i.test(p || '') ? 'YouTube' : 'Instagram')
const pq = (p: Platform) => (p === 'YouTube' ? '&p=youtube' : '')
const profileUrl = (p: Platform, u: string) => (p === 'YouTube' ? `https://www.youtube.com/@${u}` : `https://www.instagram.com/${u}/`)
const postUrl = (p: Platform, type: string, code: string) =>
  p === 'YouTube' ? (type === 'Short' ? `https://www.youtube.com/shorts/${code}` : `https://www.youtube.com/watch?v=${code}`) : `https://www.instagram.com/p/${code}/`

export default function AnalyzePage() {
  return <Suspense fallback={<div className="skeleton h-40 rounded-2xl" />}><Analyze /></Suspense>
}

function Analyze() {
  const params = useSearchParams()
  const router = useRouter()
  const list = useApi<{ recent: Recent[]; myHandles: { platform: Platform; username: string }[]; live: Live }>('/api/audit')
  const [handle, setHandle] = useState(params.get('u') || '')
  const [platform, setPlatform] = useState<Platform>(toPlatform(params.get('p')))
  const [runningOn, setRunningOn] = useState<Platform>(platform)
  const [audit, setAudit] = useState<FullAudit | null>(null)
  const [queries, setQueries] = useState<QueryLog>([])
  const [busy, setBusy] = useState(false)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [cached, setCached] = useState(false)
  const requestId = useRef(0)
  const deepLinked = useRef(false)

  useEffect(() => {
    if (!busy) return
    setStep(0)
    const steps = LOADING_STEPS[runningOn]
    const t = setInterval(() => setStep(s => Math.min(steps.length - 1, s + 1)), runningOn === 'YouTube' ? 7000 : 3500)
    return () => clearInterval(t)
  }, [busy, runningOn])

  async function run(u: string, refresh = false, plat: Platform = platform) {
    const clean = u.trim()
    if (!clean) return
    // A pasted link decides the platform
    if (/youtube\.com|youtu\.be/i.test(clean)) plat = 'YouTube'
    else if (/instagram\.com/i.test(clean)) plat = 'Instagram'
    const ticket = ++requestId.current
    setPlatform(plat)
    setRunningOn(plat)
    setBusy(true)
    setError(null)
    try {
      const res = await send<{ audit: FullAudit; cached: boolean; _queries: QueryLog }>('/api/audit', 'POST', { username: clean, platform: plat, refresh })
      if (ticket !== requestId.current) return
      setAudit(res.audit)
      setCached(res.cached)
      setQueries(res._queries || [])
      setHandle(res.audit.profile.username)
      router.replace(`/analyze?u=${encodeURIComponent(res.audit.profile.username)}${pq(plat)}`, { scroll: false })
      list.reload()
    } catch (e: any) {
      if (ticket === requestId.current) setError(e.message)
    } finally {
      if (ticket === requestId.current) setBusy(false)
    }
  }

  // Deep link: /analyze?u=handle opens the stored audit (or runs one) — exactly once
  useEffect(() => {
    const u = params.get('u')
    if (u && !deepLinked.current) { deepLinked.current = true; run(u, false, toPlatform(params.get('p'))) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function toggleWatch() {
    if (!audit) return
    try {
      if (audit.watching) {
        await send(`/api/watchlist?profileId=${audit.profile.profile_id}`, 'DELETE')
        toast(`Removed @${audit.profile.username} from your watchlist`)
      } else {
        await send('/api/watchlist', 'POST', { profileId: audit.profile.profile_id })
        toast(`@${audit.profile.username} added to your watchlist`, { kind: 'sql', detail: 'INSERT INTO watchlist … ON CONFLICT DO UPDATE' })
      }
      setAudit({ ...audit, watching: !audit.watching })
      list.reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Instagram & YouTube intelligence · live public data"
        title="Analyze any"
        highlight="account"
        subtitle="Paste a handle. socAil pulls the real profile or channel and its latest posts, then scores engagement against the tier norm, flags fake-audience patterns, finds what content works and estimates a fair rate."
        actions={<SqlPeek queries={queries.length ? queries : list.queries} />}
      />

      <form
        onSubmit={e => { e.preventDefault(); run(handle) }}
        className="card p-3 sm:p-4 flex flex-col sm:flex-row gap-2.5 animate-fade-up"
      >
        <div className="flex rounded-xl border-2 border-ink overflow-hidden shrink-0" role="tablist" aria-label="Platform">
          {(['Instagram', 'YouTube'] as Platform[]).map(p => {
            const Icon = PLATFORM[p].icon
            return (
              <button key={p} type="button" role="tab" aria-selected={platform === p} onClick={() => setPlatform(p)}
                className={`flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-bold transition-colors ${platform === p ? 'text-white' : 'bg-paper text-ink-muted hover:text-ink'}`}
                style={platform === p ? { background: THEME[p].tab } : undefined}>
                <Icon size={15} strokeWidth={2.5} />{p}
              </button>
            )
          })}
        </div>
        <label className="relative flex-1">
          <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-display font-extrabold text-ink-muted">@</span>
          <input
            className="input pl-8 !py-3 !text-base"
            placeholder={platform === 'YouTube' ? 'channel handle or youtube.com/@link' : 'username or instagram.com/link'}
            value={handle}
            onChange={e => setHandle(e.target.value)}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
        <button className="btn btn-primary !py-3 !px-6" disabled={busy || !handle.trim()}>
          {busy ? <Loader2 size={16} className="animate-spin" /> : <ScanSearch size={16} />}
          {busy ? 'Analyzing…' : 'Analyze'}
        </button>
      </form>

      {list.data && !list.data.live?.[platform] && (
        <div className="card-flat bg-pink-soft p-4 text-sm font-semibold flex gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />
          Live {platform} lookups are off on this server ({platform === 'YouTube' ? 'set YOUTUBE_API_KEY or APIFY_API_TOKEN' : 'APIFY_API_TOKEN not set'}). Accounts already audited still open from the database.
        </div>
      )}

      {busy && (
        <div className="card p-6 flex items-center gap-4 animate-fade-up">
          <span className="w-12 h-12 rounded-xl border-2 border-ink flex items-center justify-center shrink-0 animate-wiggle text-white" style={{ background: THEME[runningOn].tab }}><ScanSearch size={22} /></span>
          <div>
            <p className="font-display font-extrabold text-lg">{LOADING_STEPS[runningOn][Math.min(step, LOADING_STEPS[runningOn].length - 1)]}</p>
            <p className="text-xs font-semibold text-ink-muted">
              A fresh lookup takes {runningOn === 'YouTube' ? 'up to a minute' : '10–40 seconds'}. Repeat lookups within 12 hours come straight from the database.
            </p>
          </div>
        </div>
      )}

      {error && !busy && <ErrorState message={error} onRetry={() => run(handle)} />}

      {audit && !busy && <AuditView a={audit} cached={cached} onRefresh={() => run(audit.profile.username, true, audit.profile.platform as Platform)} onWatch={toggleWatch} live={!!list.data?.live?.[audit.profile.platform as Platform]} />}

      {!audit && !busy && (
        <Suggestions data={list.data} loading={list.loading} onPick={(u, p) => { setHandle(u); run(u, false, p) }} />
      )}
    </div>
  )
}

function Suggestions({ data, loading, onPick }: { data: { recent: Recent[]; myHandles: { platform: Platform; username: string }[] } | null; loading: boolean; onPick: (u: string, p: Platform) => void }) {
  if (loading && !data) return <div className="skeleton h-40 rounded-2xl" />
  return (
    <div className="space-y-5">
      {!!data?.myHandles?.length && (
        <section className="card bg-yellow p-5">
          <p className="eyebrow !text-ink">Start with yourself</p>
          <p className="font-display font-extrabold text-xl mt-1">Audit your own accounts the way a brand would.</p>
          <div className="flex flex-wrap gap-2 mt-3">
            {data.myHandles.map(h => {
              const Icon = PLATFORM[h.platform].icon
              return <button key={h.platform + h.username} className="btn btn-sm btn-primary" onClick={() => onPick(h.username, h.platform)}><Icon size={13} />@{h.username}</button>
            })}
          </div>
        </section>
      )}
      <section className="card p-5 sm:p-6">
        <p className="eyebrow">tracked_profiles · view_tracked_profile_summary</p>
        <h2 className="h-display text-xl sm:text-2xl mb-4">Recently analyzed</h2>
        {!data?.recent.length ? (
          <EmptyState title="Nothing analyzed yet" message="Try a creator you are considering, a competitor, or your own account." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 stagger">
            {data.recent.map(r => (
              <button key={r.profile_id} onClick={() => onPick(r.username, r.platform)} className="text-left rounded-xl border-2 border-ink bg-paper p-4 card-hover shadow-brutal-sm">
                <div className="flex items-center gap-2.5">
                  <Avatar name={r.full_name || r.username} id={r.username} size={36} />
                  <div className="min-w-0">
                    <p className="font-bold truncate flex items-center gap-1">@{r.username}{r.is_verified && <BadgeCheck size={14} className="text-teal shrink-0" />}</p>
                    <p className="text-[11px] font-semibold text-ink-muted truncate">{r.full_name || r.category || '—'}</p>
                  </div>
                  <span className="ml-auto flex items-center gap-1.5 shrink-0">
                    {r.watching && <BookmarkCheck size={16} />}
                    <PlatformBadge platform={r.platform} iconOnly />
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <span className="chip bg-cream">{formatNum(r.followers)} {r.platform === 'YouTube' ? 'subs' : 'followers'}</span>
                  {r.platform === 'YouTube' && r.median_views != null && <span className="chip bg-sky">{formatNum(r.median_views)} views/video</span>}
                  {r.median_er != null && <span className="chip bg-lime">{r.median_er}% ER</span>}
                  <span className="chip bg-paper">{timeAgo(r.last_scraped_at)}</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

const GRADE_BG: Record<string, string> = { A: '#ABFF57', B: '#E9FF52', C: '#9ED8FF', D: '#FFB86B', E: '#FF6B8A' }
const FLAG_STYLE = {
  risk: { bg: 'bg-pink text-white', icon: ShieldAlert, label: 'Risk' },
  watch: { bg: 'bg-yellow', icon: AlertTriangle, label: 'Watch' },
  good: { bg: 'bg-lime', icon: ThumbsUp, label: 'Strength' },
}

function AuditView({ a, cached, onRefresh, onWatch, live }: { a: FullAudit; cached: boolean; onRefresh: () => void; onWatch: () => void; live: boolean }) {
  const p = a.profile
  const m = a.metrics
  const plat = (p.platform as Platform) || 'Instagram'
  const yt = plat === 'YouTube'
  const unit = yt ? 'video' : 'post'
  const risks = a.flags.filter(f => f.level === 'risk').length
  const verdict = a.score >= 70 && !risks ? { t: 'Strong partner', c: 'bg-lime' }
    : a.score >= 50 && risks === 0 ? { t: 'Worth a conversation', c: 'bg-yellow' }
      : risks ? { t: 'Proceed with caution', c: 'bg-pink text-white' } : { t: 'Below the bar', c: 'bg-pink-soft' }

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Hero */}
      <section className="card p-5 sm:p-7 pt-7 sm:pt-9 relative overflow-hidden" style={{ background: THEME[plat].tint }}>
        <div className="absolute inset-x-0 top-0 h-2 border-b-2 border-ink" style={{ background: THEME[plat].band }} />
        <div className="absolute inset-0 bg-grid opacity-40 pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row gap-6">
          <div className="flex-1 min-w-0">
            <div className="flex items-start gap-4">
              <span className="rounded-full p-[3px] shrink-0" style={{ background: THEME[plat].band }}>
                <span className="block rounded-full bg-paper p-[2px]"><Avatar name={p.full_name || p.username} id={p.username} size={64} /></span>
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="h-display text-2xl sm:text-3xl break-all">@{p.username}</h2>
                  <PlatformBadge platform={plat} />
                  {p.is_verified && <span className="chip bg-sky"><BadgeCheck size={12} />Verified</span>}
                  <span className="chip bg-yellow">{p.tier}</span>
                  {p.is_business && <span className="chip bg-paper">Business</span>}
                </div>
                <p className="font-bold mt-0.5">{p.full_name}{p.category ? <span className="text-ink-muted font-semibold"> · {p.category}</span> : null}</p>
                {p.biography && <p className="text-sm text-ink-muted font-medium mt-2 whitespace-pre-line line-clamp-4 max-w-2xl">{p.biography}</p>}
              </div>
            </div>
            <div className="flex flex-wrap gap-2 mt-5">
              <span className="chip bg-paper !text-xs !py-1"><b>{formatNum(p.followers)}</b>&nbsp;{yt ? 'subscribers' : 'followers'}</span>
              {!yt && <span className="chip bg-paper !text-xs !py-1"><b>{formatNum(p.following)}</b>&nbsp;following</span>}
              <span className="chip bg-paper !text-xs !py-1"><b>{formatNum(p.posts_count)}</b>&nbsp;{unit}s</span>
              <span className="chip bg-cream !text-xs !py-1"><Clock3 size={11} />data {timeAgo(p.last_scraped_at)}{cached ? ' · cached' : ''}</span>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              <button onClick={onWatch} className={`btn btn-sm ${a.watching ? 'btn-yellow' : 'btn-ghost'}`}>
                {a.watching ? <BookmarkCheck size={14} /> : <Bookmark size={14} />}{a.watching ? 'On watchlist' : 'Add to watchlist'}
              </button>
              <Link href={`/strategist?scope=profile&u=${p.username}${pq(plat)}`} className="btn btn-sm btn-primary"><Bot size={14} />Ask the Strategist</Link>
              {live && <button onClick={onRefresh} className="btn btn-sm btn-ghost"><RefreshCw size={14} />Refresh data</button>}
              <a href={profileUrl(plat, p.username)} target="_blank" rel="noreferrer" className="btn btn-sm btn-ghost"><ExternalLink size={14} />{plat}</a>
              {a.creator_id && <Link href={`/discover/${a.creator_id}`} className="btn btn-sm btn-teal">On socAil — full profile</Link>}
            </div>
          </div>

          <div className="lg:w-64 shrink-0 flex lg:flex-col gap-3">
            <div className="flex-1 rounded-2xl border-2 border-ink shadow-brutal p-4 text-center" style={{ background: GRADE_BG[a.grade] }}>
              <p className="eyebrow !text-ink">socAil score</p>
              <p className="font-display font-extrabold text-6xl leading-none mt-1">{a.score}</p>
              <p className="font-display font-extrabold text-lg">Grade {a.grade}</p>
            </div>
            <div className={`flex-1 rounded-2xl border-2 border-ink p-3 text-center ${verdict.c}`}>
              <p className="text-[10px] font-extrabold uppercase tracking-wider">Verdict</p>
              <p className="font-display font-extrabold text-base leading-tight mt-0.5">{verdict.t}</p>
            </div>
          </div>
        </div>
      </section>

      {p.is_private || a.sample.posts_analysed === 0 ? (
        <EmptyState title={p.is_private ? 'This account is private' : `No recent ${unit}s to analyse`} message={`Only public ${yt ? 'channels' : 'accounts'} with recent ${unit}s can be audited.`} />
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 stagger">
            <StatCard label={yt ? 'Median ER / view' : 'Median ER'} value={m.median_er} format={n => `${n.toFixed(2)}%`} icon={Gauge} accent={m.vs_benchmark >= 1 ? '#ABFF57' : '#FF6B8A'} hint={`${p.tier} norm ${p.benchmark_er}%`} />
            {yt
              ? <StatCard label="Median views" value={m.median_views || 0} icon={Eye} accent="#9ED8FF" hint={m.view_rate != null ? `${m.view_rate}% of subscribers${m.median_short_views ? ` · Shorts ${formatNum(m.median_short_views)}` : ''}` : 'per video'} />
              : <StatCard label="Avg likes" value={m.avg_likes} icon={Heart} accent="#FF6B8A" hint={m.hidden_likes_pct ? `${m.hidden_likes_pct}% hidden` : 'per post'} />}
            <StatCard label="Avg comments" value={m.avg_comments} icon={MessageCircle} accent={yt ? '#FF6B8A' : '#9ED8FF'} hint={m.comments_per_100_likes != null ? `${m.comments_per_100_likes} per 100 likes` : undefined} />
            <StatCard label={yt ? 'Uploads / week' : 'Posts / week'} value={m.posts_per_week} format={n => n.toFixed(1)} icon={CalendarClock} accent="#E9FF52" hint={m.days_since_last_post != null ? `last ${m.days_since_last_post}d ago` : undefined} />
            <StatCard label="Sponsored" value={m.sponsored_pct} format={n => `${Math.round(n)}%`} icon={IndianRupee} accent="#C9B6FF" hint={m.sponsored_er != null ? `${m.sponsored_er}% vs ${m.organic_er}% organic` : `of recent ${unit}s`} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
            <section className="card p-5 sm:p-6 lg:col-span-2">
              <p className="eyebrow">how the score is built</p>
              <h3 className="h-display text-xl mb-4">Score breakdown</h3>
              <div className="space-y-3.5">
                {a.parts.map(part => (
                  <div key={part.label}>
                    <div className="flex justify-between text-sm font-bold"><span>{part.label}</span><span className="tabular-nums">{part.score}/{part.max}</span></div>
                    <div className="h-3 rounded-full border-2 border-ink bg-cream overflow-hidden mt-1">
                      <div className="h-full bg-ink" style={{ width: `${(part.score / part.max) * 100}%` }} />
                    </div>
                    <p className="text-[11px] font-semibold text-ink-muted mt-0.5">{part.note}</p>
                  </div>
                ))}
              </div>
            </section>

            <section className="card p-5 sm:p-6 lg:col-span-3">
              <p className="eyebrow">audience quality & risk</p>
              <h3 className="h-display text-xl mb-4">What stands out</h3>
              {a.flags.length === 0 ? (
                <p className="text-sm font-semibold text-ink-muted">No red flags and nothing unusual. Numbers sit close to the tier norm.</p>
              ) : (
                <ul className="space-y-2.5">
                  {a.flags.map((f, i) => {
                    const s = FLAG_STYLE[f.level]
                    const Icon = s.icon
                    return (
                      <li key={i} className="flex gap-3 items-start">
                        <span className={`chip ${s.bg} shrink-0 mt-0.5`}><Icon size={11} />{s.label}</span>
                        <span className="text-sm font-semibold">{f.text}</span>
                      </li>
                    )
                  })}
                </ul>
              )}
              {a.actions.length > 0 && (
                <div className="mt-5 rounded-xl border-2 border-ink bg-forest text-white p-4">
                  <p className="flex items-center gap-2 font-display font-extrabold"><Lightbulb size={16} className="text-yellow" />Do next</p>
                  <ul className="mt-2 space-y-1.5 text-sm font-medium text-white/90 list-disc pl-5">
                    {a.actions.map((x, i) => <li key={i}>{x}</li>)}
                  </ul>
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            <Breakdown title="By format" eyebrow={yt ? 'long-form video vs Shorts' : 'Reel vs Carousel vs Post'} rows={a.formats} showViews={yt} bar={THEME[plat].bar} />
            <Breakdown title={yt ? 'By title style' : 'By opening hook'} eyebrow={yt ? 'how the title is written' : 'first line of the caption'} rows={a.hooks} bar={THEME[plat].bar} />
            <Breakdown title={yt ? 'By video length' : 'By caption length'} eyebrow={yt ? 'duration' : 'characters'} rows={a.lengths} showViews={yt} bar={THEME[plat].bar} />
            <Breakdown title="By day" eyebrow="IST" rows={a.days} bar={THEME[plat].bar} />
            <Breakdown title="By time of day" eyebrow="IST" rows={a.slots} bar={THEME[plat].bar} />
            <section className="card p-5">
              <p className="eyebrow">lift vs the median post · 2+ uses</p>
              <h3 className="h-display text-lg mb-3 flex items-center gap-1.5"><Hash size={16} />Hashtags & topics</h3>
              {a.hashtags.length === 0 && a.keywords.winning.length === 0 && a.keywords.losing.length === 0 ? (
                <p className="text-sm font-semibold text-ink-muted">Not enough repeated hashtags or topics yet.</p>
              ) : (
                <div className="space-y-3">
                  {a.hashtags.length > 0 && <ChipRow items={a.hashtags} />}
                  {a.keywords.winning.length > 0 && <div><p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-1">Winning topics</p><ChipRow items={a.keywords.winning} /></div>}
                  {a.keywords.losing.length > 0 && <div><p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted mb-1">Weak topics</p><ChipRow items={a.keywords.losing} /></div>}
                </div>
              )}
            </section>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <PostList title={`Best ${unit}s`} icon={TrendingUp} posts={a.top_posts} accent="bg-lime" platform={plat} />
            <PostList title={`Weakest ${unit}s`} icon={TrendingDown} posts={a.weak_posts} accent="bg-pink-soft" platform={plat} />
          </div>

          {a.rate && (
            <section className="card p-5 sm:p-6 bg-yellow">
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                <div>
                  <p className="eyebrow !text-ink">estimate · ₹ per deliverable</p>
                  <h3 className="h-display text-2xl">Fair rate card</h3>
                  <p className="text-sm font-semibold max-w-xl mt-1">
                    Priced on <b>{yt ? 'real views, not subscribers' : 'engagement, not followers'}</b>: {a.rate.basis}.
                    Use it as a negotiating anchor, not a quote.
                  </p>
                </div>
                <div className={`grid gap-3 w-full md:w-auto ${a.rate.items.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                  {a.rate.items.map(({ label, range: [lo, hi] }) => (
                    <div key={label} className="rounded-xl border-2 border-ink bg-paper p-3 text-center min-w-[110px]">
                      <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted">{label}</p>
                      <p className="font-display font-extrabold text-lg leading-tight mt-1">{formatMoney(lo)}–{formatMoney(hi)}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          {a.history.length > 1 && (
            <section className="card p-5">
              <p className="eyebrow">tracked_profile_history · one row per audit</p>
              <h3 className="h-display text-lg">{yt ? 'Subscribers' : 'Followers'} over time</h3>
              <div className="flex items-end gap-1.5 h-24 mt-3">
                {(() => {
                  const vals = a.history.map(h => h.followers)
                  const lo = Math.min(...vals), hi = Math.max(...vals)
                  return a.history.map((h, i) => (
                    <div key={i} title={`${formatNum(h.followers)} · ${timeAgo(h.at)}`} className="flex-1 bg-teal border-2 border-ink rounded-t-md"
                      style={{ height: `${hi === lo ? 60 : 20 + ((h.followers - lo) / (hi - lo)) * 80}%` }} />
                  ))
                })()}
              </div>
              {a.growth && <p className="text-sm font-bold mt-2">{a.growth.change >= 0 ? '+' : ''}{formatNum(a.growth.change)} {yt ? 'subscribers' : 'followers'} ({a.growth.pct}%) in {a.growth.days} days</p>}
            </section>
          )}

          <p className="text-xs font-semibold text-ink-muted flex gap-1.5 items-start">
            <Info size={13} className="shrink-0 mt-0.5" />
            {yt ? (
              <>
                Based on {a.sample.posts_analysed} public videos and Shorts over {a.sample.span_days} days (uploads under 2 days old are skipped while views settle).
                ER = (likes + comments) ÷ views; reach = median long-form views ÷ subscribers. Every refresh stores new videos, so the picture sharpens over time.
                Tier norms and ₹ CPM bands are rule-of-thumb industry values.
              </>
            ) : (
              <>
                Based on {a.sample.posts_analysed} public posts over {a.sample.span_days} days ({a.sample.with_likes} with visible likes; pinned posts excluded).
                Instagram shows ~12 latest posts per lookup. Every refresh stores new posts, so the picture sharpens the longer an account is tracked.
                ER = (likes + comments) ÷ followers. Tier norms are typical industry medians.
              </>
            )}
          </p>
        </>
      )}
    </div>
  )
}

function Breakdown({ title, eyebrow, rows, showViews = false, bar }: { title: string; eyebrow: string; rows: { key: string; posts: number; median_er: number; median_views?: number; lift: number }[]; showViews?: boolean; bar?: string }) {
  const max = Math.max(...rows.map(r => r.median_er), 0.01)
  return (
    <section className="card p-5">
      <p className="eyebrow">{eyebrow}</p>
      <h3 className="h-display text-lg mb-3">{title}</h3>
      {rows.length === 0 ? <p className="text-sm font-semibold text-ink-muted">Not enough posts.</p> : (
        <div className="space-y-2.5">
          {rows.map(r => (
            <div key={r.key}>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="font-bold truncate">{r.key} <span className="text-ink-muted font-semibold text-xs">· {r.posts}{showViews && r.median_views ? ` · ${formatNum(r.median_views)} views` : ''}</span></span>
                <span className="flex items-center gap-1.5 shrink-0">
                  <span className="font-bold tabular-nums">{r.median_er.toFixed(2)}%</span>
                  <span className={`chip !text-[10px] ${r.lift >= 10 ? 'bg-lime' : r.lift <= -10 ? 'bg-pink text-white' : 'bg-cream'}`}>{r.lift > 0 ? '+' : ''}{r.lift}%</span>
                </span>
              </div>
              <div className="h-2 rounded-full bg-cream-dark mt-1 overflow-hidden">
                <div className="h-full rounded-full bg-ink" style={{ width: `${(r.median_er / max) * 100}%`, ...(bar ? { background: bar } : {}) }} />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

function ChipRow({ items }: { items: { key: string; posts: number; lift: number }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map(t => (
        <span key={t.key} className={`chip ${t.lift >= 10 ? 'bg-lime' : t.lift <= -10 ? 'bg-pink-soft' : 'bg-paper'}`} title={`${t.posts} posts`}>
          {t.key} {t.lift > 0 ? '+' : ''}{t.lift}%
        </span>
      ))}
    </div>
  )
}

function PostList({ title, icon: Icon, posts, accent, platform }: { title: string; icon: any; posts: FullAudit['top_posts']; accent: string; platform: Platform }) {
  return (
    <section className="card p-5">
      <h3 className="h-display text-lg mb-3 flex items-center gap-2"><span className={`w-7 h-7 rounded-lg border-2 border-ink flex items-center justify-center ${accent}`}><Icon size={14} /></span>{title}</h3>
      <div className="space-y-2.5">
        {posts.map(p => (
          <a key={p.shortcode} href={postUrl(platform, p.type, p.shortcode)} target="_blank" rel="noreferrer"
            className="block rounded-xl border-2 border-ink/15 hover:border-ink bg-paper p-3 transition-colors">
            <div className="flex items-center justify-between gap-2">
              <span className="flex gap-1.5 flex-wrap">
                <span className="chip bg-cream">{p.type}</span>
                <span className="chip bg-paper">{p.hook}</span>
                {p.sponsored && <span className="chip bg-lavender">Sponsored</span>}
              </span>
              <span className="font-display font-extrabold text-lg shrink-0">{p.er}%</span>
            </div>
            <p className="text-sm font-semibold mt-2 line-clamp-2">{p.caption || '(no caption)'}</p>
            <p className="text-[11px] font-semibold text-ink-muted mt-1.5">
              {p.views != null && platform === 'YouTube' ? `${formatNum(p.views)} views · ` : ''}{p.likes != null ? `${formatNum(p.likes)} likes · ` : 'likes hidden · '}{formatNum(p.comments)} comments · {timeAgo(p.posted_at)}
            </p>
          </a>
        ))}
      </div>
    </section>
  )
}
