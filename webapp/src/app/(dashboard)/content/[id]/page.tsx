'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Eye, Heart, MessageCircle, Share2, Bookmark, Trophy, Trash2, Hash, Calculator, TrendingUp } from 'lucide-react'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import PlatformBadge from '@/components/PlatformBadge'
import GrowthChart, { ChartLegend } from '@/components/GrowthChart'
import { ErrorState, SkeletonRows } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatDate, formatFull, formatNum, timeAgo } from '@/lib/format'

export default function ContentDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter()
  const { data, error, loading, reload, queries } = useApi<any>(`/api/content/${params.id}`)
  const [confirm, setConfirm] = useState(false)
  const [deleting, setDeleting] = useState(false)

  if (error) {
    return (
      <div className="space-y-4">
        <BackLink />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }
  if (loading && !data) {
    return (
      <div className="space-y-6">
        <BackLink />
        <div className="skeleton h-32" />
        <SkeletonRows rows={3} className="h-24" />
      </div>
    )
  }

  const { post, snapshots = [], keywords = [], growth } = data
  const chart = snapshots.map((s: any) => ({
    label: new Date(s.recorded_at).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }),
    Views: s.views,
    Likes: s.likes,
  }))
  const score = post.likes + 2 * post.comments + 3 * post.shares + 2 * post.saves

  async function remove() {
    setDeleting(true)
    try {
      const res = await send(`/api/content/${post.content_id}`, 'DELETE')
      toast('Post deleted', {
        kind: 'sql',
        detail: `DELETE FROM content → ON DELETE CASCADE removed ${res.cascaded.metrics} metric snapshot${res.cascaded.metrics === 1 ? '' : 's'} + ${res.cascaded.tags} tag link${res.cascaded.tags === 1 ? '' : 's'}`,
      })
      router.push('/content')
      router.refresh()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <BackLink />
        <SqlPeek queries={queries} />
      </div>

      <header className="card p-6 sm:p-8 bg-paper relative overflow-hidden animate-fade-up">
        <div className="absolute inset-0 bg-dots opacity-[0.06] pointer-events-none" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <PlatformBadge platform={post.platform} size="md" />
            <span className="chip bg-cream">{post.content_type}</span>
            <span className="chip bg-paper">@{post.username}</span>
            <span className="text-xs font-semibold text-ink-muted">
              Posted {formatDate(post.posted_at)} · {timeAgo(post.posted_at)}
            </span>
          </div>
          <h1 className="h-display text-2xl sm:text-4xl leading-tight max-w-4xl">{post.caption || 'Untitled post'}</h1>
          <div className="flex flex-wrap gap-2 mt-5">
            <span className="sticker bg-yellow -rotate-2"><Trophy size={12} strokeWidth={3} />#{post.creator_rank} of your {post.creator_posts}</span>
            <span className="sticker bg-lavender rotate-1"><Trophy size={12} strokeWidth={3} />#{post.global_rank} of {post.total_posts} platform-wide</span>
            {growth?.viewsPct != null && (
              <span className="sticker bg-lime -rotate-1"><TrendingUp size={12} strokeWidth={3} />+{growth.viewsPct}% views in {growth.days}d</span>
            )}
          </div>
        </div>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 stagger">
        <StatCard label="Views" value={post.views} icon={Eye} accent="#9ED8FF" />
        <StatCard label="Likes" value={post.likes} icon={Heart} accent="#FF6B8A" />
        <StatCard label="Comments" value={post.comments} icon={MessageCircle} accent="#C9B6FF" />
        <StatCard label="Shares" value={post.shares} icon={Share2} accent="#ABFF57" />
        <div className="col-span-2 md:col-span-1">
          <StatCard label="Saves" value={post.saves} icon={Bookmark} accent="#E9FF52" />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="card p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="eyebrow">engagement_metrics · {snapshots.length} snapshots</p>
              <h2 className="h-display text-xl">How this post grew</h2>
            </div>
            <ChartLegend series={['Views', 'Likes']} />
          </div>
          {chart.length > 1 ? (
            <GrowthChart data={chart} series={['Views', 'Likes']} height={260} />
          ) : (
            <p className="text-sm text-ink-muted font-medium py-16 text-center">
              Only one snapshot so far. Run a <Link href="/import" className="font-bold underline">sync</Link> to record another.
            </p>
          )}
        </section>

        <section className="card p-5 sm:p-6 bg-ink text-white">
          <div className="flex items-center gap-2 mb-3">
            <span className="w-8 h-8 rounded-lg bg-yellow border-2 border-yellow flex items-center justify-center text-ink"><Calculator size={15} /></span>
            <p className="eyebrow !text-yellow">fn_engagement_score()</p>
          </div>
          <p className="font-mono text-sm leading-relaxed text-white/80">
            likes + 2·comments + 3·shares + 2·saves
          </p>
          <div className="font-mono text-xs leading-7 mt-4 text-white/70">
            <p>{formatFull(post.likes)} <span className="text-yellow">+ 2×</span>{formatFull(post.comments)}</p>
            <p><span className="text-yellow">+ 3×</span>{formatFull(post.shares)} <span className="text-yellow">+ 2×</span>{formatFull(post.saves)}</p>
          </div>
          <p className="font-display font-extrabold text-4xl text-lime mt-3 tabular-nums">= {formatFull(score)}</p>
          <div className="mt-5 pt-4 border-t border-white/15">
            <p className="eyebrow !text-white/60">Engagement rate</p>
            <p className="font-display font-extrabold text-3xl text-pink tabular-nums">{Number(post.engagement_rate).toFixed(2)}%</p>
            <p className="text-xs text-white/50 mt-1">(likes + comments + shares + saves) ÷ views</p>
          </div>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="card p-5 sm:p-6 lg:col-span-2 overflow-hidden">
          <p className="eyebrow">Time series</p>
          <h2 className="h-display text-xl mb-4">Every snapshot</h2>
          <div className="overflow-x-auto -mx-2">
            <table className="table-brutal min-w-[560px]">
              <thead>
                <tr>
                  <th>Recorded</th>
                  <th className="!text-right">Views</th>
                  <th className="!text-right">Likes</th>
                  <th className="!text-right">Comments</th>
                  <th className="!text-right">Shares</th>
                  <th className="!text-right">Saves</th>
                  <th className="!text-right">Score</th>
                </tr>
              </thead>
              <tbody>
                {[...snapshots].reverse().map((s: any, i: number) => (
                  <tr key={s.metric_id}>
                    <td className="font-semibold whitespace-nowrap">
                      {formatDate(s.recorded_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}
                      {i === 0 && <span className="chip bg-lime ml-2">latest</span>}
                    </td>
                    <td className="text-right tabular-nums font-bold">{formatNum(s.views)}</td>
                    <td className="text-right tabular-nums">{formatNum(s.likes)}</td>
                    <td className="text-right tabular-nums">{formatNum(s.comments)}</td>
                    <td className="text-right tabular-nums">{formatNum(s.shares)}</td>
                    <td className="text-right tabular-nums">{formatNum(s.saves)}</td>
                    <td className="text-right tabular-nums font-bold">{formatNum(s.score)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <p className="eyebrow">content_keywords · M:N</p>
            <h2 className="h-display text-xl mb-4">Hashtags</h2>
            {keywords.length === 0 ? (
              <p className="text-sm text-ink-muted font-medium">No hashtags on this post.</p>
            ) : (
              <div className="space-y-2">
                {keywords.map((k: any) => (
                  <div key={k.keyword_id} className="flex items-center justify-between gap-2 bg-cream border-2 border-ink rounded-xl px-3 py-2">
                    <span className="font-bold text-sm flex items-center gap-1"><Hash size={13} className="text-teal" />{k.keyword.replace(/^#/, '')}</span>
                    <span className="text-[11px] font-semibold text-ink-muted">{k.category} · on {k.used_on} post{k.used_on === 1 ? '' : 's'}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card p-5 sm:p-6 bg-pink-soft">
            <p className="eyebrow">Danger zone</p>
            <h2 className="h-display text-xl">Delete this post</h2>
            <p className="text-sm text-ink-muted font-medium mt-1">
              Its {snapshots.length} metric snapshot{snapshots.length === 1 ? '' : 's'} and {keywords.length} tag link{keywords.length === 1 ? '' : 's'} go with it — <span className="font-mono text-xs">ON DELETE CASCADE</span>.
            </p>
            {confirm ? (
              <div className="flex gap-2 mt-4">
                <button onClick={remove} disabled={deleting} className="btn btn-pink flex-1"><Trash2 size={15} />{deleting ? 'Deleting…' : 'Yes, delete'}</button>
                <button onClick={() => setConfirm(false)} disabled={deleting} className="btn btn-ghost">Cancel</button>
              </div>
            ) : (
              <button onClick={() => setConfirm(true)} className="btn btn-ghost w-full mt-4"><Trash2 size={15} />Delete post</button>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}

function BackLink() {
  return (
    <Link href="/content" className="btn btn-ghost btn-sm">
      <ArrowLeft size={14} /> Content library
    </Link>
  )
}
