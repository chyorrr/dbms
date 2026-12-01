'use client'

import { Suspense, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowRight, Loader2, AlertTriangle, KeyRound, Zap } from 'lucide-react'
import Avatar from '@/components/Avatar'
import DbStatus from '@/components/DbStatus'
import { ROLE_DEMOS, EXTRA_DEMOS, DEMO_PASSWORD, demoLogin } from '../_landing/demo'

function LoginInner() {
  const router = useRouter()
  const params = useSearchParams()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(
    params.get('error') === 'db' ? 'Database unreachable — the Supabase project may be paused.' : null
  )

  async function login(e: string, p: string, key: string) {
    setBusy(key)
    setError(null)
    try {
      const home = await demoLogin(e, p)
      router.push(home)
      router.refresh()
    } catch (err: any) {
      setError(err.message)
      setBusy(null)
    }
  }

  return (
    <div className="min-h-screen bg-cream grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      {/* ── FORM ── */}
      <section className="flex flex-col px-4 sm:px-10 py-8 bg-grid">
        <div className="flex items-center justify-between">
          <Link href="/" className="font-display font-extrabold text-xl bg-pink text-white px-3.5 py-0.5 rounded-full border-2 border-ink shadow-brutal-sm hover:-rotate-3 transition-transform">Post.</Link>
          <span className="bg-ink rounded-full px-3 py-1.5"><DbStatus /></span>
        </div>

        <div className="flex-1 flex items-center justify-center py-10">
          <form
            onSubmit={ev => { ev.preventDefault(); login(email, password, 'form') }}
            className="card w-full max-w-md p-6 sm:p-8 animate-fade-up"
          >
            <span className="sticker bg-yellow -rotate-2"><KeyRound size={12} /> Welcome back</span>
            <h1 className="h-display text-4xl sm:text-5xl mt-4 leading-none">Log in.</h1>
            <p className="text-sm font-medium text-ink-muted mt-2">Your role decides which app you see.</p>

            {error && (
              <div className="mt-5 flex gap-2.5 items-start bg-pink-soft border-2 border-ink rounded-xl px-3.5 py-3 text-sm font-semibold">
                <AlertTriangle size={16} className="text-coral shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            <div className="mt-6 space-y-4">
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" required autoComplete="email" className="input" placeholder="you@creators.net"
                  value={email} onChange={e => setEmail(e.target.value)} />
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input id="password" type="password" required autoComplete="current-password" className="input" placeholder="••••••••"
                  value={password} onChange={e => setPassword(e.target.value)} />
              </div>
            </div>

            <button type="submit" disabled={!!busy} className="btn btn-primary w-full mt-6 py-3 text-base">
              {busy === 'form' ? <Loader2 size={18} className="animate-spin" /> : <>Log in <ArrowRight size={18} /></>}
            </button>
            <p className="text-sm font-semibold text-ink-muted text-center mt-5">
              New here? <Link href="/signup" className="text-ink underline decoration-2 decoration-pink">Create an account</Link>
            </p>
          </form>
        </div>
        <p className="text-[11px] font-semibold text-ink-muted text-center">Passwords are verified against bcrypt hashes stored in <code className="font-mono">users.password_hash</code>.</p>
      </section>

      {/* ── DEMO LOGINS ── */}
      <section className="bg-ink text-white px-4 sm:px-10 py-10 lg:py-14 border-t-2 lg:border-t-0 lg:border-l-2 border-ink relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-80 h-80 rounded-full bg-pink/25 blur-3xl" aria-hidden />
        <div className="relative max-w-2xl">
          <span className="sticker bg-lime text-ink rotate-1"><Zap size={12} /> One-click demo</span>
          <h2 className="font-display font-extrabold text-3xl sm:text-4xl mt-4 leading-tight">Jump in as anyone.</h2>
          <p className="text-white/70 font-medium mt-2">
            All demo passwords: <code className="font-mono bg-yellow text-ink px-1.5 py-0.5 rounded border-2 border-ink">{DEMO_PASSWORD}</code>
          </p>

          <div className="grid sm:grid-cols-2 gap-3 mt-7 stagger">
            {ROLE_DEMOS.map(d => (
              <button key={d.email} onClick={() => login(d.email, DEMO_PASSWORD, d.email)} disabled={!!busy}
                className="text-left bg-paper text-ink border-2 border-ink rounded-2xl p-4 flex items-center gap-3 shadow-[4px_4px_0_0_#E9FF52] hover:-translate-y-0.5 hover:shadow-[6px_6px_0_0_#E9FF52] transition-all disabled:opacity-60">
                <Avatar name={d.name} id={d.email} size={42} />
                <div className="min-w-0 flex-1">
                  <span className="chip" style={{ background: d.bg }}>{d.role}</span>
                  <p className="font-display font-extrabold mt-1 leading-tight">{d.name}</p>
                  <p className="text-[11px] font-semibold text-ink-muted truncate">{d.email}</p>
                </div>
                {busy === d.email ? <Loader2 size={18} className="animate-spin shrink-0" /> : <ArrowRight size={18} className="shrink-0" />}
              </button>
            ))}
          </div>

          <p className="eyebrow text-white/50 mt-8 mb-3">More accounts</p>
          <div className="flex flex-wrap gap-2">
            {EXTRA_DEMOS.map(d => (
              <button key={d.email} onClick={() => login(d.email, DEMO_PASSWORD, d.email)} disabled={!!busy}
                className="flex items-center gap-2 bg-forest-2 hover:bg-forest-3 border-2 border-white/20 hover:border-yellow rounded-full pl-1 pr-3.5 py-1 transition-colors disabled:opacity-60">
                <Avatar name={d.name} id={d.email} size={28} />
                <span className="text-xs font-bold">{d.name}</span>
                <span className="text-[10px] font-semibold text-white/60">{d.blurb}</span>
                {busy === d.email && <Loader2 size={12} className="animate-spin" />}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-cream" />}>
      <LoginInner />
    </Suspense>
  )
}
