import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

const SORTS: Record<string, string> = {
  recent: 'v.posted_at DESC',
  views: 'v.views DESC',
  score: 'v.engagement_score DESC',
  engagement: 'v.engagement_rate DESC',
}
const TYPES = ['Video', 'Short', 'Reel', 'Post', 'Carousel']

function friendly(err: any) {
  if (err?.code === '23514') return NextResponse.json({ error: 'That value breaks a CHECK constraint (allowed types: Video, Short, Reel, Post, Carousel)' }, { status: 400 })
  if (err?.code === '23505') return NextResponse.json({ error: 'Duplicate value — that row already exists' }, { status: 409 })
  if (err?.code === '23503') return NextResponse.json({ error: 'Referenced row does not exist' }, { status: 400 })
  return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
}

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators have a content library' }, { status: 403 })

  const sp = new URL(request.url).searchParams
  const platform = sp.get('platform')
  const type = sp.get('type')
  const order = SORTS[sp.get('sort') || 'recent'] || SORTS.recent
  const log: QueryLog = []

  try {
    const [posts, accounts, totals, scheduled] = await Promise.all([
      run(log, 'My posts (view_top_content_by_engagement + tags)', `
        SELECT v.content_id, v.account_id, v.platform, v.username, v.content_type, v.caption, v.posted_at,
               v.views, v.likes, v.comments, v.shares, v.saves,
               v.engagement_score::int AS engagement_score,
               v.engagement_rate::float8 AS engagement_rate,
               v.creator_rank::int AS creator_rank,
               v.global_rank::int AS global_rank,
               (SELECT STRING_AGG(k.keyword, ' ' ORDER BY k.keyword)
                  FROM content_keywords ck JOIN keywords k ON k.keyword_id = ck.keyword_id
                 WHERE ck.content_id = v.content_id) AS keywords
          FROM view_top_content_by_engagement v
         WHERE v.creator_id = $1
           AND ($2::text IS NULL OR v.platform = $2)
           AND ($3::text IS NULL OR v.content_type = $3)
         ORDER BY ${order}`,
        [session.creatorId, platform || null, type || null]),
      run(log, 'My accounts (composer)', `
        SELECT account_id, platform, username, followers
          FROM social_accounts
         WHERE creator_id = $1
         ORDER BY followers DESC`, [session.creatorId]),
      run(log, 'Library totals', `
        SELECT COUNT(*)::int AS posts,
               COALESCE(SUM(views), 0)::bigint::float8 AS views,
               COALESCE(ROUND(AVG(engagement_rate), 2), 0)::float8 AS avg_rate
          FROM view_top_content_by_engagement
         WHERE creator_id = $1`, [session.creatorId]),
      run(log, 'My scheduled posts (posted_at in the future)', `
        SELECT ct.content_id, ct.account_id, sa.platform, sa.username, ct.content_type, ct.caption, ct.posted_at
          FROM content ct
          JOIN social_accounts sa ON sa.account_id = ct.account_id
         WHERE sa.creator_id = $1 AND ct.posted_at > NOW()
         ORDER BY ct.posted_at`, [session.creatorId]),
    ])
    return NextResponse.json({ posts, accounts, totals: totals[0], scheduled, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

const INSERT_CONTENT = `
INSERT INTO content (account_id, content_type, caption, posted_at, source_post_id)
SELECT sa.account_id, $2, $3, COALESCE($5::timestamptz, NOW()), 'manual_' || floor(extract(epoch FROM clock_timestamp()) * 1000)::bigint
  FROM social_accounts sa
 WHERE sa.account_id = $1 AND sa.creator_id = $4
RETURNING content_id, account_id, content_type, caption, posted_at`
const INSERT_SNAPSHOT = `
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at)
VALUES ($1, 0, 0, 0, 0, 0, NOW())
RETURNING metric_id`
const UPSERT_KEYWORD = `
INSERT INTO keywords (keyword, category)
VALUES ($1, 'User tag')
ON CONFLICT (keyword) DO UPDATE SET keyword = EXCLUDED.keyword
RETURNING keyword_id`
const INSERT_TAG = `
INSERT INTO content_keywords (content_id, keyword_id)
VALUES ($1, $2)
ON CONFLICT DO NOTHING`

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can publish posts' }, { status: 403 })

  const { accountId, contentType, caption, scheduledAt } = await request.json().catch(() => ({}))
  const text = String(caption || '').trim()
  if (!text) return NextResponse.json({ error: 'Write a caption first' }, { status: 400 })
  if (!TYPES.includes(contentType)) return NextResponse.json({ error: 'Pick a valid content type' }, { status: 400 })

  let when: string | null = null
  if (scheduledAt) {
    const d = new Date(scheduledAt)
    if (Number.isNaN(d.getTime())) return NextResponse.json({ error: 'That schedule time is not a valid date' }, { status: 400 })
    if (d.getTime() <= Date.now() + 60_000) return NextResponse.json({ error: 'Pick a time in the future to schedule' }, { status: 400 })
    if (d.getTime() > Date.now() + 365 * 86_400_000) return NextResponse.json({ error: 'You can schedule at most a year ahead' }, { status: 400 })
    when = d.toISOString()
  }

  const tags = Array.from(new Set((text.match(/#[\p{L}\p{N}_]+/gu) || []).map(t => t.slice(0, 100))))
  const log: QueryLog = []

  try {
    const result = await transaction(async client => {
      const time = async (label: string, sql: string, params: any[]) => {
        const t = performance.now()
        const res = await client.query(sql, params)
        log.push({ label, sql: sql.trim(), ms: Math.round(performance.now() - t), rows: res.rowCount ?? 0 })
        return res.rows
      }
      log.push({ label: 'Start transaction', sql: 'BEGIN', ms: 0, rows: 0 })
      const [post] = await time(when ? 'Schedule post (posted_at in the future)' : 'Insert post (only into an account you own)', INSERT_CONTENT, [Number(accountId), contentType, text, session.creatorId, when])
      if (!post) throw Object.assign(new Error('That account is not yours'), { status: 403 })
      // Scheduled posts get their first snapshot when they go live (Planner → Publish now)
      if (!when) await time('Initial zero metrics snapshot', INSERT_SNAPSHOT, [post.content_id])
      for (const tag of tags) {
        const [kw] = await time(`Upsert keyword ${tag}`, UPSERT_KEYWORD, [tag])
        await time(`Tag post with ${tag} (M:N)`, INSERT_TAG, [post.content_id, kw.keyword_id])
      }
      log.push({ label: 'Commit', sql: 'COMMIT', ms: 0, rows: 0 })
      return post
    })
    return NextResponse.json({ success: true, scheduled: !!when, post: result, tags, _queries: log })
  } catch (err: any) {
    if (err?.status === 403) return NextResponse.json({ error: err.message }, { status: 403 })
    return friendly(err)
  }
}
