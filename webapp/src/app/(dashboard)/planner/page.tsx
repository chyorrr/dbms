'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { CalendarClock, Clock3, TrendingUp } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import PlatformBadge from '@/components/PlatformBadge'
import { ErrorState } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatDate, formatNum } from '@/lib/format'
import Calendar, { currentMonth, type PlannerPost } from './_components/Calendar'
import UpNext from './_components/UpNext'
import HashtagSuggestions from '../content/_components/HashtagSuggestions'
import { appendTag, defaultSlot, fromLocalInput, toLocalInput } from '../content/_components/schedule'

const TYPES = ['Video', 'Short', 'Reel', 'Post', 'Carousel']

export default function PlannerPage() {
  const [month, setMonth] = useState(currentMonth)
  const [focusId, setFocusId] = useState<number | null>(null)
  const [when, setWhen] = useState(defaultSlot)
  const planner = useApi<any>(`/api/planner?month=${month}`)
  const content = useApi<any>('/api/content?sort=recent')

  const posts: PlannerPost[] = planner.data?.posts || []
  const upcoming: any[] = planner.data?.upcoming || []
  const slots: any[] = planner.data?.bestSlots || []
  const accounts: any[] = content.data?.accounts || []

  function reload() {
    planner.reload()
    content.reload()
  }

  function pickDay(d: Date) {
    const x = new Date(d)
    x.setHours(18, 0, 0, 0)
    setWhen(toLocalInput(x.getTime() > Date.now() + 3600_000 ? x : new Date(Date.now() + 2 * 3600_000)))
    document.getElementById('schedule-composer')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }

  return (
    <div>
      <PageHeader
        eyebrow="Content planner · rows where posted_at > NOW()"
        title="Plan the"
        highlight="week."
        subtitle="Scheduled posts live in the same content table — the analytics views simply ignore anything in the future until you publish it."
        actions={<SqlPeek queries={planner.queries} />}
      />

      {planner.error && <div className="mb-6"><ErrorState message={planner.error} onRetry={planner.reload} /></div>}

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-6 items-start">
        <div className="space-y-6 min-w-0">
          {planner.loading && !planner.data ? <div className="skeleton h-[560px]" /> : (
            <Calendar month={month} posts={posts} onMonth={setMonth} onFocus={setFocusId} onPickDay={pickDay} />
          )}
          <BestTimes slots={slots} onPick={iso => { setWhen(toLocalInput(iso)); document.getElementById('schedule-composer')?.scrollIntoView({ behavior: 'smooth', block: 'center' }) }} />
        </div>

        <div className="space-y-6 min-w-0">
          <ScheduleComposer accounts={accounts} when={when} setWhen={setWhen} onDone={reload} />
          <UpNext posts={upcoming} focusId={focusId} onChanged={reload} />
        </div>
      </div>
    </div>
  )
}

function BestTimes({ slots, onPick }: { slots: any[]; onPick: (iso: string) => void }) {
  if (!slots.length) return null
  return (
    <section className="card p-4 sm:p-5 bg-ink text-white">
      <div className="flex flex-wrap items-center gap-2 mb-3">
        <span className="sticker bg-lime text-ink"><TrendingUp size={12} strokeWidth={3} />Best time to post</span>
        <span className="text-xs font-semibold text-white/60">GROUP BY weekday × 3-hour block · avg engagement rate across all creators</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {slots.map((s, i) => (
          <button
            key={i}
            onClick={() => onPick(s.nextAt)}
            className="text-left rounded-xl border-2 border-white/20 hover:border-yellow hover:bg-white/5 p-3 transition-colors"
          >
            <p className="font-display font-extrabold text-lg flex items-center gap-1.5"><Clock3 size={15} className="text-yellow" />{s.label}</p>
            <p className="text-xs font-semibold text-white/70 mt-0.5">
              <span className="text-lime font-extrabold">{s.avg_rate.toFixed(1)}%</span> avg engagement · based on {s.posts} post{s.posts === 1 ? '' : 's'}
            </p>
            <p className="text-[11px] font-bold text-yellow mt-2">Use next slot → {formatDate(s.nextAt, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
          </button>
        ))}
      </div>
    </section>
  )
}

function ScheduleComposer({ accounts, when, setWhen, onDone }: { accounts: any[]; when: string; setWhen: (v: string) => void; onDone: () => void }) {
  const [accountId, setAccountId] = useState<number | null>(null)
  const [contentType, setContentType] = useState('Reel')
  const [caption, setCaption] = useState('')
  const [busy, setBusy] = useState(false)
  const selected = accountId ?? accounts[0]?.account_id ?? null
  const tagCount = useMemo(() => new Set(caption.match(/#[\p{L}\p{N}_]+/gu) || []).size, [caption])

  async function schedule() {
    if (!selected) return
    setBusy(true)
    try {
      const res = await send('/api/content', 'POST', { accountId: selected, contentType, caption, scheduledAt: fromLocalInput(when) })
      toast(`Scheduled for ${formatDate(res.post.posted_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`, {
        kind: 'sql',
        detail: `INSERT INTO content (posted_at in the future) → content_id ${res.post.content_id}${res.tags.length ? ` · ${res.tags.length} tag${res.tags.length > 1 ? 's' : ''} via content_keywords` : ''}`,
      })
      setCaption('')
      onDone()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section id="schedule-composer" className="card p-4 sm:p-5 bg-paper scroll-mt-24">
      <div className="flex items-center justify-between mb-3">
        <h2 className="h-display text-xl flex items-center gap-2"><CalendarClock size={18} />Schedule a post</h2>
        <span className="sticker bg-lavender rotate-2">future INSERT</span>
      </div>
      {accounts.length === 0 ? (
        <p className="text-sm text-ink-muted">No accounts yet. <Link href="/accounts/add" className="font-bold underline">Link one</Link> first.</p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {accounts.map(a => (
              <button key={a.account_id} onClick={() => setAccountId(a.account_id)}
                className={`flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border-2 border-ink text-xs font-bold ${selected === a.account_id ? 'bg-yellow shadow-brutal-sm' : 'bg-paper hover:bg-cream'}`}>
                <PlatformBadge platform={a.platform} iconOnly />@{a.username}
                <span className="text-ink-muted font-semibold">{formatNum(a.followers)}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {TYPES.map(t => (
              <button key={t} onClick={() => setContentType(t)} className={`chip ${contentType === t ? 'bg-ink text-yellow' : 'bg-paper hover:bg-cream'}`}>{t}</button>
            ))}
          </div>
          <textarea value={caption} onChange={e => setCaption(e.target.value)} rows={3} maxLength={500}
            placeholder="Caption with #hashtags…" className="input resize-none" aria-label="Caption" />
          <HashtagSuggestions caption={caption} accountId={selected} onPick={t => setCaption(c => appendTag(c, t).slice(0, 500))} />
          <label className="label mt-3" htmlFor="when">Publish at <span className="normal-case font-semibold text-ink-muted">— your local time</span></label>
          <input id="when" type="datetime-local" value={when} onChange={e => setWhen(e.target.value)} className="input" />
          <button onClick={schedule} disabled={busy || !caption.trim() || !when} className="btn btn-primary w-full mt-3">
            <CalendarClock size={15} />{busy ? 'Writing to PostgreSQL…' : `Schedule${tagCount ? ` · ${tagCount} tag${tagCount > 1 ? 's' : ''}` : ''}`}
          </button>
        </>
      )}
    </section>
  )
}
