export interface ShowcaseQuery {
  key: string
  title: string
  question: string
  concepts: string[]
  sql: string
}

/** Server-side whitelist. The API only ever runs these exact statements, chosen by key. */
export const SHOWCASE: ShowcaseQuery[] = [
  {
    key: 'rising-unsigned',
    title: 'Unsigned rising stars',
    question: 'A&R scouting: which creators have no manager yet but grew more than 50% in the last 90 days?',
    concepts: ['View', 'Stored function', 'NOT EXISTS'],
    sql: `
SELECT d.creator_name,
       d.category,
       d.total_network_followers,
       fn_creator_growth_pct(d.creator_id, 90) AS growth_90d_pct
  FROM view_creator_discovery d
 WHERE NOT EXISTS (SELECT 1 FROM manager_creators mc
                    WHERE mc.creator_id = d.creator_id)
   AND fn_creator_growth_pct(d.creator_id, 90) > 50
 ORDER BY growth_90d_pct DESC`,
  },
  {
    key: 'top-post-per-creator',
    title: 'Best post of every creator',
    question: 'For each creator, which single post has the highest weighted engagement score?',
    concepts: ['CTE', 'Window: DENSE_RANK', 'PARTITION BY', '4-table JOIN'],
    sql: `
WITH ranked AS (
  SELECT u.name AS creator,
         sa.platform,
         ct.caption,
         lm.views,
         lm.engagement_score,
         DENSE_RANK() OVER (PARTITION BY c.creator_id
                            ORDER BY lm.engagement_score DESC) AS rnk
    FROM content ct
    JOIN social_accounts sa ON sa.account_id = ct.account_id
    JOIN creators c         ON c.creator_id  = sa.creator_id
    JOIN users u            ON u.user_id     = c.user_id
    JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
)
SELECT creator, platform, caption, views, engagement_score
  FROM ranked
 WHERE rnk = 1
 ORDER BY engagement_score DESC`,
  },
  {
    key: 'mom-growth',
    title: 'Month-over-month follower growth',
    question: 'How many followers did each account gain compared to the previous month snapshot? (weak entity time-series)',
    concepts: ['Window: LAG', 'Weak entity', 'TO_CHAR'],
    sql: `
SELECT sa.username,
       sa.platform,
       TO_CHAR(h.recorded_at, 'Mon YYYY') AS month,
       h.follower_count,
       h.follower_count - LAG(h.follower_count)
         OVER (PARTITION BY h.account_id ORDER BY h.recorded_at) AS gained
  FROM account_growth_history h
  JOIN social_accounts sa ON sa.account_id = h.account_id
 WHERE sa.username IN ('kabir.sings', 'harsh_ai_dev')
 ORDER BY sa.username, h.recorded_at`,
  },
  {
    key: 'multi-campaign',
    title: 'Creators in more than one campaign',
    question: 'Who is in demand? Creators who participate in 2+ campaigns, excluding declined invites.',
    concepts: ['INNER JOIN', 'GROUP BY + HAVING', 'STRING_AGG'],
    sql: `
SELECT u.name AS creator,
       COUNT(*) AS campaigns,
       STRING_AGG(cmp.name, ' · ' ORDER BY cmp.start_date) AS campaign_list
  FROM campaign_creators cc
  JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id
  JOIN creators c    ON c.creator_id    = cc.creator_id
  JOIN users u       ON u.user_id       = c.user_id
 WHERE cc.status <> 'Declined'
 GROUP BY u.name
HAVING COUNT(*) > 1
 ORDER BY campaigns DESC, creator`,
  },
  {
    key: 'hashtag-ranking',
    title: 'Hashtags ranked by engagement',
    question: 'Which keywords drive the most engagement? Walks the content ⇄ keyword M:N bridge table.',
    concepts: ['M:N join', 'GROUP BY', 'AVG', 'View'],
    sql: `
SELECT k.keyword,
       k.category,
       COUNT(*)                              AS posts,
       ROUND(AVG(lm.engagement_rate), 2)     AS avg_engagement_rate,
       SUM(lm.views)                         AS total_views
  FROM keywords k
  JOIN content_keywords ck    ON ck.keyword_id = k.keyword_id
  JOIN view_latest_metrics lm ON lm.content_id = ck.content_id
 GROUP BY k.keyword_id, k.keyword, k.category
 ORDER BY avg_engagement_rate DESC
 LIMIT 10`,
  },
  {
    key: 'no-manager',
    title: 'Creators without a manager',
    question: 'Which creators are free agents (no row in the manager ⇄ creator bridge)?',
    concepts: ['NOT EXISTS', 'Correlated subquery'],
    sql: `
SELECT u.name AS creator,
       c.category,
       (SELECT SUM(sa.followers) FROM social_accounts sa
         WHERE sa.creator_id = c.creator_id) AS followers
  FROM creators c
  JOIN users u ON u.user_id = c.user_id
 WHERE NOT EXISTS (SELECT 1 FROM manager_creators mc
                    WHERE mc.creator_id = c.creator_id)
 ORDER BY followers DESC`,
  },
  {
    key: 'campaign-reach',
    title: 'Campaign status & combined reach',
    question: 'Which campaigns are Active, Completed or Upcoming — and how big is their combined audience? Status is derived from dates, never stored.',
    concepts: ['View', 'CASE', 'Scalar subquery'],
    sql: `
SELECT brand_name,
       campaign_name,
       campaign_status,
       start_date,
       end_date,
       participating_creators,
       total_reach
  FROM view_campaign_overview
 ORDER BY CASE campaign_status WHEN 'Active' THEN 1
                               WHEN 'Upcoming' THEN 2 ELSE 3 END,
          total_reach DESC`,
  },
  {
    key: 'platform-compare',
    title: 'Platform head-to-head',
    question: 'Instagram vs YouTube vs TikTok: audience, posts, views and engagement rate per platform.',
    concepts: ['View', 'CTE', 'LEFT JOIN'],
    sql: `
SELECT platform,
       total_accounts,
       total_audience_reach,
       total_posts_published,
       total_views,
       avg_engagement_rate
  FROM view_platform_comparison
 ORDER BY total_views DESC`,
  },
  {
    key: 'latest-snapshot',
    title: 'Latest metric snapshot per post',
    question: 'Every post has several engagement snapshots over time. Keep only the newest one per post — without double counting.',
    concepts: ['DISTINCT ON', 'ORDER BY … DESC', 'Stored function'],
    sql: `
SELECT DISTINCT ON (em.content_id)
       em.content_id,
       em.recorded_at,
       em.views,
       em.likes,
       fn_engagement_score(em.likes, em.comments,
                           em.shares, em.saves) AS score
  FROM engagement_metrics em
 ORDER BY em.content_id, em.recorded_at DESC
 LIMIT 12`,
  },
  {
    key: 'insta-and-tiktok',
    title: 'On both Instagram AND TikTok',
    question: 'Which creators have an account on both platforms? A set intersection of two queries.',
    concepts: ['Set operation: INTERSECT'],
    sql: `
SELECT u.name AS creator
  FROM social_accounts sa
  JOIN creators c ON c.creator_id = sa.creator_id
  JOIN users u    ON u.user_id    = c.user_id
 WHERE sa.platform = 'Instagram'
INTERSECT
SELECT u.name
  FROM social_accounts sa
  JOIN creators c ON c.creator_id = sa.creator_id
  JOIN users u    ON u.user_id    = c.user_id
 WHERE sa.platform = 'TikTok'
ORDER BY creator`,
  },
  {
    key: 'share-of-views',
    title: "Each creator's share of all views",
    question: 'What percentage of total platform views does each creator own? Uses a window over the whole result set.',
    concepts: ['Window: SUM() OVER ()', 'View'],
    sql: `
SELECT creator_name,
       total_views,
       ROUND(100.0 * total_views / SUM(total_views) OVER (), 1) AS pct_of_all_views,
       RANK() OVER (ORDER BY total_views DESC) AS rank
  FROM view_creator_content_summary
 ORDER BY total_views DESC`,
  },
  {
    key: 'status-breakdown',
    title: 'Invitation funnel per brand',
    question: 'For each brand, how many creators are invited vs. accepted vs. active vs. declined?',
    concepts: ['Aggregate FILTER', 'GROUP BY', 'LEFT JOIN'],
    sql: `
SELECT b.name AS brand,
       COUNT(cc.creator_id)                                  AS total,
       COUNT(*) FILTER (WHERE cc.status = 'Invited')         AS invited,
       COUNT(*) FILTER (WHERE cc.status = 'Accepted')        AS accepted,
       COUNT(*) FILTER (WHERE cc.status = 'Active')          AS active,
       COUNT(*) FILTER (WHERE cc.status = 'Completed')       AS completed,
       COUNT(*) FILTER (WHERE cc.status = 'Declined')        AS declined
  FROM brands b
  LEFT JOIN campaigns cmp       ON cmp.brand_id   = b.brand_id
  LEFT JOIN campaign_creators cc ON cc.campaign_id = cmp.campaign_id
 GROUP BY b.name
 ORDER BY total DESC`,
  },
]

export const SHOWCASE_BY_KEY = Object.fromEntries(SHOWCASE.map(q => [q.key, q]))

export const TABLE_GROUPS: { area: string; color: string; tables: string[] }[] = [
  { area: 'Users & Roles', color: '#C9B6FF', tables: ['roles', 'brands', 'users', 'creators', 'managers', 'a_r_professionals'] },
  { area: 'Social & Growth', color: '#9ED8FF', tables: ['social_accounts', 'account_growth_history'] },
  { area: 'Content & Metrics', color: '#E9FF52', tables: ['content', 'engagement_metrics', 'keywords', 'content_keywords'] },
  { area: 'Collaboration', color: '#FFB0C2', tables: ['manager_creators', 'campaigns', 'campaign_creators', 'ai_insights'] },
]

export const ALL_TABLES = TABLE_GROUPS.flatMap(g => g.tables)
export const ALL_VIEWS = [
  'view_latest_metrics', 'view_top_content_by_engagement', 'view_creator_content_summary',
  'view_platform_comparison', 'view_campaign_overview', 'view_creator_discovery', 'view_account_growth',
]
export const BRIDGE_TABLES = ['manager_creators', 'campaign_creators', 'content_keywords']
export const WEAK_TABLES = ['account_growth_history']
