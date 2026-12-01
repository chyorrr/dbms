import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can sync accounts' }, { status: 403 })
  const log: QueryLog = []

  try {
    const [accounts, history] = await Promise.all([
      run(log, 'My accounts with last snapshot', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers,
               last.recorded_at AS last_snapshot,
               (SELECT COUNT(*)::int FROM account_growth_history h WHERE h.account_id = sa.account_id) AS snapshots,
               (SELECT COUNT(*)::int FROM content ct WHERE ct.account_id = sa.account_id
                   AND ct.posted_at >= NOW() - INTERVAL '30 days') AS recent_posts,
               (SELECT g.delta_pct::float8 FROM view_account_growth g
                 WHERE g.account_id = sa.account_id AND g.delta_pct IS NOT NULL
                 ORDER BY g.recorded_at DESC LIMIT 1) AS last_delta_pct
          FROM social_accounts sa
          LEFT JOIN LATERAL (
                SELECT recorded_at FROM account_growth_history h
                 WHERE h.account_id = sa.account_id
                 ORDER BY recorded_at DESC LIMIT 1) last ON true
         WHERE sa.creator_id = $1
         ORDER BY sa.followers DESC`, [session.creatorId]),
      run(log, 'Recent growth snapshots (view_account_growth, LAG)', `
        SELECT account_id, platform, username, recorded_at, follower_count,
               delta::int AS delta, delta_pct::float8 AS delta_pct
          FROM view_account_growth
         WHERE creator_id = $1
         ORDER BY recorded_at DESC
         LIMIT 12`, [session.creatorId]),
    ])
    return NextResponse.json({ accounts, history, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

const BEFORE_SQL = `
SELECT sa.followers,
       COALESCE((SELECT g.delta_pct FROM view_account_growth g
                  WHERE g.account_id = sa.account_id AND g.delta_pct IS NOT NULL
                  ORDER BY g.recorded_at DESC LIMIT 1), 5)::float8 AS last_month_pct
  FROM social_accounts sa
 WHERE sa.account_id = $1 AND sa.creator_id = $2`

const UPDATE_SQL = `
UPDATE social_accounts
   SET followers = followers + GREATEST(1, ROUND(followers * $3::numeric / 100))::int
 WHERE account_id = $1 AND creator_id = $2
RETURNING followers`

const TRIGGER_ROW_SQL = `
SELECT account_id, recorded_at, follower_count
  FROM account_growth_history
 WHERE account_id = $1
 ORDER BY recorded_at DESC
 LIMIT 1`

const SNAPSHOT_SQL = `
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at)
SELECT lm.content_id,
       g.new_views,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.08)  ELSE ROUND(lm.likes    * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.006) ELSE ROUND(lm.comments * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.012) ELSE ROUND(lm.shares   * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.03)  ELSE ROUND(lm.saves    * g.f) END,
       NOW()
  FROM view_latest_metrics lm
  JOIN content ct         ON ct.content_id = lm.content_id
  JOIN social_accounts sa ON sa.account_id = ct.account_id
 CROSS JOIN LATERAL (
       SELECT f, CASE WHEN lm.views = 0
                      THEN ROUND(sa.followers * (0.02 + random() * 0.08))
                      ELSE ROUND(lm.views * f) END::int AS new_views
         FROM (SELECT 1.01 + random() * 0.07 + 0 * lm.content_id AS f) r
       ) g
 WHERE ct.account_id = $1
   AND ct.posted_at >= NOW() - INTERVAL '30 days'
ON CONFLICT (content_id, recorded_at) DO NOTHING
RETURNING content_id, views`

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can sync accounts' }, { status: 403 })
  const { accountId } = await request.json().catch(() => ({}))
  const id = Number(accountId)
  const log: QueryLog = []

  try {
    const result = await transaction(async client => {
      const time = async (label: string, sql: string, params: any[]) => {
        const t = performance.now()
        const res = await client.query(sql, params)
        log.push({ label, sql: sql.trim(), ms: Math.round(performance.now() - t), rows: res.rowCount ?? 0 })
        return res.rows
      }
      const [before] = await time('1 · Fetch current followers + last month growth', BEFORE_SQL, [id, session.creatorId])
      if (!before) throw Object.assign(new Error('That account is not yours'), { status: 403 })

      // Monthly growth → a realistic single-sync bump, clamped to 0.5–3%.
      const pct = Math.min(3, Math.max(0.5, Number(before.last_month_pct) / 10))
      const [after] = await time('2 · UPDATE followers (fires trg_log_follower_snapshot)', UPDATE_SQL, [id, session.creatorId, pct.toFixed(2)])
      const [triggerRow] = await time('3 · Row inserted BY THE TRIGGER into account_growth_history', TRIGGER_ROW_SQL, [id])
      const snapshots = await time('4 · INSERT … SELECT new metric snapshots for last-30-day posts', SNAPSHOT_SQL, [id])

      return {
        before: Number(before.followers),
        after: Number(after.followers),
        gained: Number(after.followers) - Number(before.followers),
        pct,
        lastMonthPct: Number(before.last_month_pct),
        triggerRow,
        snapshots: snapshots.length,
      }
    })
    return NextResponse.json({ success: true, ...result, _queries: log })
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
