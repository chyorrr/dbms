import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    const [platforms, formats, hashtags, topPosts, creators, [platformAvg]] = await Promise.all([
      run(log, 'Platform head-to-head (view_platform_comparison)', `
        SELECT platform,
               total_accounts::int, total_audience_reach::int, total_posts_published::int,
               total_views::int, total_likes::int, avg_views_per_post::int,
               avg_engagement_rate::float8
          FROM view_platform_comparison
         ORDER BY total_views DESC`),
      run(log, 'Format performance (GROUP BY … HAVING)', `
        SELECT content_type,
               COUNT(*)::int                          AS posts,
               ROUND(AVG(views))::int                 AS avg_views,
               ROUND(AVG(likes))::int                 AS avg_likes,
               ROUND(AVG(saves))::int                 AS avg_saves,
               ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate
          FROM view_top_content_by_engagement
         GROUP BY content_type
        HAVING COUNT(*) >= 2
         ORDER BY avg_engagement_rate DESC`),
      run(log, 'Top hashtags (M:N content ⋈ content_keywords ⋈ keywords)', `
        SELECT k.keyword, k.category,
               COUNT(DISTINCT ck.content_id)::int        AS posts,
               SUM(lm.views)::int                         AS total_views,
               ROUND(AVG(lm.engagement_rate), 2)::float8  AS avg_engagement_rate
          FROM keywords k
          JOIN content_keywords ck        ON ck.keyword_id = k.keyword_id
          JOIN view_latest_metrics lm     ON lm.content_id = ck.content_id
         GROUP BY k.keyword_id, k.keyword, k.category
        HAVING COUNT(DISTINCT ck.content_id) >= 2
         ORDER BY avg_engagement_rate DESC
         LIMIT 10`),
      run(log, 'Leaderboard — top 10 posts (DENSE_RANK)', `
        SELECT content_id, creator_id, creator_name, platform, content_type, caption,
               views::int, engagement_score::int, engagement_rate::float8, global_rank::int
          FROM view_top_content_by_engagement
         WHERE global_rank <= 10
         ORDER BY global_rank, views DESC
         LIMIT 10`),
      run(log, 'Creators ranked by 90-day growth (view_creator_discovery)', `
        SELECT creator_id, creator_name, category,
               total_network_followers::int AS followers,
               avg_engagement_rate::float8,
               growth_30d_pct::float8, growth_90d_pct::float8,
               is_managed
          FROM view_creator_discovery
         ORDER BY growth_90d_pct DESC`),
      run(log, 'Platform-wide averages (scalar subqueries)', `
        SELECT (SELECT ROUND(AVG(engagement_rate), 2) FROM view_latest_metrics)::float8 AS avg_engagement_rate,
               (SELECT ROUND(AVG(views)) FROM view_latest_metrics)::int                  AS avg_views,
               (SELECT COUNT(*) FROM content)::int                                       AS posts,
               (SELECT COUNT(*) FROM creators)::int                                      AS creators`),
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

    return NextResponse.json({ platforms, formats, hashtags, topPosts, creators, platformAvg, me, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
