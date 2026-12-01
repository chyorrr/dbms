import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { forecastAccounts, heatmap } from '../growth/analytics'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'The dashboard is for creators only' }, { status: 403 })

  const id = session.creatorId
  const log: QueryLog = []

  try {
    const [summary] = await run(log, 'Creator summary (view + growth function)', `
      SELECT s.creator_name, s.category, s.bio,
             s.total_followers::int, s.total_social_accounts::int, s.total_posts::int,
             s.total_views::int, s.total_likes::int, s.total_saves::int,
             s.avg_engagement_rate::float8,
             fn_creator_growth_pct(s.creator_id, 30)::float8 AS growth_30d,
             fn_creator_growth_pct(s.creator_id, 90)::float8 AS growth_90d
        FROM view_creator_content_summary s
       WHERE s.creator_id = $1`, [id])

    const [history, formats, topPosts, insights, accounts, campaigns, platforms, forecast, heatMine, heatAll] = await Promise.all([
      run(log, 'Follower history — last 7 months (weak entity)', `
        SELECT TO_CHAR(h.recorded_at, 'Mon') AS label,
               date_trunc('month', h.recorded_at) AS month,
               sa.platform,
               h.follower_count::int
          FROM account_growth_history h
          JOIN social_accounts sa ON sa.account_id = h.account_id
         WHERE sa.creator_id = $1
           AND h.recorded_at >= date_trunc('month', NOW()) - INTERVAL '6 months'
         ORDER BY h.recorded_at`, [id]),
      run(log, 'Engagement by content format', `
        SELECT content_type,
               COUNT(*)::int                          AS posts,
               SUM(views)::int                        AS views,
               ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate
          FROM view_top_content_by_engagement
         WHERE creator_id = $1
         GROUP BY content_type
         ORDER BY views DESC`, [id]),
      run(log, 'Top 5 posts (DENSE_RANK window per creator)', `
        SELECT content_id, caption, content_type, platform, posted_at,
               views::int, likes::int, engagement_score::int, engagement_rate::float8, creator_rank::int
          FROM view_top_content_by_engagement
         WHERE creator_id = $1
         ORDER BY creator_rank, views DESC
         LIMIT 5`, [id]),
      run(log, 'Latest AI insights', `
        SELECT insight_id, insight_type, insight_text, generated_at
          FROM ai_insights
         WHERE creator_id = $1
         ORDER BY generated_at DESC
         LIMIT 2`, [id]),
      run(log, 'Connected accounts + 30-day change', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers::int,
               (SELECT h.follower_count FROM account_growth_history h
                 WHERE h.account_id = sa.account_id AND h.recorded_at <= NOW() - INTERVAL '30 days'
                 ORDER BY h.recorded_at DESC LIMIT 1)::int AS followers_30d_ago
          FROM social_accounts sa
         WHERE sa.creator_id = $1
         ORDER BY sa.followers DESC`, [id]),
      run(log, 'My campaigns (M:N participates_in + derived status)', `
        SELECT v.campaign_id, v.campaign_name, v.brand_name, v.campaign_status,
               v.start_date, v.end_date, cc.status AS my_status
          FROM campaign_creators cc
          JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id
         WHERE cc.creator_id = $1
         ORDER BY CASE cc.status WHEN 'Invited' THEN 0 WHEN 'Active' THEN 1 WHEN 'Accepted' THEN 2 ELSE 3 END,
                  v.start_date DESC`, [id]),
      run(log, 'Best platform by avg engagement rate', `
        SELECT platform,
               COUNT(*)::int AS posts,
               ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate
          FROM view_top_content_by_engagement
         WHERE creator_id = $1
         GROUP BY platform
         ORDER BY avg_engagement_rate DESC`, [id]),
      forecastAccounts(log, id),
      heatmap(log, id),
      heatmap(log, null),
    ])

    return NextResponse.json({
      name: session.name,
      summary,
      history,
      formats,
      topPosts,
      insights,
      accounts,
      campaigns,
      platforms,
      forecast,
      heatmap: { mine: heatMine, everyone: heatAll },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
