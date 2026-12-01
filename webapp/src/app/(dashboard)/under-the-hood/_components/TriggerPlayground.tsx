'use client'

import { useEffect, useState } from 'react'
import { Zap, Loader2, ArrowRight, ArrowDown, RotateCcw, Ban, CheckCircle2, Plus } from 'lucide-react'
import { useApi, send } from '@/lib/useApi'
import { toast } from '@/components/Toaster'
import SqlCode from '@/components/SqlCode'
import ResultTable from './ResultTable'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

function Step({ on, label, sub, tone }: { on: boolean; label: string; sub: string; tone: string }) {
  return (
    <div className={`flex-1 min-w-0 rounded-xl border-2 border-ink p-3 transition-all duration-500 ${on ? `${tone} shadow-brutal-sm scale-100` : 'bg-paper opacity-40 scale-[0.97]'}`}>
      <p className="font-mono text-[11px] font-semibold truncate">{label}</p>
      <p className="text-[11px] font-semibold opacity-80 mt-0.5 truncate">{sub}</p>
    </div>
  )
}

function Arrow({ on }: { on: boolean }) {
  return (
    <span className={`flex items-center justify-center shrink-0 transition-opacity duration-500 ${on ? 'opacity-100' : 'opacity-20'}`}>
      <ArrowRight size={18} className="hidden sm:block" strokeWidth={3} />
      <ArrowDown size={18} className="sm:hidden" strokeWidth={3} />
    </span>
  )
}

function RolledBack() {
  return (
    <p className="text-[11px] font-bold flex items-center gap-1.5 text-ink-muted mt-3">
      <RotateCcw size={12} /> Ran inside BEGIN … ROLLBACK — the demo never changes real data.
    </p>
  )
}

function FollowerDemo({ accounts }: { accounts: any[] }) {
  const [accountId, setAccountId] = useState<number | null>(null)
  const [stage, setStage] = useState(0)
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<any>(null)

  useEffect(() => {
    if (accountId === null && accounts.length) {
      setAccountId((accounts.find(a => a.username === 'kabir.sings') || accounts[0]).account_id)
    }
  }, [accounts, accountId])

  async function fire() {
    if (!accountId) return
    setBusy(true); setStage(0); setRes(null)
    try {
      const r = await send('/api/db/trigger-demo', 'POST', { demo: 'follower', accountId })
      setRes(r)
      for (let s = 1; s <= 3; s++) { setStage(s); await sleep(550) }
      toast('Trigger fired: snapshot logged automatically', { kind: 'sql', detail: 'UPDATE social_accounts → trg_log_follower_snapshot → INSERT account_growth_history' })
    } catch (e: any) {
      toast('Demo failed', { kind: 'error', detail: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5 flex flex-col">
      <div className="flex items-center gap-2 mb-1">
        <span className="sticker bg-lime">AFTER UPDATE</span>
        <span className="font-mono text-xs font-semibold">trg_log_follower_snapshot</span>
      </div>
      <h3 className="h-display text-xl mt-2">The app never writes history. The database does.</h3>
      <p className="text-sm text-ink-muted font-medium mt-1">Change an account&apos;s follower count and watch the trigger insert a row into the weak entity <span className="font-mono">account_growth_history</span>.</p>

      <div className="flex flex-col sm:flex-row gap-2 mt-4">
        <select className="input sm:flex-1" value={accountId ?? ''} onChange={e => { setAccountId(Number(e.target.value)); setStage(0); setRes(null) }} aria-label="Account">
          {accounts.map(a => <option key={a.account_id} value={a.account_id}>{a.creator_name} · {a.platform} @{a.username}</option>)}
        </select>
        <button onClick={fire} disabled={busy || !accountId} className="btn btn-pink">
          {busy ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} strokeWidth={3} />} 1,000 followers
        </button>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch gap-2 mt-5">
        <Step on={stage >= 1} tone="bg-yellow" label="UPDATE social_accounts" sub={res ? `${res.before.followers.toLocaleString('en-IN')} → ${res.after.followers.toLocaleString('en-IN')}` : 'followers + 1000'} />
        <Arrow on={stage >= 2} />
        <Step on={stage >= 2} tone="bg-pink text-white" label="⚡ trigger fires" sub="fn_log_follower_snapshot()" />
        <Arrow on={stage >= 3} />
        <Step on={stage >= 3} tone="bg-lime" label="INSERT history row" sub={res ? `${res.before.history_rows} → ${res.historyRowsAfter} rows` : 'account_growth_history'} />
      </div>

      {res && stage >= 3 && (
        <div className="mt-4 animate-fade-up">
          <p className="text-xs font-extrabold uppercase tracking-wider mb-2">Newest rows in account_growth_history (top row = written by the trigger)</p>
          <ResultTable columns={['account_id', 'recorded_at', 'follower_count']} rows={res.history} highlightFirst />
          <RolledBack />
        </div>
      )}
    </div>
  )
}

function GuardDemo() {
  const [busy, setBusy] = useState(false)
  const [res, setRes] = useState<any>(null)

  async function attempt() {
    setBusy(true); setRes(null)
    try {
      const r = await send('/api/db/trigger-demo', 'POST', { demo: 'guard' })
      await sleep(350)
      setRes(r)
      toast('Blocked by trg_guard_campaign_join', { kind: 'error', detail: r.blocked?.message })
    } catch (e: any) {
      toast('Demo failed', { kind: 'error', detail: e.message })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card p-5 flex flex-col">
      <div className="flex items-center gap-2 mb-1">
        <span className="sticker bg-pink text-white">BEFORE INSERT</span>
        <span className="font-mono text-xs font-semibold">trg_guard_campaign_join</span>
      </div>
      <h3 className="h-display text-xl mt-2">Business rules enforced by the database.</h3>
      <p className="text-sm text-ink-muted font-medium mt-1">Nobody can join a campaign that has already ended — even if the app had a bug, PostgreSQL would refuse the row.</p>

      <button onClick={attempt} disabled={busy} className="btn btn-primary mt-4 self-start">
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />} Try to join an ended campaign
      </button>

      {res && (
        <div className="mt-5 space-y-3 animate-fade-up">
          <div className="rounded-xl border-2 border-ink bg-pink text-white p-4 shadow-brutal-sm">
            <p className="font-bold flex items-center gap-2"><Ban size={16} />Rejected — {res.blockedCreator} → {res.ended.name}</p>
            <p className="font-mono text-[12px] mt-2 bg-ink/30 rounded-lg p-2.5 break-words">ERROR: {res.blocked?.message}</p>
            <p className="font-mono text-[11px] mt-1.5 opacity-90">SQLSTATE {res.blocked?.code} (check_violation)</p>
          </div>
          <div className="rounded-xl border-2 border-ink bg-lime p-4">
            <p className="font-bold flex items-center gap-2"><CheckCircle2 size={16} />Allowed — same INSERT into {res.running.name}</p>
            <p className="font-mono text-[12px] mt-1.5">{res.allowedCreator} · status = {res.allowed?.status}</p>
          </div>
          <RolledBack />
        </div>
      )}
    </div>
  )
}

export default function TriggerPlayground({ overview }: { overview: any }) {
  const { data } = useApi<any>('/api/db/trigger-demo')
  const [tab, setTab] = useState(0)
  const triggers: any[] = overview?.triggers || []
  const sources = ['fn_log_follower_snapshot', 'fn_guard_campaign_join']
    .map(n => (overview?.routines || []).find((r: any) => r.name === n))
    .filter(Boolean)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 [&>*]:min-w-0">
        <FollowerDemo accounts={data?.accounts || []} />
        <GuardDemo />
      </div>

      {sources.length > 0 && (
        <div className="card p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <h3 className="font-display font-extrabold text-lg">Trigger source — straight from pg_get_functiondef()</h3>
            <div className="flex gap-1.5">
              {sources.map((s: any, i: number) => (
                <button key={s.name} onClick={() => setTab(i)} className={`btn btn-sm ${tab === i ? 'btn-primary' : 'btn-ghost'}`}>{s.name}</button>
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 mb-3">
            {triggers.map(t => (
              <span key={t.trigger_name} className="chip bg-cream font-mono whitespace-normal break-all">
                {t.trigger_name}: {t.timing} {t.events} ON {t.table_name}
              </span>
            ))}
          </div>
          <SqlCode sql={sources[tab].source.trim()} className="max-h-[420px]" />
        </div>
      )}
    </div>
  )
}
