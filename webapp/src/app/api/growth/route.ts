import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { forecastAccounts, forecastSeries } from './analytics'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Growth history is for creators only' }, { status: 403 })

  const id = session.creatorId
  const log: QueryLog = []

  try {
    const [history, accounts, totals, forecast, projection] = await Promise.all([
      run(log, 'Month-over-month growth per account (LAG window function)', `
        SELECT account_id, platform, username, recorded_at,
               TO_CHAR(recorded_at, 'Mon YY') AS label,
               follower_count::int,
               delta::int,
               delta_pct::float8
          FROM view_account_growth
         WHERE creator_id = $1
         ORDER BY recorded_at, platform`, [id]),
      run(log, 'Accounts with 30-day growth', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers::int,
               (SELECT COUNT(*) FROM account_growth_history h WHERE h.account_id = sa.account_id)::int AS snapshots,
               ROUND(100.0 * (sa.followers - prev.follower_count) / NULLIF(prev.follower_count, 0), 1)::float8 AS growth_30d
          FROM social_accounts sa
          LEFT JOIN LATERAL (
                SELECT h.follower_count FROM account_growth_history h
                 WHERE h.account_id = sa.account_id AND h.recorded_at <= NOW() - INTERVAL '30 days'
                 ORDER BY h.recorded_at DESC LIMIT 1) prev ON true
         WHERE sa.creator_id = $1
         ORDER BY sa.followers DESC`, [id]),
      run(log, 'Total audience — 30 & 90 day growth (stored function)', `
        SELECT fn_creator_growth_pct($1, 30)::float8 AS growth_30d,
               fn_creator_growth_pct($1, 90)::float8 AS growth_90d,
               fn_creator_growth_pct($1, 180)::float8 AS growth_180d,
               (SELECT COALESCE(SUM(followers), 0) FROM social_accounts WHERE creator_id = $1)::int AS total_followers`, [id]),
      forecastAccounts(log, id),
      forecastSeries(log, id),
    ])

    // Account trends are independent lines, so the audience trend is their sum.
    const sum = (k: 'per_day' | 'proj_30' | 'proj_60' | 'proj_90') => forecast.reduce((s, f) => s + (Number(f[k]) || 0), 0)
    const trend = {
      per_day: Math.round(sum('per_day') * 10) / 10,
      proj_30: sum('proj_30'),
      proj_60: sum('proj_60'),
      proj_90: sum('proj_90'),
      r2: forecast.length ? Math.min(...forecast.map(f => Number(f.r2) || 0)) : 0,
      accelerating: forecast.some(f => f.accelerating),
    }

    return NextResponse.json({ history, accounts, totals: totals[0], forecast, projection, trend, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
