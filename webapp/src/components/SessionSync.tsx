'use client'
import { useEffect } from 'react'

// Keeps open tabs honest when the login changes somewhere else (log out / log in as another role
// in a second tab). Without this, Next's client router cache can replay stale role redirects and
// bounce between two pages (e.g. /dashboard ↔ /crew). A full reload asks the server again.
const CHANNEL = 'socail-session'

/** Call after login, signup or logout so other open tabs re-check who is signed in. */
export function announceSessionChange() {
  try {
    const bc = new BroadcastChannel(CHANNEL)
    bc.postMessage('changed')
    bc.close()
  } catch { /* BroadcastChannel unsupported: the focus check below still covers it */ }
}

export default function SessionSync({ userId }: { userId: number }) {
  useEffect(() => {
    let checking = false
    async function check() {
      if (checking) return
      checking = true
      try {
        const r = await fetch('/api/auth/me', { cache: 'no-store' })
        const j = r.ok ? await r.json() : null
        if (j?.user?.userId !== userId) window.location.reload()
      } catch { /* offline or DB hiccup: leave the page as it is */ }
      finally { checking = false }
    }
    let bc: BroadcastChannel | null = null
    try {
      bc = new BroadcastChannel(CHANNEL)
      bc.onmessage = () => check()
    } catch { /* unsupported */ }
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('focus', check)
    return () => {
      bc?.close()
      document.removeEventListener('visibilitychange', onVisible)
      window.removeEventListener('focus', check)
    }
  }, [userId])
  return null
}
