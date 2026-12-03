'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Bookmark, BadgeCheck, Trash2, ScanSearch, Bot, StickyNote, Check, Loader2 } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import ExportButton from '@/components/ExportButton'
import { ErrorState, EmptyState, SkeletonRows } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatNum, timeAgo } from '@/lib/format'
import { tierOf } from '@/lib/audit'

interface Row {
  profile_id: number; platform: string; username: string; full_name: string | null; category: string | null; is_verified: boolean
  followers: number; median_er: number | null; median_views: number | null; view_rate: number | null; avg_likes: number | null; avg_comments: number | null
  posts_per_week: number | null; sponsored_pct: number | null; last_post_at: string | null; last_scraped_at: string
  note: string | null; added_at: string; followers_when_added: number | null; growth_since_added_pct: number | null; creator_id: number | null
}

export default function WatchlistPage() {
  const { data, error, loading, reload, queries } = useApi<{ rows: Row[] }>('/api/watchlist')
  const [editing, setEditing] = useState<number | null>(null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState<number | null>(null)

  async function saveNote(id: number) {
    setBusy(id)
    try {
      await send('/api/watchlist', 'POST', { profileId: id, note })
      setEditing(null)
      reload()
    } catch (e: any) { toast(e.message, { kind: 'error' }) } finally { setBusy(null) }
  }
  async function remove(r: Row) {
    if (!confirm(`Remove @${r.username} from your watchlist?`)) return
    await send(`/api/watchlist?profileId=${r.profile_id}`, 'DELETE').catch(e => toast(e.message, { kind: 'error' }))
    reload()
  }

  const rows = data?.rows || []
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="watchlist · USER M:N TRACKED_PROFILE"
        title="Your"
        highlight="shortlist"
        subtitle="Creators you're considering, prospects to sign, competitors to keep an eye on. Refresh an account on Analyze and its numbers, and growth since you added it, update here."
        actions={<>
          <SqlPeek queries={queries} />
          {rows.length > 0 && <ExportButton dataset="watchlist" />}
          <Link href="/analyze" className="btn btn-primary btn-sm"><ScanSearch size={14} />Analyze an account</Link>
        </>}
      />

      {error ? <ErrorState message={error} onRetry={reload} /> : loading && !data ? <SkeletonRows rows={5} className="h-20" /> : rows.length === 0 ? (
        <EmptyState title="Nothing shortlisted yet" message="Analyze an account and hit “Add to watchlist”." action={<Link href="/analyze" className="btn btn-yellow btn-sm"><ScanSearch size={14} />Analyze</Link>} />
      ) : (
        <div className="card p-2 sm:p-4 overflow-x-auto">
          <table className="table-brutal min-w-[860px]">
            <thead>
              <tr><th>Account</th><th>Followers / subs</th><th>Since added</th><th>Median ER</th><th>Posts/wk</th><th>Sponsored</th><th>Last post</th><th>Note</th><th className="text-right">Actions</th></tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const yt = r.platform === 'YouTube'
                const tier = tierOf(r.followers, r.platform)
                const er = r.median_er
                const pq = yt ? '&p=youtube' : ''
                return (
                  <tr key={r.profile_id}>
                    <td>
                      <Link href={`/analyze?u=${r.username}${pq}`} className="flex items-center gap-2.5 group">
                        <Avatar name={r.full_name || r.username} id={r.username} size={34} />
                        <span className="min-w-0">
                          <span className="font-bold group-hover:underline flex items-center gap-1"><PlatformBadge platform={r.platform} iconOnly />@{r.username}{r.is_verified && <BadgeCheck size={13} className="text-teal" />}</span>
                          <span className="block text-[11px] font-semibold text-ink-muted truncate max-w-[200px]">{r.full_name || r.category || tier.name}</span>
                        </span>
                      </Link>
                    </td>
                    <td className="font-bold tabular-nums">{formatNum(r.followers)}<span className="block text-[10px] text-ink-muted font-semibold">{tier.name}{yt ? ' · subs' : ''}{yt && r.median_views ? ` · ${formatNum(r.median_views)} views/video` : ''}</span></td>
                    <td>{r.growth_since_added_pct == null ? <span className="text-xs text-ink-muted font-semibold">refresh later</span> : <span className={`chip ${r.growth_since_added_pct >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{r.growth_since_added_pct > 0 ? '+' : ''}{r.growth_since_added_pct}%</span>}</td>
                    <td>{er == null ? '—' : <span className={`chip ${er >= tier.benchmark ? 'bg-lime' : er >= tier.benchmark * 0.7 ? 'bg-yellow' : 'bg-pink-soft'}`}>{er.toFixed(2)}%</span>}</td>
                    <td className="font-semibold tabular-nums">{r.posts_per_week ?? '—'}</td>
                    <td className="font-semibold tabular-nums">{r.sponsored_pct == null ? '—' : `${r.sponsored_pct}%`}</td>
                    <td className="text-xs font-semibold text-ink-muted">{timeAgo(r.last_post_at)}<span className="block">data {timeAgo(r.last_scraped_at)}</span></td>
                    <td className="max-w-[220px]">
                      {editing === r.profile_id ? (
                        <form onSubmit={e => { e.preventDefault(); saveNote(r.profile_id) }} className="flex gap-1">
                          <input autoFocus className="input !py-1 !text-xs" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. pitch for Q1 launch" />
                          <button className="btn btn-sm btn-yellow !px-2">{busy === r.profile_id ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}</button>
                        </form>
                      ) : (
                        <button onClick={() => { setEditing(r.profile_id); setNote(r.note || '') }} className="text-left text-xs font-semibold text-ink-muted hover:text-ink flex gap-1 items-start">
                          <StickyNote size={12} className="shrink-0 mt-0.5" />{r.note || 'Add note'}
                        </button>
                      )}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Link href={`/strategist?scope=profile&u=${r.username}${pq}`} title="Ask the Strategist" className="btn btn-sm btn-ghost !px-2"><Bot size={12} /></Link>
                        {r.creator_id && <Link href={`/discover/${r.creator_id}`} title="On socAil" className="btn btn-sm btn-teal !px-2"><Bookmark size={12} /></Link>}
                        <button onClick={() => remove(r)} title="Remove" className="btn btn-sm btn-ghost !px-2"><Trash2 size={12} /></button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
