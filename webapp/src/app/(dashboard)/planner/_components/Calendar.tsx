'use client'

import Link from 'next/link'
import { ChevronLeft, ChevronRight, Clock, CheckCircle2, Eye } from 'lucide-react'
import PlatformBadge, { PLATFORM } from '@/components/PlatformBadge'
import { formatNum } from '@/lib/format'

export interface PlannerPost {
  content_id: number
  platform: string
  username: string
  content_type: string
  caption: string
  posted_at: string
  status: 'Scheduled' | 'Published'
  views: number
  engagement_rate: number | null
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function shiftMonth(month: string, by: number) {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + by, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

export function currentMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function Chip({ post, onFocus }: { post: PlannerPost; onFocus: (id: number) => void }) {
  const color = PLATFORM[post.platform]?.color || '#6B6560'
  const scheduled = post.status === 'Scheduled'
  const inner = (
    <>
      {scheduled ? <Clock size={10} className="shrink-0" /> : <CheckCircle2 size={10} className="shrink-0" />}
      <span className="font-mono shrink-0">{time(post.posted_at)}</span>
      <span className="truncate">{post.caption}</span>
      {!scheduled && post.views > 0 && <span className="ml-auto shrink-0 font-mono opacity-70">{formatNum(post.views, 0)}</span>}
    </>
  )
  const cls = `w-full flex items-center gap-1 text-[10px] font-bold leading-tight rounded-md border-l-4 px-1.5 py-1 text-left transition-transform hover:-translate-y-px ${
    scheduled ? 'bg-lavender/60 border-dashed' : 'bg-paper'
  }`
  return scheduled ? (
    <button type="button" onClick={() => onFocus(post.content_id)} className={`${cls} border border-ink/30`} style={{ borderLeftColor: color }} title={`Scheduled · @${post.username} · ${post.caption}`}>
      {inner}
    </button>
  ) : (
    <Link href={`/content/${post.content_id}`} className={`${cls} border border-ink/20`} style={{ borderLeftColor: color }} title={`Published · @${post.username} · ${post.caption}`}>
      {inner}
    </Link>
  )
}

export default function Calendar({ month, posts, onMonth, onFocus, onPickDay }: {
  month: string
  posts: PlannerPost[]
  onMonth: (m: string) => void
  onFocus: (id: number) => void
  onPickDay: (d: Date) => void
}) {
  const [y, m] = month.split('-').map(Number)
  const first = new Date(y, m - 1, 1)
  const lead = (first.getDay() + 6) % 7
  const daysInMonth = new Date(y, m, 0).getDate()
  const cells = Math.ceil((lead + daysInMonth) / 7) * 7
  const today = dayKey(new Date())
  const now = Date.now()

  const byDay = new Map<string, PlannerPost[]>()
  for (const p of posts) {
    const k = dayKey(new Date(p.posted_at))
    byDay.set(k, [...(byDay.get(k) || []), p])
  }
  const title = first.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
  const inThisMonth = posts.filter(p => new Date(p.posted_at).getMonth() === m - 1)
  const scheduledCount = inThisMonth.filter(p => p.status === 'Scheduled').length

  return (
    <section className="card p-4 sm:p-5 bg-paper">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="h-display text-2xl">{title}</h2>
          <p className="text-xs font-semibold text-ink-muted">{inThisMonth.length - scheduledCount} published · {scheduledCount} scheduled this month</p>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => onMonth(shiftMonth(month, -1))} className="btn btn-sm btn-ghost !px-2" aria-label="Previous month"><ChevronLeft size={15} /></button>
          <button onClick={() => onMonth(currentMonth())} className="btn btn-sm btn-yellow">Today</button>
          <button onClick={() => onMonth(shiftMonth(month, 1))} className="btn btn-sm btn-ghost !px-2" aria-label="Next month"><ChevronRight size={15} /></button>
        </div>
      </div>

      {/* Desktop / tablet: month grid */}
      <div className="hidden md:block">
        <div className="grid grid-cols-7 gap-1.5 mb-1.5">
          {WEEKDAYS.map(d => <p key={d} className="eyebrow text-center">{d}</p>)}
        </div>
        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: cells }).map((_, i) => {
            const date = new Date(y, m - 1, i - lead + 1)
            const inMonth = date.getMonth() === m - 1
            const k = dayKey(date)
            const list = byDay.get(k) || []
            const isToday = k === today
            const future = date.getTime() + 86_400_000 > now
            return (
              <div
                key={i}
                className={`group min-h-[104px] rounded-xl border-2 p-1.5 flex flex-col gap-1 transition-colors ${
                  !inMonth ? `border-transparent bg-cream/40 ${list.length ? 'opacity-75' : 'opacity-50'}` : isToday ? 'border-ink bg-yellow/30' : 'border-line bg-paper hover:border-ink/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-extrabold w-6 h-6 rounded-full flex items-center justify-center ${isToday ? 'bg-ink text-yellow' : ''}`}>{date.getDate()}</span>
                  {inMonth && future && (
                    <button onClick={() => onPickDay(date)} className="opacity-0 group-hover:opacity-100 text-[10px] font-extrabold px-1.5 rounded bg-ink text-yellow transition-opacity" title="Schedule a post on this day">
                      +
                    </button>
                  )}
                </div>
                {list.slice(0, 3).map(p => <Chip key={p.content_id} post={p} onFocus={onFocus} />)}
                {list.length > 3 && <span className="text-[10px] font-bold text-ink-muted px-1">+{list.length - 3} more</span>}
              </div>
            )
          })}
        </div>
      </div>

      {/* Mobile: agenda */}
      <div className="md:hidden space-y-3">
        {inThisMonth.length === 0 && <p className="text-sm font-semibold text-ink-muted text-center py-6">Nothing this month yet.</p>}
        {Array.from(byDay.entries()).filter(([, list]) => new Date(list[0].posted_at).getMonth() === m - 1).map(([k, list]) => {
          const d = new Date(list[0].posted_at)
          return (
            <div key={k}>
              <p className={`eyebrow mb-1.5 ${k === today ? '!text-ink' : ''}`}>
                {d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'short' })}{k === today ? ' · today' : ''}
              </p>
              <div className="space-y-1.5">
                {list.map(p => (
                  <div key={p.content_id} className={`flex items-center gap-2 rounded-xl border-2 border-ink px-3 py-2 ${p.status === 'Scheduled' ? 'bg-lavender/50' : 'bg-paper'}`}>
                    <PlatformBadge platform={p.platform} iconOnly />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold truncate">{p.caption}</p>
                      <p className="text-[11px] font-semibold text-ink-muted">{time(p.posted_at)} · {p.content_type} · {p.status}</p>
                    </div>
                    {p.status === 'Published' && <span className="chip bg-cream shrink-0"><Eye size={10} />{formatNum(p.views, 0)}</span>}
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
