'use client'

import Link from 'next/link'
import { Suspense, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { Bot, Send, Loader2, Plus, Trash2, Copy, Check, MessageSquare, User, Users, Megaphone, ScanSearch, AlertTriangle, Sparkles } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import Markdown from '@/components/Markdown'
import { toast } from '@/components/Toaster'
import { useApi, send } from '@/lib/useApi'
import { timeAgo } from '@/lib/format'
import type { QueryLog } from '@/lib/db'

type Scope = 'me' | 'profile' | 'crew' | 'campaigns'
interface Thread { thread_id: number; scope: Scope; subject: string | null; title: string; updated_at: string; messages: number }
interface Msg { role: 'user' | 'assistant'; content: string; meta?: string }
interface ListResponse { threads: Thread[]; audited: { platform: string; username: string; full_name: string | null; ref: string }[]; scopes: Scope[]; enabled: boolean; role: string }

const SCOPE_INFO: Record<Scope, { label: string; icon: any; hint: string }> = {
  me: { label: 'My accounts', icon: User, hint: 'Your posts, growth, formats, best times and campaigns' },
  crew: { label: 'My crew', icon: Users, hint: 'Your roster: growth, engagement, quiet creators, open deals' },
  campaigns: { label: 'Campaigns & shortlist', icon: Megaphone, hint: 'Spend, CPM, CPE, deliverables and your watchlist' },
  profile: { label: 'An analyzed account', icon: ScanSearch, hint: 'Any Instagram account you ran through Analyze' },
}

const STARTERS: Record<Scope, Record<string, string[]>> = {
  me: { _: [
    'What is working best for me right now, and what should I stop doing?',
    'Give me 5 post ideas for next week based on my best formats and times.',
    'How do I pitch myself to a brand? Write the 3 strongest stats to lead with.',
    'Why did my weakest posts underperform?',
  ] },
  crew: { _: [
    'Who on my roster needs attention this week and why?',
    'Who is the best pitch for a fitness brand right now?',
    'Rank my creators by momentum and explain the ranking.',
    'Which open deals should I push to close first?',
  ] },
  campaigns: {
    'Brand / Marketing Professional': [
      'Which campaign is giving us the best value per rupee?',
      'Which creators are behind on deliverables?',
      'Who from my shortlist should I invite to my next campaign?',
      'Summarise campaign performance for my manager in 5 bullets.',
    ],
    _: [
      'Which of my campaigns are performing best and why?',
      'What do I still owe each brand?',
      'How did my sponsored posts compare to my organic ones?',
    ],
  },
  profile: {
    'Brand / Marketing Professional': ['Should we hire this account? Give me a clear yes/no with reasons.', 'What should we pay for one Reel, and how do I negotiate?', 'Write a creative brief that plays to this account\'s strengths.'],
    'Manager': ['Is this creator worth signing? What is the upside?', 'How would I pitch this creator to brands?', 'What are the risks with this account?'],
    'A&R / Talent Scout': ['Is this a breakout creator or a one-hit account?', 'What would make this creator grow faster?', 'Compare engagement to the tier norm in plain words.'],
    _: ['What can I learn from this account for my own content?', 'Which hooks and formats should I copy?', 'Write 5 post ideas inspired by what works here, adapted for me.'],
  },
}

export default function StrategistPage() {
  return <Suspense fallback={<div className="skeleton h-96 rounded-2xl" />}><Strategist /></Suspense>
}

function Strategist() {
  const params = useSearchParams()
  const list = useApi<ListResponse>('/api/assistant')
  const [threadId, setThreadId] = useState<number | null>(null)
  const [scope, setScope] = useState<Scope | null>((params.get('scope') as Scope) || null)
  // Profile subject is a ref: "handle" for Instagram, "yt:handle" for YouTube
  const [subject, setSubject] = useState(() => {
    const u = params.get('u') || ''
    return u && /^(yt|youtube)$/i.test(params.get('p') || '') ? `yt:${u}` : u
  })
  const [messages, setMessages] = useState<Msg[]>([])
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [queries, setQueries] = useState<QueryLog>([])
  const [copied, setCopied] = useState<number | null>(null)
  const bottom = useRef<HTMLDivElement>(null)

  const scopes = list.data?.scopes || []
  useEffect(() => {
    if (!scope && scopes.length) setScope(scopes[0])
  }, [scopes, scope])
  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [messages, busy])

  async function openThread(t: Thread) {
    setThreadId(t.thread_id)
    setScope(t.scope)
    setSubject(t.subject || '')
    setMessages([])
    try {
      const res = await fetch(`/api/assistant?thread=${t.thread_id}`).then(r => r.json())
      if (res.error) throw new Error(res.error)
      setMessages(res.messages.map((m: any) => ({ role: m.role, content: m.content })))
      setQueries(res._queries || [])
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    }
  }

  function newChat() {
    setThreadId(null)
    setMessages([])
  }

  async function ask(text: string) {
    const q = text.trim()
    if (!q || busy) return
    if (!threadId && scope === 'profile' && !subject) { toast('Pick an analyzed account first', { kind: 'error' }); return }
    setMessages(m => [...m, { role: 'user', content: q }])
    setInput('')
    setBusy(true)
    try {
      const res = await send<{ reply: string; threadId: number; meta: { provider: string; model: string; ms: number }; _queries: QueryLog }>(
        '/api/assistant', 'POST', threadId ? { threadId, message: q } : { scope, username: subject, message: q })
      setMessages(m => [...m, { role: 'assistant', content: res.reply, meta: `${res.meta.provider} · ${(res.meta.ms / 1000).toFixed(1)}s` }])
      setQueries(res._queries || [])
      if (!threadId) { setThreadId(res.threadId); list.reload() }
    } catch (e: any) {
      setMessages(m => [...m, { role: 'assistant', content: `⚠️ ${e.message}`, meta: 'error' }])
    } finally {
      setBusy(false)
    }
  }

  async function removeThread(id: number) {
    if (!confirm('Delete this conversation?')) return
    await send(`/api/assistant?thread=${id}`, 'DELETE').catch(() => {})
    if (id === threadId) newChat()
    list.reload()
  }

  const role = list.data?.role || ''
  const starters = scope ? (STARTERS[scope][role] || STARTERS[scope]._) : []
  const active = list.data?.threads.find(t => t.thread_id === threadId)

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="AI strategist · grounded in your data"
        title="Ask the"
        highlight="Strategist"
        subtitle="Every answer is built from numbers socAil computes with SQL on the spot: your posts, your roster, your campaigns or any account you analyzed. It won't invent stats."
        actions={<SqlPeek queries={queries.length ? queries : list.queries} />}
      />

      {list.data && !list.data.enabled && (
        <div className="card-flat bg-pink-soft p-4 text-sm font-semibold flex gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" />AI is off on this server. Add GEMINI_API_KEY (free at aistudio.google.com) or ANTHROPIC_API_KEY.
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-5">
        {/* Threads */}
        <aside className="card p-3 h-fit lg:sticky lg:top-6">
          <button onClick={newChat} className="btn btn-primary w-full"><Plus size={15} />New conversation</button>
          <div className="mt-3 space-y-1 max-h-[55vh] overflow-y-auto pr-1">
            {list.data?.threads.length === 0 && <p className="text-xs font-semibold text-ink-muted p-2">Conversations are saved here.</p>}
            {list.data?.threads.map(t => {
              const Icon = SCOPE_INFO[t.scope]?.icon || MessageSquare
              return (
                <div key={t.thread_id} className={`group flex items-start gap-2 rounded-xl px-2.5 py-2 cursor-pointer border-2 ${t.thread_id === threadId ? 'bg-yellow border-ink' : 'border-transparent hover:bg-cream'}`} onClick={() => openThread(t)}>
                  <Icon size={14} className="mt-0.5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold line-clamp-2">{t.title}</p>
                    <p className="text-[10px] font-semibold text-ink-muted">{timeAgo(t.updated_at)} · {t.messages} msgs</p>
                  </div>
                  <button onClick={e => { e.stopPropagation(); removeThread(t.thread_id) }} className="opacity-0 group-hover:opacity-100 text-ink-muted hover:text-pink" aria-label="Delete"><Trash2 size={13} /></button>
                </div>
              )
            })}
          </div>
        </aside>

        {/* Chat */}
        <section className="card flex flex-col min-h-[60vh] overflow-hidden">
          <div className="border-b-2 border-ink p-3 sm:p-4 bg-paper">
            {threadId && active ? (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="chip bg-yellow">{SCOPE_INFO[active.scope].label}{active.subject ? ` · @${active.subject}` : ''}</span>
                <span className="text-xs font-semibold text-ink-muted">Data is recomputed on every question.</span>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="eyebrow">What do you want to talk about?</p>
                <div className="flex flex-wrap gap-2">
                  {scopes.map(s => {
                    const Icon = SCOPE_INFO[s].icon
                    return (
                      <button key={s} onClick={() => setScope(s)} title={SCOPE_INFO[s].hint} className={`btn btn-sm ${scope === s ? 'btn-yellow' : 'btn-ghost'}`}>
                        <Icon size={13} />{SCOPE_INFO[s].label}
                      </button>
                    )
                  })}
                </div>
                {scope === 'profile' && (
                  list.data?.audited.length ? (
                    <select className="input !py-2 max-w-sm" value={subject} onChange={e => setSubject(e.target.value)}>
                      <option value="">Pick an analyzed account…</option>
                      {list.data.audited.map(a => <option key={a.ref} value={a.ref}>{a.platform === 'YouTube' ? '▶ ' : ''}@{a.username}{a.full_name ? ` · ${a.full_name}` : ''}{a.platform === 'YouTube' ? ' (YouTube)' : ''}</option>)}
                    </select>
                  ) : (
                    <p className="text-xs font-semibold text-ink-muted">No accounts analyzed yet. <Link href="/analyze" className="underline font-bold">Analyze one first</Link>.</p>
                  )
                )}
                {scope && <p className="text-xs font-semibold text-ink-muted">{SCOPE_INFO[scope].hint}</p>}
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-cream/50">
            {messages.length === 0 && !busy && (
              <div className="h-full flex flex-col items-center justify-center text-center py-8">
                <span className="w-14 h-14 rounded-2xl bg-yellow border-2 border-ink flex items-center justify-center shadow-brutal-sm -rotate-3"><Bot size={26} /></span>
                <p className="font-display font-extrabold text-xl mt-3">Ask something specific</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-4 w-full max-w-2xl">
                  {starters.map(s => (
                    <button key={s} onClick={() => ask(s)} className="text-left text-sm font-semibold rounded-xl border-2 border-ink bg-paper px-3 py-2.5 hover:bg-yellow transition-colors">
                      <Sparkles size={12} className="inline mr-1.5 -mt-0.5" />{s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : ''}`}>
                {m.role === 'assistant' && <span className="w-8 h-8 rounded-lg bg-ink text-yellow border-2 border-ink flex items-center justify-center shrink-0"><Bot size={15} /></span>}
                <div className={`max-w-[85%] rounded-2xl border-2 border-ink px-4 py-3 ${m.role === 'user' ? 'bg-yellow' : m.meta === 'error' ? 'bg-pink-soft' : 'bg-paper shadow-brutal-sm'}`}>
                  {m.role === 'user' ? <p className="text-sm font-semibold whitespace-pre-wrap">{m.content}</p> : <Markdown text={m.content} />}
                  {m.role === 'assistant' && m.meta !== 'error' && (
                    <div className="flex items-center gap-3 mt-2 pt-2 border-t border-line">
                      <button className="text-[11px] font-bold text-ink-muted hover:text-ink flex items-center gap-1" onClick={() => { navigator.clipboard.writeText(m.content); setCopied(i); setTimeout(() => setCopied(null), 1500) }}>
                        {copied === i ? <Check size={11} /> : <Copy size={11} />}{copied === i ? 'Copied' : 'Copy'}
                      </button>
                      {m.meta && <span className="text-[10px] font-semibold text-ink-muted">{m.meta}</span>}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="flex gap-3">
                <span className="w-8 h-8 rounded-lg bg-ink text-yellow border-2 border-ink flex items-center justify-center shrink-0"><Bot size={15} /></span>
                <div className="rounded-2xl border-2 border-ink bg-paper px-4 py-3 text-sm font-semibold flex items-center gap-2"><Loader2 size={14} className="animate-spin" />Running the numbers…</div>
              </div>
            )}
            <div ref={bottom} />
          </div>

          <form onSubmit={e => { e.preventDefault(); ask(input) }} className="border-t-2 border-ink p-3 flex gap-2 bg-paper">
            <textarea
              className="input !py-2.5 resize-none min-h-[46px] max-h-40"
              rows={1}
              placeholder={threadId ? 'Follow up…' : 'Ask about growth, content, pricing, deals…'}
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input) } }}
              disabled={!list.data?.enabled}
            />
            <button className="btn btn-primary !px-4" disabled={busy || !input.trim() || !list.data?.enabled} aria-label="Send">
              {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
        </section>
      </div>
    </div>
  )
}
