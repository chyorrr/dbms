import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Every event is derived from existing rows (no notifications table) — UNION ALL of timestamps.
const CREATOR_SQL = `
SELECT * FROM (
    SELECT 'invite' AS kind, cc.joined_at AS at,
           b.name || CASE cc.status WHEN 'Invited' THEN ' invited you to ' ELSE ' · you are ' || LOWER(cc.status) || ' on ' END || cmp.name AS text,
           '/campaigns/' || cmp.campaign_id AS href
      FROM campaign_creators cc
      JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id
      JOIN brands b      ON b.brand_id = cmp.brand_id
     WHERE cc.creator_id = $1
    UNION ALL
    SELECT 'insight', i.generated_at, 'New AI insight · ' || i.insight_type, '/insights'
      FROM ai_insights i WHERE i.creator_id = $1
    UNION ALL
    SELECT 'manager', mc.assigned_at, u.name || ' now manages you', '/profile'
      FROM manager_creators mc
      JOIN managers m ON m.manager_id = mc.manager_id
      JOIN users u    ON u.user_id = m.user_id
     WHERE mc.creator_id = $1
    UNION ALL
    SELECT 'growth', g.recorded_at,
           '@' || g.username || ' gained ' || g.delta || ' followers (' || g.delta_pct || '%)', '/growth'
      FROM view_account_growth g
     WHERE g.creator_id = $1 AND g.delta > 0
) e ORDER BY at DESC LIMIT 15`

const MANAGER_SQL = `
SELECT * FROM (
    SELECT 'post' AS kind, t.posted_at AS at, t.creator_name || ' posted · ' || LEFT(t.caption, 60) AS text,
           '/discover/' || t.creator_id AS href
      FROM view_top_content_by_engagement t
      JOIN manager_creators mc ON mc.creator_id = t.creator_id AND mc.manager_id = $1
    UNION ALL
    SELECT 'invite', cc.joined_at, u.name || ' · ' || LOWER(cc.status) || ' on ' || cmp.name, '/campaigns/' || cmp.campaign_id
      FROM campaign_creators cc
      JOIN manager_creators mc ON mc.creator_id = cc.creator_id AND mc.manager_id = $1
      JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id
      JOIN creators c    ON c.creator_id = cc.creator_id
      JOIN users u       ON u.user_id = c.user_id
    UNION ALL
    SELECT 'manager', mc.assigned_at, u.name || ' joined your crew', '/crew'
      FROM manager_creators mc
      JOIN creators c ON c.creator_id = mc.creator_id
      JOIN users u    ON u.user_id = c.user_id
     WHERE mc.manager_id = $1
) e ORDER BY at DESC LIMIT 15`

const BRAND_SQL = `
SELECT * FROM (
    SELECT 'invite' AS kind, cc.joined_at AS at,
           u.name || ' · ' || LOWER(cc.status) || ' on ' || cmp.name AS text,
           '/campaigns/' || cmp.campaign_id AS href
      FROM campaign_creators cc
      JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id AND cmp.brand_id = $1
      JOIN creators c    ON c.creator_id = cc.creator_id
      JOIN users u       ON u.user_id = c.user_id
    UNION ALL
    SELECT 'campaign', cmp.created_at, 'Campaign created · ' || cmp.name, '/campaigns/' || cmp.campaign_id
      FROM campaigns cmp WHERE cmp.brand_id = $1
) e ORDER BY at DESC LIMIT 15`

const PLATFORM_SQL = `
SELECT * FROM (
    SELECT 'breakout' AS kind, NOW() - INTERVAL '1 hour' AS at,
           d.creator_name || ' is up ' || d.growth_30d_pct || '% in 30 days' ||
           CASE WHEN d.is_managed THEN '' ELSE ' · unsigned' END AS text,
           '/discover/' || d.creator_id AS href
      FROM view_creator_discovery d
     WHERE d.growth_30d_pct >= 20
    UNION ALL
    SELECT 'signup', u.created_at, u.name || ' joined as ' || r.role_name, '/discover'
      FROM users u JOIN roles r ON r.role_id = u.role_id
    UNION ALL
    SELECT 'campaign', cmp.created_at, b.name || ' launched ' || cmp.name, '/campaigns/' || cmp.campaign_id
      FROM campaigns cmp JOIN brands b ON b.brand_id = cmp.brand_id
    UNION ALL
    SELECT 'post', t.posted_at, t.creator_name || ' posted on ' || t.platform, '/discover/' || t.creator_id
      FROM view_top_content_by_engagement t
) e WHERE at <= NOW() ORDER BY at DESC LIMIT 15`

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []
  try {
    let events: any[]
    if (session.role === 'Creator' && session.creatorId) {
      events = await run(log, 'My activity (UNION ALL of invites, insights, managers, growth)', CREATOR_SQL, [session.creatorId])
    } else if (session.role === 'Manager' && session.managerId) {
      events = await run(log, 'Crew activity (UNION ALL)', MANAGER_SQL, [session.managerId])
    } else if (session.role === 'Brand / Marketing Professional' && session.brandId) {
      events = await run(log, 'Campaign activity (UNION ALL)', BRAND_SQL, [session.brandId])
    } else {
      events = await run(log, 'Platform activity (UNION ALL)', PLATFORM_SQL)
    }
    return NextResponse.json({ events, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
