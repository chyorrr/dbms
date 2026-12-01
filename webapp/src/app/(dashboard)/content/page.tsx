'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { Eye, Heart, MessageCircle, Bookmark, Send, Hash, Trophy, Sparkles, ArrowUpRight, FileText, CalendarClock, Zap } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState, EmptyState } from '@/components/States'
import { toast } from '@/components/Toaster'
import ExportButton from '@/components/ExportButton'
import HashtagSuggestions from './_components/HashtagSuggestions'
import { appendTag, defaultSlot, fromLocalInput } from './_components/schedule'
import { useApi, send } from '@/lib/useApi'
import { formatDate, formatNum, timeAgo } from '@/lib/format'

const TYPES = ['Video', 'Short', 'Reel', 'Post', 'Carousel']
const PLATFORMS = ['Instagram', 'YouTube', 'TikTok']
const SORTS = [
  { value: 'recent', label: 'Newest first' },
  { value: 'score', label: 'Engagement score' },
  { value: 'views', label: 'Most views' },
  { value: 'engagement', label: 'Engagement rate' },
]
const RANK_BG = ['#E9FF52', '#C9B6FF', '#9ED8FF']

function hashtags(text: string) {
  return Array.from(new Set(text.match(/#[\p{L}\p{N}_]+/gu) || []))
}

export default function ContentPage() {
  const [platform, setPlatform] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('recent')
  const url = `/api/content?sort=${sort}${platform ? `&platform=${platform}` : ''}${type ? `&type=${type}` : ''}`
  const { data, error, loading, reload, queries } = useApi<any>(url)

  const posts: any[] = data?.posts || []
  const accounts: any[] = data?.accounts || []
  const scheduled: any[] = data?.scheduled || []

  return (
    <div>
      <PageHeader
        eyebrow="Content library · content ⋈ engagement_metrics ⋈ keywords"
        title="Everything you"
        highlight="posted."
        subtitle="Each card reads the latest metrics snapshot via view_latest_metrics (DISTINCT ON) and is ranked with DENSE_RANK()."
        actions={<><ExportButton dataset="content" /><SqlPeek queries={queries} /></>}
      />

      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6 stagger">
        <StatCard label="Posts" value={data?.totals?.posts} format={n => String(Math.round(n))} icon={FileText} loading={loading && !data} />
        <StatCard label="Total views" value={data?.totals?.views} icon={Eye} accent="#9ED8FF" loading={loading && !data} />
        <div className="col-span-2 lg:col-span-1">
          <StatCard label="Avg engagement rate" value={data?.totals?.avg_rate} format={n => n.toFixed(2) + '%'} icon={Sparkles} accent="#FF6B8A" loading={loading && !data} hint="(likes+comments+shares+saves) ÷ views" />
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-6 items-start">
        <Composer accounts={accounts} onPosted={reload} />

        <section className="min-w-0">
          {scheduled.length > 0 && <ScheduledStrip posts={scheduled} />}
          <div className="card-flat p-3 sm:p-4 mb-4 flex flex-col md:flex-row md:items-center gap-3 bg-paper">
            <div className="flex flex-wrap gap-1.5">
              <FilterChip active={!platform} onClick={() => setPlatform('')}>All platforms</FilterChip>
              {PLATFORMS.map(p => (
                <FilterChip key={p} active={platform === p} onClick={() => setPlatform(platform === p ? '' : p)}>{p}</FilterChip>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {TYPES.map(t => (
                <FilterChip key={t} active={type === t} onClick={() => setType(type === t ? '' : t)}>{t}</FilterChip>
              ))}
            </div>
            <select value={sort} onChange={e => setSort(e.target.value)} className="input !py-1.5 !w-auto md:ml-auto text-xs font-bold">
              {SORTS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>

          {loading && !data ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-56" />)}
            </div>
          ) : posts.length === 0 && !error ? (
            <EmptyState title="Nothing matches" message="Try clearing a filter, or publish your first post with the composer." />
          ) : (
            <div className={`grid grid-cols-1 md:grid-cols-2 gap-4 stagger transition-opacity ${loading ? 'opacity-60' : ''}`}>
              {posts.map(p => <PostCard key={p.content_id} post={p} />)}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function ScheduledStrip({ posts }: { posts: any[] }) {
  return (
    <Link href="/planner" className="card card-hover bg-lavender p-4 mb-4 flex flex-col sm:flex-row sm:items-center gap-3 group">
      <span className="sticker bg-paper shrink-0"><CalendarClock size={12} strokeWidth={3} />Scheduled ({posts.length})</span>
      <div className="flex-1 min-w-0 flex flex-wrap gap-x-4 gap-y-1">
        {posts.slice(0, 3).map(p => (
          <span key={p.content_id} className="text-xs font-bold truncate max-w-[260px]">
            <span className="font-mono">{formatDate(p.posted_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span> · {p.caption}
          </span>
        ))}
      </div>
      <span className="text-xs font-extrabold flex items-center gap-1 shrink-0 group-hover:underline">Open planner <ArrowUpRight size={14} /></span>
    </Link>
  )
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button onClick={onClick} className={`chip transition-colors ${active ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow/60'}`}>
      {children}
    </button>
  )
}

function PostCard({ post }: { post: any }) {
  const tags = (post.keywords || '').split(' ').filter(Boolean)
  const rank = post.creator_rank as number
  return (
    <Link href={`/content/${post.content_id}`} className="card card-hover p-5 flex flex-col gap-3 group relative">
      {rank <= 3 && (
        <span className="sticker absolute -top-3 -right-2 rotate-6" style={{ background: RANK_BG[rank - 1] }}>
          <Trophy size={11} strokeWidth={3} /> #{rank}
        </span>
      )}
      <div className="flex items-center gap-2 flex-wrap">
        <PlatformBadge platform={post.platform} />
        <span className="chip bg-cream">{post.content_type}</span>
        <span className="text-[11px] font-semibold text-ink-muted ml-auto">{timeAgo(post.posted_at)}</span>
      </div>
      <p className="font-display font-bold text-lg leading-snug line-clamp-2 group-hover:underline decoration-2 underline-offset-4">
        {post.caption || 'Untitled post'}
      </p>
      <p className="text-xs font-semibold text-ink-muted -mt-1">@{post.username}</p>

      <div className="grid grid-cols-4 gap-2 mt-auto">
        <Metric icon={Eye} value={post.views} />
        <Metric icon={Heart} value={post.likes} />
        <Metric icon={MessageCircle} value={post.comments} />
        <Metric icon={Bookmark} value={post.saves} />
      </div>

      <div className="flex items-center justify-between gap-2 pt-3 border-t-2 border-dashed border-line">
        <div className="flex flex-wrap gap-1 min-w-0">
          {tags.slice(0, 3).map((t: string) => <span key={t} className="text-[11px] font-bold text-teal">{t}</span>)}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="chip bg-yellow" title="Engagement score">{formatNum(post.engagement_score)} pts</span>
          <span className="chip bg-lime" title="Engagement rate">{Number(post.engagement_rate).toFixed(1)}%</span>
          <ArrowUpRight size={16} className="text-ink-muted group-hover:text-ink transition-colors" />
        </div>
      </div>
    </Link>
  )
}

function Metric({ icon: Icon, value }: { icon: any; value: number }) {
  return (
    <div className="bg-cream rounded-lg border border-line px-2 py-1.5 text-center">
      <Icon size={13} className="mx-auto text-ink-muted" />
      <p className="text-sm font-extrabold tabular-nums mt-0.5">{formatNum(value)}</p>
    </div>
  )
}

function Composer({ accounts, onPosted }: { accounts: any[]; onPosted: () => void }) {
  const [accountId, setAccountId] = useState<number | null>(null)
  const [contentType, setContentType] = useState('Reel')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const [mode, setMode] = useState<'now' | 'schedule'>('now')
  const [when, setWhen] = useState(defaultSlot)
  const tags = useMemo(() => hashtags(caption), [caption])
  const selected = accountId ?? accounts[0]?.account_id ?? null

  async function publish() {
    if (!selected) return
    setBusy(true)
    try {
      const scheduledAt = mode === 'schedule' ? fromLocalInput(when) : undefined
      const res = await send('/api/content', 'POST', { accountId: selected, contentType, caption, scheduledAt })
      toast(res.scheduled ? `Scheduled for ${formatDate(res.post.posted_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` : 'Post published', {
        kind: 'sql',
        detail: `INSERT INTO content${res.scheduled ? ' (posted_at in the future)' : ''} → content_id ${res.post.content_id}${res.tags.length ? ` · ${res.tags.length} tag${res.tags.length > 1 ? 's' : ''} linked via content_keywords` : ''}`,
      })
      setCaption('')
      onPosted()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-5 xl:sticky xl:top-6 bg-paper">
      <div className="flex items-center justify-between mb-4">
        <h2 className="h-display text-xl">New post</h2>
        <span className="sticker bg-pink text-white -rotate-3">{mode === 'schedule' ? 'Scheduled INSERT' : 'Live INSERT'}</span>
      </div>

      <label className="label">Account</label>
      {accounts.length === 0 ? (
        <p className="text-sm text-ink-muted mb-4">
          No accounts yet. <Link href="/accounts/add" className="font-bold underline">Link one</Link> first.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-2 mb-4">
          {accounts.map(a => (
            <button
              key={a.account_id}
              onClick={() => setAccountId(a.account_id)}
              className={`flex items-center gap-2 px-3 py-2 rounded-xl border-2 border-ink text-left transition-all ${
                selected === a.account_id ? 'bg-yellow shadow-brutal-sm' : 'bg-paper hover:bg-cream'
              }`}
            >
              <PlatformBadge platform={a.platform} iconOnly />
              <span className="text-sm font-bold truncate">@{a.username}</span>
              <span className="text-[11px] font-semibold text-ink-muted ml-auto">{formatNum(a.followers)}</span>
            </button>
          ))}
        </div>
      )}

      <label className="label">Type <span className="normal-case font-semibold text-ink-muted">— CHECK constraint</span></label>
      <div className="flex flex-wrap gap-1.5 mb-4">
        {TYPES.map(t => (
          <button key={t} onClick={() => setContentType(t)} className={`chip ${contentType === t ? 'bg-ink text-yellow' : 'bg-paper hover:bg-cream'}`}>{t}</button>
        ))}
      </div>

      <label className="label" htmlFor="caption">Caption</label>
      <textarea
        id="caption"
        value={caption}
        onChange={e => setCaption(e.target.value)}
        rows={4}
        maxLength={500}
        placeholder="What did you post? Add #hashtags — each one becomes a keyword row."
        className="input resize-none"
      />
      <div className="flex items-start justify-between gap-2 mt-2 min-h-[24px]">
        <div className="flex flex-wrap gap-1">
          {tags.map(t => (
            <span key={t} className="chip bg-teal-soft animate-fade-up"><Hash size={10} />{t.slice(1)}</span>
          ))}
        </div>
        <span className="text-[11px] font-semibold text-ink-muted shrink-0">{caption.length}/500</span>
      </div>
      <HashtagSuggestions caption={caption} accountId={selected} onPick={t => setCaption(c => appendTag(c, t).slice(0, 500))} />

      <div className="grid grid-cols-2 gap-1 p-1 mt-4 rounded-xl border-2 border-ink bg-cream">
        <button type="button" onClick={() => setMode('now')} className={`text-xs font-extrabold py-1.5 rounded-lg flex items-center justify-center gap-1.5 ${mode === 'now' ? 'bg-ink text-yellow' : 'text-ink-muted'}`}>
          <Zap size={13} />Post now
        </button>
        <button type="button" onClick={() => setMode('schedule')} className={`text-xs font-extrabold py-1.5 rounded-lg flex items-center justify-center gap-1.5 ${mode === 'schedule' ? 'bg-ink text-yellow' : 'text-ink-muted'}`}>
          <CalendarClock size={13} />Schedule
        </button>
      </div>
      {mode === 'schedule' && (
        <input type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} className="input mt-2" aria-label="Publish at" />
      )}

      <button onClick={publish} disabled={busy || !caption.trim() || !selected || (mode === 'schedule' && !when)} className="btn btn-primary w-full mt-4">
        {mode === 'schedule' ? <CalendarClock size={15} /> : <Send size={15} />}
        {busy ? 'Writing to PostgreSQL…' : mode === 'schedule' ? 'Schedule post' : 'Publish'}
      </button>
      <p className="text-[11px] text-ink-muted font-medium mt-3 leading-relaxed">
        One transaction: <span className="font-mono">INSERT content</span> → zero <span className="font-mono">engagement_metrics</span> snapshot →
        upsert each hashtag into <span className="font-mono">keywords</span> → link via <span className="font-mono">content_keywords</span>.
      </p>
    </section>
  )
}
