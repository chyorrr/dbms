'use client'

import Link from 'next/link'
import { useState } from 'react'
import {
  ArrowLeft, Radio, Users, Eye, CalendarDays, Send, Search, Check, X, Loader2, Trash2, PlayCircle, Flag, ShieldAlert, Sparkles,
} from 'lucide-react'
import SqlPeek from '@/components/SqlPeek'
import StatCard from '@/components/StatCard'
import StatusPill from '@/components/StatusPill'
import Avatar from '@/components/Avatar'
import PlatformBadge from '@/components/PlatformBadge'
import SqlCode from '@/components/SqlCode'
import { ErrorState, EmptyState } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatNum, formatPct, timeAgo } from '@/lib/format'
import Timeline from '../_components/Timeline'

interface DetailResponse {
  campaign: {
    campaign_id: number; brand_id: number; brand_name: string; industry: string; campaign_name: string
    start_date: string; end_date: string; campaign_status: string
    participating_creators: number; active_creators: number; completed_creators: number; total_reach: number
    total_days: number; elapsed_days: number; starts_in_days: number
  }
  roster: { creator_id: number; name: string; category: string; status: string; joined_at: string; followers: number; growth_30d: number; engagement_rate: number; platforms: string | null }[]
  breakdown: { status: string; count: number }[]
  content: { content_id: number; creator_id: number; creator_name: string; platform: string; content_type: string; caption: string; posted_at: string; views: number; likes: number; engagement_score: number }[]
  candidates: { creator_id: number; name: string; category: string; followers: number; growth_90d: number; is_managed: boolean }[]
  campaignViews: number
  viewer: { role: string; canManage: boolean; creatorId: number | null; myStatus: string | null }
}

const STATUS_COLOR: Record<string, string> = { Active: '#ABFF57', Accepted: '#2EB8A0', Invited: '#E9FF52', Completed: '#1C1A17', Declined: '#FF6B8A' }

export default function CampaignDetailPage({ params }: { params: { id: string } }) {
  const { data, error, loading, reload, queries } = useApi<DetailResponse>(`/api/campaigns/${params.id}`)
  const [busy, setBusy] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [rejection, setRejection] = useState<string | null>(null)

  async function act(key: string, fn: () => Promise<any>, ok: string, detail: string) {
    setBusy(key)
    try {
      await fn()
      toast(ok, { kind: 'sql', detail })
      setRejection(null)
      reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error', detail: e.message.includes('already ended') ? 'Raised by trigger trg_guard_campaign_join' : undefined })
      if (e.message.includes('already ended')) setRejection(e.message)
    } finally {
      setBusy(null)
    }
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link href="/campaigns" className="btn btn-ghost btn-sm"><ArrowLeft size={14} />Campaigns</Link>
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }
  if (loading && !data) {
    return <div className="space-y-5"><div className="skeleton h-64 rounded-2xl" /><div className="skeleton h-96 rounded-2xl" /></div>
  }
  if (!data) return null

  const { campaign: c, roster, viewer } = data
  const id = c.campaign_id
  const ended = c.campaign_status === 'Completed'
  const candidates = data.candidates.filter(x => !search || x.name.toLowerCase().includes(search.toLowerCase()) || x.category.toLowerCase().includes(search.toLowerCase()))
  const totalRoster = data.breakdown.reduce((s, b) => s + b.count, 0)
  const daysLeft = c.campaign_status === 'Active' ? c.total_days - c.elapsed_days : c.campaign_status === 'Upcoming' ? c.starts_in_days : 0

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3">
        <Link href="/campaigns" className="btn btn-ghost btn-sm"><ArrowLeft size={14} />Campaigns</Link>
        <SqlPeek queries={queries} />
      </div>

      {/* Hero */}
      <section className={`card p-5 sm:p-8 relative overflow-hidden animate-fade-up ${ended ? 'bg-cream' : 'bg-paper'}`}>
        <div className="absolute inset-0 bg-grid opacity-60 pointer-events-none" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="sticker bg-yellow -rotate-2">{c.brand_name}</span>
            <StatusPill status={c.campaign_status} />
            <span className="text-xs font-bold text-ink-muted">{c.industry}</span>
          </div>
          <h1 className="h-display text-3xl sm:text-5xl leading-[1.05] mt-4 max-w-3xl">{c.campaign_name}</h1>
          <div className="mt-6 max-w-3xl"><Timeline c={c} big /></div>
        </div>
      </section>

      {viewer.myStatus === 'Invited' && (
        <section className="card bg-yellow p-5 flex flex-col sm:flex-row sm:items-center gap-3 animate-fade-up">
          <p className="flex-1 font-display font-extrabold text-xl">{c.brand_name} invited you to this campaign.</p>
          <div className="flex gap-2">
            <button disabled={!!busy} className="btn btn-sm btn-teal" onClick={() => act('acc', () => send(`/api/campaigns/${id}`, 'PATCH', { status: 'Accepted' }), 'Invite accepted', `UPDATE campaign_creators SET status = 'Accepted' WHERE campaign_id = ${id} …`)}>
              {busy === 'acc' ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} strokeWidth={3} />}Accept
            </button>
            <button disabled={!!busy} className="btn btn-sm btn-ghost" onClick={() => act('dec', () => send(`/api/campaigns/${id}`, 'PATCH', { status: 'Declined' }), 'Invite declined', `UPDATE campaign_creators SET status = 'Declined' WHERE campaign_id = ${id} …`)}>
              {busy === 'dec' ? <Loader2 size={13} className="animate-spin" /> : <X size={13} strokeWidth={3} />}Decline
            </button>
          </div>
        </section>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 stagger">
        <StatCard label="Combined reach" value={c.total_reach} icon={Radio} accent="#FF6B8A" hint="followers of everyone not declined" />
        <StatCard label="Roster" value={c.participating_creators} format={n => String(Math.round(n))} icon={Users} accent="#E9FF52" hint={`${c.active_creators} active · ${c.completed_creators} completed`} />
        <StatCard label="Campaign views" value={data.campaignViews} icon={Eye} accent="#9ED8FF" hint="posts inside the campaign window" />
        <StatCard
          label={c.campaign_status === 'Upcoming' ? 'Starts in' : c.campaign_status === 'Active' ? 'Days left' : 'Duration'}
          value={ended ? c.total_days : daysLeft}
          format={n => `${Math.round(n)}d`}
          icon={CalendarDays}
          accent="#ABFF57"
          hint={`${c.total_days}-day campaign`}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Roster */}
        <section className="min-w-0 card p-5 sm:p-6 lg:col-span-2 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <p className="eyebrow">campaign_creators · relationship attribute “status”</p>
              <h2 className="h-display text-xl sm:text-2xl">Roster</h2>
            </div>
            {totalRoster > 0 && (
              <div className="flex h-4 w-48 rounded-full border-2 border-ink overflow-hidden" title="Roster by status (GROUP BY)">
                {data.breakdown.map(b => (
                  <span key={b.status} style={{ width: `${(b.count / totalRoster) * 100}%`, background: STATUS_COLOR[b.status] }} title={`${b.status}: ${b.count}`} />
                ))}
              </div>
            )}
          </div>

          {roster.length === 0 ? (
            <EmptyState title="Nobody on the roster yet" message={viewer.canManage ? 'Invite creators from the panel on the right.' : undefined} />
          ) : (
            <div className="overflow-x-auto -mx-2">
              <table className="table-brutal min-w-[620px]">
                <thead>
                  <tr>
                    <th>Creator</th>
                    <th>Followers</th>
                    <th>30d</th>
                    <th>Engage</th>
                    <th>Status</th>
                    {viewer.canManage && <th className="text-right">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {roster.map(r => (
                    <tr key={r.creator_id} className={r.creator_id === viewer.creatorId ? 'bg-yellow/30' : ''}>
                      <td>
                        <Link href={`/discover/${r.creator_id}`} className="flex items-center gap-2.5 group">
                          <Avatar name={r.name} id={r.creator_id} size={34} />
                          <span className="min-w-0">
                            <span className="block font-bold group-hover:underline">{r.name}{r.creator_id === viewer.creatorId && ' (you)'}</span>
                            <span className="block text-[11px] font-semibold text-ink-muted">{r.category} · joined {timeAgo(r.joined_at)}</span>
                          </span>
                        </Link>
                      </td>
                      <td className="font-bold tabular-nums">{formatNum(r.followers)}</td>
                      <td><span className={`chip ${r.growth_30d >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{formatPct(r.growth_30d)}</span></td>
                      <td className="font-semibold tabular-nums">{r.engagement_rate.toFixed(1)}%</td>
                      <td><StatusPill status={r.status} /></td>
                      {viewer.canManage && (
                        <td>
                          <div className="flex justify-end gap-1">
                            {r.status === 'Accepted' && !ended && (
                              <button disabled={!!busy} title="Mark Active" className="btn btn-sm btn-yellow !px-2"
                                onClick={() => act(`a${r.creator_id}`, () => send(`/api/campaigns/${id}`, 'PATCH', { creatorId: r.creator_id, status: 'Active' }), `${r.name} is now Active`, `UPDATE campaign_creators SET status = 'Active' …`)}>
                                {busy === `a${r.creator_id}` ? <Loader2 size={12} className="animate-spin" /> : <PlayCircle size={12} />}
                              </button>
                            )}
                            {r.status === 'Active' && (
                              <button disabled={!!busy} title="Mark Completed" className="btn btn-sm btn-primary !px-2"
                                onClick={() => act(`c${r.creator_id}`, () => send(`/api/campaigns/${id}`, 'PATCH', { creatorId: r.creator_id, status: 'Completed' }), `${r.name} delivered`, `UPDATE campaign_creators SET status = 'Completed' …`)}>
                                {busy === `c${r.creator_id}` ? <Loader2 size={12} className="animate-spin" /> : <Flag size={12} />}
                              </button>
                            )}
                            <button disabled={!!busy} title="Remove from roster" className="btn btn-sm btn-ghost !px-2"
                              onClick={() => confirm(`Remove ${r.name} from this campaign?`) && act(`d${r.creator_id}`, () => send(`/api/campaigns/${id}?creatorId=${r.creator_id}`, 'DELETE'), `${r.name} removed`, `DELETE FROM campaign_creators WHERE campaign_id = ${id} AND creator_id = ${r.creator_id}`)}>
                              {busy === `d${r.creator_id}` ? <Loader2 size={12} className="animate-spin" /> : <Trash2 size={12} />}
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {data.breakdown.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-4">
              {data.breakdown.map(b => (
                <span key={b.status} className="chip bg-paper">
                  <span className="w-2.5 h-2.5 rounded-full border border-ink" style={{ background: STATUS_COLOR[b.status] }} />
                  {b.status} · {b.count}
                </span>
              ))}
            </div>
          )}
        </section>

        {/* Invite panel (brand owner) or highlights */}
        {viewer.canManage ? (
          <section className={`card p-5 flex flex-col ${ended ? 'bg-pink-soft' : ''}`}>
            <div className="flex items-center gap-2 mb-1">
              {ended ? <ShieldAlert size={16} /> : <Send size={16} />}
              <h2 className="font-display font-extrabold text-lg">{ended ? 'Try to invite anyway' : 'Invite creators'}</h2>
            </div>
            <p className="text-xs font-semibold text-ink-muted mb-3">
              {ended
                ? 'This campaign has ended. A BEFORE INSERT trigger guards campaign_creators — click invite and watch PostgreSQL refuse.'
                : 'Ranked by 90-day growth. Not on the roster yet (NOT EXISTS).'}
            </p>

            {rejection && (
              <div className="mb-3 animate-fade-up">
                <div className="rounded-xl border-2 border-ink bg-pink text-white p-3 mb-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider">Rejected by the database</p>
                  <p className="text-sm font-bold mt-1">{rejection}</p>
                </div>
                <SqlCode sql={`-- trg_guard_campaign_join (BEFORE INSERT)\nIF v_end < CURRENT_DATE THEN\n  RAISE EXCEPTION 'Campaign "%" already ended on %', v_name, v_end\n    USING ERRCODE = 'check_violation';\nEND IF;`} className="!text-[11px] !p-3" />
              </div>
            )}

            <label className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input className="input pl-9 !py-2" placeholder="Search creators…" value={search} onChange={e => setSearch(e.target.value)} />
            </label>
            <div className="space-y-2 overflow-y-auto max-h-[420px] pr-1">
              {candidates.length === 0 && <p className="text-xs font-semibold text-ink-muted p-2">Everyone is already on the roster.</p>}
              {candidates.map(x => (
                <div key={x.creator_id} className="flex items-center gap-2.5 rounded-xl border-2 border-ink/10 bg-paper px-2.5 py-2">
                  <Avatar name={x.name} id={x.creator_id} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold truncate">{x.name}</p>
                    <p className="text-[11px] font-semibold text-ink-muted truncate">{formatNum(x.followers)} · {formatPct(x.growth_90d, true, 0)} 90d</p>
                  </div>
                  <button
                    disabled={!!busy}
                    className={`btn btn-sm !px-2.5 ${ended ? 'btn-pink' : 'btn-yellow'}`}
                    onClick={() => act(`i${x.creator_id}`, () => send(`/api/campaigns/${id}`, 'POST', { creatorId: x.creator_id }), `${x.name} invited`, `INSERT INTO campaign_creators VALUES (${id}, ${x.creator_id}, 'Invited')`)}
                  >
                    {busy === `i${x.creator_id}` ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                    Invite
                  </button>
                </div>
              ))}
            </div>
          </section>
        ) : (
          <section className="card p-5 bg-forest text-white">
            <Sparkles size={18} className="text-yellow" />
            <p className="font-display font-extrabold text-xl mt-2">How this page is built</p>
            <ul className="text-sm text-white/80 font-medium mt-3 space-y-2 list-disc pl-4">
              <li>Status comes from a <b className="text-yellow">CASE</b> on start/end dates inside <code className="font-mono text-lime">view_campaign_overview</code>.</li>
              <li>Reach is a correlated subquery summing the roster&apos;s followers.</li>
              <li>The roster bar is a <b className="text-yellow">GROUP BY status</b>.</li>
              <li>Joining an ended campaign is blocked by a <b className="text-yellow">trigger</b>.</li>
            </ul>
          </section>
        )}
      </div>

      {/* Content in window */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div>
            <p className="eyebrow">posted between start_date and end_date</p>
            <h2 className="h-display text-xl sm:text-2xl">Campaign content</h2>
          </div>
          <span className="chip bg-yellow">{formatNum(data.campaignViews)} views</span>
        </div>
        {data.content.length === 0 ? (
          <EmptyState title="No posts in the campaign window yet" message={c.campaign_status === 'Upcoming' ? 'The campaign has not started.' : 'Roster creators have not posted since it began.'} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 stagger">
            {data.content.map(p => (
              <div key={p.content_id} className="rounded-xl border-2 border-ink bg-paper p-4 flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <PlatformBadge platform={p.platform} />
                  <span className="text-[11px] font-semibold text-ink-muted">{timeAgo(p.posted_at)}</span>
                </div>
                <p className="text-sm font-bold leading-snug line-clamp-2">{p.caption}</p>
                <div className="flex items-center justify-between mt-auto pt-1">
                  <span className="text-xs font-semibold text-ink-muted">{p.creator_name}</span>
                  <span className="font-display font-extrabold">{formatNum(p.views)} <span className="text-[10px] text-ink-muted font-bold">views</span></span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
