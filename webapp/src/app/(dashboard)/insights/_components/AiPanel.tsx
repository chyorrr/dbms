'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Sparkles, Loader2, CalendarPlus, Check, Database, Send, FileJson, KeyRound, Clock } from 'lucide-react'
import { useApi, send } from '@/lib/useApi'
import PlatformBadge from '@/components/PlatformBadge'
import SqlPeek from '@/components/SqlPeek'
import { toast } from '@/components/Toaster'

interface Idea {
  accountId: number
  platform: string
  username: string
  contentType: string
  caption: string
  hashtags: string[]
  day: string
  hour: number
  scheduledAt: string
  why: string
}

interface Result {
  headline: string
  insights: { insight_id: number; insight_type: string }[]
  ideas: Idea[]
  brief: Record<string, unknown>
  meta: { provider: string; model: string; ms: number; input: number; output: number }
  _queries: any[]
}

const stepsFor = (ai: string) => [
  { icon: Database, text: 'Running 10 SQL queries over your posts, metrics and growth history' },
  { icon: Send, text: `Sending the numbers (not your raw rows) to ${ai}` },
  { icon: Sparkles, text: `${ai} is reading the data and writing your strategy` },
]

const hourLabel = (h: number) => `${String(h).padStart(2, '0')}:00`

export default function AiPanel({ onSaved }: { onSaved: (ids: number[]) => void }) {
  const status = useApi<any>('/api/insights/ai')
  const enabled = !!status.data?.enabled
  const ai: string = status.data?.provider || 'AI'
  const [running, setRunning] = useState(false)
  const [step, setStep] = useState(0)
  const [result, setResult] = useState<Result | null>(null)
  const [showBrief, setShowBrief] = useState(false)
  const [scheduled, setScheduled] = useState<Record<number, 'busy' | 'done'>>({})

  useEffect(() => {
    if (!running) return
    setStep(0)
    const a = setTimeout(() => setStep(1), 1400)
    const b = setTimeout(() => setStep(2), 2600)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [running])

  async function ask() {
    setRunning(true)
    try {
      const res = await send<Result>('/api/insights/ai', 'POST')
      setResult(res)
      setScheduled({})
      onSaved(res.insights.map(i => i.insight_id))
      toast(`${res.meta.provider} wrote 3 insights + ${res.ideas.length} post ideas`, {
        kind: 'sql',
        detail: `${res._queries.length - 1} queries → ${res.meta.model} (${(res.meta.ms / 1000).toFixed(1)}s) → INSERT … SELECT FROM unnest() RETURNING ${res.insights.length} rows`,
      })
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setRunning(false)
    }
  }

  async function schedule(i: number, idea: Idea) {
    setScheduled(s => ({ ...s, [i]: 'busy' }))
    try {
      await send('/api/content', 'POST', {
        accountId: idea.accountId, contentType: idea.contentType, caption: idea.caption, scheduledAt: idea.scheduledAt,
      })
      setScheduled(s => ({ ...s, [i]: 'done' }))
      toast('Added to your planner', { detail: `${idea.contentType} on ${idea.platform} · ${new Date(idea.scheduledAt).toLocaleString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}` })
    } catch (e: any) {
      setScheduled(s => { const n = { ...s }; delete n[i]; return n })
      toast(e.message, { kind: 'error' })
    }
  }

  const brief = result?.brief || status.data?.brief
  const briefQueries = result?._queries || status.queries

  return (
    <section className="card p-0 overflow-hidden animate-fade-up">
      <div className="relative bg-gradient-to-br from-lavender via-pink-soft to-yellow p-6 sm:p-8 border-b-2 border-ink">
        <div className="absolute inset-0 bg-dots opacity-[0.12] pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
          <span className="w-16 h-16 rounded-2xl bg-ink border-2 border-ink flex items-center justify-center text-yellow -rotate-6 shadow-[4px_4px_0_0_#FFFDF8] shrink-0">
            <Sparkles size={30} />
          </span>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <span className="sticker bg-ink text-yellow">{enabled ? `Powered by ${ai}` : 'AI · not connected'}</span>
              {status.data?.model && <span className="sticker bg-paper font-mono">{status.data.model}</span>}
            </div>
            <h2 className="h-display text-2xl sm:text-3xl">Ask {enabled ? ai : 'the AI'} to read your numbers</h2>
            <p className="text-ink/75 text-sm sm:text-base font-medium mt-1 max-w-2xl">
              Postgres computes a brief of your growth trends, best formats, best time slots and top hashtags. The AI reads it and writes
              three insights plus three ready-to-schedule posts. The insights are saved to <code className="font-mono font-bold">ai_insights</code> with one
              multi-row <code className="font-mono font-bold">INSERT</code>.
            </p>
          </div>
          <div className="flex flex-col gap-2 self-start lg:self-auto">
            <button onClick={ask} disabled={running || !enabled} className="btn btn-primary !text-base !px-6 !py-3.5">
              {running ? <Loader2 size={18} className="animate-spin" /> : <Sparkles size={18} />}
              {running ? `${ai} is thinking…` : result ? 'Ask again' : `Ask ${ai}`}
            </button>
            <button onClick={() => setShowBrief(v => !v)} disabled={!brief} className="btn btn-ghost btn-sm justify-center">
              <FileJson size={14} />{showBrief ? 'Hide' : 'See'} what the AI sees
            </button>
          </div>
        </div>
        {!status.loading && !enabled && (
          <p className="relative mt-4 text-xs font-bold text-ink/80 flex items-start gap-2 bg-paper/70 border-2 border-ink rounded-xl px-3 py-2 max-w-2xl">
            <KeyRound size={14} className="shrink-0 mt-0.5" />
            <span>AI is switched off on this server. Add a free <code className="font-mono">GEMINI_API_KEY</code> (or <code className="font-mono">ANTHROPIC_API_KEY</code>) to <code className="font-mono">.env.local</code> and Vercel to turn it on. You can still inspect the exact brief it would receive.</span>
          </p>
        )}
      </div>

      {running && (
        <ol className="p-6 sm:p-8 space-y-3">
          {stepsFor(ai).map((s, i) => {
            const Icon = s.icon
            const state = i < step ? 'done' : i === step ? 'now' : 'todo'
            return (
              <li key={i} className={`flex items-center gap-3 text-sm font-bold transition-opacity ${state === 'todo' ? 'opacity-35' : ''}`}>
                <span className={`w-8 h-8 rounded-lg border-2 border-ink flex items-center justify-center ${state === 'done' ? 'bg-lime' : state === 'now' ? 'bg-yellow' : 'bg-paper'}`}>
                  {state === 'done' ? <Check size={15} /> : state === 'now' ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />}
                </span>
                {s.text}
              </li>
            )
          })}
        </ol>
      )}

      {result && !running && (
        <div className="p-6 sm:p-8">
          <p className="text-[11px] font-black uppercase tracking-widest text-ink-muted mb-1">{result.meta.provider}&apos;s read</p>
          <p className="h-display text-2xl sm:text-3xl leading-tight">“{result.headline}”</p>
          <p className="text-xs font-semibold text-ink-muted mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="flex items-center gap-1"><Clock size={12} />{(result.meta.ms / 1000).toFixed(1)}s</span>
            <span>{result.meta.input.toLocaleString()} tokens in · {result.meta.output.toLocaleString()} out</span>
            <span>3 insights saved below ↓</span>
            <SqlPeek queries={result._queries} label="SQL behind this" />
          </p>

          <h3 className="h-display text-xl mt-7 mb-3 flex items-center gap-2"><CalendarPlus size={20} />Your next three posts</h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {result.ideas.map((idea, i) => {
              const state = scheduled[i]
              return (
                <article key={i} className="card card-hover p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="flex items-center gap-1.5">
                      <PlatformBadge platform={idea.platform} />
                      <span className="sticker bg-cream">{idea.contentType}</span>
                    </span>
                    <span className="text-xs font-black whitespace-nowrap">{idea.day.slice(0, 3)} · {hourLabel(idea.hour)} IST</span>
                  </div>
                  <p className="text-[15px] font-semibold leading-snug whitespace-pre-line">{idea.caption}</p>
                  <p className="text-xs text-ink-muted font-semibold leading-relaxed border-t-2 border-dashed border-line pt-3">
                    <span className="font-black text-ink">Why: </span>{idea.why}
                  </p>
                  <div className="mt-auto flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-ink-muted truncate">@{idea.username}</span>
                    {state === 'done' ? (
                      <Link href="/planner" className="btn btn-sm bg-lime"><Check size={13} />In planner</Link>
                    ) : (
                      <button onClick={() => schedule(i, idea)} disabled={state === 'busy'} className="btn btn-sm btn-yellow">
                        {state === 'busy' ? <Loader2 size={13} className="animate-spin" /> : <CalendarPlus size={13} />}Schedule it
                      </button>
                    )}
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}

      {showBrief && brief && (
        <div className="border-t-2 border-ink bg-ink text-white p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <p className="text-sm font-bold">
              This JSON is everything the AI receives: aggregates from {briefQueries?.length || 10} SQL queries. No passwords, emails or raw tables.
            </p>
            {briefQueries?.length > 0 && <SqlPeek queries={briefQueries} label="Brief SQL" />}
          </div>
          <pre className="text-[11px] leading-relaxed font-mono text-lime/90 max-h-96 overflow-auto whitespace-pre-wrap break-words">
            {JSON.stringify(brief, null, 2)}
          </pre>
        </div>
      )}
    </section>
  )
}
