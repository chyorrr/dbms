-- ============================================================================
-- Social Media Intelligence & Growth Analytics Platform
-- Demonstration & Analytical SQL Queries (DBMS Mini Project)
-- Demonstrating: Joins, Group By, Aggregations, Having, Subqueries, & Window Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Query 1: Creator Content Summary (Join across 4 tables with aggregations)
-- Use Case: Creator & Manager Dashboard overview
-- ----------------------------------------------------------------------------
SELECT 
    c.creator_id,
    u.name AS creator_name,
    c.category,
    COUNT(DISTINCT sa.account_id) AS linked_accounts,
    COUNT(DISTINCT ct.content_id) AS total_posts,
    COALESCE(SUM(em.views), 0) AS total_views,
    COALESCE(SUM(em.likes), 0) AS total_likes,
    COALESCE(ROUND(AVG(em.likes), 1), 0) AS avg_likes_per_post,
    COALESCE(ROUND(AVG(em.comments), 1), 0) AS avg_comments_per_post
FROM creators c
JOIN users u ON c.user_id = u.user_id
LEFT JOIN social_accounts sa ON c.creator_id = sa.creator_id
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY c.creator_id, u.name, c.category
ORDER BY total_views DESC;

-- ----------------------------------------------------------------------------
-- Query 2: Top Content by Engagement Score (Window function / Ranking)
-- Formula: Likes + (Comments * 2) + (Shares * 3) + (Saves * 2)
-- ----------------------------------------------------------------------------
SELECT 
    ct.content_id,
    u.name AS creator_name,
    sa.platform,
    ct.content_type,
    LEFT(ct.caption, 50) || '...' AS caption_preview,
    em.views,
    em.likes,
    em.comments,
    em.shares,
    em.saves,
    (em.likes + (em.comments * 2) + (em.shares * 3) + (em.saves * 2)) AS engagement_score,
    DENSE_RANK() OVER (
        ORDER BY (em.likes + (em.comments * 2) + (em.shares * 3) + (em.saves * 2)) DESC
    ) AS rank_position
FROM content ct
JOIN social_accounts sa ON ct.account_id = sa.account_id
JOIN creators c ON sa.creator_id = c.creator_id
JOIN users u ON c.user_id = u.user_id
JOIN engagement_metrics em ON ct.content_id = em.content_id
ORDER BY engagement_score DESC
LIMIT 5;

-- ----------------------------------------------------------------------------
-- Query 3: Platform Comparison (Aggregation by social platform)
-- ----------------------------------------------------------------------------
SELECT 
    sa.platform,
    COUNT(DISTINCT sa.account_id) AS total_accounts,
    SUM(sa.followers) AS total_reach,
    COUNT(DISTINCT ct.content_id) AS total_posts,
    COALESCE(SUM(em.views), 0) AS total_views,
    COALESCE(ROUND(AVG(em.likes), 1), 0) AS avg_likes,
    COALESCE(ROUND(AVG(em.shares), 1), 0) AS avg_shares
FROM social_accounts sa
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY sa.platform
ORDER BY total_reach DESC;

-- ----------------------------------------------------------------------------
-- Query 4: Follower Growth Over Time (Window function LAG to calculate delta)
-- ----------------------------------------------------------------------------
SELECT 
    sa.username,
    sa.platform,
    agh.recorded_at::DATE AS date_recorded,
    agh.follower_count,
    COALESCE(
        agh.follower_count - LAG(agh.follower_count, 1) OVER (
            PARTITION BY agh.account_id ORDER BY agh.recorded_at
        ), 0
    ) AS follower_growth,
    ROUND(
        COALESCE(
            (agh.follower_count - LAG(agh.follower_count, 1) OVER (
                PARTITION BY agh.account_id ORDER BY agh.recorded_at
            ))::NUMERIC / NULLIF(LAG(agh.follower_count, 1) OVER (
                PARTITION BY agh.account_id ORDER BY agh.recorded_at
            ), 0) * 100, 0
        ), 2
    ) AS percentage_growth
FROM account_growth_history agh
JOIN social_accounts sa ON agh.account_id = sa.account_id
ORDER BY sa.username, agh.recorded_at;

-- ----------------------------------------------------------------------------
-- Query 5: Creator Discovery & Shortlisting for A&R / Talent Scouts
-- Filter: Creators with > 50,000 followers and average likes > 3,000
-- ----------------------------------------------------------------------------
SELECT 
    c.creator_id,
    u.name AS creator_name,
    c.category,
    SUM(sa.followers) AS combined_followers,
    COUNT(DISTINCT sa.platform) AS platforms_count,
    ROUND(AVG(em.likes), 0) AS avg_likes,
    ROUND(AVG(em.views), 0) AS avg_views
FROM creators c
JOIN users u ON c.user_id = u.user_id
JOIN social_accounts sa ON c.creator_id = sa.creator_id
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY c.creator_id, u.name, c.category
HAVING SUM(sa.followers) >= 50000
ORDER BY combined_followers DESC;

-- ----------------------------------------------------------------------------
-- Query 6: Brand Campaign Creator Roster & Status
-- ----------------------------------------------------------------------------
SELECT 
    b.name AS brand,
    cmp.name AS campaign,
    cmp.start_date,
    cmp.end_date,
    u.name AS creator_name,
    c.category,
    cc.status AS participation_status
FROM campaigns cmp
JOIN brands b ON cmp.brand_id = b.brand_id
JOIN campaign_creators cc ON cmp.campaign_id = cc.campaign_id
JOIN creators c ON cc.creator_id = c.creator_id
JOIN users u ON c.user_id = u.user_id
ORDER BY b.name, cmp.start_date DESC;

-- ----------------------------------------------------------------------------
-- Query 7: Manager-Creator Access Control Check (RBAC Enforcing Business Rule 9)
-- Returns only creators assigned to a specific manager (e.g. manager_id = 1)
-- ----------------------------------------------------------------------------
SELECT 
    m.manager_id,
    mgr_user.name AS manager_name,
    c.creator_id,
    cr_user.name AS creator_name,
    c.category,
    mc.assigned_at
FROM manager_creators mc
JOIN managers m ON mc.manager_id = m.manager_id
JOIN users mgr_user ON m.user_id = mgr_user.user_id
JOIN creators c ON mc.creator_id = c.creator_id
JOIN users cr_user ON c.user_id = cr_user.user_id
WHERE m.manager_id = 1;

-- ----------------------------------------------------------------------------
-- Query 8: Latest AI Insights for a Creator (FR15)
-- ----------------------------------------------------------------------------
SELECT 
    u.name AS creator_name,
    ai.insight_type,
    ai.insight_text,
    ai.generated_at
FROM ai_insights ai
JOIN creators c ON ai.creator_id = c.creator_id
JOIN users u ON c.user_id = u.user_id
WHERE c.creator_id = 1
ORDER BY ai.generated_at DESC;

