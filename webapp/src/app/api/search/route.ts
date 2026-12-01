import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// One round-trip: UNION ALL across creators, posts and campaigns, ranked per type with ROW_NUMBER().
// $2 = creator scope (creators only see their own posts/campaigns), $3 = brand scope.
const SEARCH_SQL = `
WITH hits AS (
    SELECT 'creator' AS kind, d.creator_id AS id, d.creator_id,
           d.creator_name AS title,
           d.category || ' · ' || d.total_network_followers || ' followers' AS subtitle,
           CASE WHEN d.creator_name ILIKE $1 || '%' THEN 2 ELSE 1 END AS score
      FROM view_creator_discovery d
     WHERE d.creator_name ILIKE '%' || $1 || '%' OR d.category ILIKE '%' || $1 || '%'
    UNION ALL
    SELECT 'post', t.content_id, t.creator_id,
           t.caption,
           t.creator_name || ' · ' || t.platform || ' · ' || t.views || ' views',
           CASE WHEN t.caption ILIKE $1 || '%' THEN 2 ELSE 1 END
      FROM view_top_content_by_engagement t
     WHERE t.caption ILIKE '%' || $1 || '%'
       AND ($2::int IS NULL OR t.creator_id = $2)
    UNION ALL
    SELECT 'campaign', v.campaign_id, NULL,
           v.campaign_name,
           v.brand_name || ' · ' || v.campaign_status,
           CASE WHEN v.campaign_name ILIKE $1 || '%' THEN 2 ELSE 1 END
      FROM view_campaign_overview v
     WHERE (v.campaign_name ILIKE '%' || $1 || '%' OR v.brand_name ILIKE '%' || $1 || '%')
       AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM campaign_creators cc
                                        WHERE cc.campaign_id = v.campaign_id AND cc.creator_id = $2))
       AND ($3::int IS NULL OR v.brand_id = $3)
)
SELECT kind, id, creator_id, title, subtitle
  FROM (SELECT h.*, ROW_NUMBER() OVER (PARTITION BY kind ORDER BY score DESC, title) AS rn FROM hits h) ranked
 WHERE rn <= 5
 ORDER BY CASE kind WHEN 'creator' THEN 0 WHEN 'campaign' THEN 1 ELSE 2 END, rn`

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const raw = (new URL(request.url).searchParams.get('q') || '').trim().slice(0, 60)
  if (raw.length < 2) return NextResponse.json({ results: [], _queries: [] })

  // Escape LIKE wildcards so "%" or "_" typed by the user are literal.
  const q = raw.replace(/[\\%_]/g, m => '\\' + m)
  const creatorScope = session.role === 'Creator' ? session.creatorId : null
  const brandScope = session.role === 'Brand / Marketing Professional' ? session.brandId : null
  const log: QueryLog = []
  try {
    const results = await run(log, 'Global search (UNION ALL + ROW_NUMBER per type)', SEARCH_SQL, [q, creatorScope, brandScope])
    return NextResponse.json({ results, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
