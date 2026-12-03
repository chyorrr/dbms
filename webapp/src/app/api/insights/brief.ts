// The JSON brief the AI sees for one creator: 10 SQL queries, aggregates only (no raw rows).
// Shared by AI Insights and the Strategist chat.
import { run, type QueryLog } from "@/lib/db"
import { blockLabel, DAYS_LONG, forecastAccounts, heatmap, type HeatCell } from "../growth/analytics"

const topCells = (cells: HeatCell[], minPosts: number) =>
  cells.filter(c => c.posts >= minPosts)
    .sort((a, b) => b.avg_rate - a.avg_rate)
    .slice(0, 3)
    .map(c => ({ day: DAYS_LONG[c.dow], time_ist: blockLabel(c.block), posts: c.posts, avg_engagement_rate: c.avg_rate, avg_views: c.avg_views }))

export async function buildBrief(log: QueryLog, id: number): Promise<Record<string, any>> {
  const [[profile], accounts, formats, top, bottom, cellsMine, cellsAll, hashtags, [benchmark], [pipeline]] = await Promise.all([
    run(log, 'Brief 1 — who the creator is (view_creator_discovery)', `
      SELECT creator_name AS name, category, total_network_followers::int AS total_followers,
             platforms_active::int, ROUND(growth_30d_pct, 1)::float8 AS growth_30d_pct,
             ROUND(growth_90d_pct, 1)::float8 AS growth_90d_pct, is_managed
        FROM view_creator_discovery
       WHERE creator_id = $1`, [id]),
    forecastAccounts(log, id),
    run(log, 'Brief 2 — performance by format (GROUP BY content_type)', `
      SELECT platform, content_type, COUNT(*)::int AS posts,
             ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate,
             ROUND(AVG(views))::int AS avg_views
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       GROUP BY platform, content_type
       ORDER BY avg_engagement_rate DESC`, [id]),
    run(log, 'Brief 3 — best posts (creator_rank from DENSE_RANK view)', `
      SELECT platform, content_type, LEFT(caption, 140) AS caption, views::int,
             ROUND(engagement_rate, 2)::float8 AS engagement_rate,
             TO_CHAR(posted_at AT TIME ZONE 'Asia/Kolkata', 'Dy DD Mon HH24:MI') AS posted_ist
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       ORDER BY creator_rank, views DESC
       LIMIT 4`, [id]),
    run(log, 'Brief 4 — weakest posts', `
      SELECT platform, content_type, LEFT(caption, 140) AS caption, views::int,
             ROUND(engagement_rate, 2)::float8 AS engagement_rate,
             TO_CHAR(posted_at AT TIME ZONE 'Asia/Kolkata', 'Dy DD Mon HH24:MI') AS posted_ist
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       ORDER BY engagement_rate ASC
       LIMIT 2`, [id]),
    heatmap(log, id),
    heatmap(log, null),
    run(log, 'Brief 5 — hashtag performance (M:N content_keywords ⋈ view_latest_metrics)', `
      SELECT k.keyword AS hashtag, COUNT(*)::int AS posts,
             ROUND(AVG(lm.engagement_rate), 2)::float8 AS avg_engagement_rate,
             BOOL_OR(sa.creator_id = $1) AS used_by_me
        FROM keywords k
        JOIN content_keywords ck    ON ck.keyword_id = k.keyword_id
        JOIN content ct             ON ct.content_id = ck.content_id AND ct.posted_at <= NOW()
        JOIN social_accounts sa     ON sa.account_id = ct.account_id
        JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
        JOIN creators me            ON me.creator_id = $1
       WHERE lm.views > 0
       GROUP BY k.keyword, k.category, me.category
      HAVING BOOL_OR(sa.creator_id = $1) OR me.category ILIKE '%' || k.category || '%'
       ORDER BY avg_engagement_rate DESC
       LIMIT 10`, [id]),
    run(log, 'Brief 6 — platform benchmark (AVG over every creator)', `
      SELECT ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate,
             ROUND(AVG(views))::int AS avg_views,
             COUNT(*)::int AS posts
        FROM view_top_content_by_engagement`),
    run(log, 'Brief 7 — what is already planned (scheduled posts + live campaigns)', `
      SELECT (SELECT COUNT(*)::int FROM content ct JOIN social_accounts sa ON sa.account_id = ct.account_id
               WHERE sa.creator_id = $1 AND ct.posted_at > NOW()) AS scheduled_posts,
             (SELECT COALESCE(JSON_AGG(JSON_BUILD_OBJECT('campaign', vo.campaign_name, 'brand', vo.brand_name,
                                                         'status', vo.campaign_status, 'my_status', cc.status)), '[]')
                FROM campaign_creators cc JOIN view_campaign_overview vo ON vo.campaign_id = cc.campaign_id
               WHERE cc.creator_id = $1 AND vo.campaign_status <> 'Completed') AS campaigns`, [id]),
  ])

  const myPosts = cellsMine.reduce((n, c) => n + c.posts, 0)
  return {
    today_ist: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10),
    creator: profile,
    accounts: accounts.map(a => ({
      account_id: a.account_id, platform: a.platform, username: a.username, followers: a.followers,
      followers_per_day_trend: a.per_day, followers_per_day_last_month: a.per_day_recent,
      trend_fit_r2: a.r2, projected_in_90_days: a.proj_90, next_milestone: a.milestone,
      days_to_milestone: a.eta_days, accelerating: a.accelerating,
    })),
    published_posts: myPosts,
    by_format: formats,
    best_posts: top,
    weakest_posts: myPosts >= 6 ? bottom : [],
    best_times_mine: topCells(cellsMine, 1),
    best_times_platform: topCells(cellsAll, 2),
    hashtags,
    platform_benchmark: benchmark,
    already_planned: pipeline,
  }
}

