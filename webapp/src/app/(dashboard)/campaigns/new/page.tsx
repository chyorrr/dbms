'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { ArrowLeft, Rocket, Loader2, AlertTriangle, Lock } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import StatusPill from '@/components/StatusPill'
import SqlCode from '@/components/SqlCode'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import Timeline from '../_components/Timeline'

const DAY = 86_400_000
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }
const addDays = (base: string, n: number) => { const d = new Date(base + 'T00:00:00'); d.setDate(d.getDate() + n); return iso(d) }

export default function NewCampaignPage() {
  const router = useRouter()
  const { data: me, loading } = useApi<{ user: { role: string; brandName: string | null } }>('/api/auth/me')
  const [name, setName] = useState('')
  const [start, setStart] = useState(() => iso(today()))
  const [end, setEnd] = useState(() => addDays(iso(today()), 30))
  const [budget, setBudget] = useState('')
  const [objective, setObjective] = useState('Awareness')
  const [brief, setBrief] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const preview = useMemo(() => {
    const s = new Date(start + 'T00:00:00').getTime()
    const e = new Date(end + 'T00:00:00').getTime()
    const t = today().getTime()
    const total = Math.round((e - s) / DAY) + 1
    const status = e < t ? 'Completed' : s > t ? 'Upcoming' : 'Active'
    return {
      valid: e >= s,
      status,
      c: {
        campaign_status: status,
        start_date: start,
        end_date: end,
        total_days: Math.max(1, total),
        elapsed_days: Math.max(0, Math.min(Math.round((Math.min(e, t) - s) / DAY) + 1, total)),
        starts_in_days: Math.round((s - t) / DAY),
      },
    }
  }, [start, end])

  if (loading) return <div className="skeleton h-96 rounded-2xl" />

  if (me?.user.role !== 'Brand / Marketing Professional') {
    return (
      <div className="card p-8 text-center max-w-lg mx-auto">
        <Lock className="mx-auto" size={28} />
        <p className="font-display font-extrabold text-2xl mt-3">Brands only</p>
        <p className="text-sm text-ink-muted font-medium mt-1">Campaigns belong to a brand (BRAND 1:N CAMPAIGN). Sign in as a brand account to create one.</p>
        <Link href="/campaigns" className="btn btn-ghost btn-sm mt-5"><ArrowLeft size={14} />Back</Link>
      </div>
    )
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError(null)
    try {
      const res = await send<{ campaign: { campaign_id: number; name: string } }>('/api/campaigns', 'POST', { name, start_date: start, end_date: end, budget: Number(budget) || 0, objective, brief })
      toast(`“${res.campaign.name}” launched`, { kind: 'sql', detail: `INSERT INTO campaigns … RETURNING campaign_id = ${res.campaign.campaign_id}` })
      router.push(`/campaigns/${res.campaign.campaign_id}`)
    } catch (err: any) {
      setError(err.message)
      toast(err.message, { kind: 'error' })
      setSaving(false)
    }
  }

  return (
    <div>
      <Link href="/campaigns" className="btn btn-ghost btn-sm mb-5"><ArrowLeft size={14} />Campaigns</Link>
      <PageHeader
        eyebrow={`${me.user.brandName} · INSERT INTO campaigns`}
        title="Launch a"
        highlight="campaign"
        subtitle="Status isn't something you pick — it's derived from the dates. Change them and watch the preview flip between Upcoming, Active and Completed."
      />

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <form onSubmit={submit} className="min-w-0 card p-5 sm:p-7 space-y-5">
          <div>
            <label className="label" htmlFor="name">Campaign name</label>
            <input id="name" className="input" placeholder="e.g. Summer Drop Creator Collab" value={name} maxLength={150} onChange={e => setName(e.target.value)} required minLength={3} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="start">Start date</label>
              <input id="start" type="date" className="input" value={start} onChange={e => setStart(e.target.value)} required />
            </div>
            <div>
              <label className="label" htmlFor="end">End date</label>
              <input id="end" type="date" className="input" value={end} onChange={e => setEnd(e.target.value)} required />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-ink-muted self-center">Quick length:</span>
            {[14, 30, 60, 90].map(n => (
              <button type="button" key={n} onClick={() => setEnd(addDays(start, n - 1))} className="chip bg-paper hover:bg-yellow">{n} days</button>
            ))}
            <button type="button" onClick={() => { setStart(addDays(iso(today()), 14)); setEnd(addDays(iso(today()), 74)) }} className="chip bg-sky">Starts in 2 weeks</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="label" htmlFor="budget">Total budget (₹)</label>
              <input id="budget" className="input" inputMode="numeric" placeholder="e.g. 500000" value={budget} onChange={e => setBudget(e.target.value.replace(/[^\d]/g, ''))} />
            </div>
            <div>
              <label className="label" htmlFor="objective">Objective</label>
              <select id="objective" className="input" value={objective} onChange={e => setObjective(e.target.value)}>
                {['Awareness', 'Engagement', 'Conversions', 'Launch'].map(o => <option key={o}>{o}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="label" htmlFor="brief">Creative brief</label>
            <textarea id="brief" className="input min-h-[90px]" maxLength={2000} placeholder="What creators should make, must-haves, don'ts, tags…" value={brief} onChange={e => setBrief(e.target.value)} />
            <p className="text-[11px] font-semibold text-ink-muted mt-1">Creators see the brief. Budget and fees stay private to your brand and the creators' managers.</p>
          </div>

          {!preview.valid && (
            <div className="rounded-xl border-2 border-ink bg-pink-soft p-3 flex gap-2.5">
              <AlertTriangle size={18} className="shrink-0 text-coral" />
              <p className="text-xs font-semibold">End date is before the start date. You can still submit — the <b>CHECK (end_date &gt;= start_date)</b> constraint in PostgreSQL will reject it.</p>
            </div>
          )}

          {error && <div className="rounded-xl border-2 border-ink bg-pink text-white p-3 text-sm font-bold">{error}</div>}

          <button type="submit" disabled={saving || name.trim().length < 3} className="btn btn-primary w-full !py-3 text-base">
            {saving ? <Loader2 size={16} className="animate-spin" /> : <Rocket size={16} />}
            Launch campaign
          </button>
        </form>

        <div className="min-w-0 space-y-5 lg:sticky lg:top-6">
          <div className="card p-5 sm:p-6 relative overflow-hidden">
            <div className="absolute inset-0 bg-grid opacity-60 pointer-events-none" />
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <span className="sticker bg-yellow -rotate-2">{me.user.brandName}</span>
                <StatusPill status={preview.status} />
              </div>
              <p className="font-display font-extrabold text-2xl sm:text-3xl leading-tight mt-4 break-words">{name.trim() || 'Your campaign name'}</p>
              <p className="eyebrow mt-1">Live preview</p>
              <div className="mt-5">{preview.valid ? <Timeline c={preview.c} big /> : <p className="text-sm font-bold text-coral">Invalid date range</p>}</div>
            </div>
          </div>
          <SqlCode sql={`INSERT INTO campaigns (brand_id, name, start_date, end_date, budget, objective)\nVALUES ($brand, '${name.trim().replace(/'/g, "''") || '…'}', '${start}', '${end}', ${Number(budget) || 0}, '${objective}')\nRETURNING campaign_id;\n\n-- status is computed later in view_campaign_overview:\n-- CASE WHEN end_date < CURRENT_DATE THEN 'Completed'\n--      WHEN start_date > CURRENT_DATE THEN 'Upcoming'\n--      ELSE 'Active' END  →  '${preview.status}'`} />
        </div>
      </div>
    </div>
  )
}
