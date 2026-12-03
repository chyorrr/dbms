import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    // Who sees what: a creator's numbers are their own (plus the platform's top posts for
    // inspiration), a manager sees their roster, brands / A&R / admins see the whole market.
    let scope: 'mine' | 'crew' | 'all' = 'all'
    let ids: number[] | null = null
    if (session.creatorId) { scope = 'mine'; ids = [session.creatorId] }
    else if (session.managerId) {
      scope = 'crew'
      ids = (await run(log, 'My crew ids', `SELECT creator_id FROM manager_creators WHERE manager_id = $1`, [session.managerId]))
        .map((r: { creator_id: number }) => r.creator_id)
    }
    const IN = `($1::int[] IS NULL OR creator_id = ANY($1::int[]))`
    const postIds = scope === 'mine' ? null : ids   // creators see the platform-wide top 10

    const [platforms, formats, hashtags, topPosts, creators, [platformAvg]] = await Promise.all([
      ids === null
        ? run(log, 'Platform head-to-head (view_platform_comparison)', `
        SELECT platform,
               total_accounts::int, total_audience_reach::int, total_posts_published::int,
               total_views::int, total_likes::int, avg_views_per_post::int,
               avg_engagement_rate::float8
          FROM view_platform_comparison
         ORDER BY total_views DESC`)
        : run(log, 'Platform head-to-head, scoped (CTE + GROUP BY)', `
        WITH aud AS (
          SELECT platform, COUNT(*) AS total_accounts, SUM(followers) AS total_audience_reach
            FROM social_accounts WHERE ${IN} GROUP BY platform
        ), perf AS (
          SELECT platform, COUNT(*) AS total_posts_published, SUM(views) AS total_views, SUM(likes) AS total_likes,
                 ROUND(AVG(views)) AS avg_views_per_post, ROUND(AVG(engagement_rate), 2) AS avg_engagement_rate
            FROM view_top_content_by_engagement WHERE posted_at <= NOW() AND ${IN} GROUP BY platform
        )
        SELECT aud.platform, aud.total_accounts::int, aud.total_audience_reach::int,
               COALESCE(perf.total_posts_published, 0)::int AS total_posts_published,
               COALESCE(perf.total_views, 0)::int AS total_views, COALESCE(perf.total_likes, 0)::int AS total_likes,
               COALESCE(perf.avg_views_per_post, 0)::int AS avg_views_per_post,
               COALESCE(perf.avg_engagement_rate, 0)::float8 AS avg_engagement_rate
          FROM aud LEFT JOIN perf USING (platform)
         ORDER BY total_views DESC`, [ids]),
      run(log, 'Format performance (GROUP BY … HAVING)', `
        SELECT content_type,
               COUNT(*)::int                          AS posts,
               ROUND(AVG(views))::int                 AS avg_views,
               ROUND(AVG(likes))::int                 AS avg_likes,
               ROUND(AVG(saves))::int                 AS avg_saves,
               ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate
          FROM view_top_content_by_engagement
         WHERE posted_at <= NOW() AND ${IN}
         GROUP BY content_type
        HAVING COUNT(*) >= 2
         ORDER BY avg_engagement_rate DESC`, [ids]),
      run(log, 'Top hashtags (M:N content ⋈ content_keywords ⋈ keywords)', `
        SELECT k.keyword, k.category,
               COUNT(DISTINCT ck.content_id)::int        AS posts,
               SUM(v.views)::int                          AS total_views,
               ROUND(AVG(v.engagement_rate), 2)::float8   AS avg_engagement_rate
          FROM keywords k
          JOIN content_keywords ck                  ON ck.keyword_id = k.keyword_id
          JOIN view_top_content_by_engagement v     ON v.content_id = ck.content_id
         WHERE v.posted_at <= NOW() AND ($1::int[] IS NULL OR v.creator_id = ANY($1::int[]))
         GROUP BY k.keyword_id, k.keyword, k.category
        HAVING COUNT(DISTINCT ck.content_id) >= 2
         ORDER BY avg_engagement_rate DESC
         LIMIT 10`, [ids]),
      run(log, 'Top 10 posts (DENSE_RANK over engagement score)', `
        SELECT content_id, creator_id, creator_name, platform, content_type, caption,
               views::int, engagement_score::int, engagement_rate::float8,
               DENSE_RANK() OVER (ORDER BY engagement_score DESC)::int AS global_rank
          FROM view_top_content_by_engagement
         WHERE posted_at <= NOW() AND ${IN}
         ORDER BY engagement_score DESC, views DESC
         LIMIT 10`, [postIds]),
      scope === 'mine'
        ? Promise.resolve([])
        : run(log, 'Creators ranked by 90-day growth (view_creator_discovery)', `
        SELECT creator_id, creator_name, category,
               total_network_followers::int AS followers,
               avg_engagement_rate::float8,
               growth_30d_pct::float8, growth_90d_pct::float8,
               is_managed
          FROM view_creator_discovery
         WHERE ${IN}
         ORDER BY growth_90d_pct DESC`, [ids]),
      run(log, 'Averages (scalar subqueries)', `
        SELECT (SELECT ROUND(AVG(engagement_rate), 2) FROM view_latest_metrics)::float8 AS avg_engagement_rate,
               (SELECT ROUND(AVG(views)) FROM view_latest_metrics)::int                  AS avg_views,
               (SELECT COUNT(*) FROM view_top_content_by_engagement WHERE posted_at <= NOW() AND ${IN})::int AS posts,
               (SELECT COUNT(*) FROM creators WHERE ${IN})::int                          AS creators`, [ids]),
    ])

    let me = null
    if (session.creatorId) {
      const [row] = await run(log, 'Me vs platform', `
        SELECT s.creator_name,
               s.avg_engagement_rate::float8,
               s.avg_views_per_post::int AS avg_views,
               s.total_posts::int AS posts,
               (SELECT ROUND(AVG(engagement_rate), 2) FROM view_top_content_by_engagement v
                 WHERE v.creator_id = s.creator_id AND v.content_type = f.content_type)::float8 AS best_format_rate,
               f.content_type AS best_format
          FROM view_creator_content_summary s
          LEFT JOIN LATERAL (
                SELECT content_type FROM view_top_content_by_engagement v
                 WHERE v.creator_id = s.creator_id
                 GROUP BY content_type ORDER BY AVG(engagement_rate) DESC LIMIT 1) f ON true
         WHERE s.creator_id = $1`, [session.creatorId])
      me = row || null
    }

    return NextResponse.json({ scope, platforms, formats, hashtags, topPosts, creators, platformAvg, me, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
