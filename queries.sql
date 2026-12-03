-- ============================================================================
-- Post. — Demonstration Queries (DBMS Mini Project)
-- Run after schema.sql + seed.sql. Every query here also runs live in the app
-- ("Under the Hood" page and the SQL drawer on every screen).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Q1  INNER JOIN across 4 tables
-- "Which creator owns which account, and who is their manager?"
-- ----------------------------------------------------------------------------
SELECT u.name AS creator, sa.platform, sa.username, sa.followers, mu.name AS manager
  FROM creators c
  JOIN users u            ON u.user_id = c.user_id
  JOIN social_accounts sa ON sa.creator_id = c.creator_id
  JOIN manager_creators mc ON mc.creator_id = c.creator_id
  JOIN managers m         ON m.manager_id = mc.manager_id
  JOIN users mu           ON mu.user_id = m.user_id
 ORDER BY creator, sa.followers DESC;

-- ----------------------------------------------------------------------------
-- Q2  LEFT JOIN + NOT EXISTS — unsigned talent
-- "Which creators don't have a manager yet?" (A&R scouting list)
-- ----------------------------------------------------------------------------
SELECT c.creator_id, u.name, c.category
  FROM creators c
  JOIN users u ON u.user_id = c.user_id
 WHERE NOT EXISTS (SELECT 1 FROM manager_creators mc WHERE mc.creator_id = c.creator_id);

-- ----------------------------------------------------------------------------
-- Q3  GROUP BY + HAVING
-- "Which creators are part of more than one campaign?"
-- ----------------------------------------------------------------------------
SELECT u.name, COUNT(*) AS campaigns, STRING_AGG(cmp.name, ', ') AS campaign_names
  FROM campaign_creators cc
  JOIN creators c   ON c.creator_id = cc.creator_id
  JOIN users u      ON u.user_id = c.user_id
  JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id
 GROUP BY u.name
HAVING COUNT(*) > 1
 ORDER BY campaigns DESC;

-- ----------------------------------------------------------------------------
-- Q4  DISTINCT ON — latest snapshot per post (what view_latest_metrics does)
-- engagement_metrics stores many snapshots per post; we only want the newest.
-- ----------------------------------------------------------------------------
SELECT DISTINCT ON (em.content_id)
       em.content_id, em.views, em.likes, em.recorded_at
  FROM engagement_metrics em
 ORDER BY em.content_id, em.recorded_at DESC;

-- ----------------------------------------------------------------------------
-- Q5  Window function: DENSE_RANK() OVER (PARTITION BY …)
-- "What is each creator's best post?"
-- ----------------------------------------------------------------------------
SELECT creator_name, platform, caption, views, engagement_score
  FROM (SELECT t.*,
               DENSE_RANK() OVER (PARTITION BY creator_id ORDER BY engagement_score DESC) AS rnk
          FROM view_top_content_by_engagement t) ranked
 WHERE rnk = 1
 ORDER BY engagement_score DESC;

-- ----------------------------------------------------------------------------
-- Q6  Window function: LAG() — month-over-month follower growth
-- (weak entity account_growth_history; same logic as view_account_growth)
-- ----------------------------------------------------------------------------
SELECT sa.username,
       TO_CHAR(h.recorded_at, 'Mon YYYY') AS month,
       h.follower_count,
       h.follower_count - LAG(h.follower_count) OVER w AS gained,
       ROUND(100.0 * (h.follower_count - LAG(h.follower_count) OVER w)
             / NULLIF(LAG(h.follower_count) OVER w, 0), 1) AS growth_pct
  FROM account_growth_history h
  JOIN social_accounts sa ON sa.account_id = h.account_id
 WHERE sa.username = 'kabir.sings'
WINDOW w AS (PARTITION BY h.account_id ORDER BY h.recorded_at);

-- ----------------------------------------------------------------------------
-- Q7  CTE + stored function — breakout detection
-- "Unsigned creators who grew more than 50% in 90 days"
-- ----------------------------------------------------------------------------
WITH growth AS (
    SELECT c.creator_id, u.name, fn_creator_growth_pct(c.creator_id, 90) AS growth_90d
      FROM creators c JOIN users u ON u.user_id = c.user_id
)
SELECT g.*
  FROM growth g
 WHERE g.growth_90d > 50
   AND NOT EXISTS (SELECT 1 FROM manager_creators mc WHERE mc.creator_id = g.creator_id)
 ORDER BY g.growth_90d DESC;

-- ----------------------------------------------------------------------------
-- Q8  M:N join (tagged_with) — hashtag performance
-- ----------------------------------------------------------------------------
SELECT k.keyword, k.category,
       COUNT(*)                          AS posts,
       ROUND(AVG(lm.engagement_rate), 2) AS avg_engagement_rate,
       SUM(lm.views)                     AS total_views
  FROM keywords k
  JOIN content_keywords ck  ON ck.keyword_id = k.keyword_id
  JOIN view_latest_metrics lm ON lm.content_id = ck.content_id
 GROUP BY k.keyword_id, k.keyword, k.category
HAVING COUNT(*) >= 2
 ORDER BY avg_engagement_rate DESC;

-- ----------------------------------------------------------------------------
-- Q9  Set operation: INTERSECT
-- "Creators active on BOTH Instagram and YouTube"
-- ----------------------------------------------------------------------------
SELECT creator_id FROM social_accounts WHERE platform = 'Instagram'
INTERSECT
SELECT creator_id FROM social_accounts WHERE platform = 'YouTube';

-- ----------------------------------------------------------------------------
-- Q10 Window aggregate: share of total — SUM() OVER ()
-- ----------------------------------------------------------------------------
SELECT creator_name, total_views,
       ROUND(100.0 * total_views / SUM(total_views) OVER (), 1) AS pct_of_platform_views
  FROM view_creator_content_summary
 ORDER BY total_views DESC;

-- ----------------------------------------------------------------------------
-- Q11 Aggregate FILTER — campaign roster breakdown in one pass
-- ----------------------------------------------------------------------------
SELECT cmp.name,
       COUNT(*)                                     AS roster,
       COUNT(*) FILTER (WHERE cc.status = 'Active')  AS active,
       COUNT(*) FILTER (WHERE cc.status = 'Invited') AS invited,
       COUNT(*) FILTER (WHERE cc.status = 'Declined') AS declined
  FROM campaigns cmp
  JOIN campaign_creators cc ON cc.campaign_id = cmp.campaign_id
 GROUP BY cmp.campaign_id, cmp.name;

-- ----------------------------------------------------------------------------
-- Q12 Views in action
-- ----------------------------------------------------------------------------
SELECT * FROM view_campaign_overview ORDER BY start_date;
SELECT * FROM view_platform_comparison;
SELECT creator_name, total_network_followers, growth_30d_pct, growth_90d_pct, is_managed
  FROM view_creator_discovery ORDER BY growth_90d_pct DESC;

-- ----------------------------------------------------------------------------
-- Q13 Triggers in action (wrapped in a transaction and rolled back)
-- ----------------------------------------------------------------------------
BEGIN;
  -- T1: changing followers auto-inserts a row into the weak entity
  UPDATE social_accounts SET followers = followers + 1000 WHERE account_id = 1;
  SELECT * FROM account_growth_history WHERE account_id = 1 ORDER BY recorded_at DESC LIMIT 1;
ROLLBACK;

BEGIN;
  -- T2: joining a campaign that already ended is rejected
  -- ERROR: Campaign "Razer Viper V3 Pro Esports Launch" already ended on …
  INSERT INTO campaign_creators (campaign_id, creator_id) VALUES (3, 6);
ROLLBACK;

-- ----------------------------------------------------------------------------
-- Q14 Constraint checks (each statement fails on purpose)
-- ----------------------------------------------------------------------------
-- CHECK:   INSERT INTO social_accounts (creator_id, platform, username) VALUES (1, 'MySpace', 'x');
-- UNIQUE:  INSERT INTO social_accounts (creator_id, platform, username) VALUES (2, 'YouTube', 'harsh_ai_dev');
-- FK:      INSERT INTO content (account_id, content_type, posted_at) VALUES (999, 'Reel', NOW());
-- CHECK:   INSERT INTO campaigns (brand_id, name, start_date, end_date) VALUES (1, 'x', '2027-01-10', '2027-01-01');
