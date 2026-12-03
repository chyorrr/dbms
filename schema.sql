-- ============================================================================
-- socAil — Social Media Intelligence & Growth Analytics Platform
-- DBMS Mini Project · Relational Schema (PostgreSQL 15+ / Supabase)
-- Team: Johniton Mascarenhas (24B-CO-027), Naik Harsh (24B-CO-038), Shreya Upadhayay (24B-CO-060)
--
-- 16 tables  = 13 ER entities + 3 M:N bridge tables (handles, participates_in, tagged_with)
-- Normal form: every table is in BCNF (each determinant is a candidate key)
--
-- Beyond plain tables this script demonstrates:
--   • CHECK / UNIQUE / FK constraints with ON DELETE rules
--   • 2 stored functions   (fn_engagement_score, fn_creator_growth_pct)
--   • 2 triggers           (auto follower-history logging, campaign join guard)
--   • 7 views              (incl. DISTINCT ON, window functions, CTEs)
--   • Row Level Security   (blocks the public Supabase REST API from raw tables)
-- ============================================================================

DROP VIEW IF EXISTS view_campaign_performance CASCADE;
DROP VIEW IF EXISTS view_tracked_profile_summary CASCADE;
DROP VIEW IF EXISTS view_account_growth CASCADE;
DROP VIEW IF EXISTS view_creator_discovery CASCADE;
DROP VIEW IF EXISTS view_campaign_overview CASCADE;
DROP VIEW IF EXISTS view_platform_comparison CASCADE;
DROP VIEW IF EXISTS view_top_content_by_engagement CASCADE;
DROP VIEW IF EXISTS view_creator_content_summary CASCADE;
DROP VIEW IF EXISTS view_latest_metrics CASCADE;

DROP TABLE IF EXISTS chat_messages CASCADE;
DROP TABLE IF EXISTS chat_threads CASCADE;
DROP TABLE IF EXISTS campaign_content CASCADE;
DROP TABLE IF EXISTS watchlist CASCADE;
DROP TABLE IF EXISTS tracked_posts CASCADE;
DROP TABLE IF EXISTS tracked_profile_history CASCADE;
DROP TABLE IF EXISTS tracked_profiles CASCADE;
DROP TABLE IF EXISTS app_meta CASCADE;
DROP TABLE IF EXISTS ai_insights CASCADE;
DROP TABLE IF EXISTS campaign_creators CASCADE;
DROP TABLE IF EXISTS campaigns CASCADE;
DROP TABLE IF EXISTS manager_creators CASCADE;
DROP TABLE IF EXISTS content_keywords CASCADE;
DROP TABLE IF EXISTS keywords CASCADE;
DROP TABLE IF EXISTS engagement_metrics CASCADE;
DROP TABLE IF EXISTS content CASCADE;
DROP TABLE IF EXISTS account_growth_history CASCADE;
DROP TABLE IF EXISTS social_accounts CASCADE;
DROP TABLE IF EXISTS a_r_professionals CASCADE;
DROP TABLE IF EXISTS managers CASCADE;
DROP TABLE IF EXISTS creators CASCADE;
DROP TABLE IF EXISTS users CASCADE;
DROP TABLE IF EXISTS brands CASCADE;
DROP TABLE IF EXISTS roles CASCADE;

DROP FUNCTION IF EXISTS fn_engagement_score(INT, INT, INT, INT) CASCADE;
DROP FUNCTION IF EXISTS fn_creator_growth_pct(INT, INT) CASCADE;
DROP FUNCTION IF EXISTS fn_log_follower_snapshot() CASCADE;
DROP FUNCTION IF EXISTS fn_guard_campaign_join() CASCADE;
DROP FUNCTION IF EXISTS fn_refresh_demo_data() CASCADE;
DROP FUNCTION IF EXISTS fn_log_tracked_snapshot() CASCADE;
DROP FUNCTION IF EXISTS fn_guard_campaign_deliverable() CASCADE;

-- ============================================================================
-- 1. USERS & ROLES
-- ============================================================================

-- ROLE — type of login (assigned: ROLE 1 : N USER)
CREATE TABLE roles (
    role_id   SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE
);

-- BRAND — company that runs campaigns
CREATE TABLE brands (
    brand_id   SERIAL PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    industry   VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- USER — anyone who logs in. Every user has exactly one role (total participation).
-- works_for: BRAND 1 : N USER (partial — only brand staff / label A&Rs have a brand)
CREATE TABLE users (
    user_id       SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id       INT NOT NULL REFERENCES roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    brand_id      INT NULL REFERENCES brands(brand_id) ON UPDATE CASCADE ON DELETE SET NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_email_format CHECK (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$')
);

-- CREATOR / MANAGER / A_R_PROFESSIONAL — 1:1 specialisations of USER
CREATE TABLE creators (
    creator_id SERIAL PRIMARY KEY,
    user_id    INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    category   VARCHAR(100),
    bio        TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE managers (
    manager_id SERIAL PRIMARY KEY,
    user_id    INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE a_r_professionals (
    anr_id         SERIAL PRIMARY KEY,
    user_id        INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    specialization VARCHAR(100),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 2. SOCIAL ACCOUNTS & GROWTH (weak entity)
-- ============================================================================

-- SOCIAL_ACCOUNT — owns: CREATOR 1 : N SOCIAL_ACCOUNT
CREATE TABLE social_accounts (
    account_id SERIAL PRIMARY KEY,
    creator_id INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    platform   VARCHAR(50) NOT NULL,
    username   VARCHAR(100) NOT NULL,
    followers  INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_platform CHECK (platform IN ('Instagram', 'YouTube', 'TikTok')),
    CONSTRAINT chk_followers_non_negative CHECK (followers >= 0),
    CONSTRAINT uq_platform_username UNIQUE (platform, username)
);

-- ACCOUNT_GROWTH_HISTORY — WEAK entity. Partial key = recorded_at.
-- PK (account_id, recorded_at) borrows the owner's key (identifying relationship has_history).
CREATE TABLE account_growth_history (
    account_id     INT NOT NULL REFERENCES social_accounts(account_id) ON UPDATE CASCADE ON DELETE CASCADE,
    recorded_at    TIMESTAMPTZ NOT NULL,
    follower_count INT NOT NULL,
    PRIMARY KEY (account_id, recorded_at),
    CONSTRAINT chk_growth_followers_non_negative CHECK (follower_count >= 0)
);

-- ============================================================================
-- 3. CONTENT, METRICS & KEYWORDS
-- ============================================================================

-- CONTENT — posts: SOCIAL_ACCOUNT 1 : N CONTENT
CREATE TABLE content (
    content_id     SERIAL PRIMARY KEY,
    account_id     INT NOT NULL REFERENCES social_accounts(account_id) ON UPDATE CASCADE ON DELETE CASCADE,
    content_type   VARCHAR(50) NOT NULL,
    caption        TEXT,
    posted_at      TIMESTAMPTZ NOT NULL,
    source_post_id VARCHAR(100),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_content_type CHECK (content_type IN ('Video', 'Short', 'Reel', 'Post', 'Carousel')),
    CONSTRAINT uq_account_source_post UNIQUE (account_id, source_post_id)
);

-- ENGAGEMENT_METRICS — measured_by: CONTENT 1 : N snapshots over time
CREATE TABLE engagement_metrics (
    metric_id   SERIAL PRIMARY KEY,
    content_id  INT NOT NULL REFERENCES content(content_id) ON UPDATE CASCADE ON DELETE CASCADE,
    likes       INT NOT NULL DEFAULT 0,
    comments    INT NOT NULL DEFAULT 0,
    shares      INT NOT NULL DEFAULT 0,
    views       INT NOT NULL DEFAULT 0,
    saves       INT NOT NULL DEFAULT 0,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_metrics_non_negative CHECK (likes >= 0 AND comments >= 0 AND shares >= 0 AND views >= 0 AND saves >= 0),
    CONSTRAINT uq_metric_snapshot UNIQUE (content_id, recorded_at)
);

-- KEYWORD — reusable hashtags
CREATE TABLE keywords (
    keyword_id SERIAL PRIMARY KEY,
    keyword    VARCHAR(100) NOT NULL UNIQUE,
    category   VARCHAR(100)
);

-- tagged_with: CONTENT M : N KEYWORD
CREATE TABLE content_keywords (
    content_id INT NOT NULL REFERENCES content(content_id) ON UPDATE CASCADE ON DELETE CASCADE,
    keyword_id INT NOT NULL REFERENCES keywords(keyword_id) ON UPDATE CASCADE ON DELETE CASCADE,
    PRIMARY KEY (content_id, keyword_id)
);

-- ============================================================================
-- 4. MANAGEMENT, CAMPAIGNS & AI INSIGHTS
-- ============================================================================

-- handles: MANAGER M : N CREATOR
CREATE TABLE manager_creators (
    manager_id  INT NOT NULL REFERENCES managers(manager_id) ON UPDATE CASCADE ON DELETE CASCADE,
    creator_id  INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (manager_id, creator_id)
);

-- CAMPAIGN — runs: BRAND 1 : N CAMPAIGN (total participation of campaign)
CREATE TABLE campaigns (
    campaign_id SERIAL PRIMARY KEY,
    brand_id    INT NOT NULL REFERENCES brands(brand_id) ON UPDATE CASCADE ON DELETE CASCADE,
    name        VARCHAR(150) NOT NULL,
    start_date  DATE NOT NULL,
    end_date    DATE NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_campaign_dates CHECK (end_date >= start_date)
);

-- participates_in: CAMPAIGN M : N CREATOR, with relationship attribute `status`
CREATE TABLE campaign_creators (
    campaign_id INT NOT NULL REFERENCES campaigns(campaign_id) ON UPDATE CASCADE ON DELETE CASCADE,
    creator_id  INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    status      VARCHAR(50) NOT NULL DEFAULT 'Invited',
    joined_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (campaign_id, creator_id),
    CONSTRAINT chk_participation_status CHECK (status IN ('Invited', 'Accepted', 'Active', 'Completed', 'Declined'))
);

-- AI_INSIGHT — receives: CREATOR 1 : N AI_INSIGHT
CREATE TABLE ai_insights (
    insight_id   SERIAL PRIMARY KEY,
    creator_id   INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    insight_type VARCHAR(100) NOT NULL,
    insight_text TEXT NOT NULL,
    generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 5. INDEXES (foreign keys + time-series lookups)
-- ============================================================================
CREATE INDEX idx_users_role_id                ON users(role_id);
CREATE INDEX idx_users_brand_id               ON users(brand_id);
CREATE INDEX idx_social_accounts_creator_id   ON social_accounts(creator_id);
CREATE INDEX idx_social_accounts_platform     ON social_accounts(platform);
CREATE INDEX idx_content_account_id           ON content(account_id);
CREATE INDEX idx_content_posted_at            ON content(posted_at DESC);
CREATE INDEX idx_metrics_content_recorded     ON engagement_metrics(content_id, recorded_at DESC);
CREATE INDEX idx_content_keywords_keyword     ON content_keywords(keyword_id);
CREATE INDEX idx_manager_creators_creator     ON manager_creators(creator_id);
CREATE INDEX idx_campaigns_brand_id           ON campaigns(brand_id);
CREATE INDEX idx_campaigns_dates              ON campaigns(start_date, end_date);
CREATE INDEX idx_campaign_creators_creator    ON campaign_creators(creator_id);
CREATE INDEX idx_ai_insights_creator_time     ON ai_insights(creator_id, generated_at DESC);

-- ============================================================================
-- 6. STORED FUNCTIONS
-- ============================================================================

-- Weighted engagement score: a share is worth 3 likes, a comment or a save 2.
CREATE FUNCTION fn_engagement_score(p_likes INT, p_comments INT, p_shares INT, p_saves INT)
RETURNS BIGINT LANGUAGE sql IMMUTABLE AS $$
    SELECT COALESCE(p_likes, 0)::BIGINT
         + 2 * COALESCE(p_comments, 0)
         + 3 * COALESCE(p_shares, 0)
         + 2 * COALESCE(p_saves, 0);
$$;

-- % follower growth of a creator over the last p_days, summed across all their accounts.
-- Uses the weak entity: latest snapshot on/before the cut-off (or the earliest one we have).
CREATE FUNCTION fn_creator_growth_pct(p_creator_id INT, p_days INT DEFAULT 30)
RETURNS NUMERIC LANGUAGE sql STABLE AS $$
    WITH per_account AS (
        SELECT sa.followers AS now_followers,
               COALESCE(
                   (SELECT h.follower_count FROM account_growth_history h
                     WHERE h.account_id = sa.account_id
                       AND h.recorded_at <= NOW() - make_interval(days => p_days)
                     ORDER BY h.recorded_at DESC LIMIT 1),
                   (SELECT h.follower_count FROM account_growth_history h
                     WHERE h.account_id = sa.account_id
                     ORDER BY h.recorded_at ASC LIMIT 1),
                   sa.followers
               ) AS then_followers
          FROM social_accounts sa
         WHERE sa.creator_id = p_creator_id
    )
    SELECT CASE WHEN COALESCE(SUM(then_followers), 0) = 0 THEN 0
                ELSE ROUND(100.0 * (SUM(now_followers) - SUM(then_followers)) / SUM(then_followers), 1)
           END
      FROM per_account;
$$;

-- ============================================================================
-- 7. TRIGGERS
-- ============================================================================

-- T1: whenever an account's follower count is inserted/changed, log a snapshot
--     into the weak entity automatically (the app never writes history by hand).
CREATE FUNCTION fn_log_follower_snapshot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.followers IS NOT DISTINCT FROM OLD.followers THEN
        RETURN NEW;
    END IF;
    INSERT INTO account_growth_history (account_id, recorded_at, follower_count)
    VALUES (NEW.account_id, date_trunc('minute', NOW()), NEW.followers)
    ON CONFLICT (account_id, recorded_at) DO UPDATE SET follower_count = EXCLUDED.follower_count;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_follower_snapshot
AFTER INSERT OR UPDATE OF followers ON social_accounts
FOR EACH ROW EXECUTE FUNCTION fn_log_follower_snapshot();

-- T2: business rule — nobody can be added to a campaign that has already ended.
CREATE FUNCTION fn_guard_campaign_join()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_end  DATE;
    v_name TEXT;
BEGIN
    SELECT end_date, name INTO v_end, v_name FROM campaigns WHERE campaign_id = NEW.campaign_id;
    IF v_end < CURRENT_DATE THEN
        RAISE EXCEPTION 'Campaign "%" already ended on %', v_name, v_end
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_campaign_join
BEFORE INSERT ON campaign_creators
FOR EACH ROW EXECUTE FUNCTION fn_guard_campaign_join();

-- ============================================================================
-- 8. VIEWS  (security_invoker = the caller's permissions apply, not the owner's)
-- ============================================================================

-- V1: newest metric snapshot per post (DISTINCT ON) + score + engagement rate.
--     Every other analytic view builds on this so snapshots are never double counted.
CREATE VIEW view_latest_metrics WITH (security_invoker = true) AS
SELECT DISTINCT ON (em.content_id)
       em.content_id,
       em.metric_id,
       em.views, em.likes, em.comments, em.shares, em.saves,
       em.recorded_at,
       fn_engagement_score(em.likes, em.comments, em.shares, em.saves) AS engagement_score,
       ROUND(100.0 * (em.likes + em.comments + em.shares + em.saves) / NULLIF(em.views, 0), 2) AS engagement_rate
  FROM engagement_metrics em
 ORDER BY em.content_id, em.recorded_at DESC;

-- V2: every post with its latest metrics, ranked globally and within its creator.
CREATE VIEW view_top_content_by_engagement WITH (security_invoker = true) AS
SELECT ct.content_id,
       c.creator_id,
       u.name AS creator_name,
       sa.account_id,
       sa.platform,
       sa.username,
       ct.content_type,
       ct.caption,
       ct.posted_at,
       COALESCE(lm.views, 0)            AS views,
       COALESCE(lm.likes, 0)            AS likes,
       COALESCE(lm.comments, 0)         AS comments,
       COALESCE(lm.shares, 0)           AS shares,
       COALESCE(lm.saves, 0)            AS saves,
       COALESCE(lm.engagement_score, 0) AS engagement_score,
       COALESCE(lm.engagement_rate, 0)  AS engagement_rate,
       DENSE_RANK() OVER (ORDER BY COALESCE(lm.engagement_score, 0) DESC)                          AS global_rank,
       DENSE_RANK() OVER (PARTITION BY c.creator_id ORDER BY COALESCE(lm.engagement_score, 0) DESC) AS creator_rank
  FROM content ct
  JOIN social_accounts sa ON sa.account_id = ct.account_id
  JOIN creators c         ON c.creator_id = sa.creator_id
  JOIN users u            ON u.user_id = c.user_id
  LEFT JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
 WHERE ct.posted_at <= NOW();   -- scheduled (future) posts are not ranked yet

-- V3: one row per creator. Followers and post metrics are aggregated in separate
--     CTEs first — joining them directly would multiply followers by #posts (fan-out).
CREATE VIEW view_creator_content_summary WITH (security_invoker = true) AS
WITH acc AS (
    SELECT creator_id,
           COUNT(*)                                       AS total_social_accounts,
           SUM(followers)                                 AS total_followers,
           STRING_AGG(platform, ', ' ORDER BY followers DESC) AS platforms_list
      FROM social_accounts
     GROUP BY creator_id
), posts AS (
    SELECT sa.creator_id,
           COUNT(ct.content_id)                 AS total_posts,
           COALESCE(SUM(lm.views), 0)           AS total_views,
           COALESCE(SUM(lm.likes), 0)           AS total_likes,
           COALESCE(SUM(lm.comments), 0)        AS total_comments,
           COALESCE(SUM(lm.shares), 0)          AS total_shares,
           COALESCE(SUM(lm.saves), 0)           AS total_saves,
           COALESCE(ROUND(AVG(lm.views)), 0)    AS avg_views_per_post,
           COALESCE(ROUND(AVG(lm.likes)), 0)    AS avg_likes_per_post,
           COALESCE(ROUND(AVG(lm.comments)), 0) AS avg_comments_per_post,
           COALESCE(ROUND(AVG(lm.engagement_rate), 2), 0) AS avg_engagement_rate
      FROM content ct
      JOIN social_accounts sa ON sa.account_id = ct.account_id
      LEFT JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
     WHERE ct.posted_at <= NOW()
     GROUP BY sa.creator_id
)
SELECT c.creator_id,
       u.name  AS creator_name,
       u.email,
       c.category,
       c.bio,
       COALESCE(acc.total_social_accounts, 0) AS total_social_accounts,
       COALESCE(acc.total_followers, 0)       AS total_followers,
       acc.platforms_list,
       COALESCE(posts.total_posts, 0)         AS total_posts,
       COALESCE(posts.total_views, 0)         AS total_views,
       COALESCE(posts.total_likes, 0)         AS total_likes,
       COALESCE(posts.total_comments, 0)      AS total_comments,
       COALESCE(posts.total_shares, 0)        AS total_shares,
       COALESCE(posts.total_saves, 0)         AS total_saves,
       COALESCE(posts.avg_views_per_post, 0)  AS avg_views_per_post,
       COALESCE(posts.avg_likes_per_post, 0)  AS avg_likes_per_post,
       COALESCE(posts.avg_comments_per_post, 0) AS avg_comments_per_post,
       COALESCE(posts.avg_engagement_rate, 0) AS avg_engagement_rate
  FROM creators c
  JOIN users u      ON u.user_id = c.user_id
  LEFT JOIN acc     ON acc.creator_id = c.creator_id
  LEFT JOIN posts   ON posts.creator_id = c.creator_id;

-- V4: platform head-to-head (again: audience and posts aggregated separately).
CREATE VIEW view_platform_comparison WITH (security_invoker = true) AS
WITH aud AS (
    SELECT platform, COUNT(*) AS total_accounts, SUM(followers) AS total_audience_reach
      FROM social_accounts GROUP BY platform
), perf AS (
    SELECT sa.platform,
           COUNT(ct.content_id)              AS total_posts_published,
           COALESCE(SUM(lm.views), 0)        AS total_views,
           COALESCE(SUM(lm.likes), 0)        AS total_likes,
           COALESCE(ROUND(AVG(lm.views)), 0) AS avg_views_per_post,
           COALESCE(ROUND(AVG(lm.likes)), 0) AS avg_likes_per_post,
           COALESCE(ROUND(AVG(lm.engagement_rate), 2), 0) AS avg_engagement_rate
      FROM content ct
      JOIN social_accounts sa ON sa.account_id = ct.account_id
      LEFT JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
     WHERE ct.posted_at <= NOW()
     GROUP BY sa.platform
)
SELECT aud.platform,
       aud.total_accounts,
       aud.total_audience_reach,
       COALESCE(perf.total_posts_published, 0) AS total_posts_published,
       COALESCE(perf.total_views, 0)           AS total_views,
       COALESCE(perf.total_likes, 0)           AS total_likes,
       COALESCE(perf.avg_views_per_post, 0)    AS avg_views_per_post,
       COALESCE(perf.avg_likes_per_post, 0)    AS avg_likes_per_post,
       COALESCE(perf.avg_engagement_rate, 0)   AS avg_engagement_rate
  FROM aud LEFT JOIN perf ON perf.platform = aud.platform;

-- V5: campaigns with a status DERIVED from dates (never stored → can't go stale)
--     and the combined audience of everyone who hasn't declined.
CREATE VIEW view_campaign_overview WITH (security_invoker = true) AS
SELECT cmp.campaign_id,
       cmp.brand_id,
       b.name AS brand_name,
       b.industry,
       cmp.name AS campaign_name,
       cmp.start_date,
       cmp.end_date,
       CASE WHEN cmp.end_date < CURRENT_DATE   THEN 'Completed'
            WHEN cmp.start_date > CURRENT_DATE THEN 'Upcoming'
            ELSE 'Active' END AS campaign_status,
       (SELECT COUNT(*) FROM campaign_creators cc WHERE cc.campaign_id = cmp.campaign_id)                              AS participating_creators,
       (SELECT COUNT(*) FROM campaign_creators cc WHERE cc.campaign_id = cmp.campaign_id AND cc.status = 'Active')     AS active_creators,
       (SELECT COUNT(*) FROM campaign_creators cc WHERE cc.campaign_id = cmp.campaign_id AND cc.status = 'Completed')  AS completed_creators,
       (SELECT COALESCE(SUM(sa.followers), 0)
          FROM campaign_creators cc
          JOIN social_accounts sa ON sa.creator_id = cc.creator_id
         WHERE cc.campaign_id = cmp.campaign_id AND cc.status <> 'Declined')                                         AS total_reach
  FROM campaigns cmp
  JOIN brands b ON b.brand_id = cmp.brand_id;

-- V6: talent discovery for A&Rs / brands — summary + 30/90-day growth + signed/unsigned.
CREATE VIEW view_creator_discovery WITH (security_invoker = true) AS
SELECT s.creator_id,
       s.creator_name,
       s.email,
       s.category,
       s.bio,
       s.total_followers  AS total_network_followers,
       s.total_social_accounts AS platforms_active,
       s.platforms_list,
       s.total_posts,
       s.avg_likes_per_post AS avg_likes,
       s.avg_views_per_post AS avg_views,
       s.avg_engagement_rate,
       fn_creator_growth_pct(s.creator_id, 30) AS growth_30d_pct,
       fn_creator_growth_pct(s.creator_id, 90) AS growth_90d_pct,
       EXISTS (SELECT 1 FROM manager_creators mc WHERE mc.creator_id = s.creator_id) AS is_managed
  FROM view_creator_content_summary s;

-- V7: month-over-month growth per account using the LAG() window function.
CREATE VIEW view_account_growth WITH (security_invoker = true) AS
SELECT h.account_id,
       sa.creator_id,
       sa.platform,
       sa.username,
       h.recorded_at,
       h.follower_count,
       h.follower_count - LAG(h.follower_count) OVER w AS delta,
       ROUND(100.0 * (h.follower_count - LAG(h.follower_count) OVER w)
             / NULLIF(LAG(h.follower_count) OVER w, 0), 1) AS delta_pct
  FROM account_growth_history h
  JOIN social_accounts sa ON sa.account_id = h.account_id
WINDOW w AS (PARTITION BY h.account_id ORDER BY h.recorded_at);

-- NOTE: migrations/001_intelligence.sql runs right after this file (tracked profiles,
-- watchlist, campaign economics, demo refresh, per-follower engagement).

-- ============================================================================
-- 9. ROW LEVEL SECURITY
-- The app connects as the table owner (bypasses RLS). Enabling RLS with no
-- policies means Supabase's public REST API (anon key) can read nothing —
-- so password hashes are never exposed.
-- ============================================================================
ALTER TABLE roles                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands                 ENABLE ROW LEVEL SECURITY;
ALTER TABLE users                  ENABLE ROW LEVEL SECURITY;
ALTER TABLE creators               ENABLE ROW LEVEL SECURITY;
ALTER TABLE managers               ENABLE ROW LEVEL SECURITY;
ALTER TABLE a_r_professionals      ENABLE ROW LEVEL SECURITY;
ALTER TABLE social_accounts        ENABLE ROW LEVEL SECURITY;
ALTER TABLE account_growth_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE content                ENABLE ROW LEVEL SECURITY;
ALTER TABLE engagement_metrics     ENABLE ROW LEVEL SECURITY;
ALTER TABLE keywords               ENABLE ROW LEVEL SECURITY;
ALTER TABLE content_keywords       ENABLE ROW LEVEL SECURITY;
ALTER TABLE manager_creators       ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns              ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_creators      ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_insights            ENABLE ROW LEVEL SECURITY;
