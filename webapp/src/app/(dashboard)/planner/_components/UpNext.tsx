'use client'

import { useEffect, useRef, useState } from 'react'
import { Rocket, CalendarClock, Trash2, Check, X, Hourglass } from 'lucide-react'
import PlatformBadge from '@/components/PlatformBadge'
import { toast } from '@/components/Toaster'
import { send } from '@/lib/useApi'
import { formatDate, timeAgo } from '@/lib/format'
import { fromLocalInput, toLocalInput } from '../../content/_components/schedule'

export default function UpNext({ posts, focusId, onChanged }: { posts: any[]; focusId: number | null; onChanged: () => void }) {
  const [editing, setEditing] = useState<number | null>(null)
  const [value, setValue] = useState('')
  const [busy, setBusy] = useState<number | null>(null)
  const refs = useRef<Record<number, HTMLLIElement | null>>({})

  useEffect(() => {
    if (focusId && refs.current[focusId]) refs.current[focusId]!.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }, [focusId])

  async function act(id: number, fn: () => Promise<void>) {
    setBusy(id)
    try { await fn(); onChanged() } catch (e: any) { toast(e.message, { kind: 'error' }) } finally { setBusy(null) }
  }

  const publish = (p: any) => act(p.content_id, async () => {
    await send('/api/planner', 'PATCH', { contentId: p.content_id, publishNow: true })
    toast('Published — it now counts in your analytics', { kind: 'sql', detail: `UPDATE content SET posted_at = NOW() · INSERT engagement_metrics (first snapshot) → content_id ${p.content_id}` })
  })
  const reschedule = (p: any) => act(p.content_id, async () => {
    const res = await send('/api/planner', 'PATCH', { contentId: p.content_id, postedAt: fromLocalInput(value) })
    setEditing(null)
    toast('Rescheduled', { kind: 'sql', detail: `UPDATE content SET posted_at = '${formatDate(res.rescheduled.posted_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}' WHERE content_id = ${p.content_id}` })
  })
  const remove = (p: any) => {
    if (!confirm(`Delete the scheduled post "${p.caption.slice(0, 60)}"?`)) return
    act(p.content_id, async () => {
      const res = await send(`/api/planner?id=${p.content_id}`, 'DELETE')
      toast('Scheduled post deleted', { kind: 'sql', detail: `DELETE FROM content → ON DELETE CASCADE removed ${res.cascadedTags} tag link${res.cascadedTags === 1 ? '' : 's'}` })
    })
  }

  return (
    <section className="card p-4 sm:p-5 bg-paper">
      <div className="flex items-center justify-between mb-3">
        <h2 className="h-display text-xl flex items-center gap-2"><Hourglass size={18} />Up next</h2>
        <span className="chip bg-lavender">{posts.length} queued</span>
      </div>
      {posts.length === 0 ? (
        <p className="text-sm font-semibold text-ink-muted py-4 text-center">No scheduled posts. Use the composer to queue one.</p>
      ) : (
        <ol className="space-y-2.5">
          {posts.map(p => (
            <li
              key={p.content_id}
              ref={el => { refs.current[p.content_id] = el }}
              className={`rounded-xl border-2 border-ink p-3 transition-all ${focusId === p.content_id ? 'bg-yellow shadow-brutal-sm' : 'bg-cream/50'}`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <PlatformBadge platform={p.platform} iconOnly />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold">{formatDate(p.posted_at, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  <p className="text-[11px] font-semibold text-ink-muted">{timeAgo(p.posted_at)} · {p.content_type} · @{p.username}</p>
                </div>
              </div>
              <p className="text-sm font-semibold leading-snug line-clamp-2">{p.caption}</p>

              {editing === p.content_id ? (
                <div className="flex gap-1.5 mt-2">
                  <input type="datetime-local" value={value} onChange={e => setValue(e.target.value)} className="input !py-1.5 text-xs flex-1 min-w-0" />
                  <button onClick={() => reschedule(p)} disabled={busy === p.content_id || !value} className="btn btn-sm btn-teal !px-2" aria-label="Save"><Check size={14} /></button>
                  <button onClick={() => setEditing(null)} className="btn btn-sm btn-ghost !px-2" aria-label="Cancel"><X size={14} /></button>
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5 mt-2">
                  <button onClick={() => publish(p)} disabled={busy === p.content_id} className="btn btn-sm btn-primary"><Rocket size={13} />Publish now</button>
                  <button onClick={() => { setEditing(p.content_id); setValue(toLocalInput(p.posted_at)) }} className="btn btn-sm btn-ghost"><CalendarClock size={13} />Reschedule</button>
                  <button onClick={() => remove(p)} disabled={busy === p.content_id} className="btn btn-sm btn-ghost !px-2 hover:!bg-pink hover:text-white" aria-label="Delete"><Trash2 size={13} /></button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
