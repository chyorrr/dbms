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

    return NextResponse.json({ crew, totals, _queries: log })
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
