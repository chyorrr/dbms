-- ════════════════════════════════════════════════════════════════════════════
-- 002 · YouTube audits
-- Idempotent: safe to run on a database that already has 001_intelligence.sql.
--
-- tracked_profiles / tracked_posts already accept platform 'YouTube' and post types
-- 'Video' / 'Short' (see 001). This migration makes the summary view platform-aware:
--   • YouTube shows views on every video, so ER = (likes + comments) ÷ views
--   • Instagram hides most views,             so ER = (likes + comments) ÷ followers
--   • new columns median_views and view_rate (median long-form views ÷ followers, %) — the
--     YouTube reach signal: a big channel whose videos get few views has dead subscribers
-- Dropped and recreated (no other object depends on it), so re-running 001 then 002 is safe.
-- ════════════════════════════════════════════════════════════════════════════

DROP VIEW IF EXISTS view_tracked_profile_summary;
CREATE VIEW view_tracked_profile_summary WITH (security_invoker = true) AS
WITH p AS (
    SELECT tp.*, pr.followers AS profile_followers,
           CASE WHEN tp.likes IS NULL THEN NULL
                WHEN pr.platform = 'YouTube' AND tp.views > 0
                     THEN 100.0 * (tp.likes + tp.comments) / tp.views
                WHEN pr.platform <> 'YouTube' AND pr.followers > 0
                     THEN 100.0 * (tp.likes + tp.comments) / pr.followers
           END AS er
      FROM tracked_posts tp
      JOIN tracked_profiles pr ON pr.profile_id = tp.profile_id
     WHERE tp.posted_at >= NOW() - INTERVAL '120 days'
)
SELECT pr.profile_id, pr.platform, pr.username, pr.full_name, pr.category, pr.is_verified,
       pr.followers, pr.following, pr.posts_count, pr.last_scraped_at,
       COUNT(p.post_id)::int                                                     AS recent_posts,
       ROUND(percentile_cont(0.5) WITHIN GROUP (ORDER BY p.er)::numeric, 2)      AS median_er,
       ROUND(AVG(p.er)::numeric, 2)                                              AS avg_er,
       ROUND(AVG(p.likes))::int                                                  AS avg_likes,
       ROUND(AVG(p.comments))::int                                               AS avg_comments,
       ROUND(COUNT(p.post_id) / GREATEST(1, EXTRACT(EPOCH FROM NOW() - MIN(p.posted_at)) / 604800.0)::numeric, 1) AS posts_per_week,
       ROUND(100.0 * COUNT(*) FILTER (WHERE p.is_sponsored) / NULLIF(COUNT(p.post_id), 0), 0)::int AS sponsored_pct,
       MAX(p.posted_at)                                                          AS last_post_at,
       -- long-form only: Shorts views are counted differently and would blur reach
       ROUND((percentile_cont(0.5) WITHIN GROUP (ORDER BY p.views)
              FILTER (WHERE p.post_type <> 'Short'))::numeric)::bigint           AS median_views,
       ROUND((100.0 * percentile_cont(0.5) WITHIN GROUP (ORDER BY p.views)
              FILTER (WHERE p.post_type <> 'Short')
              / NULLIF(pr.followers, 0))::numeric, 1)                            AS view_rate
  FROM tracked_profiles pr
  LEFT JOIN p ON p.profile_id = pr.profile_id
 GROUP BY pr.profile_id;

CREATE INDEX IF NOT EXISTS idx_tracked_profiles_platform ON tracked_profiles(platform, last_scraped_at DESC);
