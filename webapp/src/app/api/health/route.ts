import { NextResponse } from 'next/server'
import { query, dbErrorMessage } from '@/lib/db'

export const dynamic = 'force-dynamic'

// Also hit daily by the Vercel cron in vercel.json so the free Supabase project never auto-pauses.
export async function GET() {
  const start = performance.now()
  try {
    const [row] = await query(`SELECT NOW() AS server_time, current_setting('server_version') AS version`)
    return NextResponse.json({ ok: true, latencyMs: Math.round(performance.now() - start), ...row })
  } catch (err) {
    return NextResponse.json({ ok: false, error: dbErrorMessage(err) }, { status: 503 })
  }
}
