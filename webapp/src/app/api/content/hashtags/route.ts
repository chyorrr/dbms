import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Ranks hashtags by the real average engagement rate of posts that used them (M:N tagged_with),
// boosted when they fit you: used before, in your niche, or matching words in the caption.
const SUGGEST_SQL = `
WITH me AS (
    SELECT c.category,
           ARRAY(SELECT DISTINCT ck.keyword_id
                   FROM content_keywords ck
                   JOIN content ct         ON ct.content_id = ck.content_id
                   JOIN social_accounts sa ON sa.account_id = ct.account_id
                  WHERE sa.creator_id = $1) AS my_keywords
      FROM creators c
     WHERE c.creator_id = $1
), stats AS (
    SELECT k.keyword_id, k.keyword, k.category,
           COUNT(*)::int                     AS posts,
           ROUND(AVG(lm.engagement_rate), 2) AS avg_rate,
           SUM(lm.views)::float8             AS views
      FROM keywords k
      JOIN content_keywords ck    ON ck.keyword_id = k.keyword_id
      JOIN content ct             ON ct.content_id = ck.content_id AND ct.posted_at <= NOW()
      JOIN social_accounts sa     ON sa.account_id = ct.account_id
      JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
     WHERE lm.views > 0
       AND ($4::text IS NULL OR sa.platform = $4)
     GROUP BY k.keyword_id, k.keyword, k.category
)
SELECT s.keyword, s.category, s.posts, s.avg_rate::float8 AS avg_rate, s.views,
       s.keyword_id = ANY(me.my_keywords)                                   AS used_before,
       me.category ILIKE '%' || s.category || '%'                           AS in_my_niche,
       EXISTS (SELECT 1 FROM unnest($3::text[]) w WHERE LOWER(s.keyword) LIKE '%' || w || '%') AS matches_caption,
       ROUND(s.avg_rate
             * CASE WHEN EXISTS (SELECT 1 FROM unnest($3::text[]) w WHERE LOWER(s.keyword) LIKE '%' || w || '%') THEN 1.6 ELSE 1 END
             * CASE WHEN s.keyword_id = ANY(me.my_keywords) THEN 1.4
                    WHEN me.category ILIKE '%' || s.category || '%' THEN 1.25 ELSE 1 END, 2)::float8 AS fit_score
  FROM stats s CROSS JOIN me
 WHERE NOT (LOWER(s.keyword) = ANY($2::text[]))
 ORDER BY fit_score DESC, s.posts DESC
 LIMIT 6`

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Hashtag suggestions are for creators' }, { status: 403 })

  const sp = new URL(request.url).searchParams
  const caption = (sp.get('caption') || '').slice(0, 500)
  const accountId = Number(sp.get('accountId')) || null
  const typed = Array.from(new Set((caption.match(/#[\p{L}\p{N}_]+/gu) || []).map(t => t.toLowerCase())))
  const words = Array.from(new Set(
    caption.replace(/#[\p{L}\p{N}_]+/gu, ' ').toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || []
  )).slice(0, 20)
  const log: QueryLog = []

  try {
    let platform: string | null = null
    if (accountId) {
      const [acc] = await run(log, 'Account platform (must be yours)', `
        SELECT platform FROM social_accounts WHERE account_id = $1 AND creator_id = $2`, [accountId, session.creatorId])
      platform = acc?.platform ?? null
    }
    let suggestions = await run(log, `Hashtag fit ranking${platform ? ` on ${platform}` : ''} (M:N ⋈ view_latest_metrics)`, SUGGEST_SQL,
      [session.creatorId, typed, words, platform])
    if (platform && suggestions.length < 3) {
      suggestions = await run(log, 'Hashtag fit ranking (all platforms — not enough data on one)', SUGGEST_SQL,
        [session.creatorId, typed, words, null])
    }
    return NextResponse.json({ suggestions, platform, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
