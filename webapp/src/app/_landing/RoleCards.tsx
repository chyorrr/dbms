'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowRight, Loader2 } from 'lucide-react'
import { ROLE_DEMOS, demoLogin } from './demo'
import { toast } from '@/components/Toaster'
import Avatar from '@/components/Avatar'

export default function RoleCards() {
  const router = useRouter()
  const [busy, setBusy] = useState<string | null>(null)

  async function go(email: string, name: string) {
    setBusy(email)
    try {
      const home = await demoLogin(email)
      toast(`Signed in as ${name}`, { kind: 'sql', detail: 'SELECT … FROM users JOIN roles WHERE email = $1 → bcrypt ✓' })
      router.push(home)
      router.refresh()
    } catch (e: any) {
      toast('Login failed', { kind: 'error', detail: e.message })
      setBusy(null)
    }
  }

  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 stagger">
      {ROLE_DEMOS.map((r, i) => (
        <button
          key={r.email}
          onClick={() => go(r.email, r.name)}
          disabled={!!busy}
          className={`card card-hover text-left p-5 flex flex-col gap-4 group disabled:opacity-70 ${i % 2 ? 'lg:translate-y-6' : ''}`}
          style={{ background: r.bg }}
        >
          <div className="flex items-center justify-between">
            <span className="sticker bg-paper">{r.role}</span>
            {r.tag && <span className="text-[10px] font-extrabold uppercase tracking-wide">{r.tag}</span>}
          </div>
          <div className="flex items-center gap-3">
            <Avatar name={r.name} size={44} id={r.email} />
            <div className="min-w-0">
              <p className="font-display font-extrabold text-lg leading-tight">{r.name}</p>
              <p className="text-[11px] font-semibold opacity-70 truncate">{r.email}</p>
            </div>
          </div>
          <p className="text-sm font-semibold leading-snug flex-1">{r.blurb}</p>
          <span className="btn btn-primary btn-sm w-full">
            {busy === r.email ? <Loader2 size={14} className="animate-spin" /> : <>Enter as {r.role} <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" /></>}
          </span>
        </button>
      ))}
    </div>
  )
}
