'use client'

import Link from 'next/link'
import { useState } from 'react'
import { Plus, Megaphone, Radio, Users, CalendarClock, Check, X, Loader2, ArrowUpRight } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import ExportButton from '@/components/ExportButton'
import StatCard from '@/components/StatCard'
import StatusPill from '@/components/StatusPill'
import { ErrorState, EmptyState } from '@/components/States'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { formatNum } from '@/lib/format'
import Timeline from './_components/Timeline'
import RosterStack from './_components/RosterStack'

interface Campaign {
  campaign_id: number
  brand_id: number
  brand_name: string
  industry: string
  campaign_name: string
  start_date: string
  end_date: string
  campaign_status: 'Active' | 'Upcoming' | 'Completed'
  participating_creators: number
  active_creators: number
  completed_creators: number
  total_reach: number
  total_days: number
  elapsed_days: number
  starts_in_days: number
  roster: { creator_id: number; name: string; status: string }[]
  my_status?: string
}

interface CampaignsResponse {
  campaigns: Campaign[]
  crewIds: number[]
  scope: string
  viewer: { role: string; canCreate: boolean; brandName: string | null }
}

const TABS = ['All', 'Active', 'Upcoming', 'Completed'] as const
const BRAND_BG: Record<string, string> = { Nike: '#E9FF52', Spotify: '#ABFF57', 'Sony Music': '#C9B6FF', Razer: '#2EB8A0', Figma: '#FF6B8A' }

export default function CampaignsPage() {
  const { data, error, loading, reload, queries } = useApi<CampaignsResponse>('/api/campaigns')
  const [tab, setTab] = useState<(typeof TABS)[number]>('All')
  const [busy, setBusy] = useState<string | null>(null)

  const all = data?.campaigns || []
  const shown = tab === 'All' ? all : all.filter(c => c.campaign_status === tab)
  const role = data?.viewer.role
  const isCreator = role === 'Creator'
  const invites = all.filter(c => c.my_status === 'Invited')
  const counts = Object.fromEntries(TABS.map(t => [t, t === 'All' ? all.length : all.filter(c => c.campaign_status === t).length]))
  const creatorsEngaged = new Set(all.flatMap(c => c.roster.filter(r => r.status !== 'Declined').map(r => r.creator_id))).size

  async function respond(c: Campaign, status: 'Accepted' | 'Declined') {
    setBusy(`${c.campaign_id}-${status}`)
    try {
      await send(`/api/campaigns/${c.campaign_id}`, 'PATCH', { status })
      toast(status === 'Accepted' ? `You're in: ${c.campaign_name}` : `Declined ${c.campaign_name}`, {
        kind: 'sql',
        detail: `UPDATE campaign_creators SET status = '${status}' WHERE campaign_id = ${c.campaign_id} …`,
      })
      reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setBusy(null)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow={`Campaigns · view_campaign_overview${data ? ` · ${data.scope}` : ''}`}
        title={data?.viewer.canCreate ? `${data.viewer.brandName}` : isCreator ? 'Your brand' : 'Brand'}
        highlight={isCreator ? 'deals' : 'campaigns'}
        subtitle="Status is never stored — Active, Upcoming and Completed are derived from the dates with a CASE expression every time you load this page."
        actions={<>
          <ExportButton dataset="campaigns" />
          <SqlPeek queries={queries} />
          {data?.viewer.canCreate && <Link href="/campaigns/new" className="btn btn-primary btn-sm"><Plus size={14} />New campaign</Link>}
        </>}
      />

      {error && <ErrorState message={error} onRetry={reload} />}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8 stagger">
        <StatCard label="Campaigns" value={all.length} format={n => String(Math.round(n))} icon={Megaphone} accent="#E9FF52" loading={loading && !data} hint={`${counts.Active ?? 0} running now`} />
        <StatCard label={isCreator ? 'Open invites' : 'Upcoming'} value={isCreator ? invites.length : counts.Upcoming} format={n => String(Math.round(n))} icon={CalendarClock} accent="#9ED8FF" loading={loading && !data} hint={isCreator ? 'waiting for your answer' : 'not started yet'} />
        <StatCard label="Creators engaged" value={creatorsEngaged} format={n => String(Math.round(n))} icon={Users} accent="#ABFF57" loading={loading && !data} hint="excluding declined" />
        <StatCard label="Peak reach" value={Math.max(0, ...all.map(c => c.total_reach))} icon={Radio} accent="#FF6B8A" loading={loading && !data} hint="largest combined roster audience" />
      </div>

      {isCreator && invites.length > 0 && (
        <section className="card bg-yellow p-5 mb-8 animate-fade-up">
          <p className="sticker bg-pink text-white -rotate-1 mb-4">📬 {invites.length} brand invite{invites.length > 1 ? 's' : ''} waiting</p>
          <div className="space-y-3">
            {invites.map(c => (
              <div key={c.campaign_id} className="bg-paper border-2 border-ink rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3">
                <div className="flex-1 min-w-0">
                  <p className="font-display font-extrabold text-lg leading-tight">{c.campaign_name}</p>
                  <p className="text-xs font-semibold text-ink-muted">{c.brand_name} · {c.industry} · {c.campaign_status}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => respond(c, 'Accepted')} disabled={!!busy} className="btn btn-sm btn-teal">
                    {busy === `${c.campaign_id}-Accepted` ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} strokeWidth={3} />}Accept
                  </button>
                  <button onClick={() => respond(c, 'Declined')} disabled={!!busy} className="btn btn-sm btn-ghost">
                    {busy === `${c.campaign_id}-Declined` ? <Loader2 size={13} className="animate-spin" /> : <X size={13} strokeWidth={3} />}Decline
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap gap-2 mb-5">
        {TABS.map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`btn btn-sm ${tab === t ? 'btn-primary' : 'btn-ghost'}`}
          >
            {t}<span className={`rounded-md px-1.5 text-[10px] font-extrabold ${tab === t ? 'bg-yellow text-ink' : 'bg-cream-dark'}`}>{counts[t] ?? 0}</span>
          </button>
        ))}
      </div>

      {loading && !data && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">{[0, 1, 2, 3].map(i => <div key={i} className="skeleton h-64 rounded-2xl" />)}</div>
      )}

      {data && shown.length === 0 && (
        <EmptyState
          title={all.length ? `No ${tab.toLowerCase()} campaigns` : isCreator ? 'No brand deals yet' : 'No campaigns yet'}
          message={data.viewer.canCreate ? 'Launch your first campaign and invite creators from discovery.' : isCreator ? 'When a brand invites you, it will appear here.' : undefined}
          action={data.viewer.canCreate ? <Link href="/campaigns/new" className="btn btn-yellow btn-sm"><Plus size={14} />New campaign</Link> : undefined}
        />
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 stagger">
        {shown.map(c => (
          <article key={c.campaign_id} className={`card card-hover p-5 sm:p-6 flex flex-col relative ${c.campaign_status === 'Completed' ? 'bg-cream' : ''}`}>
            <Link href={`/campaigns/${c.campaign_id}`} className="absolute inset-0 rounded-2xl" aria-label={`Open ${c.campaign_name}`} />
            <div className="flex items-start justify-between gap-3">
              <span className="sticker -rotate-2" style={{ background: BRAND_BG[c.brand_name] || '#E9FF52' }}>{c.brand_name}</span>
              <div className="flex items-center gap-1.5">
                {c.my_status && <span className="text-[10px] font-extrabold uppercase text-ink-muted">You:</span>}
                {c.my_status && <StatusPill status={c.my_status} />}
                <StatusPill status={c.campaign_status} />
              </div>
            </div>
            <h3 className="font-display font-extrabold text-xl sm:text-2xl leading-tight mt-4">{c.campaign_name}</h3>
            <p className="text-xs font-semibold text-ink-muted mt-1">{c.industry}</p>

            <div className="mt-5"><Timeline c={c} /></div>

            <div className="grid grid-cols-3 gap-2 mt-5">
              <div>
                <p className="font-display font-extrabold text-2xl leading-none">{formatNum(c.total_reach)}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted mt-1">reach</p>
              </div>
              <div>
                <p className="font-display font-extrabold text-2xl leading-none">{c.participating_creators}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted mt-1">creators</p>
              </div>
              <div>
                <p className="font-display font-extrabold text-2xl leading-none">{c.active_creators}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-ink-muted mt-1">live now</p>
              </div>
            </div>

            <div className="mt-auto pt-5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RosterStack roster={c.roster} />
                {data!.crewIds.length > 0 && (
                  <span className="chip bg-yellow">{c.roster.filter(r => data!.crewIds.includes(r.creator_id)).length} from your crew</span>
                )}
              </div>
              <ArrowUpRight size={20} className="shrink-0" />
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
