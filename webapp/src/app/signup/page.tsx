'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2, AlertTriangle, Clapperboard, Users, Search, Megaphone, Check, Sparkles } from 'lucide-react'
import { toast } from '@/components/Toaster'
import Logo from '@/components/Logo'
import { announceSessionChange } from '@/components/SessionSync'

const ROLES = [
  { value: 'Creator', label: 'Creator', icon: Clapperboard, bg: '#E9FF52', text: 'Track your accounts, posts and growth.', table: 'creators' },
  { value: 'Manager', label: 'Manager', icon: Users, bg: '#ABFF57', text: 'Handle a crew of creators.', table: 'managers' },
  { value: 'A&R / Talent Scout', label: 'A&R Scout', icon: Search, bg: '#C9B6FF', text: 'Discover breakout talent.', table: 'a_r_professionals' },
  { value: 'Brand / Marketing Professional', label: 'Brand', icon: Megaphone, bg: '#FF6B8A', text: 'Run campaigns with creators.', table: null },
]

export default function SignupPage() {
  const router = useRouter()
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'Creator', category: '', specialization: '', brandId: '' })
  const [brands, setBrands] = useState<any[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const set = (k: keyof typeof form) => (e: any) => setForm(f => ({ ...f, [k]: e.target.value }))
  const role = ROLES.find(r => r.value === form.role)!

  useEffect(() => {
    fetch('/api/brands').then(r => r.json()).then(d => Array.isArray(d) && setBrands(d)).catch(() => {})
  }, [])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, brandId: form.brandId ? Number(form.brandId) : undefined }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || 'Signup failed')
      announceSessionChange()
      toast('Account created', { kind: 'success', detail: 'Welcome to socAil!' })
      router.push(json.home || '/dashboard')
      router.refresh()
    } catch (err: any) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream bg-grid px-4 py-8 sm:py-12">
      <div className="max-w-6xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <Link href="/" aria-label="socAil home"><Logo size="lg" /></Link>
          <Link href="/login" className="btn btn-ghost btn-sm">I have an account</Link>
        </div>

        <div className="grid lg:grid-cols-[1.2fr_1fr] gap-8 items-start">
          <form onSubmit={submit} className="card p-6 sm:p-8 animate-fade-up">
            <span className="sticker bg-lime -rotate-2">Join socAil</span>
            <h1 className="h-display text-4xl sm:text-5xl mt-4 leading-none">Create your account.</h1>

            {error && (
              <div className="mt-5 flex gap-2.5 items-start bg-pink-soft border-2 border-ink rounded-xl px-3.5 py-3 text-sm font-semibold">
                <AlertTriangle size={16} className="text-coral shrink-0 mt-0.5" />{error}
              </div>
            )}

            <p className="label mt-7">I am a…</p>
            <div className="grid grid-cols-2 gap-3">
              {ROLES.map(r => {
                const active = form.role === r.value
                return (
                  <button type="button" key={r.value} onClick={() => setForm(f => ({ ...f, role: r.value }))}
                    className={`relative text-left border-2 border-ink rounded-xl p-3.5 transition-all ${active ? 'shadow-brutal -translate-x-0.5 -translate-y-0.5' : 'bg-paper hover:bg-cream'}`}
                    style={active ? { background: r.bg } : undefined}>
                    {active && <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-ink text-yellow flex items-center justify-center"><Check size={12} strokeWidth={3} /></span>}
                    <r.icon size={20} strokeWidth={2.5} />
                    <p className="font-display font-extrabold mt-2">{r.label}</p>
                    <p className="text-xs font-semibold text-ink/70 leading-snug">{r.text}</p>
                  </button>
                )
              })}
            </div>

            <div className="grid sm:grid-cols-2 gap-4 mt-6">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="name">Full name</label>
                <input id="name" required className="input" placeholder="Ada Lovelace" value={form.name} onChange={set('name')} />
              </div>
              <div>
                <label className="label" htmlFor="email">Email</label>
                <input id="email" type="email" required className="input" placeholder="ada@creators.net" value={form.email} onChange={set('email')} />
              </div>
              <div>
                <label className="label" htmlFor="password">Password</label>
                <input id="password" type="password" required minLength={6} className="input" placeholder="min. 6 characters" value={form.password} onChange={set('password')} />
              </div>

              {form.role === 'Creator' && (
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="category">Content category</label>
                  <input id="category" className="input" placeholder="e.g. Tech & AI, Fitness, Indie Music" value={form.category} onChange={set('category')} />
                </div>
              )}
              {form.role === 'A&R / Talent Scout' && (
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="spec">Specialization</label>
                  <input id="spec" className="input" placeholder="e.g. Indie & Pop Vocal Talent" value={form.specialization} onChange={set('specialization')} />
                </div>
              )}
              {form.role.startsWith('Brand') && (
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="brand">Brand you work for</label>
                  <select id="brand" required className="input" value={form.brandId} onChange={set('brandId')}>
                    <option value="">Choose a brand…</option>
                    {brands.map(b => <option key={b.brand_id} value={b.brand_id}>{b.name} — {b.industry}</option>)}
                  </select>
                </div>
              )}
            </div>

            <button type="submit" disabled={busy} className="btn btn-primary w-full mt-7 py-3 text-base">
              {busy ? <Loader2 size={18} className="animate-spin" /> : <>Create account <ArrowRight size={18} /></>}
            </button>
          </form>

          <aside className="lg:sticky lg:top-8 space-y-4 animate-fade-up [animation-delay:120ms]">
            <div className="card bg-yellow p-5 sm:p-6">
              <p className="flex items-center gap-2 font-display font-extrabold text-lg"><Sparkles size={18} /> Joining as a {role.label}</p>
              <p className="text-sm font-semibold mt-2 leading-relaxed">
                {role.text} Your workspace is ready the moment you create your account, and each email can only be used once.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
