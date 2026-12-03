import { NextRequest, NextResponse } from 'next/server'
import { query, dbErrorMessage } from '@/lib/db'
import { requireSession, type Session } from '@/lib/session'

export const dynamic = 'force-dynamic'

const BRAND = 'Brand / Marketing Professional'

class HttpError extends Error {
  constructor(message: string, public status: number) {
    super(message)
  }
}

// ── SQL per dataset ────────────────────────────────────────────

// Published posts come from the ranking view; scheduled (future) posts aren't in it, so UNION ALL them.
const CONTENT_SQL = `
WITH tags AS (
    SELECT ck.content_id, STRING_AGG(k.keyword, ' ' ORDER BY k.keyword) AS hashtags
      FROM content_keywords ck
      JOIN keywords k ON k.keyword_id = ck.keyword_id
     GROUP BY ck.content_id
)
SELECT v.content_id, 'Published' AS status, v.platform, v.username, v.content_type, v.caption,
       v.posted_at, v.views::int, v.likes::int, v.comments::int, v.shares::int, v.saves::int,
       v.engagement_score::int, v.engagement_rate::float8, v.creator_rank::int, v.global_rank::int,
       t.hashtags
  FROM view_top_content_by_engagement v
  LEFT JOIN tags t ON t.content_id = v.content_id
 WHERE v.creator_id = $1
UNION ALL
SELECT ct.content_id, 'Scheduled', sa.platform, sa.username, ct.content_type, ct.caption,
       ct.posted_at, 0, 0, 0, 0, 0, 0, 0, NULL, NULL,
       t.hashtags
  FROM content ct
  JOIN social_accounts sa ON sa.account_id = ct.account_id
  LEFT JOIN tags t ON t.content_id = ct.content_id
 WHERE sa.creator_id = $1 AND ct.posted_at > NOW()
 ORDER BY posted_at DESC`

const GROWTH_SQL = `
SELECT platform, username, recorded_at, follower_count::int,
       delta::int AS change, delta_pct::float8 AS change_pct
  FROM view_account_growth
 WHERE creator_id = $1
 ORDER BY platform, username, recorded_at`

const CREATOR_COLUMNS = `
       d.creator_id, d.creator_name, d.category, d.platforms_list,
       d.total_network_followers::int AS followers, d.total_posts::int AS posts,
       d.avg_views::int, d.avg_likes::int, d.avg_engagement_rate::float8,
       d.growth_30d_pct::float8, d.growth_90d_pct::float8,
       CASE WHEN d.is_managed THEN 'Signed' ELSE 'Unsigned' END AS signed_status`

const CREATORS_SQL = `
SELECT ${CREATOR_COLUMNS}
  FROM view_creator_discovery d
 WHERE ($1::text IS NULL OR d.creator_name ILIKE '%' || $1 || '%' OR d.category ILIKE '%' || $1 || '%')
   AND ($2::text IS NULL OR d.category = $2)
   AND ($3::text IS NULL OR EXISTS (SELECT 1 FROM social_accounts sa
                                     WHERE sa.creator_id = d.creator_id AND sa.platform = $3))
   AND (NOT $4::bool OR NOT d.is_managed)
 ORDER BY d.growth_90d_pct DESC`

const CREW_SQL = `
SELECT ${CREATOR_COLUMNS}, mc.assigned_at
  FROM manager_creators mc
  JOIN view_creator_discovery d ON d.creator_id = mc.creator_id
 WHERE mc.manager_id = $1
 ORDER BY d.total_network_followers DESC`

const CAMPAIGN_COLUMNS = `
       v.campaign_id, v.brand_name, v.campaign_name, v.campaign_status,
       TO_CHAR(v.start_date, 'YYYY-MM-DD') AS start_date,
       TO_CHAR(v.end_date, 'YYYY-MM-DD')   AS end_date,
       v.participating_creators::int, v.active_creators::int, v.completed_creators::int,
       v.total_reach::int,
       (SELECT STRING_AGG(u.name || ' (' || cc.status || ')', '; ' ORDER BY cc.joined_at)
          FROM campaign_creators cc
          JOIN creators c ON c.creator_id = cc.creator_id
          JOIN users u    ON u.user_id = c.user_id
         WHERE cc.campaign_id = v.campaign_id) AS roster`

const CAMPAIGN_SQL: Record<string, string> = {
  brand: `SELECT ${CAMPAIGN_COLUMNS} FROM view_campaign_overview v WHERE v.brand_id = $1 ORDER BY v.start_date DESC`,
  creator: `
SELECT ${CAMPAIGN_COLUMNS}, me.status AS my_status
  FROM view_campaign_overview v
  JOIN campaign_creators me ON me.campaign_id = v.campaign_id AND me.creator_id = $1
 ORDER BY v.start_date DESC`,
  manager: `
SELECT ${CAMPAIGN_COLUMNS}
  FROM view_campaign_overview v
 WHERE EXISTS (SELECT 1 FROM campaign_creators cc
                 JOIN manager_creators mc ON mc.creator_id = cc.creator_id
                WHERE cc.campaign_id = v.campaign_id AND mc.manager_id = $1)
 ORDER BY v.start_date DESC`,
  all: `SELECT ${CAMPAIGN_COLUMNS} FROM view_campaign_overview v ORDER BY v.start_date DESC`,
}

const LEADERBOARD_SQL = `
SELECT global_rank::int, creator_name, platform, username, content_type, caption, posted_at,
       views::int, likes::int, comments::int, shares::int, saves::int,
       engagement_score::int, engagement_rate::float8
  FROM view_top_content_by_engagement
 ORDER BY global_rank, posted_at DESC`

// password_hash is deliberately never selected.
const USERS_SQL = `
SELECT u.user_id, u.name, u.email, r.role_name AS role, b.name AS brand,
       c.category AS creator_category, ar.specialization AS anr_specialization,
       u.created_at
  FROM users u
  JOIN roles r ON r.role_id = u.role_id
  LEFT JOIN brands b ON b.brand_id = u.brand_id
  LEFT JOIN creators c ON c.user_id = u.user_id
  LEFT JOIN a_r_professionals ar ON ar.user_id = u.user_id
 ORDER BY u.user_id`

// ── Dataset → query, scoped to the logged-in user ──────────────

function buildQuery(dataset: string, s: Session, p: URLSearchParams): { sql: string; params: any[] } {
  const creatorOnly = () => {
    if (!s.creatorId) throw new HttpError('Only creators can export this', 403)
    return s.creatorId
  }
  switch (dataset) {
    case 'content':
      return { sql: CONTENT_SQL, params: [creatorOnly()] }
    case 'growth':
      return { sql: GROWTH_SQL, params: [creatorOnly()] }
    case 'creators':
      if (p.get('crew') === '1') {
        if (!s.managerId) throw new HttpError('Only managers have a crew', 403)
        return { sql: CREW_SQL, params: [s.managerId] }
      }
      return {
        sql: CREATORS_SQL,
        params: [p.get('search') || null, p.get('category') || null, p.get('platform') || null, p.get('unsigned') === '1'],
      }
    case 'campaigns':
      if (s.role === BRAND) return { sql: CAMPAIGN_SQL.brand, params: [s.brandId] }
      if (s.role === 'Creator') return { sql: CAMPAIGN_SQL.creator, params: [s.creatorId] }
      if (s.role === 'Manager') return { sql: CAMPAIGN_SQL.manager, params: [s.managerId] }
      return { sql: CAMPAIGN_SQL.all, params: [] }
    case 'leaderboard':
      return { sql: LEADERBOARD_SQL, params: [] }
    case 'users':
      if (s.role !== 'Administrator') throw new HttpError('Only administrators can export users', 403)
      return { sql: USERS_SQL, params: [] }
    case 'watchlist':
      return {
        sql: `SELECT s.platform, s.username, s.full_name, s.category, s.followers, s.following, s.median_er, s.median_views,
                     s.view_rate, s.avg_likes, s.avg_comments,
                     s.posts_per_week, s.sponsored_pct, s.last_post_at, s.last_scraped_at, w.note, w.added_at,
                     CASE WHEN s.platform = 'YouTube' THEN 'https://www.youtube.com/@' || s.username
                          ELSE 'https://www.instagram.com/' || s.username END AS url
                FROM watchlist w JOIN view_tracked_profile_summary s ON s.profile_id = w.profile_id
               WHERE w.user_id = $1 ORDER BY w.added_at DESC`,
        params: [s.userId],
      }
    default:
      throw new HttpError(`Unknown dataset "${dataset}"`, 400)
  }
}

// ── CSV (RFC 4180) ─────────────────────────────────────────────

function cell(v: unknown): string {
  if (v === null || v === undefined) return ''
  let s = v instanceof Date ? v.toISOString() : typeof v === 'object' ? JSON.stringify(v) : String(v)
  // Formula-injection guard: spreadsheets execute cells starting with = + - @ (captions are user input).
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

function toCsv(columns: string[], rows: Record<string, unknown>[]) {
  const lines = [columns.map(cell).join(',')]
  for (const r of rows) lines.push(columns.map(c => cell(r[c])).join(','))
  return '﻿' + lines.join('\r\n') + '\r\n'
}

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session

  const params = new URL(request.url).searchParams
  const dataset = params.get('dataset') || ''

  try {
    const q = buildQuery(dataset, session, params)
    const start = performance.now()
    const rows = await query(q.sql, q.params)
    const ms = Math.round(performance.now() - start)
    const columns = rows.length ? Object.keys(rows[0]) : []
    const date = new Date().toISOString().slice(0, 10)

    return new NextResponse(toCsv(columns, rows), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="post-${dataset}-${date}.csv"`,
        'Cache-Control': 'no-store',
        'X-Query-Ms': String(ms),
      },
    })
  } catch (err: any) {
    if (err instanceof HttpError) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
