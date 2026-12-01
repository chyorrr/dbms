'use client'

import { useEffect, useState } from 'react'

/** Live ping of /api/health — shows the real round-trip to PostgreSQL. */
export default function DbStatus({ dark = true }: { dark?: boolean }) {
  const [state, setState] = useState<{ ok: boolean; ms?: number } | null>(null)

  useEffect(() => {
    let alive = true
    const ping = async () => {
      try {
        const r = await fetch('/api/health', { cache: 'no-store' })
        const j = await r.json()
        if (alive) setState({ ok: !!j.ok, ms: j.latencyMs })
      } catch {
        if (alive) setState({ ok: false })
      }
    }
    ping()
    const t = setInterval(ping, 30_000)
    return () => { alive = false; clearInterval(t) }
  }, [])

  const ok = state?.ok
  return (
    <span className={`inline-flex items-center gap-2 text-[11px] font-bold ${dark ? 'text-white/80' : 'text-ink'}`}>
      <span className={`w-2.5 h-2.5 rounded-full ${state === null ? 'bg-white/40' : ok ? 'bg-lime animate-pulse-ring' : 'bg-pink'}`} />
      {state === null ? 'Connecting…' : ok ? <>PostgreSQL live · <span className="tabular-nums">{state.ms} ms</span></> : 'Database offline'}
    </span>
  )
}
