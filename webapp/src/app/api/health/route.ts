import { NextResponse } from 'next/server'
import { query, dbErrorMessage } from '@/lib/db'

export const dynamic = 'force-dynamic'

// Pinged every 30 s by the sidebar badge (latency) and daily by the Vercel cron in vercel.json, which keeps
// the free Supabase project awake. The demo-data refresh (fn_refresh_demo_data) only needs to run about
// once an hour, so it is throttled here instead of running on every ping.
const globalForHealth = globalThis as unknown as { lastDemoRefresh?: number }
const REFRESH_EVERY_MS = 60 * 60 * 1000

export async function GET() {
  const start = performance.now()
  try {
    const [row] = await query(`SELECT NOW() AS server_time, current_setting('server_version') AS version`)
    const latencyMs = Math.round(performance.now() - start)
    let refreshed: number | null = null
    if (Date.now() - (globalForHealth.lastDemoRefresh || 0) > REFRESH_EVERY_MS) {
      globalForHealth.lastDemoRefresh = Date.now()
      refreshed = await query(`SELECT fn_refresh_demo_data() AS days`).then(r => r[0]?.days ?? 0).catch(() => null)
    }
    return NextResponse.json({ ok: true, latencyMs, demoShiftedDays: refreshed, ...row })
  } catch (err) {
    return NextResponse.json({ ok: false, error: dbErrorMessage(err) }, { status: 503 })
  }
}
