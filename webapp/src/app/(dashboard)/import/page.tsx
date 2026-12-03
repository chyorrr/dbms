'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { RefreshCw, Download, Database, Zap, Layers, CheckCircle2, Clock, Plus, Youtube, Instagram, Radio, Info, ThumbsUp, MessageCircle, Eye } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState, EmptyState, SkeletonRows } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatDate, formatFull, formatNum, formatPct, timeAgo } from '@/lib/format'
import type { QueryLog } from '@/lib/db'

interface SyncResult {
  mode: 'youtube' | 'instagram' | 'simulated'
  account: any
  before: number
  after: number
  gained: number
  pct?: number
  lastMonthPct?: number
  fallbackReason?: string | null
  channel?: { title: string; handle: string; thumbnail: string | null; subscribers: number | null; totalViews: number | null; videoCount: number }
  videos?: { title: string; views: number; likes: number; comments: number; publishedAt: string }[]
  inserted?: number
  updated?: number
  triggerRow: { account_id: number; recorded_at: string; follower_count: number }
  snapshots: number
  _queries: QueryLog
}

const SOURCE = {
  youtube: { name: 'YouTube', api: 'YouTube Data API', host: 'youtube.googleapis.com', icon: Youtube, bg: '#FDE3DF', unit: 'subscribers', items: 'videos' },
  instagram: { name: 'Instagram', api: 'Instagram API', host: 'graph.instagram.com', icon: Instagram, bg: '#FFE0E8', unit: 'followers', items: 'posts' },
} as const

const liveSteps = (src: keyof typeof SOURCE) => [
  { icon: SOURCE[src].icon, title: `Fetch from ${SOURCE[src].name}`, bg: SOURCE[src].bg },
  { icon: Database, title: `Update ${SOURCE[src].unit}`, bg: '#E9FF52' },
  { icon: Zap, title: 'Log growth history', bg: '#FF6B8A' },
  { icon: Layers, title: `Refresh ${SOURCE[src].items} & stats`, bg: '#ABFF57' },
]

const STEPS = [
  { icon: Download, title: 'Simulated fetch', bg: '#9ED8FF' },
  { icon: Database, title: 'Update followers', bg: '#E9FF52' },
  { icon: Zap, title: 'Log growth history', bg: '#FF6B8A' },
  { icon: Layers, title: 'Refresh post stats', bg: '#ABFF57' },
]

export default function SyncPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/import')
  const [syncing, setSyncing] = useState<number | null>(null)
  const [result, setResult] = useState<SyncResult | null>(null)
  const [step, setStep] = useState(-1)

  useEffect(() => {
    if (!result) return
    setStep(0)
    const timers = [1, 2, 3, 4].map(n => setTimeout(() => setStep(n), n * 550))
    return () => timers.forEach(clearTimeout)
  }, [result])

  async function sync(account: any) {
    setSyncing(account.account_id)
    setResult(null)
    setStep(-1)
    try {
      const res = await send('/api/import', 'POST', { accountId: account.account_id })
      setResult({ ...res, account })
      const src = res.mode === 'youtube' || res.mode === 'instagram' ? SOURCE[res.mode as 'youtube' | 'instagram'] : null
      toast(src ? `Live data pulled from ${src.name} for @${account.username}` : `@${account.username} synced (simulated)`, {
        kind: 'success',
        detail: src
          ? `${formatFull(res.channel?.subscribers)} ${src.unit} · ${res.inserted} new + ${res.updated} updated ${src.items}`
          : `+${formatFull(res.gained)} followers · ${res.snapshots} post${res.snapshots === 1 ? '' : 's'} refreshed`,
      })
      reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setSyncing(null)
    }
  }

  const accounts: any[] = data?.accounts || []
  const history: any[] = data?.history || []
  const log = result?._queries || []
  const youtubeLive = !!data?.youtubeLive
  const instagramUser: string | null = data?.instagramUser || null
  const instagramLive = !!data?.instagramLive
  const isLiveAccount = (a: any) =>
    (a.platform === 'YouTube' && youtubeLive) || (a.platform === 'Instagram' && (instagramLive || (!!instagramUser && a.username.toLowerCase() === instagramUser)))
  const liveSrc = result && result.mode !== 'simulated' ? result.mode : null
  const live = !!liveSrc
  const steps = liveSrc ? liveSteps(liveSrc) : STEPS

  return (
    <div>
      <PageHeader
        eyebrow="Sync"
        title="Sync your"
        highlight="accounts."
        subtitle={<>A sync refreshes your follower count and post stats, and adds a new point to your growth history automatically. {youtubeLive || instagramUser || instagramLive
          ? <b>Accounts marked LIVE pull real numbers: {[youtubeLive && 'YouTube', (instagramLive || instagramUser) && 'Instagram (any public account)'].filter(Boolean).join(' and ')}.</b>
          : 'Syncs use simulated numbers until a live YouTube or Instagram connection is set up.'}</>}
        actions={<SqlPeek queries={result ? [...log, ...queries] : queries} />}
      />

      {error && <ErrorState message={error} onRetry={reload} />}

      {loading && !data ? (
        <SkeletonRows rows={2} className="h-36" />
      ) : accounts.length === 0 && !error ? (
        <EmptyState
          title="No accounts linked"
          message="Link a social account first — then you can sync it."
          action={<Link href="/accounts/add" className="btn btn-primary btn-sm"><Plus size={14} />Link an account</Link>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-8 stagger">
          {accounts.map(a => (
            <div key={a.account_id} className="card card-hover p-5 flex flex-col gap-4">
              <div className="flex items-center gap-3">
                <PlatformBadge platform={a.platform} iconOnly />
                <div className="min-w-0">
                  <p className="font-display font-extrabold text-lg truncate">@{a.username}</p>
                  <p className="text-xs font-semibold text-ink-muted">{a.platform}</p>
                </div>
                <div className="ml-auto flex flex-col items-end gap-1">
                  {isLiveAccount(a) ? (
                    <span className="chip bg-coral text-white"><Radio size={11} className="animate-pulse" />LIVE</span>
                  ) : (
                    <span className="chip bg-cream">simulated</span>
                  )}
                  {a.last_delta_pct != null && (
                    <span className={`chip ${a.last_delta_pct >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{formatPct(a.last_delta_pct)} last month</span>
                  )}
                </div>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <p className="eyebrow">Followers</p>
                  <p className="font-display font-extrabold text-3xl tabular-nums">{formatFull(a.followers)}</p>
                </div>
                <div className="text-right text-[11px] font-semibold text-ink-muted leading-5">
                  <p>{a.snapshots} growth entries</p>
                  <p>{a.recent_posts} posts in last 30d</p>
                  <p className="flex items-center gap-1 justify-end"><Clock size={11} />{timeAgo(a.last_snapshot)}</p>
                </div>
              </div>
              <button onClick={() => sync(a)} disabled={syncing !== null} className="btn btn-primary w-full">
                <RefreshCw size={15} className={syncing === a.account_id ? 'animate-spin' : ''} />
                {syncing === a.account_id ? 'Syncing…' : 'Sync now'}
              </button>
            </div>
          ))}
        </div>
      )}

      {result && (
        <section className="card p-5 sm:p-7 mb-8 bg-paper animate-fade-up">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <p className="eyebrow">Sync of @{result.account.username}</p>
              <h2 className="h-display text-2xl">{liveSrc ? `Fresh ${SOURCE[liveSrc].name} data` : 'What happened in this sync'}</h2>
            </div>
            <span className={`sticker rotate-2 ${result.gained >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{result.gained >= 0 ? '+' : ''}{formatFull(result.gained)} followers</span>
          </div>

          {result.fallbackReason && (
            <div className="mb-5 flex items-start gap-2.5 rounded-xl border-2 border-ink bg-yellow px-4 py-3 text-sm font-semibold">
              <Info size={16} className="mt-0.5 shrink-0" />{result.fallbackReason}
            </div>
          )}

          {liveSrc && result.channel && (
            <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border-2 border-ink bg-paper px-4 py-3">
              {result.channel.thumbnail && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={result.channel.thumbnail} alt="" className="w-11 h-11 rounded-full border-2 border-ink" />
              )}
              <div className="min-w-0">
                <p className="font-display font-extrabold text-lg leading-tight truncate">{result.channel.title}</p>
                <p className="text-xs font-semibold text-ink-muted">
                  @{result.channel.handle}
                  {result.channel.totalViews != null && <> · {formatNum(result.channel.totalViews)} lifetime views</>}
                  {' '}· {formatFull(result.channel.videoCount)} {SOURCE[liveSrc].items}
                </p>
              </div>
              <span className="chip bg-coral text-white ml-auto">from {SOURCE[liveSrc].name}</span>
            </div>
          )}

          <ol className="grid grid-cols-1 md:grid-cols-4 gap-3">
            {steps.map((s, i) => {
              const done = step > i
              const active = step === i
              const Icon = s.icon
              const detail = live ? [
                <>{SOURCE[liveSrc!].name} → <b>{result.channel?.subscribers == null ? 'hidden' : formatFull(result.channel.subscribers)}</b> {SOURCE[liveSrc!].unit}, <b>{result.videos?.length ?? 0}</b> latest {SOURCE[liveSrc!].items}</>,
                <>followers <b>{formatFull(result.before)}</b> → <b>{formatFull(result.after)}</b></>,
                result.gained !== 0
                  ? <>Saved <b>{formatFull(result.triggerRow?.follower_count)}</b> at {formatDate(result.triggerRow?.recorded_at, { hour: '2-digit', minute: '2-digit' })}</>
                  : <>Count unchanged, so nothing new was logged</>,
                <><b>{result.inserted}</b> new + <b>{result.updated}</b> updated {SOURCE[liveSrc!].items} · <b>{result.snapshots}</b> stats refreshed</>,
              ][i] : [
                <>Was <b>{formatFull(result.before)}</b>, last month grew {formatPct(result.lastMonthPct)} → this sync +{(result.pct ?? 0).toFixed(2)}%</>,
                <>Now <b>{formatFull(result.after)}</b> followers</>,
                <>Saved <b>{formatFull(result.triggerRow?.follower_count)}</b> at {formatDate(result.triggerRow?.recorded_at, { hour: '2-digit', minute: '2-digit' })}</>,
                <><b>{result.snapshots}</b> post{result.snapshots === 1 ? '' : 's'} refreshed with new stats</>,
              ][i]
              return (
                <li
                  key={s.title}
                  className={`relative rounded-2xl border-2 border-ink p-4 transition-all duration-300 ${
                    done ? 'shadow-brutal' : active ? 'shadow-brutal-sm scale-[1.02]' : 'opacity-40'
                  }`}
                  style={{ background: done || active ? s.bg : '#FFFDF8' }}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <span className="w-8 h-8 rounded-lg bg-paper border-2 border-ink flex items-center justify-center">
                      {done ? <CheckCircle2 size={16} /> : <Icon size={16} className={active ? 'animate-pulse' : ''} />}
                    </span>
                    <span className="font-mono text-[11px] font-bold">STEP {i + 1}</span>
                  </div>
                  <p className="font-display font-extrabold leading-tight">{s.title}</p>
                  <p className="text-xs font-medium mt-1.5 leading-relaxed">{detail}</p>
                  {i === 2 && <p className="text-[10px] font-extrabold uppercase tracking-wider mt-2">Recorded automatically</p>}
                </li>
              )
            })}
          </ol>

          {liveSrc && !!result.videos?.length && step >= 4 && (
            <div className="mt-6 animate-fade-up">
              <p className="eyebrow mb-2">Latest {SOURCE[liveSrc].items} · real numbers from {SOURCE[liveSrc].name}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                {result.videos.slice(0, 6).map(v => (
                  <div key={v.title + v.publishedAt} className="rounded-xl border-2 border-ink bg-paper px-3.5 py-2.5">
                    <p className="font-bold text-sm line-clamp-1">{v.title}</p>
                    <div className="flex flex-wrap items-center gap-3 mt-1 text-[11px] font-bold text-ink-muted tabular-nums">
                      <span className="flex items-center gap-1"><Eye size={12} />{formatNum(v.views)}</span>
                      <span className="flex items-center gap-1"><ThumbsUp size={12} />{formatNum(v.likes)}</span>
                      <span className="flex items-center gap-1"><MessageCircle size={12} />{formatNum(v.comments)}</span>
                      <span className="ml-auto">{timeAgo(v.publishedAt)}</span>
                    </div>
                  </div>
                ))}
              </div>
              <Link href="/content" className="btn btn-ghost btn-sm mt-3">See them in Content →</Link>
            </div>
          )}
        </section>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="card p-5 sm:p-6 bg-ink text-white">
          <div className="flex items-center gap-2 mb-3">
            <span className="sticker bg-pink text-white"><Zap size={12} strokeWidth={3} />Automatic</span>
          </div>
          <h2 className="font-display font-extrabold text-2xl">Your growth history keeps itself</h2>
          <p className="text-sm text-white/70 font-medium mt-2 leading-relaxed">
            Every time a follower count changes, whether from a sync or an edit, socAil saves a new entry to your growth history.
            You never have to log anything by hand, and your Growth and Dashboard charts stay up to date.
          </p>
        </section>

        <section className="card p-5 sm:p-6 overflow-hidden">
          <p className="eyebrow">Growth history</p>
          <h2 className="h-display text-xl mb-4">Latest updates</h2>
          {history.length === 0 ? (
            <p className="text-sm text-ink-muted">No history yet.</p>
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="table-brutal min-w-[420px]">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Account</th>
                    <th className="!text-right">Followers</th>
                    <th className="!text-right">Δ vs previous</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map((h, i) => (
                    <tr key={`${h.account_id}-${h.recorded_at}`} className={i === 0 && result ? 'bg-yellow/40' : ''}>
                      <td className="font-semibold whitespace-nowrap text-xs">{formatDate(h.recorded_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
                      <td><span className="flex items-center gap-2"><PlatformBadge platform={h.platform} iconOnly /><span className="text-xs font-bold">@{h.username}</span></span></td>
                      <td className="text-right tabular-nums font-bold">{formatNum(h.follower_count)}</td>
                      <td className="text-right">
                        {h.delta == null ? <span className="text-xs text-ink-muted">first</span> : (
                          <span className={`chip ${h.delta >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>
                            {h.delta >= 0 ? '+' : ''}{formatNum(h.delta)} · {formatPct(h.delta_pct)}
                          </span>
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
