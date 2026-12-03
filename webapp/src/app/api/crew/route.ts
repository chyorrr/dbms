import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

async function managerSession() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (session.role !== 'Manager' || !session.managerId) {
    return NextResponse.json({ error: 'Only managers have a crew' }, { status: 403 })
  }
  return session
}

export async function GET() {
  const session = await managerSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    const crew = await run(log, 'My crew (manager_creators ⋈ view_creator_discovery)', `
      SELECT d.creator_id, d.creator_name AS name, d.category, d.bio,
             d.total_network_followers::int AS followers,
             d.platforms_list AS platforms,
             d.total_posts::int AS posts,
             d.avg_views::int AS avg_views,
             d.avg_engagement_rate::float8 AS engagement_rate,
             d.growth_30d_pct::float8 AS growth_30d,
             d.growth_90d_pct::float8 AS growth_90d,
             mc.assigned_at,
             (SELECT STRING_AGG(u2.name, ', ')
                FROM manager_creators mc2
                JOIN managers m2 ON m2.manager_id = mc2.manager_id
                JOIN users u2    ON u2.user_id = m2.user_id
               WHERE mc2.creator_id = mc.creator_id
                 AND mc2.manager_id <> mc.manager_id) AS co_managers,
             (SELECT COUNT(*)::int
                FROM campaign_creators cc
                JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id
               WHERE cc.creator_id = mc.creator_id
                 AND v.campaign_status = 'Active'
                 AND cc.status IN ('Active', 'Accepted')) AS active_campaigns
        FROM manager_creators mc
        JOIN view_creator_discovery d ON d.creator_id = mc.creator_id
       WHERE mc.manager_id = $1
       ORDER BY d.growth_90d_pct DESC`, [session.managerId])

    const [totals] = await run(log, 'Crew totals (aggregate)', `
      SELECT COUNT(*)::int AS crew_size,
             COALESCE(SUM(d.total_network_followers), 0)::int AS combined_reach,
             COALESCE(ROUND(AVG(d.growth_30d_pct), 1), 0)::float8 AS avg_growth_30d,
             COALESCE(ROUND(AVG(d.avg_engagement_rate), 2), 0)::float8 AS avg_engagement
        FROM manager_creators mc
        JOIN view_creator_discovery d ON d.creator_id = mc.creator_id
       WHERE mc.manager_id = $1`, [session.managerId])

    // What a manager checks every morning: who went quiet, whose engagement is sliding,
    // who stopped growing, and which brand invites are waiting on an answer.
    const alerts = await run(log, 'Roster alerts (CTE per creator: recency, ER trend, growth, pending invites)', `
      WITH crew AS (
        SELECT mc.creator_id, u.name FROM manager_creators mc
          JOIN creators c ON c.creator_id = mc.creator_id JOIN users u ON u.user_id = c.user_id
         WHERE mc.manager_id = $1
      ), posts AS (
        SELECT t.creator_id,
               EXTRACT(DAY FROM NOW() - MAX(t.posted_at))::int                               AS days_since_post,
               AVG(t.engagement_rate) FILTER (WHERE t.posted_at >= NOW() - INTERVAL '30 days') AS er_30,
               AVG(t.engagement_rate) FILTER (WHERE t.posted_at <  NOW() - INTERVAL '30 days'
                                                AND t.posted_at >= NOW() - INTERVAL '120 days') AS er_prev,
               COUNT(*) FILTER (WHERE t.posted_at >= NOW() - INTERVAL '30 days')::int           AS posts_30
          FROM view_top_content_by_engagement t
         WHERE t.creator_id IN (SELECT creator_id FROM crew)
         GROUP BY t.creator_id
      )
      SELECT * FROM (
        SELECT c.creator_id, c.name, 'risk' AS level,
               'No post in ' || p.days_since_post || ' days' AS title,
               'Reach drops fast after two quiet weeks. Get something scheduled.' AS detail
          FROM crew c JOIN posts p ON p.creator_id = c.creator_id WHERE p.days_since_post >= 14
        UNION ALL
        SELECT c.creator_id, c.name, 'watch',
               'Engagement down ' || ROUND(100 * (1 - p.er_30 / p.er_prev)) || '%',
               'Last 30 days avg ' || ROUND(p.er_30, 1) || '% vs ' || ROUND(p.er_prev, 1) || '% before. Check formats and hooks.'
          FROM crew c JOIN posts p ON p.creator_id = c.creator_id
         WHERE p.er_prev > 0 AND p.er_30 IS NOT NULL AND p.er_30 < 0.8 * p.er_prev
        UNION ALL
        SELECT c.creator_id, c.name, 'watch', 'Growth stalled',
               'Followers ' || CASE WHEN g < 0 THEN 'fell ' ELSE 'grew only ' END || ABS(g) || '% in 30 days.'
          FROM crew c CROSS JOIN LATERAL (SELECT fn_creator_growth_pct(c.creator_id, 30) AS g) x
         WHERE g < 1
        UNION ALL
        SELECT c.creator_id, c.name, 'action', 'Invite from ' || v.brand_name || ' waiting',
               '"' || v.campaign_name || '"' || COALESCE(' · ₹' || TO_CHAR(cc.fee, 'FM99,99,99,999'), '') || ' · invited ' ||
               EXTRACT(DAY FROM NOW() - cc.joined_at)::int || 'd ago'
          FROM crew c JOIN campaign_creators cc ON cc.creator_id = c.creator_id AND cc.status = 'Invited'
          JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id AND v.campaign_status <> 'Completed'
        UNION ALL
        SELECT c.creator_id, c.name, 'good',
               'Engagement up ' || ROUND(100 * (p.er_30 / p.er_prev - 1)) || '%',
               'Last 30 days avg ' || ROUND(p.er_30, 1) || '%. Good moment to pitch brands.'
          FROM crew c JOIN posts p ON p.creator_id = c.creator_id
         WHERE p.er_prev > 0 AND p.er_30 > 1.2 * p.er_prev
      ) a
      ORDER BY CASE level WHEN 'risk' THEN 0 WHEN 'action' THEN 1 WHEN 'watch' THEN 2 ELSE 3 END, name`, [session.managerId])

    return NextResponse.json({ crew, totals, alerts, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await managerSession()
  if (session instanceof NextResponse) return session
  const { creatorId } = await request.json().catch(() => ({}))
  if (!Number.isInteger(Number(creatorId))) return NextResponse.json({ error: 'creatorId is required' }, { status: 400 })
  const log: QueryLog = []

  try {
    const [row] = await run(log, 'Sign creator (INSERT manager_creators)', `
      INSERT INTO manager_creators (manager_id, creator_id)
      VALUES ($1, $2)
      RETURNING manager_id, creator_id, assigned_at`, [session.managerId, Number(creatorId)])
    return NextResponse.json({ success: true, assignment: row, _queries: log })
  } catch (err: any) {
    if (err?.code === '23505') return NextResponse.json({ error: 'Already in your crew' }, { status: 409 })
    if (err?.code === '23503') return NextResponse.json({ error: 'That creator does not exist' }, { status: 404 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await managerSession()
  if (session instanceof NextResponse) return session
  const creatorId = Number(request.nextUrl.searchParams.get('creatorId'))
  if (!Number.isInteger(creatorId)) return NextResponse.json({ error: 'creatorId is required' }, { status: 400 })
  const log: QueryLog = []

  try {
    const rows = await run(log, 'Release creator (DELETE manager_creators)', `
      DELETE FROM manager_creators
       WHERE manager_id = $1 AND creator_id = $2
      RETURNING creator_id`, [session.managerId, creatorId])
    if (!rows.length) return NextResponse.json({ error: 'Not in your crew' }, { status: 404 })
    return NextResponse.json({ success: true, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
