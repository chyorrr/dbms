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

-- ============================================================================
-- socAil — Migration 001: real Instagram intelligence, campaign economics,
--                         self-refreshing demo data
-- Idempotent: safe to run on the live Supabase database any number of times
-- (Supabase → SQL editor → paste → Run, or `npm run db:migrate` from webapp/).
--
-- Adds
--   • app_meta + fn_refresh_demo_data()   demo rows move forward in time daily,
--                                         so campaigns / "last 30 days" never go stale
--   • view_latest_metrics                 engagement falls back to per-follower when a
--                                         platform hides views (public Instagram data)
--   • tracked_profiles (+ weak history), tracked_posts, watchlist
--                                         audit ANY public Instagram account, shortlist it
--   • campaigns.budget/objective/brief, campaign_creators.fee/deliverables,
--     campaign_content (deliverables)     + trg_guard_campaign_deliverable
--   • view_campaign_performance           CPM / CPE / budget burn per creator
--   • view_tracked_profile_summary        median ER, cadence, sponsored share (percentile_cont)
-- ============================================================================

-- ── 1. Meta + demo refresh ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS app_meta (
    key        VARCHAR(50) PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- A database seeded before this migration: anchor = when the seed ran.
INSERT INTO app_meta (key, value)
SELECT 'demo_anchor', MAX(created_at)::text FROM content WHERE content_id <= 37
HAVING MAX(created_at) IS NOT NULL
ON CONFLICT (key) DO NOTHING;
INSERT INTO app_meta (key, value) VALUES
    ('demo_max_user', '17'), ('demo_max_creator', '8'), ('demo_max_campaign', '6')
ON CONFLICT (key) DO NOTHING;

-- Moves every demo row forward by the whole days elapsed since the seed ran.
-- Only rows from the seed (timestamp <= anchor) move; anything users did later stays put.
-- Returns the number of days shifted (0 when already fresh). Called daily by /api/health
-- and lazily on login, so it is cheap when there is nothing to do.
CREATE OR REPLACE FUNCTION fn_refresh_demo_data()
RETURNS INT LANGUAGE plpgsql AS $$
DECLARE
    v_anchor   TIMESTAMPTZ;
    v_days     INT;
    v_shift    INTERVAL;
    v_user     INT;
    v_creator  INT;
    v_campaign INT;
BEGIN
    SELECT value::timestamptz INTO v_anchor FROM app_meta WHERE key = 'demo_anchor' FOR UPDATE;
    IF v_anchor IS NULL THEN RETURN 0; END IF;
    v_days := CURRENT_DATE - (v_anchor AT TIME ZONE 'UTC')::date;
    IF v_days < 1 THEN RETURN 0; END IF;
    v_shift := make_interval(days => v_days);

    SELECT value::int INTO v_user     FROM app_meta WHERE key = 'demo_max_user';
    SELECT value::int INTO v_creator  FROM app_meta WHERE key = 'demo_max_creator';
    SELECT value::int INTO v_campaign FROM app_meta WHERE key = 'demo_max_campaign';

    -- Composite keys contain the timestamp, so move those rows out and back in
    -- (an in-place UPDATE could collide with a neighbouring snapshot mid-statement).
    DROP TABLE IF EXISTS _shift_hist;
    CREATE TEMP TABLE _shift_hist ON COMMIT DROP AS
        SELECT h.* FROM account_growth_history h
          JOIN social_accounts sa ON sa.account_id = h.account_id
         WHERE sa.creator_id <= v_creator AND h.recorded_at <= v_anchor;
    DELETE FROM account_growth_history h USING _shift_hist s
     WHERE h.account_id = s.account_id AND h.recorded_at = s.recorded_at;
    INSERT INTO account_growth_history (account_id, recorded_at, follower_count)
    SELECT account_id, recorded_at + v_shift, follower_count FROM _shift_hist
    ON CONFLICT (account_id, recorded_at) DO NOTHING;

    DROP TABLE IF EXISTS _shift_metrics;
    CREATE TEMP TABLE _shift_metrics ON COMMIT DROP AS
        SELECT em.* FROM engagement_metrics em
          JOIN content ct         ON ct.content_id = em.content_id
          JOIN social_accounts sa ON sa.account_id = ct.account_id
         WHERE sa.creator_id <= v_creator AND em.recorded_at <= v_anchor;
    DELETE FROM engagement_metrics em USING _shift_metrics s WHERE em.metric_id = s.metric_id;
    INSERT INTO engagement_metrics (metric_id, content_id, likes, comments, shares, views, saves, recorded_at)
    SELECT metric_id, content_id, likes, comments, shares, views, saves, recorded_at + v_shift FROM _shift_metrics
    ON CONFLICT DO NOTHING;

    -- Seeded posts (including the ones that were scheduled for the future) all move.
    UPDATE content ct SET posted_at = ct.posted_at + v_shift, created_at = ct.created_at + v_shift
      FROM social_accounts sa
     WHERE sa.account_id = ct.account_id AND sa.creator_id <= v_creator AND ct.created_at <= v_anchor;

    UPDATE campaigns SET start_date = start_date + v_days, end_date = end_date + v_days,
                         created_at = created_at + v_shift
     WHERE campaign_id <= v_campaign;
    UPDATE campaign_creators SET joined_at = joined_at + v_shift
     WHERE campaign_id <= v_campaign AND joined_at <= v_anchor;
    UPDATE manager_creators SET assigned_at = assigned_at + v_shift
     WHERE creator_id <= v_creator AND assigned_at <= v_anchor;
    UPDATE ai_insights SET generated_at = generated_at + v_shift
     WHERE creator_id <= v_creator AND generated_at <= v_anchor;
    UPDATE social_accounts SET created_at = created_at + v_shift
     WHERE creator_id <= v_creator AND created_at <= v_anchor;
    UPDATE users SET created_at = created_at + v_shift
     WHERE user_id <= v_user AND created_at <= v_anchor;

    UPDATE app_meta SET value = (v_anchor + v_shift)::text, updated_at = NOW() WHERE key = 'demo_anchor';
    RETURN v_days;
END;
$$;

-- ── 2. Engagement that works for every platform ─────────────────────────────
-- Views-based when the platform reports views (YouTube, TikTok, own-account IG insights);
-- otherwise interactions per follower — the industry-standard Instagram engagement rate.
CREATE OR REPLACE VIEW view_latest_metrics WITH (security_invoker = true) AS
SELECT DISTINCT ON (em.content_id)
       em.content_id,
       em.metric_id,
       em.views, em.likes, em.comments, em.shares, em.saves,
       em.recorded_at,
       fn_engagement_score(em.likes, em.comments, em.shares, em.saves) AS engagement_score,
       CASE WHEN em.views > 0
            THEN ROUND(100.0 * (em.likes + em.comments + em.shares + em.saves) / em.views, 2)
            ELSE ROUND(100.0 * (em.likes + em.comments + em.shares + em.saves) / NULLIF(sa.followers, 0), 2)
       END AS engagement_rate,
       CASE WHEN em.views > 0 THEN 'views' ELSE 'followers' END AS rate_basis
  FROM engagement_metrics em
  JOIN content ct         ON ct.content_id = em.content_id
  JOIN social_accounts sa ON sa.account_id = ct.account_id
 ORDER BY em.content_id, em.recorded_at DESC;

ALTER TABLE social_accounts ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;

-- ── 3. Tracked (external) profiles — any public account a user audits ────────
CREATE TABLE IF NOT EXISTS tracked_profiles (
    profile_id      SERIAL PRIMARY KEY,
    platform        VARCHAR(50)  NOT NULL DEFAULT 'Instagram',
    username        VARCHAR(100) NOT NULL,
    full_name       VARCHAR(200),
    biography       TEXT,
    category        VARCHAR(150),
    external_url    TEXT,
    is_verified     BOOLEAN NOT NULL DEFAULT false,
    is_business     BOOLEAN NOT NULL DEFAULT false,
    is_private      BOOLEAN NOT NULL DEFAULT false,
    followers       INT NOT NULL DEFAULT 0,
    following       INT NOT NULL DEFAULT 0,
    posts_count     INT NOT NULL DEFAULT 0,
    last_scraped_at TIMESTAMPTZ,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tracked_platform  CHECK (platform IN ('Instagram', 'YouTube', 'TikTok')),
    CONSTRAINT chk_tracked_counts    CHECK (followers >= 0 AND following >= 0 AND posts_count >= 0),
    CONSTRAINT uq_tracked_profile    UNIQUE (platform, username)
);

-- Weak entity: one row per audit, so repeat audits build a real growth curve.
CREATE TABLE IF NOT EXISTS tracked_profile_history (
    profile_id  INT NOT NULL REFERENCES tracked_profiles(profile_id) ON UPDATE CASCADE ON DELETE CASCADE,
    recorded_at TIMESTAMPTZ NOT NULL,
    followers   INT NOT NULL,
    following   INT NOT NULL,
    posts_count INT NOT NULL,
    PRIMARY KEY (profile_id, recorded_at)
);

CREATE TABLE IF NOT EXISTS tracked_posts (
    post_id      SERIAL PRIMARY KEY,
    profile_id   INT NOT NULL REFERENCES tracked_profiles(profile_id) ON UPDATE CASCADE ON DELETE CASCADE,
    shortcode    VARCHAR(50) NOT NULL,
    post_type    VARCHAR(20) NOT NULL,
    caption      TEXT,
    posted_at    TIMESTAMPTZ NOT NULL,
    likes        INT,               -- NULL = the creator hides like counts
    comments     INT NOT NULL DEFAULT 0,
    views        INT,               -- NULL = not public
    duration_sec INT,
    is_pinned    BOOLEAN NOT NULL DEFAULT false,
    is_sponsored BOOLEAN NOT NULL DEFAULT false,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_tracked_post_type CHECK (post_type IN ('Reel', 'Post', 'Carousel', 'Video', 'Short')),
    CONSTRAINT chk_tracked_post_nums CHECK (COALESCE(likes, 0) >= 0 AND comments >= 0 AND COALESCE(views, 0) >= 0),
    CONSTRAINT uq_tracked_post UNIQUE (profile_id, shortcode)
);

-- watches: USER M : N TRACKED_PROFILE (managers, scouts and brands shortlist prospects)
CREATE TABLE IF NOT EXISTS watchlist (
    user_id    INT NOT NULL REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    profile_id INT NOT NULL REFERENCES tracked_profiles(profile_id) ON UPDATE CASCADE ON DELETE CASCADE,
    note       TEXT,
    added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, profile_id)
);

CREATE INDEX IF NOT EXISTS idx_tracked_posts_profile_time ON tracked_posts(profile_id, posted_at DESC);
CREATE INDEX IF NOT EXISTS idx_watchlist_profile          ON watchlist(profile_id);

CREATE OR REPLACE FUNCTION fn_log_tracked_snapshot()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO tracked_profile_history (profile_id, recorded_at, followers, following, posts_count)
    VALUES (NEW.profile_id, date_trunc('minute', NOW()), NEW.followers, NEW.following, NEW.posts_count)
    ON CONFLICT (profile_id, recorded_at) DO UPDATE
       SET followers = EXCLUDED.followers, following = EXCLUDED.following, posts_count = EXCLUDED.posts_count;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_log_tracked_snapshot ON tracked_profiles;
CREATE TRIGGER trg_log_tracked_snapshot
AFTER INSERT OR UPDATE OF last_scraped_at ON tracked_profiles
FOR EACH ROW EXECUTE FUNCTION fn_log_tracked_snapshot();

-- One row per tracked profile: robust (median) engagement, cadence and sponsored share
-- over the posts from the last 120 days.
DROP VIEW IF EXISTS view_tracked_profile_summary;  -- later migrations add columns; drop keeps re-runs safe
CREATE VIEW view_tracked_profile_summary WITH (security_invoker = true) AS
WITH p AS (
    SELECT tp.*, pr.followers AS profile_followers,
           CASE WHEN tp.likes IS NOT NULL AND pr.followers > 0
                THEN 100.0 * (tp.likes + tp.comments) / pr.followers END AS er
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
       MAX(p.posted_at)                                                          AS last_post_at
  FROM tracked_profiles pr
  LEFT JOIN p ON p.profile_id = pr.profile_id
 GROUP BY pr.profile_id;

-- ── 4. Campaign economics ───────────────────────────────────────────────────
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS budget    NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS objective VARCHAR(30) NOT NULL DEFAULT 'Awareness';
ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS brief     TEXT;
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS fee          NUMERIC(12, 2) NOT NULL DEFAULT 0;
ALTER TABLE campaign_creators ADD COLUMN IF NOT EXISTS deliverables INT NOT NULL DEFAULT 1;

DO $$ BEGIN
    ALTER TABLE campaigns ADD CONSTRAINT chk_campaign_budget CHECK (budget >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE campaigns ADD CONSTRAINT chk_campaign_objective CHECK (objective IN ('Awareness', 'Engagement', 'Conversions', 'Launch'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
    ALTER TABLE campaign_creators ADD CONSTRAINT chk_participation_money CHECK (fee >= 0 AND deliverables >= 0);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- delivers: a post counts as a campaign deliverable (CAMPAIGN M : N CONTENT)
CREATE TABLE IF NOT EXISTS campaign_content (
    campaign_id INT NOT NULL REFERENCES campaigns(campaign_id) ON UPDATE CASCADE ON DELETE CASCADE,
    content_id  INT NOT NULL REFERENCES content(content_id)    ON UPDATE CASCADE ON DELETE CASCADE,
    linked_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (campaign_id, content_id)
);
CREATE INDEX IF NOT EXISTS idx_campaign_content_content ON campaign_content(content_id);

-- Business rule: only a post by a creator who is on the roster (Accepted / Active / Completed)
-- can be a deliverable — checked by a trigger because the rule spans three tables.
CREATE OR REPLACE FUNCTION fn_guard_campaign_deliverable()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
    v_status TEXT;
BEGIN
    SELECT cc.status INTO v_status
      FROM content ct
      JOIN social_accounts sa   ON sa.account_id = ct.account_id
      JOIN campaign_creators cc ON cc.creator_id = sa.creator_id AND cc.campaign_id = NEW.campaign_id
     WHERE ct.content_id = NEW.content_id;
    IF v_status IS NULL THEN
        RAISE EXCEPTION 'That post''s creator is not on this campaign' USING ERRCODE = 'check_violation';
    END IF;
    IF v_status NOT IN ('Accepted', 'Active', 'Completed') THEN
        RAISE EXCEPTION 'Only creators who accepted the campaign can deliver posts (status is %)', v_status
            USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_campaign_deliverable ON campaign_content;
CREATE TRIGGER trg_guard_campaign_deliverable
BEFORE INSERT ON campaign_content
FOR EACH ROW EXECUTE FUNCTION fn_guard_campaign_deliverable();

-- Per campaign × creator: what was paid, what was delivered, what it achieved.
-- CPM / CPE use the fee earned so far (fee × delivered / promised), so a creator with 1 of 3
-- posts live isn't charged their whole fee against one post's views.
DROP VIEW IF EXISTS view_campaign_performance;
CREATE VIEW view_campaign_performance WITH (security_invoker = true) AS
WITH delivered AS (
    SELECT cct.campaign_id, sa.creator_id,
           COUNT(*)::int                                     AS posts_delivered,
           COALESCE(SUM(lm.views), 0)::bigint                AS views,
           COALESCE(SUM(lm.likes + lm.comments + lm.shares + lm.saves), 0)::bigint AS interactions
      FROM campaign_content cct
      JOIN content ct         ON ct.content_id = cct.content_id
      JOIN social_accounts sa ON sa.account_id = ct.account_id
      LEFT JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
     GROUP BY cct.campaign_id, sa.creator_id
)
SELECT cc.campaign_id, cc.creator_id, u.name AS creator_name, cc.status, cc.fee, cc.deliverables,
       COALESCE(d.posts_delivered, 0) AS posts_delivered,
       COALESCE(d.views, 0)           AS views,
       COALESCE(d.interactions, 0)    AS interactions,
       ROUND(cc.fee * LEAST(1.0, COALESCE(d.posts_delivered, 0)::numeric / NULLIF(cc.deliverables, 0)), 2) AS earned_fee,
       ROUND(cc.fee * LEAST(1.0, d.posts_delivered::numeric / NULLIF(cc.deliverables, 0)) * 1000.0 / NULLIF(d.views, 0), 2) AS cpm,
       ROUND(cc.fee * LEAST(1.0, d.posts_delivered::numeric / NULLIF(cc.deliverables, 0)) / NULLIF(d.interactions, 0), 2)   AS cpe,
       ROUND(100.0 * d.interactions / NULLIF(d.views, 0), 2) AS engagement_rate
  FROM campaign_creators cc
  JOIN creators c ON c.creator_id = cc.creator_id
  JOIN users u    ON u.user_id = c.user_id
  LEFT JOIN delivered d ON d.campaign_id = cc.campaign_id AND d.creator_id = cc.creator_id;

-- ── 5. Strategist conversations (USER 1 : N THREAD 1 : N MESSAGE) ─────────────
CREATE TABLE IF NOT EXISTS chat_threads (
    thread_id  SERIAL PRIMARY KEY,
    user_id    INT NOT NULL REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    scope      VARCHAR(20) NOT NULL,
    subject    VARCHAR(100),            -- e.g. the Instagram handle for scope = 'profile'
    title      VARCHAR(200) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_chat_scope CHECK (scope IN ('me', 'profile', 'crew', 'campaigns'))
);
CREATE TABLE IF NOT EXISTS chat_messages (
    message_id SERIAL PRIMARY KEY,
    thread_id  INT NOT NULL REFERENCES chat_threads(thread_id) ON UPDATE CASCADE ON DELETE CASCADE,
    role       VARCHAR(10) NOT NULL,
    content    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    CONSTRAINT chk_chat_role CHECK (role IN ('user', 'assistant'))
);
CREATE INDEX IF NOT EXISTS idx_chat_threads_user   ON chat_threads(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON chat_messages(thread_id, created_at);

-- ── 6. RLS for the new tables (the app connects as owner; the public REST API sees nothing)
ALTER TABLE app_meta                ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_profile_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_posts           ENABLE ROW LEVEL SECURITY;
ALTER TABLE watchlist               ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaign_content        ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_threads            ENABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages           ENABLE ROW LEVEL SECURITY;

-- Bring an old demo database up to date right away.
SELECT fn_refresh_demo_data();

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

-- ============================================================================
-- socAil — Migration 003: product rename (formerly "Post.")
-- Idempotent: safe to run any number of times.
-- ============================================================================
UPDATE users    SET email = 'admin@socail.io' WHERE email = 'admin@post.io'
  AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'admin@socail.io');
UPDATE creators SET bio = REPLACE(bio, 'Post.', 'socAil') WHERE bio LIKE '%Post.%';

-- ============================================================================
-- socAil — Seed data (generated by gen_seed.js, safe to re-run any time)
-- Every date is relative to NOW(), so the demo always looks "live".
-- Login for every account: password123
--
-- THE STORY
--   • 8 creators. The 3 team members + 2 established creators are signed to managers.
--   • Kabir, Mira & Leo are UNSIGNED — Kabir is a breakout star (6K → 94K in 6 months)
--     that the Sony A&R (Maya) is scouting. Talent Discovery surfaces him by growth.
--   • Aria is handled by TWO managers → demonstrates the M:N "handles" relationship.
--   • 6 campaigns across 5 brands — Active, Completed and Upcoming are all DERIVED
--     from dates in view_campaign_overview, never stored.
--   • Every post has up to 3 engagement snapshots (day 1, day 7, latest) so
--     time-series and "latest snapshot" logic (DISTINCT ON) can be shown.
-- ============================================================================

-- Seeding inserts history directly, so pause the triggers while we load.
ALTER TABLE social_accounts   DISABLE TRIGGER trg_log_follower_snapshot;
ALTER TABLE campaign_creators DISABLE TRIGGER trg_guard_campaign_join;

TRUNCATE TABLE chat_messages, chat_threads, campaign_content, watchlist, tracked_posts, tracked_profile_history, tracked_profiles,
    ai_insights, campaign_creators, campaigns, manager_creators, content_keywords,
    keywords, engagement_metrics, content, account_growth_history, social_accounts,
    a_r_professionals, managers, creators, users, brands, roles
RESTART IDENTITY CASCADE;

-- 1. ROLES
INSERT INTO roles (role_id, role_name) VALUES
(1, 'Administrator'),
(2, 'Creator'),
(3, 'Manager'),
(4, 'A&R / Talent Scout'),
(5, 'Brand / Marketing Professional');

-- 2. BRANDS
INSERT INTO brands (brand_id, name, industry) VALUES
(1, 'Nike', 'Athletic Apparel & Footwear'),
(2, 'Spotify', 'Music Streaming'),
(3, 'Sony Music', 'Record Label'),
(4, 'Razer', 'Gaming Hardware'),
(5, 'Figma', 'Design Software');

-- 3. USERS  (bcrypt hash of "password123")
INSERT INTO users (user_id, name, email, password_hash, role_id, brand_id, created_at) VALUES
(1, 'Admin System', 'admin@socail.io', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 1, NULL, NOW() - INTERVAL '200 days'),  -- Administrator
(2, 'Alex Rivera', 'alex.rivera@creatornexus.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 3, NULL, NOW() - INTERVAL '197 days'),  -- Manager
(3, 'Jordan Vance', 'jordan.vance@talenthub.io', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 3, NULL, NOW() - INTERVAL '194 days'),  -- Manager
(4, 'Maya Chen', 'maya.chen@sonymusic.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 4, 3, NOW() - INTERVAL '191 days'),  -- A&R at Sony Music (works_for brand 3)
(5, 'Liam Gallagher', 'liam.g@radarartists.co', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 4, NULL, NOW() - INTERVAL '188 days'),  -- Independent A&R
(6, 'Sarah Jenkins', 'sarah.jenkins@nike.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 5, 1, NOW() - INTERVAL '185 days'),  -- Nike
(7, 'Marcus Aurel', 'marcus.aurel@spotify.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 5, 2, NOW() - INTERVAL '182 days'),  -- Spotify
(8, 'Elena Rostova', 'elena.r@razer.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 5, 4, NOW() - INTERVAL '179 days'),  -- Razer
(9, 'Naik Harsh', 'harsh.naik@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '176 days'),  -- Creator
(10, 'Johniton Mascarenhas', 'johniton.m@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '173 days'),  -- Creator
(11, 'Shreya Upadhayay', 'shreya.u@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '170 days'),  -- Creator
(12, 'Devon Thorne', 'devon.thorne@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '167 days'),  -- Creator
(13, 'Aria Brooks', 'aria.brooks@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '164 days'),  -- Creator
(14, 'Kabir Desai', 'kabir.desai@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '161 days'),  -- Creator — unsigned breakout
(15, 'Mira Fernandes', 'mira.f@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '158 days'),  -- Creator — unsigned
(16, 'Leo Park', 'leo.park@creators.net', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 2, NULL, NOW() - INTERVAL '155 days'),  -- Creator — unsigned
(17, 'Nina Patel', 'nina.patel@figma.com', '$2a$10$oa1bEascDm3bsTecqgCL9uhySIbv26PWEGhWPGDrJe8wwCl.ShRTi', 5, 5, NOW() - INTERVAL '152 days');  -- Figma
SELECT setval('users_user_id_seq', (SELECT MAX(user_id) FROM users));

-- 4. PROFILE SPECIALISATIONS (1:1 with users)
INSERT INTO managers (manager_id, user_id) VALUES
(1, 2),   -- Alex Rivera
(2, 3);   -- Jordan Vance
SELECT setval('managers_manager_id_seq', 2);

INSERT INTO a_r_professionals (anr_id, user_id, specialization) VALUES
(1, 4, 'Indie & Pop Vocal Talent'),
(2, 5, 'Hip-Hop & Electronic Producers');
SELECT setval('a_r_professionals_anr_id_seq', 2);

INSERT INTO creators (creator_id, user_id, category, bio) VALUES
(1, 9, 'Tech & AI Engineering', 'Building autonomous agents and full-stack apps. Explains databases so they finally make sense.'),
(2, 10, 'Music Production & Beats', 'Producer and sound designer — synthwave, trap flips and Ableton workflows.'),
(3, 11, 'UI/UX & Product Design', 'Designing interfaces people love. Figma systems, micro-interactions and redesign breakdowns.'),
(4, 12, 'Esports & Gaming', 'Competitive FPS player. Clutch clips, crosshair science and hardware benchmarks.'),
(5, 13, 'Fitness & Calisthenics', 'Functional strength, endurance running and simple high-protein nutrition.'),
(6, 14, 'Indie Music & Vocals', 'Singer-songwriter from Pune. Original songs, late-night covers and metro request sessions.'),
(7, 15, 'Food & Travel', 'Eating my way through Goa and beyond on a student budget.'),
(8, 16, 'Comedy & Skits', 'Relatable college skits. If you have ever survived a group project, this is for you.');
SELECT setval('creators_creator_id_seq', 8);

-- 5. SOCIAL ACCOUNTS  (followers = the latest growth snapshot below)
INSERT INTO social_accounts (account_id, creator_id, platform, username, followers, created_at) VALUES
(1, 1, 'YouTube', 'harsh_ai_dev', 85000, NOW() - INTERVAL '7 months'),
(2, 1, 'Instagram', 'harsh.builds', 42000, NOW() - INTERVAL '7 months'),
(3, 2, 'YouTube', 'johniton_beats', 120000, NOW() - INTERVAL '7 months'),
(4, 2, 'Instagram', 'johniton_music', 95000, NOW() - INTERVAL '7 months'),
(5, 2, 'TikTok', 'johniton.wav', 185000, NOW() - INTERVAL '7 months'),
(6, 3, 'Instagram', 'shreya.designs', 68000, NOW() - INTERVAL '7 months'),
(7, 3, 'YouTube', 'shreya_uiux', 34000, NOW() - INTERVAL '7 months'),
(8, 4, 'YouTube', 'devon_fragz', 210000, NOW() - INTERVAL '7 months'),
(9, 4, 'TikTok', 'devonclips', 340000, NOW() - INTERVAL '7 months'),
(10, 5, 'Instagram', 'aria_athletics', 115000, NOW() - INTERVAL '7 months'),
(11, 5, 'YouTube', 'aria_fits', 78000, NOW() - INTERVAL '7 months'),
(12, 6, 'Instagram', 'kabir.sings', 94000, NOW() - INTERVAL '7 months'),
(13, 6, 'TikTok', 'kabirdesai', 61000, NOW() - INTERVAL '7 months'),
(14, 7, 'Instagram', 'mira.eats', 47000, NOW() - INTERVAL '7 months'),
(15, 7, 'YouTube', 'miraontheroad', 29500, NOW() - INTERVAL '7 months'),
(16, 8, 'TikTok', 'leoparkcomedy', 205000, NOW() - INTERVAL '7 months'),
(17, 8, 'Instagram', 'leo.park', 52000, NOW() - INTERVAL '7 months');
SELECT setval('social_accounts_account_id_seq', 17);

-- 6. ACCOUNT GROWTH HISTORY  (weak entity — 7 monthly snapshots per account)
INSERT INTO account_growth_history (account_id, recorded_at, follower_count) VALUES
-- @harsh_ai_dev
(1, date_trunc('month', NOW()) - INTERVAL '6 months', 52000),
(1, date_trunc('month', NOW()) - INTERVAL '5 months', 56700),
(1, date_trunc('month', NOW()) - INTERVAL '4 months', 61900),
(1, date_trunc('month', NOW()) - INTERVAL '3 months', 68000),
(1, date_trunc('month', NOW()) - INTERVAL '2 months', 73400),
(1, date_trunc('month', NOW()) - INTERVAL '1 months', 79400),
(1, date_trunc('month', NOW()) - INTERVAL '0 months', 85000),
-- @harsh.builds
(2, date_trunc('month', NOW()) - INTERVAL '6 months', 18000),
(2, date_trunc('month', NOW()) - INTERVAL '5 months', 20400),
(2, date_trunc('month', NOW()) - INTERVAL '4 months', 23800),
(2, date_trunc('month', NOW()) - INTERVAL '3 months', 27600),
(2, date_trunc('month', NOW()) - INTERVAL '2 months', 31900),
(2, date_trunc('month', NOW()) - INTERVAL '1 months', 36700),
(2, date_trunc('month', NOW()) - INTERVAL '0 months', 42000),
-- @johniton_beats
(3, date_trunc('month', NOW()) - INTERVAL '6 months', 96000),
(3, date_trunc('month', NOW()) - INTERVAL '5 months', 99600),
(3, date_trunc('month', NOW()) - INTERVAL '4 months', 105000),
(3, date_trunc('month', NOW()) - INTERVAL '3 months', 108500),
(3, date_trunc('month', NOW()) - INTERVAL '2 months', 112400),
(3, date_trunc('month', NOW()) - INTERVAL '1 months', 115700),
(3, date_trunc('month', NOW()) - INTERVAL '0 months', 120000),
-- @johniton_music
(4, date_trunc('month', NOW()) - INTERVAL '6 months', 71000),
(4, date_trunc('month', NOW()) - INTERVAL '5 months', 74600),
(4, date_trunc('month', NOW()) - INTERVAL '4 months', 78400),
(4, date_trunc('month', NOW()) - INTERVAL '3 months', 83700),
(4, date_trunc('month', NOW()) - INTERVAL '2 months', 87600),
(4, date_trunc('month', NOW()) - INTERVAL '1 months', 91600),
(4, date_trunc('month', NOW()) - INTERVAL '0 months', 95000),
-- @johniton.wav
(5, date_trunc('month', NOW()) - INTERVAL '6 months', 88000),
(5, date_trunc('month', NOW()) - INTERVAL '5 months', 95800),
(5, date_trunc('month', NOW()) - INTERVAL '4 months', 108400),
(5, date_trunc('month', NOW()) - INTERVAL '3 months', 125600),
(5, date_trunc('month', NOW()) - INTERVAL '2 months', 141700),
(5, date_trunc('month', NOW()) - INTERVAL '1 months', 164000),
(5, date_trunc('month', NOW()) - INTERVAL '0 months', 185000),
-- @shreya.designs
(6, date_trunc('month', NOW()) - INTERVAL '6 months', 39000),
(6, date_trunc('month', NOW()) - INTERVAL '5 months', 42800),
(6, date_trunc('month', NOW()) - INTERVAL '4 months', 47000),
(6, date_trunc('month', NOW()) - INTERVAL '3 months', 51200),
(6, date_trunc('month', NOW()) - INTERVAL '2 months', 56600),
(6, date_trunc('month', NOW()) - INTERVAL '1 months', 62500),
(6, date_trunc('month', NOW()) - INTERVAL '0 months', 68000),
-- @shreya_uiux
(7, date_trunc('month', NOW()) - INTERVAL '6 months', 21000),
(7, date_trunc('month', NOW()) - INTERVAL '5 months', 23000),
(7, date_trunc('month', NOW()) - INTERVAL '4 months', 25200),
(7, date_trunc('month', NOW()) - INTERVAL '3 months', 27500),
(7, date_trunc('month', NOW()) - INTERVAL '2 months', 29800),
(7, date_trunc('month', NOW()) - INTERVAL '1 months', 31700),
(7, date_trunc('month', NOW()) - INTERVAL '0 months', 34000),
-- @devon_fragz
(8, date_trunc('month', NOW()) - INTERVAL '6 months', 182000),
(8, date_trunc('month', NOW()) - INTERVAL '5 months', 190100),
(8, date_trunc('month', NOW()) - INTERVAL '4 months', 193000),
(8, date_trunc('month', NOW()) - INTERVAL '3 months', 199500),
(8, date_trunc('month', NOW()) - INTERVAL '2 months', 203300),
(8, date_trunc('month', NOW()) - INTERVAL '1 months', 207300),
(8, date_trunc('month', NOW()) - INTERVAL '0 months', 210000),
-- @devonclips
(9, date_trunc('month', NOW()) - INTERVAL '6 months', 190000),
(9, date_trunc('month', NOW()) - INTERVAL '5 months', 211800),
(9, date_trunc('month', NOW()) - INTERVAL '4 months', 236500),
(9, date_trunc('month', NOW()) - INTERVAL '3 months', 261600),
(9, date_trunc('month', NOW()) - INTERVAL '2 months', 284500),
(9, date_trunc('month', NOW()) - INTERVAL '1 months', 314800),
(9, date_trunc('month', NOW()) - INTERVAL '0 months', 340000),
-- @aria_athletics
(10, date_trunc('month', NOW()) - INTERVAL '6 months', 92000),
(10, date_trunc('month', NOW()) - INTERVAL '5 months', 95700),
(10, date_trunc('month', NOW()) - INTERVAL '4 months', 100500),
(10, date_trunc('month', NOW()) - INTERVAL '3 months', 102800),
(10, date_trunc('month', NOW()) - INTERVAL '2 months', 108100),
(10, date_trunc('month', NOW()) - INTERVAL '1 months', 110700),
(10, date_trunc('month', NOW()) - INTERVAL '0 months', 115000),
-- @aria_fits
(11, date_trunc('month', NOW()) - INTERVAL '6 months', 64000),
(11, date_trunc('month', NOW()) - INTERVAL '5 months', 66100),
(11, date_trunc('month', NOW()) - INTERVAL '4 months', 69200),
(11, date_trunc('month', NOW()) - INTERVAL '3 months', 70800),
(11, date_trunc('month', NOW()) - INTERVAL '2 months', 73200),
(11, date_trunc('month', NOW()) - INTERVAL '1 months', 76500),
(11, date_trunc('month', NOW()) - INTERVAL '0 months', 78000),
-- @kabir.sings
(12, date_trunc('month', NOW()) - INTERVAL '6 months', 6200),
(12, date_trunc('month', NOW()) - INTERVAL '5 months', 7000),
(12, date_trunc('month', NOW()) - INTERVAL '4 months', 11200),
(12, date_trunc('month', NOW()) - INTERVAL '3 months', 20700),
(12, date_trunc('month', NOW()) - INTERVAL '2 months', 37000),
(12, date_trunc('month', NOW()) - INTERVAL '1 months', 61000),
(12, date_trunc('month', NOW()) - INTERVAL '0 months', 94000),
-- @kabirdesai
(13, date_trunc('month', NOW()) - INTERVAL '6 months', 3100),
(13, date_trunc('month', NOW()) - INTERVAL '5 months', 3500),
(13, date_trunc('month', NOW()) - INTERVAL '4 months', 5800),
(13, date_trunc('month', NOW()) - INTERVAL '3 months', 11400),
(13, date_trunc('month', NOW()) - INTERVAL '2 months', 21500),
(13, date_trunc('month', NOW()) - INTERVAL '1 months', 37700),
(13, date_trunc('month', NOW()) - INTERVAL '0 months', 61000),
-- @mira.eats
(14, date_trunc('month', NOW()) - INTERVAL '6 months', 41000),
(14, date_trunc('month', NOW()) - INTERVAL '5 months', 41600),
(14, date_trunc('month', NOW()) - INTERVAL '4 months', 43300),
(14, date_trunc('month', NOW()) - INTERVAL '3 months', 44400),
(14, date_trunc('month', NOW()) - INTERVAL '2 months', 44800),
(14, date_trunc('month', NOW()) - INTERVAL '1 months', 46300),
(14, date_trunc('month', NOW()) - INTERVAL '0 months', 47000),
-- @miraontheroad
(15, date_trunc('month', NOW()) - INTERVAL '6 months', 28000),
(15, date_trunc('month', NOW()) - INTERVAL '5 months', 28400),
(15, date_trunc('month', NOW()) - INTERVAL '4 months', 28700),
(15, date_trunc('month', NOW()) - INTERVAL '3 months', 28700),
(15, date_trunc('month', NOW()) - INTERVAL '2 months', 28900),
(15, date_trunc('month', NOW()) - INTERVAL '1 months', 29100),
(15, date_trunc('month', NOW()) - INTERVAL '0 months', 29500),
-- @leoparkcomedy
(16, date_trunc('month', NOW()) - INTERVAL '6 months', 120000),
(16, date_trunc('month', NOW()) - INTERVAL '5 months', 129500),
(16, date_trunc('month', NOW()) - INTERVAL '4 months', 142900),
(16, date_trunc('month', NOW()) - INTERVAL '3 months', 158600),
(16, date_trunc('month', NOW()) - INTERVAL '2 months', 172000),
(16, date_trunc('month', NOW()) - INTERVAL '1 months', 187800),
(16, date_trunc('month', NOW()) - INTERVAL '0 months', 205000),
-- @leo.park
(17, date_trunc('month', NOW()) - INTERVAL '6 months', 35000),
(17, date_trunc('month', NOW()) - INTERVAL '5 months', 37300),
(17, date_trunc('month', NOW()) - INTERVAL '4 months', 40200),
(17, date_trunc('month', NOW()) - INTERVAL '3 months', 42900),
(17, date_trunc('month', NOW()) - INTERVAL '2 months', 45400),
(17, date_trunc('month', NOW()) - INTERVAL '1 months', 49200),
(17, date_trunc('month', NOW()) - INTERVAL '0 months', 52000);

-- 7. CONTENT  (169 posts, 4 of them scheduled for the future)
INSERT INTO content (content_id, account_id, content_type, caption, posted_at, source_post_id) VALUES
(1, 1, 'Video', 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch', NOW() - INTERVAL '48 days 9 hours', 'yt_1000'),
(2, 1, 'Short', 'How BCNF normalization makes your queries 10x faster', NOW() - INTERVAL '40 days 14 hours', 'yt_1037'),
(3, 2, 'Reel', '3 UI tips to make your dark-mode dashboards pop', NOW() - INTERVAL '37 days 19 hours', 'ig_1074'),
(4, 1, 'Short', 'Indexes explained in 60 seconds — B-Tree vs Hash', NOW() - INTERVAL '12 days 12 hours', 'yt_1111'),
(5, 2, 'Carousel', 'SQL JOINs cheat sheet — save this for your next interview', NOW() - INTERVAL '6 days 17 hours', 'ig_1148'),
(6, 3, 'Video', 'Producing an EDM anthem in under 60 minutes in Ableton Live 12', NOW() - INTERVAL '51 days 10 hours', 'yt_1185'),
(7, 5, 'Short', 'Sample flip that went crazy on Spotify #BeatMaker', NOW() - INTERVAL '34 days 15 hours', 'tt_1222'),
(8, 4, 'Reel', 'Making a beat using only kitchen sounds 🍳', NOW() - INTERVAL '20 days 20 hours', 'ig_1259'),
(9, 5, 'Short', '90s soul sample → trap banger in 30 seconds', NOW() - INTERVAL '8 days 13 hours', 'tt_1296'),
(10, 3, 'Video', 'Mixing vocals like the pros: a free plugin chain', NOW() - INTERVAL '3 days 18 hours', 'yt_1333'),
(11, 6, 'Post', 'Component hierarchy rules for high-conversion SaaS landing pages', NOW() - INTERVAL '44 days 11 hours', 'ig_1370'),
(12, 6, 'Reel', 'Micro-interactions in Figma using Smart Animate', NOW() - INTERVAL '29 days 16 hours', 'ig_1407'),
(13, 7, 'Video', 'Design system from scratch: tokens, variants & auto-layout', NOW() - INTERVAL '22 days 9 hours', 'yt_1444'),
(14, 6, 'Carousel', 'Before/After: redesigning a banking app onboarding', NOW() - INTERVAL '9 days 14 hours', 'ig_1481'),
(15, 8, 'Video', 'Top 5 mouse sensors in 2026: latency & accuracy tested', NOW() - INTERVAL '52 days 19 hours', 'yt_1518'),
(16, 9, 'Short', 'Razer Viper V3 Pro unboxing in 15 seconds', NOW() - INTERVAL '33 days 12 hours', 'tt_1555'),
(17, 9, 'Short', '1v5 clutch with a 49g mouse 😤', NOW() - INTERVAL '27 days 17 hours', 'tt_1592'),
(18, 8, 'Video', 'Valorant crosshair science — what pros actually use', NOW() - INTERVAL '15 days 10 hours', 'yt_1629'),
(19, 11, 'Video', 'Full-body home workout — no equipment, 20 minutes', NOW() - INTERVAL '46 days 15 hours', 'yt_1666'),
(20, 10, 'Reel', '5-minute calisthenics core blast for explosive endurance', NOW() - INTERVAL '32 days 20 hours', 'ig_1703'),
(21, 10, 'Reel', 'Testing Nike Air Velocity on a 10K tempo run', NOW() - INTERVAL '10 days 13 hours', 'ig_1740'),
(22, 10, 'Carousel', 'High-protein vegetarian meal prep for the week', NOW() - INTERVAL '4 days 18 hours', 'ig_1777'),
(23, 12, 'Reel', 'Acoustic cover of ''Tum Hi Ho'' at 2am', NOW() - INTERVAL '70 days 11 hours', 'ig_1814'),
(24, 13, 'Short', 'Original song snippet — ''Monsoon Letters'' 🌧️', NOW() - INTERVAL '41 days 16 hours', 'tt_1851'),
(25, 12, 'Reel', '''Monsoon Letters'' full chorus — you asked for it', NOW() - INTERVAL '25 days 9 hours', 'ig_1888'),
(26, 13, 'Short', 'Singing strangers'' song requests on the metro', NOW() - INTERVAL '7 days 14 hours', 'tt_1925'),
(27, 15, 'Video', '3 days in Hampi on a budget', NOW() - INTERVAL '55 days 19 hours', 'yt_1962'),
(28, 14, 'Reel', '₹100 street food challenge in Goa', NOW() - INTERVAL '39 days 12 hours', 'ig_1999'),
(29, 14, 'Carousel', 'Best cafés in Panjim for remote work', NOW() - INTERVAL '16 days 17 hours', 'ig_2036'),
(30, 16, 'Short', 'When the professor says ''this won''t be on the exam''', NOW() - INTERVAL '36 days 10 hours', 'tt_2073'),
(31, 16, 'Short', 'Types of people in a group project', NOW() - INTERVAL '19 days 15 hours', 'tt_2110'),
(32, 17, 'Reel', 'DBMS viva in 30 seconds 💀', NOW() - INTERVAL '5 days 20 hours', 'ig_2147'),
(33, 17, 'Reel', 'POV: the WiFi dies during your project demo', NOW() - INTERVAL '2 days 13 hours', 'ig_2184'),
(34, 2, 'Carousel', 'ACID properties explained with a bank transfer — save for exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '2 days 17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2221'),
(35, 1, 'Video', 'I built a Notion clone with PostgreSQL row-level security', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '5 days 18 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2258'),
(36, 5, 'Short', 'Flipping a Bollywood sample live — part 2', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 days 19 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_2295'),
(37, 6, 'Reel', 'Redesigning the college ERP portal in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '3 days 17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2332'),
(38, 1, 'Short', 'I replaced my ORM with raw SQL. Here is what happened', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '138 days' + INTERVAL '20 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2369'),
(39, 1, 'Video', 'Vector search inside Postgres with pgvector', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '137 days' + INTERVAL '8 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2406'),
(40, 1, 'Short', 'Rate limiting an API in 20 lines', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '64 days' + INTERVAL '18 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2443'),
(41, 1, 'Video', 'Next.js server actions vs route handlers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '156 days' + INTERVAL '19 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2480'),
(42, 1, 'Short', 'Debugging a slow query live', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '119 days' + INTERVAL '20 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2517'),
(43, 1, 'Short', 'Designing a schema for a SaaS app', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '50 days' + INTERVAL '18 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2554'),
(44, 1, 'Short', 'Why your JOIN returns duplicate rows', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '119 days' + INTERVAL '21 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2591'),
(45, 2, 'Reel', 'Vector search inside Postgres with pgvector', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '72 days' + INTERVAL '8 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2628'),
(46, 2, 'Carousel', 'Rate limiting an API in 20 lines', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '84 days' + INTERVAL '19 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2665'),
(47, 2, 'Reel', 'Next.js server actions vs route handlers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '119 days' + INTERVAL '11 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2702'),
(48, 2, 'Post', 'Debugging a slow query live', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '107 days' + INTERVAL '19 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2739'),
(49, 2, 'Reel', 'Designing a schema for a SaaS app', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '20 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2776'),
(50, 2, 'Carousel', 'Why your JOIN returns duplicate rows', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '59 days' + INTERVAL '20 hours 43 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2813'),
(51, 2, 'Reel', 'Building a RAG chatbot over my notes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '77 days' + INTERVAL '18 hours 50 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2850'),
(52, 2, 'Post', 'Postgres EXPLAIN ANALYZE, read like a pro', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '28 days' + INTERVAL '19 hours 57 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2887'),
(53, 2, 'Carousel', 'I replaced my ORM with raw SQL. Here is what happened', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '37 days' + INTERVAL '8 hours 4 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2924'),
(54, 3, 'Video', '808 glide tutorial, the right way', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '122 days' + INTERVAL '23 hours 11 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2961'),
(55, 3, 'Short', 'Reacting to your beats, part 4', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '13 hours 18 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2998'),
(56, 3, 'Short', 'Sidechain explained with a pillow', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '22 days' + INTERVAL '13 hours 25 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3035'),
(57, 3, 'Short', 'Free sample pack drop 🎁', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '140 days' + INTERVAL '13 hours 32 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3072'),
(58, 3, 'Short', 'Making a beat for a stranger on the street', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '156 days' + INTERVAL '20 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3109'),
(59, 3, 'Video', 'Mixing on headphones only: myth or not?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '137 days' + INTERVAL '8 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3146'),
(60, 3, 'Video', 'Lo-fi beat from a rainy window recording', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '33 days' + INTERVAL '21 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3183'),
(61, 3, 'Video', 'Drum bus processing in 45 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '126 days' + INTERVAL '19 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3220'),
(62, 4, 'Reel', 'Reacting to your beats, part 4', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '72 days' + INTERVAL '20 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3257'),
(63, 4, 'Post', 'Sidechain explained with a pillow', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '156 days' + INTERVAL '13 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3294'),
(64, 4, 'Carousel', 'Free sample pack drop 🎁', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '73 days' + INTERVAL '20 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3331'),
(65, 4, 'Post', 'Making a beat for a stranger on the street', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '152 days' + INTERVAL '21 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3368'),
(66, 4, 'Reel', 'Mixing on headphones only: myth or not?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '116 days' + INTERVAL '13 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3405'),
(67, 4, 'Post', 'Lo-fi beat from a rainy window recording', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '149 days' + INTERVAL '13 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3442'),
(68, 4, 'Reel', 'Drum bus processing in 45 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '157 days' + INTERVAL '17 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3479'),
(69, 5, 'Short', 'Sidechain explained with a pillow', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '67 days' + INTERVAL '11 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3516'),
(70, 5, 'Short', 'Free sample pack drop 🎁', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '58 days' + INTERVAL '13 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3553'),
(71, 5, 'Short', 'Making a beat for a stranger on the street', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '139 days' + INTERVAL '18 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3590'),
(72, 5, 'Short', 'Mixing on headphones only: myth or not?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '110 days' + INTERVAL '18 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3627'),
(73, 5, 'Short', 'Lo-fi beat from a rainy window recording', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '38 days' + INTERVAL '23 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3664'),
(74, 5, 'Short', 'Drum bus processing in 45 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '141 days' + INTERVAL '20 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3701'),
(75, 5, 'Short', 'Making a hook from one vocal chop', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '153 days' + INTERVAL '21 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3738'),
(76, 5, 'Short', '808 glide tutorial, the right way', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '136 days' + INTERVAL '18 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3775'),
(77, 5, 'Short', 'Reacting to your beats, part 4', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '23 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_3812'),
(78, 6, 'Post', 'Variables in Figma, explained simply', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '67 days' + INTERVAL '13 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3849'),
(79, 6, 'Reel', 'From wireframe to hi-fi in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '47 days' + INTERVAL '13 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3886'),
(80, 6, 'Carousel', 'Icon grid basics', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '107 days' + INTERVAL '21 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3923'),
(81, 6, 'Carousel', 'Fixing a cluttered dashboard in 3 moves', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '97 days' + INTERVAL '19 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3960'),
(82, 6, 'Carousel', 'Auto-layout tricks nobody shows you', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '18 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3997'),
(83, 6, 'Post', 'Redesigning a food-delivery checkout (concept)', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '121 days' + INTERVAL '18 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4034'),
(84, 7, 'Video', 'From wireframe to hi-fi in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '89 days' + INTERVAL '17 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4071'),
(85, 7, 'Short', 'Icon grid basics', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '162 days' + INTERVAL '20 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4108'),
(86, 7, 'Video', 'Fixing a cluttered dashboard in 3 moves', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '93 days' + INTERVAL '18 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4145'),
(87, 7, 'Video', 'Auto-layout tricks nobody shows you', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '47 days' + INTERVAL '23 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4182'),
(88, 7, 'Short', 'Redesigning a food-delivery checkout (concept)', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '18 days' + INTERVAL '19 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4219'),
(89, 7, 'Short', 'Typography scale cheat sheet', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '124 days' + INTERVAL '21 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4256'),
(90, 7, 'Short', 'Colour contrast rules for dark mode', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '41 days' + INTERVAL '8 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4293'),
(91, 8, 'Short', 'Tournament day vlog', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '159 days' + INTERVAL '20 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4330'),
(92, 8, 'Short', 'Aim training routine I use every day', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '103 days' + INTERVAL '23 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4367'),
(93, 8, 'Video', 'Ranking every budget mouse under ₹3K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '86 days' + INTERVAL '11 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4404'),
(94, 8, 'Short', 'Clutch or kick? You decide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '121 days' + INTERVAL '20 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4441'),
(95, 8, 'Video', 'Pro settings I copied for a week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '62 days' + INTERVAL '8 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4478'),
(96, 8, 'Short', 'Ace on Ascent, full breakdown', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '57 days' + INTERVAL '20 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4515'),
(97, 8, 'Short', '240Hz vs 360Hz blind test', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '74 days' + INTERVAL '8 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4552'),
(98, 8, 'Short', 'How to stop panic spraying', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '123 days' + INTERVAL '20 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4589'),
(99, 8, 'Video', 'Keyboard sound test: 5 switches', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '134 days' + INTERVAL '13 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4626'),
(100, 9, 'Short', 'Aim training routine I use every day', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '110 days' + INTERVAL '19 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4663'),
(101, 9, 'Short', 'Ranking every budget mouse under ₹3K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '143 days' + INTERVAL '20 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4700'),
(102, 9, 'Short', 'Clutch or kick? You decide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '45 days' + INTERVAL '19 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4737'),
(103, 9, 'Short', 'Pro settings I copied for a week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '153 days' + INTERVAL '20 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4774'),
(104, 9, 'Short', 'Ace on Ascent, full breakdown', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '104 days' + INTERVAL '23 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4811'),
(105, 9, 'Short', '240Hz vs 360Hz blind test', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '16 days' + INTERVAL '20 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4848'),
(106, 9, 'Short', 'How to stop panic spraying', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '135 days' + INTERVAL '21 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_4885'),
(107, 10, 'Post', 'First muscle-up progression', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '114 days' + INTERVAL '20 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4922'),
(108, 10, 'Reel', 'What I eat in a day: 140g protein, veg', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '120 days' + INTERVAL '13 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4959'),
(109, 10, 'Reel', 'Running form fixes that saved my knees', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '58 days' + INTERVAL '13 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4996'),
(110, 10, 'Reel', 'Push day without a gym', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '34 days' + INTERVAL '11 hours 43 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5033'),
(111, 10, 'Reel', '5K under 25 minutes: training plan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '69 days' + INTERVAL '8 hours 50 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5070'),
(112, 10, 'Reel', 'Handstand drills for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '105 days' + INTERVAL '13 hours 57 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5107'),
(113, 10, 'Post', 'Recovery day routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '61 days' + INTERVAL '19 hours 4 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5144'),
(114, 10, 'Carousel', 'Budget gym bag essentials', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '59 days' + INTERVAL '8 hours 11 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5181'),
(115, 10, 'Reel', '10-minute mobility routine for desk workers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '45 days' + INTERVAL '20 hours 18 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5218'),
(116, 11, 'Short', 'What I eat in a day: 140g protein, veg', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '11 hours 25 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5255'),
(117, 11, 'Short', 'Running form fixes that saved my knees', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '21 hours 32 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5292'),
(118, 11, 'Video', 'Push day without a gym', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '24 days' + INTERVAL '20 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5329'),
(119, 11, 'Video', '5K under 25 minutes: training plan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '21 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5366'),
(120, 11, 'Short', 'Handstand drills for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '93 days' + INTERVAL '13 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5403'),
(121, 11, 'Video', 'Recovery day routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '21 days' + INTERVAL '11 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5440'),
(122, 12, 'Carousel', 'Original: ''Paper Boats'' demo', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '125 days' + INTERVAL '21 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5477'),
(123, 12, 'Reel', 'Singing at a Pune café open mic', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '161 days' + INTERVAL '20 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5514'),
(124, 12, 'Carousel', 'You sent lyrics, I made a chorus', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '30 days' + INTERVAL '8 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5551'),
(125, 12, 'Post', 'Acoustic mashup of 3 Arijit songs', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '86 days' + INTERVAL '18 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5588'),
(126, 12, 'Reel', 'The vocal warm-up I do before every take', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '75 days' + INTERVAL '20 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5625'),
(127, 12, 'Reel', 'Metro sessions: the encore', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '131 days' + INTERVAL '13 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5662'),
(128, 12, 'Post', 'Late-night cover request, round 3', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '23 days' + INTERVAL '19 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5699'),
(129, 12, 'Carousel', 'Writing a song in 30 minutes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '86 days' + INTERVAL '20 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5736'),
(130, 12, 'Post', 'Harmonising with myself on a loop pedal', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '90 days' + INTERVAL '18 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5773'),
(131, 13, 'Short', 'Singing at a Pune café open mic', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '96 days' + INTERVAL '8 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5810'),
(132, 13, 'Short', 'You sent lyrics, I made a chorus', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '106 days' + INTERVAL '11 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5847'),
(133, 13, 'Short', 'Acoustic mashup of 3 Arijit songs', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '79 days' + INTERVAL '20 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5884'),
(134, 13, 'Short', 'The vocal warm-up I do before every take', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '154 days' + INTERVAL '13 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5921'),
(135, 13, 'Short', 'Metro sessions: the encore', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '116 days' + INTERVAL '8 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5958'),
(136, 13, 'Short', 'Late-night cover request, round 3', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '113 days' + INTERVAL '21 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_5995'),
(137, 13, 'Short', 'Writing a song in 30 minutes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '101 days' + INTERVAL '17 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6032'),
(138, 13, 'Short', 'Harmonising with myself on a loop pedal', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '86 days' + INTERVAL '20 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6069'),
(139, 13, 'Short', 'Original: ''Paper Boats'' demo', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '124 days' + INTERVAL '8 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6106'),
(140, 14, 'Post', 'Packing list for a ₹5K weekend', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '42 days' + INTERVAL '19 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6143'),
(141, 14, 'Carousel', 'Chai spots in Fontainhas', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '42 days' + INTERVAL '23 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6180'),
(142, 14, 'Post', 'Monsoon trek to Dudhsagar', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '81 days' + INTERVAL '11 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6217'),
(143, 14, 'Reel', 'Cheapest stays in North Goa', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '23 days' + INTERVAL '13 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6254'),
(144, 14, 'Post', 'Goa fish thali under ₹200', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '82 days' + INTERVAL '19 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6291'),
(145, 14, 'Reel', 'Hidden beaches near Palolem', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '53 days' + INTERVAL '8 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6328'),
(146, 14, 'Reel', 'Trying every bebinca in Margao', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '34 days' + INTERVAL '19 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6365'),
(147, 14, 'Post', 'Overnight bus to Gokarna: worth it?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '74 days' + INTERVAL '19 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6402'),
(148, 15, 'Video', 'Chai spots in Fontainhas', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '48 days' + INTERVAL '23 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6439'),
(149, 15, 'Video', 'Monsoon trek to Dudhsagar', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '110 days' + INTERVAL '17 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6476'),
(150, 15, 'Short', 'Cheapest stays in North Goa', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '60 days' + INTERVAL '8 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6513'),
(151, 15, 'Short', 'Goa fish thali under ₹200', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '31 days' + INTERVAL '17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6550'),
(152, 15, 'Video', 'Hidden beaches near Palolem', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '59 days' + INTERVAL '11 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6587'),
(153, 15, 'Video', 'Trying every bebinca in Margao', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '23 days' + INTERVAL '20 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6624'),
(154, 15, 'Short', 'Overnight bus to Gokarna: worth it?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '131 days' + INTERVAL '19 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6661'),
(155, 15, 'Short', 'Street momos ranked', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '114 days' + INTERVAL '11 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6698'),
(156, 16, 'Short', 'POV: you are the group project leader', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '48 days' + INTERVAL '20 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6735'),
(157, 16, 'Short', 'Canteen queue survival guide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '40 days' + INTERVAL '8 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6772'),
(158, 16, 'Short', 'When the attendance is 74.9%', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '14 days' + INTERVAL '18 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6809'),
(159, 16, 'Short', 'Types of people at a hackathon', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '110 days' + INTERVAL '8 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6846'),
(160, 16, 'Short', 'Me explaining my code in a viva', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '108 days' + INTERVAL '8 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6883'),
(161, 16, 'Short', 'Hostel mess on a Sunday', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '68 days' + INTERVAL '20 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6920'),
(162, 16, 'Short', 'Group chat at 3 AM before exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '120 days' + INTERVAL '20 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6957'),
(163, 16, 'Short', 'When the teacher says ''any doubts?''', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '142 days' + INTERVAL '11 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'tt_6994'),
(164, 17, 'Reel', 'Canteen queue survival guide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '39 days' + INTERVAL '8 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7031'),
(165, 17, 'Post', 'When the attendance is 74.9%', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '129 days' + INTERVAL '17 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7068'),
(166, 17, 'Carousel', 'Types of people at a hackathon', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '73 days' + INTERVAL '21 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7105'),
(167, 17, 'Reel', 'Me explaining my code in a viva', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '77 days' + INTERVAL '21 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7142'),
(168, 17, 'Carousel', 'Hostel mess on a Sunday', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '36 days' + INTERVAL '13 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7179'),
(169, 17, 'Carousel', 'Group chat at 3 AM before exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '20 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7216');
SELECT setval('content_content_id_seq', 169);

-- 8. ENGAGEMENT METRICS  (snapshots: day 1 ≈ 35%, day 7 ≈ 80%, latest = 100%)
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at) VALUES
(1, 29470, 2181, 168, 312, 737, NOW() - INTERVAL '47 days'),
(1, 67360, 4985, 384, 714, 1684, NOW() - INTERVAL '41 days'),
(1, 84200, 6231, 480, 893, 2105, NOW() - INTERVAL '18 days'),
(2, 40250, 3099, 68, 419, 1489, NOW() - INTERVAL '39 days'),
(2, 92000, 7084, 156, 957, 3404, NOW() - INTERVAL '33 days'),
(2, 115000, 8855, 196, 1196, 4255, NOW() - INTERVAL '10 days'),
(3, 13650, 1106, 49, 143, 642, NOW() - INTERVAL '36 days'),
(3, 31200, 2527, 112, 328, 1466, NOW() - INTERVAL '30 days'),
(3, 39000, 3159, 140, 410, 1833, NOW() - INTERVAL '7 days'),
(4, 49700, 3578, 104, 646, 3032, NOW() - INTERVAL '11 days'),
(4, 113600, 8179, 239, 1477, 6930, NOW() - INTERVAL '5 days'),
(4, 142000, 10224, 298, 1846, 8662, date_trunc('hour', NOW())),
(5, 20300, 1786, 81, 426, 2395, NOW() - INTERVAL '5 days'),
(5, 58000, 5104, 232, 1218, 6844, date_trunc('hour', NOW())),
(6, 34300, 3293, 250, 508, 1132, NOW() - INTERVAL '50 days'),
(6, 78400, 7526, 572, 1160, 2587, NOW() - INTERVAL '44 days'),
(6, 98000, 9408, 715, 1450, 3234, NOW() - INTERVAL '21 days'),
(7, 101500, 8526, 639, 2375, 3248, NOW() - INTERVAL '33 days'),
(7, 232000, 19488, 1462, 5429, 7424, NOW() - INTERVAL '27 days'),
(7, 290000, 24360, 1827, 6786, 9280, NOW() - INTERVAL '4 days'),
(8, 61600, 5606, 357, 1663, 1786, NOW() - INTERVAL '19 days'),
(8, 140800, 12813, 817, 3802, 4083, NOW() - INTERVAL '13 days'),
(8, 176000, 16016, 1021, 4752, 5104, date_trunc('hour', NOW())),
(9, 119000, 10353, 845, 3689, 4165, NOW() - INTERVAL '7 days'),
(9, 272000, 23664, 1931, 8432, 9520, NOW() - INTERVAL '1 days'),
(9, 340000, 29580, 2414, 10540, 11900, date_trunc('hour', NOW())),
(10, 14350, 976, 129, 115, 746, NOW() - INTERVAL '2 days'),
(10, 41000, 2788, 369, 328, 2132, date_trunc('hour', NOW())),
(11, 17850, 1464, 73, 203, 1089, NOW() - INTERVAL '43 days'),
(11, 40800, 3346, 167, 465, 2489, NOW() - INTERVAL '37 days'),
(11, 51000, 4182, 209, 581, 3111, NOW() - INTERVAL '14 days'),
(12, 31150, 2741, 137, 386, 1962, NOW() - INTERVAL '28 days'),
(12, 71200, 6266, 313, 883, 4486, NOW() - INTERVAL '22 days'),
(12, 89000, 7832, 392, 1104, 5607, date_trunc('hour', NOW())),
(13, 12600, 895, 105, 76, 605, NOW() - INTERVAL '21 days'),
(13, 28800, 2045, 239, 173, 1382, NOW() - INTERVAL '15 days'),
(13, 36000, 2556, 299, 216, 1728, date_trunc('hour', NOW())),
(14, 39200, 3685, 243, 745, 3175, NOW() - INTERVAL '8 days'),
(14, 89600, 8422, 556, 1702, 7258, NOW() - INTERVAL '2 days'),
(14, 112000, 10528, 694, 2128, 9072, date_trunc('hour', NOW())),
(15, 58800, 4998, 312, 682, 1000, NOW() - INTERVAL '51 days'),
(15, 134400, 11424, 712, 1559, 2285, NOW() - INTERVAL '45 days'),
(15, 168000, 14280, 890, 1949, 2856, NOW() - INTERVAL '22 days'),
(16, 98000, 6958, 402, 1470, 1176, NOW() - INTERVAL '32 days'),
(16, 224000, 15904, 918, 3360, 2688, NOW() - INTERVAL '26 days'),
(16, 280000, 19880, 1148, 4200, 3360, NOW() - INTERVAL '3 days'),
(17, 213500, 19856, 1452, 5978, 2349, NOW() - INTERVAL '26 days'),
(17, 488000, 45384, 3318, 13664, 5368, NOW() - INTERVAL '20 days'),
(17, 610000, 56730, 4148, 17080, 6710, date_trunc('hour', NOW())),
(18, 43400, 3429, 308, 425, 1476, NOW() - INTERVAL '14 days'),
(18, 99200, 7837, 704, 972, 3373, NOW() - INTERVAL '8 days'),
(18, 124000, 9796, 880, 1215, 4216, date_trunc('hour', NOW())),
(19, 23450, 1501, 94, 211, 1219, NOW() - INTERVAL '45 days'),
(19, 53600, 3430, 214, 482, 2787, NOW() - INTERVAL '39 days'),
(19, 67000, 4288, 268, 603, 3484, NOW() - INTERVAL '16 days'),
(20, 32200, 2834, 119, 322, 1578, NOW() - INTERVAL '31 days'),
(20, 73600, 6477, 272, 736, 3606, NOW() - INTERVAL '25 days'),
(20, 92000, 8096, 340, 920, 4508, NOW() - INTERVAL '2 days'),
(21, 51800, 4299, 300, 622, 1761, NOW() - INTERVAL '9 days'),
(21, 118400, 9827, 687, 1421, 4026, NOW() - INTERVAL '3 days'),
(21, 148000, 12284, 858, 1776, 5032, date_trunc('hour', NOW())),
(22, 21350, 1687, 105, 342, 2391, NOW() - INTERVAL '3 days'),
(22, 61000, 4819, 299, 976, 6832, date_trunc('hour', NOW())),
(23, 3150, 347, 38, 47, 126, NOW() - INTERVAL '69 days'),
(23, 7200, 792, 86, 108, 288, NOW() - INTERVAL '63 days'),
(23, 9000, 990, 108, 135, 360, NOW() - INTERVAL '40 days'),
(24, 77000, 9317, 1001, 3157, 4004, NOW() - INTERVAL '40 days'),
(24, 176000, 21296, 2288, 7216, 9152, NOW() - INTERVAL '34 days'),
(24, 220000, 26620, 2860, 9020, 11440, NOW() - INTERVAL '11 days'),
(25, 108500, 13888, 1628, 4232, 6619, NOW() - INTERVAL '24 days'),
(25, 248000, 31744, 3720, 9672, 15128, NOW() - INTERVAL '18 days'),
(25, 310000, 39680, 4650, 12090, 18910, date_trunc('hour', NOW())),
(26, 168000, 19992, 2688, 7560, 7224, NOW() - INTERVAL '6 days'),
(26, 384000, 45696, 6144, 17280, 16512, NOW() - INTERVAL '0 days'),
(26, 480000, 57120, 7680, 21600, 20640, date_trunc('hour', NOW())),
(27, 7700, 470, 54, 62, 293, NOW() - INTERVAL '54 days'),
(27, 17600, 1074, 123, 141, 669, NOW() - INTERVAL '48 days'),
(27, 22000, 1342, 154, 176, 836, NOW() - INTERVAL '25 days'),
(28, 18900, 1474, 113, 246, 775, NOW() - INTERVAL '38 days'),
(28, 43200, 3370, 259, 562, 1771, NOW() - INTERVAL '32 days'),
(28, 54000, 4212, 324, 702, 2214, NOW() - INTERVAL '9 days'),
(29, 13300, 878, 67, 146, 1184, NOW() - INTERVAL '15 days'),
(29, 30400, 2006, 152, 334, 2706, NOW() - INTERVAL '9 days'),
(29, 38000, 2508, 190, 418, 3382, date_trunc('hour', NOW())),
(30, 147000, 14994, 1176, 7056, 1323, NOW() - INTERVAL '35 days'),
(30, 336000, 34272, 2688, 16128, 3024, NOW() - INTERVAL '29 days'),
(30, 420000, 42840, 3360, 20160, 3780, NOW() - INTERVAL '6 days'),
(31, 178500, 19100, 1606, 9282, 1785, NOW() - INTERVAL '18 days'),
(31, 408000, 43656, 3672, 21216, 4080, NOW() - INTERVAL '12 days'),
(31, 510000, 54570, 4590, 26520, 5100, date_trunc('hour', NOW())),
(32, 91000, 10192, 1001, 5551, 1274, NOW() - INTERVAL '4 days'),
(32, 260000, 29120, 2860, 15860, 3640, date_trunc('hour', NOW())),
(33, 33600, 3293, 302, 1445, 269, NOW() - INTERVAL '1 days'),
(33, 96000, 9408, 864, 4128, 768, date_trunc('hour', NOW())),
(38, 33209, 2929, 225, 721, 748, NOW() - INTERVAL '137 days'),
(38, 75906, 6695, 514, 1649, 1710, NOW() - INTERVAL '131 days'),
(38, 94883, 8368, 643, 2061, 2137, NOW() - INTERVAL '108 days'),
(39, 11472, 909, 75, 57, 148, NOW() - INTERVAL '136 days'),
(39, 26222, 2078, 172, 131, 338, NOW() - INTERVAL '130 days'),
(39, 32778, 2598, 215, 164, 422, NOW() - INTERVAL '107 days'),
(40, 16503, 1571, 83, 432, 417, NOW() - INTERVAL '63 days'),
(40, 37722, 3592, 191, 987, 952, NOW() - INTERVAL '57 days'),
(40, 47152, 4490, 238, 1234, 1190, NOW() - INTERVAL '34 days'),
(41, 13551, 1032, 78, 110, 230, NOW() - INTERVAL '155 days'),
(41, 30973, 2360, 179, 252, 525, NOW() - INTERVAL '149 days'),
(41, 38716, 2949, 223, 315, 656, NOW() - INTERVAL '126 days'),
(42, 46051, 2895, 156, 1056, 1521, NOW() - INTERVAL '118 days'),
(42, 105259, 6617, 356, 2413, 3476, NOW() - INTERVAL '112 days'),
(42, 131574, 8271, 445, 3016, 4345, NOW() - INTERVAL '89 days'),
(43, 22777, 2015, 104, 299, 364, NOW() - INTERVAL '49 days'),
(43, 52062, 4606, 238, 683, 833, NOW() - INTERVAL '43 days'),
(43, 65077, 5758, 297, 854, 1041, NOW() - INTERVAL '20 days'),
(44, 25557, 1762, 161, 525, 787, NOW() - INTERVAL '118 days'),
(44, 58417, 4028, 368, 1200, 1798, NOW() - INTERVAL '112 days'),
(44, 73021, 5035, 460, 1499, 2248, NOW() - INTERVAL '89 days'),
(45, 14387, 1120, 93, 431, 499, NOW() - INTERVAL '71 days'),
(45, 32886, 2560, 212, 985, 1141, NOW() - INTERVAL '65 days'),
(45, 41107, 3200, 265, 1231, 1427, NOW() - INTERVAL '42 days'),
(46, 8238, 690, 58, 35, 900, NOW() - INTERVAL '83 days'),
(46, 18829, 1577, 132, 79, 2057, NOW() - INTERVAL '77 days'),
(46, 23536, 1971, 164, 99, 2571, NOW() - INTERVAL '54 days'),
(47, 12096, 684, 49, 146, 174, NOW() - INTERVAL '118 days'),
(47, 27647, 1562, 112, 334, 397, NOW() - INTERVAL '112 days'),
(47, 34559, 1953, 140, 417, 497, NOW() - INTERVAL '89 days'),
(48, 5224, 263, 17, 22, 108, NOW() - INTERVAL '106 days'),
(48, 11940, 600, 39, 51, 246, NOW() - INTERVAL '100 days'),
(48, 14925, 750, 49, 64, 308, NOW() - INTERVAL '77 days'),
(49, 9859, 809, 80, 205, 359, NOW() - INTERVAL '54 days'),
(49, 22534, 1849, 183, 469, 820, NOW() - INTERVAL '48 days'),
(49, 28168, 2312, 229, 587, 1025, NOW() - INTERVAL '25 days'),
(50, 9048, 483, 31, 75, 706, NOW() - INTERVAL '58 days'),
(50, 20681, 1104, 70, 171, 1614, NOW() - INTERVAL '52 days'),
(50, 25851, 1380, 88, 213, 2018, NOW() - INTERVAL '29 days'),
(51, 15090, 835, 104, 402, 523, NOW() - INTERVAL '76 days'),
(51, 34492, 1908, 237, 919, 1196, NOW() - INTERVAL '70 days'),
(51, 43115, 2385, 297, 1149, 1494, NOW() - INTERVAL '47 days'),
(52, 9151, 574, 64, 68, 351, NOW() - INTERVAL '27 days'),
(52, 20917, 1311, 146, 156, 802, NOW() - INTERVAL '21 days'),
(52, 26146, 1639, 182, 195, 1002, date_trunc('hour', NOW())),
(53, 5557, 352, 39, 46, 558, NOW() - INTERVAL '36 days'),
(53, 12701, 804, 89, 105, 1276, NOW() - INTERVAL '30 days'),
(53, 15876, 1005, 111, 131, 1594, NOW() - INTERVAL '7 days'),
(54, 6016, 582, 25, 71, 84, NOW() - INTERVAL '121 days'),
(54, 13750, 1329, 56, 163, 193, NOW() - INTERVAL '115 days'),
(54, 17188, 1662, 70, 204, 241, NOW() - INTERVAL '92 days'),
(55, 29820, 2881, 148, 564, 576, NOW() - INTERVAL '50 days'),
(55, 68161, 6586, 338, 1289, 1315, NOW() - INTERVAL '44 days'),
(55, 85201, 8233, 422, 1612, 1644, NOW() - INTERVAL '21 days'),
(56, 35953, 3173, 303, 574, 682, NOW() - INTERVAL '21 days'),
(56, 82178, 7253, 692, 1312, 1558, NOW() - INTERVAL '15 days'),
(56, 102722, 9067, 865, 1640, 1947, date_trunc('hour', NOW())),
(57, 43572, 2733, 232, 1277, 1260, NOW() - INTERVAL '139 days'),
(57, 99593, 6246, 531, 2918, 2880, NOW() - INTERVAL '133 days'),
(57, 124491, 7807, 664, 3648, 3599, NOW() - INTERVAL '110 days'),
(58, 26458, 2338, 171, 327, 912, NOW() - INTERVAL '155 days'),
(58, 60475, 5344, 390, 746, 2086, NOW() - INTERVAL '149 days'),
(58, 75594, 6680, 488, 933, 2607, NOW() - INTERVAL '126 days'),
(59, 16522, 1106, 114, 146, 335, NOW() - INTERVAL '136 days'),
(59, 37764, 2529, 260, 333, 765, NOW() - INTERVAL '130 days'),
(59, 47205, 3161, 325, 416, 956, NOW() - INTERVAL '107 days'),
(60, 7622, 602, 38, 42, 247, NOW() - INTERVAL '32 days'),
(60, 17422, 1376, 86, 97, 564, NOW() - INTERVAL '26 days'),
(60, 21777, 1719, 107, 121, 705, NOW() - INTERVAL '3 days'),
(61, 24921, 2462, 149, 276, 369, NOW() - INTERVAL '125 days'),
(61, 56963, 5627, 340, 632, 843, NOW() - INTERVAL '119 days'),
(61, 71204, 7033, 425, 789, 1054, NOW() - INTERVAL '96 days'),
(62, 34736, 3230, 284, 966, 1266, NOW() - INTERVAL '71 days'),
(62, 79396, 7384, 649, 2207, 2894, NOW() - INTERVAL '65 days'),
(62, 99245, 9230, 811, 2759, 3617, NOW() - INTERVAL '42 days'),
(63, 12155, 892, 70, 89, 125, NOW() - INTERVAL '155 days'),
(63, 27782, 2040, 160, 204, 286, NOW() - INTERVAL '149 days'),
(63, 34728, 2550, 200, 255, 358, NOW() - INTERVAL '126 days'),
(64, 18993, 1062, 104, 163, 2134, NOW() - INTERVAL '72 days'),
(64, 43413, 2427, 238, 373, 4878, NOW() - INTERVAL '66 days'),
(64, 54266, 3033, 298, 466, 6098, NOW() - INTERVAL '43 days'),
(65, 15998, 875, 83, 104, 599, NOW() - INTERVAL '151 days'),
(65, 36566, 2000, 190, 239, 1368, NOW() - INTERVAL '145 days'),
(65, 45708, 2500, 237, 298, 1710, NOW() - INTERVAL '122 days'),
(66, 18530, 1027, 122, 492, 739, NOW() - INTERVAL '115 days'),
(66, 42355, 2347, 279, 1125, 1688, NOW() - INTERVAL '109 days'),
(66, 52944, 2934, 349, 1407, 2111, NOW() - INTERVAL '86 days'),
(67, 13221, 1226, 85, 98, 333, NOW() - INTERVAL '148 days'),
(67, 30220, 2802, 194, 223, 760, NOW() - INTERVAL '142 days'),
(67, 37775, 3503, 243, 279, 951, NOW() - INTERVAL '119 days'),
(68, 27261, 2639, 237, 706, 780, NOW() - INTERVAL '156 days'),
(68, 62311, 6032, 541, 1614, 1782, NOW() - INTERVAL '150 days'),
(68, 77889, 7540, 677, 2018, 2228, NOW() - INTERVAL '127 days'),
(69, 41919, 2252, 243, 867, 608, NOW() - INTERVAL '66 days'),
(69, 95814, 5148, 555, 1982, 1389, NOW() - INTERVAL '60 days'),
(69, 119768, 6436, 693, 2477, 1736, NOW() - INTERVAL '37 days'),
(70, 24001, 1429, 193, 289, 403, NOW() - INTERVAL '57 days'),
(70, 54859, 3267, 442, 661, 920, NOW() - INTERVAL '51 days'),
(70, 68574, 4084, 553, 826, 1150, NOW() - INTERVAL '28 days'),
(71, 89860, 7894, 410, 2719, 3129, NOW() - INTERVAL '138 days'),
(71, 205395, 18043, 937, 6215, 7152, NOW() - INTERVAL '132 days'),
(71, 256744, 22554, 1172, 7769, 8939, NOW() - INTERVAL '109 days'),
(72, 100092, 8782, 809, 2849, 1828, NOW() - INTERVAL '109 days'),
(72, 228782, 20072, 1848, 6512, 4177, NOW() - INTERVAL '103 days'),
(72, 285977, 25091, 2310, 8140, 5222, NOW() - INTERVAL '80 days'),
(73, 65194, 3825, 408, 814, 1555, NOW() - INTERVAL '37 days'),
(73, 149015, 8743, 933, 1860, 3553, NOW() - INTERVAL '31 days'),
(73, 186269, 10929, 1166, 2325, 4442, NOW() - INTERVAL '8 days'),
(74, 86112, 4470, 346, 1163, 3202, NOW() - INTERVAL '140 days'),
(74, 196826, 10218, 792, 2659, 7319, NOW() - INTERVAL '134 days'),
(74, 246033, 12773, 990, 3324, 9149, NOW() - INTERVAL '111 days'),
(75, 75133, 5071, 632, 915, 2694, NOW() - INTERVAL '152 days'),
(75, 171733, 11591, 1444, 2091, 6158, NOW() - INTERVAL '146 days'),
(75, 214666, 14488, 1805, 2614, 7697, NOW() - INTERVAL '123 days'),
(76, 68446, 5465, 495, 1713, 2232, NOW() - INTERVAL '135 days'),
(76, 156449, 12491, 1131, 3916, 5102, NOW() - INTERVAL '129 days'),
(76, 195561, 15614, 1414, 4895, 6378, NOW() - INTERVAL '106 days'),
(77, 60755, 3613, 415, 1164, 2365, NOW() - INTERVAL '131 days'),
(77, 138868, 8259, 948, 2660, 5405, NOW() - INTERVAL '125 days'),
(77, 173585, 10324, 1185, 3324, 6756, NOW() - INTERVAL '102 days'),
(78, 6984, 358, 29, 75, 157, NOW() - INTERVAL '66 days'),
(78, 15964, 818, 67, 172, 358, NOW() - INTERVAL '60 days'),
(78, 19955, 1023, 84, 216, 448, NOW() - INTERVAL '37 days'),
(79, 16042, 1430, 62, 331, 265, NOW() - INTERVAL '46 days'),
(79, 36668, 3269, 141, 757, 606, NOW() - INTERVAL '40 days'),
(79, 45835, 4086, 176, 946, 757, NOW() - INTERVAL '17 days'),
(80, 9910, 939, 36, 52, 998, NOW() - INTERVAL '106 days'),
(80, 22650, 2147, 82, 118, 2280, NOW() - INTERVAL '100 days'),
(80, 28313, 2684, 102, 147, 2850, NOW() - INTERVAL '77 days'),
(81, 10458, 941, 53, 94, 1082, NOW() - INTERVAL '96 days'),
(81, 23903, 2151, 121, 214, 2474, NOW() - INTERVAL '90 days'),
(81, 29879, 2689, 152, 268, 3093, NOW() - INTERVAL '67 days'),
(82, 6962, 421, 40, 32, 608, NOW() - INTERVAL '55 days'),
(82, 15913, 963, 93, 74, 1390, NOW() - INTERVAL '49 days'),
(82, 19891, 1204, 116, 93, 1738, NOW() - INTERVAL '26 days'),
(83, 14484, 728, 111, 122, 265, NOW() - INTERVAL '120 days'),
(83, 33107, 1663, 254, 279, 606, NOW() - INTERVAL '114 days'),
(83, 41384, 2079, 317, 349, 757, NOW() - INTERVAL '91 days'),
(84, 4819, 407, 32, 48, 124, NOW() - INTERVAL '88 days'),
(84, 11015, 931, 72, 109, 284, NOW() - INTERVAL '82 days'),
(84, 13769, 1164, 90, 137, 355, NOW() - INTERVAL '59 days'),
(85, 12337, 1120, 87, 164, 259, NOW() - INTERVAL '161 days'),
(85, 28199, 2559, 199, 374, 593, NOW() - INTERVAL '155 days'),
(85, 35249, 3199, 248, 468, 741, NOW() - INTERVAL '132 days'),
(86, 3414, 259, 11, 31, 115, NOW() - INTERVAL '92 days'),
(86, 7804, 592, 24, 72, 263, NOW() - INTERVAL '86 days'),
(86, 9755, 740, 30, 90, 329, NOW() - INTERVAL '63 days'),
(87, 2210, 140, 16, 26, 27, NOW() - INTERVAL '46 days'),
(87, 5050, 319, 36, 59, 62, NOW() - INTERVAL '40 days'),
(87, 6313, 399, 45, 74, 78, NOW() - INTERVAL '17 days'),
(88, 6032, 309, 38, 110, 82, NOW() - INTERVAL '17 days'),
(88, 13788, 707, 87, 252, 187, NOW() - INTERVAL '11 days'),
(88, 17235, 883, 109, 316, 233, date_trunc('hour', NOW())),
(89, 17199, 1267, 78, 462, 426, NOW() - INTERVAL '123 days'),
(89, 39311, 2896, 179, 1057, 973, NOW() - INTERVAL '117 days'),
(89, 49139, 3620, 223, 1321, 1217, NOW() - INTERVAL '94 days'),
(90, 9051, 658, 40, 261, 181, NOW() - INTERVAL '40 days'),
(90, 20687, 1504, 91, 597, 414, NOW() - INTERVAL '34 days'),
(90, 25859, 1880, 114, 747, 517, NOW() - INTERVAL '11 days'),
(91, 59552, 4284, 188, 1560, 1465, NOW() - INTERVAL '158 days'),
(91, 136119, 9791, 430, 3566, 3348, NOW() - INTERVAL '152 days'),
(91, 170149, 12239, 538, 4457, 4185, NOW() - INTERVAL '129 days'),
(92, 47787, 2630, 256, 765, 1785, NOW() - INTERVAL '102 days'),
(92, 109228, 6012, 586, 1748, 4079, NOW() - INTERVAL '96 days'),
(92, 136535, 7515, 732, 2185, 5099, NOW() - INTERVAL '73 days'),
(93, 14955, 1469, 61, 103, 200, NOW() - INTERVAL '85 days'),
(93, 34184, 3359, 140, 235, 457, NOW() - INTERVAL '79 days'),
(93, 42730, 4199, 176, 294, 571, NOW() - INTERVAL '56 days'),
(94, 113590, 6624, 390, 1606, 2540, NOW() - INTERVAL '120 days'),
(94, 259634, 15140, 892, 3670, 5806, NOW() - INTERVAL '114 days'),
(94, 324542, 18925, 1115, 4588, 7257, NOW() - INTERVAL '91 days'),
(95, 12265, 656, 74, 86, 350, NOW() - INTERVAL '61 days'),
(95, 28035, 1499, 170, 196, 799, NOW() - INTERVAL '55 days'),
(95, 35044, 1873, 213, 245, 999, NOW() - INTERVAL '32 days'),
(96, 64412, 6018, 391, 1715, 1270, NOW() - INTERVAL '56 days'),
(96, 147228, 13756, 895, 3919, 2903, NOW() - INTERVAL '50 days'),
(96, 184035, 17195, 1118, 4899, 3629, NOW() - INTERVAL '27 days'),
(97, 25838, 1931, 232, 347, 320, NOW() - INTERVAL '73 days'),
(97, 59058, 4413, 530, 792, 730, NOW() - INTERVAL '67 days'),
(97, 73822, 5516, 663, 990, 913, NOW() - INTERVAL '44 days'),
(98, 108602, 6239, 819, 3090, 1600, NOW() - INTERVAL '122 days'),
(98, 248233, 14261, 1873, 7062, 3657, NOW() - INTERVAL '116 days'),
(98, 310291, 17826, 2341, 8827, 4572, NOW() - INTERVAL '93 days'),
(99, 24945, 2196, 136, 291, 940, NOW() - INTERVAL '133 days'),
(99, 57016, 5019, 310, 665, 2149, NOW() - INTERVAL '127 days'),
(99, 71270, 6274, 387, 831, 2686, NOW() - INTERVAL '104 days'),
(100, 173556, 11183, 633, 5028, 3226, NOW() - INTERVAL '109 days'),
(100, 396700, 25562, 1446, 11493, 7375, NOW() - INTERVAL '103 days'),
(100, 495875, 31952, 1808, 14367, 9218, NOW() - INTERVAL '80 days'),
(101, 129171, 7645, 398, 2664, 4392, NOW() - INTERVAL '142 days'),
(101, 295247, 17474, 910, 6090, 10040, NOW() - INTERVAL '136 days'),
(101, 369059, 21843, 1138, 7612, 12549, NOW() - INTERVAL '113 days'),
(102, 118114, 6026, 629, 3726, 1274, NOW() - INTERVAL '44 days'),
(102, 269974, 13773, 1438, 8517, 2912, NOW() - INTERVAL '38 days'),
(102, 337468, 17216, 1798, 10646, 3640, NOW() - INTERVAL '15 days'),
(103, 137247, 13162, 818, 1737, 3306, NOW() - INTERVAL '152 days'),
(103, 313706, 30085, 1870, 3970, 7557, NOW() - INTERVAL '146 days'),
(103, 392133, 37606, 2338, 4963, 9446, NOW() - INTERVAL '123 days'),
(104, 123527, 6864, 954, 2262, 4742, NOW() - INTERVAL '103 days'),
(104, 282348, 15690, 2181, 5171, 10840, NOW() - INTERVAL '97 days'),
(104, 352935, 19612, 2726, 6463, 13549, NOW() - INTERVAL '74 days'),
(105, 143143, 13856, 492, 2934, 2141, NOW() - INTERVAL '15 days'),
(105, 327183, 31670, 1126, 6707, 4894, NOW() - INTERVAL '9 days'),
(105, 408979, 39587, 1407, 8384, 6118, date_trunc('hour', NOW())),
(106, 136317, 10865, 555, 4090, 5212, NOW() - INTERVAL '134 days'),
(106, 311581, 24835, 1268, 9350, 11913, NOW() - INTERVAL '128 days'),
(106, 389476, 31044, 1586, 11687, 14891, NOW() - INTERVAL '105 days'),
(107, 7800, 704, 47, 38, 158, NOW() - INTERVAL '113 days'),
(107, 17830, 1610, 109, 86, 361, NOW() - INTERVAL '107 days'),
(107, 22287, 2012, 136, 108, 451, NOW() - INTERVAL '84 days'),
(108, 20615, 1969, 140, 324, 680, NOW() - INTERVAL '119 days'),
(108, 47121, 4500, 320, 740, 1554, NOW() - INTERVAL '113 days'),
(108, 58901, 5625, 399, 925, 1942, NOW() - INTERVAL '90 days'),
(109, 24018, 1367, 74, 420, 641, NOW() - INTERVAL '57 days'),
(109, 54898, 3125, 170, 960, 1465, NOW() - INTERVAL '51 days'),
(109, 68622, 3906, 212, 1200, 1831, NOW() - INTERVAL '28 days'),
(110, 28225, 1794, 157, 455, 494, NOW() - INTERVAL '33 days'),
(110, 64514, 4100, 359, 1039, 1130, NOW() - INTERVAL '27 days'),
(110, 80643, 5125, 449, 1299, 1412, NOW() - INTERVAL '4 days'),
(111, 18329, 1057, 66, 388, 271, NOW() - INTERVAL '68 days'),
(111, 41895, 2416, 150, 888, 620, NOW() - INTERVAL '62 days'),
(111, 52369, 3020, 187, 1110, 775, NOW() - INTERVAL '39 days'),
(112, 19667, 1282, 98, 255, 585, NOW() - INTERVAL '104 days'),
(112, 44953, 2930, 224, 583, 1338, NOW() - INTERVAL '98 days'),
(112, 56191, 3662, 280, 729, 1672, NOW() - INTERVAL '75 days'),
(113, 9331, 659, 31, 85, 117, NOW() - INTERVAL '60 days'),
(113, 21329, 1505, 70, 195, 268, NOW() - INTERVAL '54 days'),
(113, 26661, 1882, 87, 244, 335, NOW() - INTERVAL '31 days'),
(114, 13587, 1265, 49, 112, 885, NOW() - INTERVAL '58 days'),
(114, 31057, 2892, 111, 256, 2022, NOW() - INTERVAL '52 days'),
(114, 38821, 3616, 139, 320, 2528, NOW() - INTERVAL '29 days'),
(115, 63517, 6064, 309, 980, 1056, NOW() - INTERVAL '44 days'),
(115, 145181, 13860, 707, 2240, 2414, NOW() - INTERVAL '38 days'),
(115, 181476, 17325, 884, 2800, 3018, NOW() - INTERVAL '15 days'),
(116, 23040, 1569, 203, 342, 896, NOW() - INTERVAL '131 days'),
(116, 52663, 3586, 463, 781, 2047, NOW() - INTERVAL '125 days'),
(116, 65829, 4483, 579, 976, 2559, NOW() - INTERVAL '102 days'),
(117, 19488, 1812, 148, 343, 406, NOW() - INTERVAL '54 days'),
(117, 44545, 4142, 339, 785, 928, NOW() - INTERVAL '48 days'),
(117, 55681, 5178, 424, 981, 1160, NOW() - INTERVAL '25 days'),
(118, 4897, 277, 31, 22, 59, NOW() - INTERVAL '23 days'),
(118, 11194, 633, 72, 50, 135, NOW() - INTERVAL '17 days'),
(118, 13992, 792, 89, 62, 169, date_trunc('hour', NOW())),
(119, 10188, 812, 47, 89, 194, NOW() - INTERVAL '54 days'),
(119, 23287, 1856, 108, 203, 444, NOW() - INTERVAL '48 days'),
(119, 29109, 2320, 135, 254, 555, NOW() - INTERVAL '25 days'),
(120, 18567, 1847, 124, 327, 510, NOW() - INTERVAL '92 days'),
(120, 42438, 4221, 284, 747, 1165, NOW() - INTERVAL '86 days'),
(120, 53048, 5277, 355, 933, 1457, NOW() - INTERVAL '63 days'),
(121, 5129, 397, 17, 59, 86, NOW() - INTERVAL '20 days'),
(121, 11722, 907, 40, 135, 196, NOW() - INTERVAL '14 days'),
(121, 14653, 1134, 50, 169, 244, date_trunc('hour', NOW())),
(122, 5357, 304, 19, 49, 349, NOW() - INTERVAL '124 days'),
(122, 12244, 695, 43, 113, 797, NOW() - INTERVAL '118 days'),
(122, 15305, 869, 54, 141, 997, NOW() - INTERVAL '95 days'),
(123, 41157, 3290, 297, 1082, 1185, NOW() - INTERVAL '160 days'),
(123, 94072, 7521, 678, 2474, 2708, NOW() - INTERVAL '154 days'),
(123, 117590, 9401, 848, 3092, 3385, NOW() - INTERVAL '131 days'),
(124, 7032, 420, 28, 61, 472, NOW() - INTERVAL '29 days'),
(124, 16074, 960, 65, 139, 1079, NOW() - INTERVAL '23 days'),
(124, 20092, 1200, 81, 174, 1348, date_trunc('hour', NOW())),
(125, 12219, 1102, 109, 109, 423, NOW() - INTERVAL '85 days'),
(125, 27930, 2518, 248, 248, 968, NOW() - INTERVAL '79 days'),
(125, 34912, 3148, 310, 311, 1210, NOW() - INTERVAL '56 days'),
(126, 21813, 1789, 149, 495, 455, NOW() - INTERVAL '74 days'),
(126, 49858, 4089, 340, 1131, 1041, NOW() - INTERVAL '68 days'),
(126, 62322, 5112, 425, 1414, 1301, NOW() - INTERVAL '45 days'),
(127, 17647, 1243, 133, 364, 399, NOW() - INTERVAL '130 days'),
(127, 40337, 2841, 304, 833, 912, NOW() - INTERVAL '124 days'),
(127, 50421, 3551, 380, 1041, 1139, NOW() - INTERVAL '101 days'),
(128, 12220, 752, 102, 63, 353, NOW() - INTERVAL '22 days'),
(128, 27931, 1720, 234, 144, 807, NOW() - INTERVAL '16 days'),
(128, 34914, 2150, 292, 180, 1009, date_trunc('hour', NOW())),
(129, 5801, 348, 30, 57, 383, NOW() - INTERVAL '85 days'),
(129, 13259, 796, 68, 129, 875, NOW() - INTERVAL '79 days'),
(129, 16574, 995, 85, 162, 1094, NOW() - INTERVAL '56 days'),
(130, 16079, 1146, 52, 102, 589, NOW() - INTERVAL '89 days'),
(130, 36753, 2620, 120, 232, 1347, NOW() - INTERVAL '83 days'),
(130, 45941, 3275, 150, 290, 1684, NOW() - INTERVAL '60 days'),
(131, 12528, 1037, 48, 201, 422, NOW() - INTERVAL '95 days'),
(131, 28635, 2370, 109, 459, 965, NOW() - INTERVAL '89 days'),
(131, 35794, 2962, 136, 573, 1206, NOW() - INTERVAL '66 days'),
(132, 17828, 1000, 79, 397, 470, NOW() - INTERVAL '105 days'),
(132, 40750, 2286, 181, 908, 1075, NOW() - INTERVAL '99 days'),
(132, 50938, 2857, 227, 1136, 1344, NOW() - INTERVAL '76 days'),
(133, 17296, 1566, 81, 316, 445, NOW() - INTERVAL '78 days'),
(133, 39534, 3578, 184, 723, 1016, NOW() - INTERVAL '72 days'),
(133, 49418, 4473, 230, 904, 1270, NOW() - INTERVAL '49 days'),
(134, 9746, 815, 33, 186, 191, NOW() - INTERVAL '153 days'),
(134, 22278, 1862, 76, 426, 438, NOW() - INTERVAL '147 days'),
(134, 27847, 2328, 95, 532, 547, NOW() - INTERVAL '124 days'),
(135, 18932, 1723, 168, 291, 421, NOW() - INTERVAL '115 days'),
(135, 43272, 3938, 384, 664, 963, NOW() - INTERVAL '109 days'),
(135, 54090, 4923, 480, 830, 1204, NOW() - INTERVAL '86 days'),
(136, 26528, 1607, 90, 562, 573, NOW() - INTERVAL '112 days'),
(136, 60634, 3672, 206, 1285, 1310, NOW() - INTERVAL '106 days'),
(136, 75793, 4590, 258, 1607, 1638, NOW() - INTERVAL '83 days'),
(137, 11521, 951, 56, 196, 447, NOW() - INTERVAL '100 days'),
(137, 26334, 2173, 127, 449, 1021, NOW() - INTERVAL '94 days'),
(137, 32917, 2716, 159, 561, 1277, NOW() - INTERVAL '71 days'),
(138, 21765, 1417, 188, 617, 842, NOW() - INTERVAL '85 days'),
(138, 49748, 3239, 431, 1410, 1924, NOW() - INTERVAL '79 days'),
(138, 62185, 4048, 538, 1763, 2405, NOW() - INTERVAL '56 days'),
(139, 10426, 950, 87, 266, 145, NOW() - INTERVAL '123 days'),
(139, 23831, 2171, 198, 608, 332, NOW() - INTERVAL '117 days'),
(139, 29789, 2714, 247, 760, 416, NOW() - INTERVAL '94 days'),
(140, 9381, 930, 64, 101, 118, NOW() - INTERVAL '41 days'),
(140, 21442, 2126, 147, 231, 269, NOW() - INTERVAL '35 days'),
(140, 26802, 2657, 184, 289, 336, NOW() - INTERVAL '12 days'),
(141, 1800, 92, 10, 14, 166, NOW() - INTERVAL '41 days'),
(141, 4114, 209, 23, 33, 378, NOW() - INTERVAL '35 days'),
(141, 5143, 262, 28, 41, 473, NOW() - INTERVAL '12 days'),
(142, 1690, 152, 13, 18, 31, NOW() - INTERVAL '80 days'),
(142, 3862, 347, 29, 42, 71, NOW() - INTERVAL '74 days'),
(142, 4828, 434, 37, 52, 88, NOW() - INTERVAL '51 days'),
(143, 11140, 763, 43, 199, 263, NOW() - INTERVAL '22 days'),
(143, 25463, 1743, 98, 455, 601, NOW() - INTERVAL '16 days'),
(143, 31829, 2179, 122, 569, 752, date_trunc('hour', NOW())),
(144, 4016, 312, 16, 36, 131, NOW() - INTERVAL '81 days'),
(144, 9179, 714, 36, 83, 299, NOW() - INTERVAL '75 days'),
(144, 11474, 892, 45, 104, 374, NOW() - INTERVAL '52 days'),
(145, 13670, 696, 118, 251, 239, NOW() - INTERVAL '52 days'),
(145, 31246, 1590, 271, 574, 546, NOW() - INTERVAL '46 days'),
(145, 39057, 1987, 338, 717, 683, NOW() - INTERVAL '23 days'),
(146, 21593, 1969, 171, 544, 345, NOW() - INTERVAL '33 days'),
(146, 49356, 4501, 390, 1242, 790, NOW() - INTERVAL '27 days'),
(146, 61695, 5626, 488, 1553, 987, NOW() - INTERVAL '4 days'),
(147, 5744, 380, 32, 24, 155, NOW() - INTERVAL '73 days'),
(147, 13129, 869, 73, 55, 354, NOW() - INTERVAL '67 days'),
(147, 16411, 1086, 91, 68, 442, NOW() - INTERVAL '44 days'),
(148, 3626, 331, 27, 20, 49, NOW() - INTERVAL '47 days'),
(148, 8289, 756, 63, 46, 113, NOW() - INTERVAL '41 days'),
(148, 10361, 945, 78, 58, 141, NOW() - INTERVAL '18 days'),
(149, 5941, 435, 46, 64, 109, NOW() - INTERVAL '109 days'),
(149, 13580, 993, 106, 145, 249, NOW() - INTERVAL '103 days'),
(149, 16975, 1242, 132, 182, 311, NOW() - INTERVAL '80 days'),
(150, 3504, 213, 28, 106, 69, NOW() - INTERVAL '59 days'),
(150, 8009, 488, 65, 243, 158, NOW() - INTERVAL '53 days'),
(150, 10011, 610, 81, 304, 197, NOW() - INTERVAL '30 days'),
(151, 13232, 806, 74, 330, 410, NOW() - INTERVAL '30 days'),
(151, 30245, 1842, 170, 755, 937, NOW() - INTERVAL '24 days'),
(151, 37806, 2303, 213, 944, 1171, NOW() - INTERVAL '1 days'),
(152, 1764, 116, 12, 10, 25, NOW() - INTERVAL '58 days'),
(152, 4033, 264, 28, 22, 56, NOW() - INTERVAL '52 days'),
(152, 5041, 330, 35, 28, 70, NOW() - INTERVAL '29 days'),
(153, 3982, 356, 32, 17, 61, NOW() - INTERVAL '22 days'),
(153, 9102, 813, 74, 40, 140, NOW() - INTERVAL '16 days'),
(153, 11377, 1017, 93, 49, 175, date_trunc('hour', NOW())),
(154, 10500, 697, 75, 193, 156, NOW() - INTERVAL '130 days'),
(154, 23999, 1594, 172, 441, 357, NOW() - INTERVAL '124 days'),
(154, 29999, 1992, 216, 551, 446, NOW() - INTERVAL '101 days'),
(155, 5840, 386, 50, 172, 118, NOW() - INTERVAL '113 days'),
(155, 13350, 882, 115, 393, 269, NOW() - INTERVAL '107 days'),
(155, 16687, 1102, 143, 491, 336, NOW() - INTERVAL '84 days'),
(156, 101459, 8360, 842, 2564, 3343, NOW() - INTERVAL '47 days'),
(156, 231906, 19110, 1923, 5860, 7640, NOW() - INTERVAL '41 days'),
(156, 289882, 23887, 2404, 7325, 9550, NOW() - INTERVAL '18 days'),
(157, 75296, 4519, 461, 2260, 1617, NOW() - INTERVAL '39 days'),
(157, 172104, 10329, 1053, 5165, 3697, NOW() - INTERVAL '33 days'),
(157, 215130, 12912, 1316, 6456, 4621, NOW() - INTERVAL '10 days'),
(158, 68778, 4504, 242, 1584, 2258, NOW() - INTERVAL '13 days'),
(158, 157206, 10295, 553, 3621, 5162, NOW() - INTERVAL '7 days'),
(158, 196508, 12868, 691, 4526, 6452, date_trunc('hour', NOW())),
(159, 48158, 3585, 283, 1077, 522, NOW() - INTERVAL '109 days'),
(159, 110074, 8195, 647, 2461, 1193, NOW() - INTERVAL '103 days'),
(159, 137593, 10243, 809, 3076, 1491, NOW() - INTERVAL '80 days'),
(160, 52215, 4880, 324, 1499, 1049, NOW() - INTERVAL '107 days'),
(160, 119350, 11153, 741, 3427, 2398, NOW() - INTERVAL '101 days'),
(160, 149187, 13942, 927, 4283, 2998, NOW() - INTERVAL '78 days'),
(161, 51888, 3868, 356, 1603, 1281, NOW() - INTERVAL '67 days'),
(161, 118601, 8841, 814, 3663, 2927, NOW() - INTERVAL '61 days'),
(161, 148251, 11051, 1018, 4579, 3659, NOW() - INTERVAL '38 days'),
(162, 57578, 4473, 382, 765, 2068, NOW() - INTERVAL '119 days'),
(162, 131606, 10225, 872, 1748, 4728, NOW() - INTERVAL '113 days'),
(162, 164508, 12781, 1090, 2185, 5910, NOW() - INTERVAL '90 days'),
(163, 53569, 4236, 439, 912, 2130, NOW() - INTERVAL '141 days'),
(163, 122442, 9682, 1004, 2084, 4868, NOW() - INTERVAL '135 days'),
(163, 153053, 12103, 1255, 2604, 6085, NOW() - INTERVAL '112 days'),
(164, 15003, 1362, 107, 277, 551, NOW() - INTERVAL '38 days'),
(164, 34294, 3114, 245, 633, 1259, NOW() - INTERVAL '32 days'),
(164, 42867, 3893, 306, 792, 1574, NOW() - INTERVAL '9 days'),
(165, 4859, 373, 35, 48, 115, NOW() - INTERVAL '128 days'),
(165, 11106, 853, 79, 110, 262, NOW() - INTERVAL '122 days'),
(165, 13883, 1066, 99, 138, 328, NOW() - INTERVAL '99 days'),
(166, 3153, 206, 18, 34, 347, NOW() - INTERVAL '72 days'),
(166, 7206, 472, 42, 78, 793, NOW() - INTERVAL '66 days'),
(166, 9008, 590, 52, 98, 991, NOW() - INTERVAL '43 days'),
(167, 13867, 1271, 93, 393, 554, NOW() - INTERVAL '76 days'),
(167, 31696, 2905, 212, 899, 1267, NOW() - INTERVAL '70 days'),
(167, 39620, 3631, 264, 1124, 1584, NOW() - INTERVAL '47 days'),
(168, 3154, 279, 12, 25, 263, NOW() - INTERVAL '35 days'),
(168, 7208, 637, 27, 57, 601, NOW() - INTERVAL '29 days'),
(168, 9010, 796, 33, 71, 751, NOW() - INTERVAL '6 days'),
(169, 5078, 453, 25, 28, 483, NOW() - INTERVAL '54 days'),
(169, 11606, 1035, 58, 65, 1104, NOW() - INTERVAL '48 days'),
(169, 14508, 1294, 72, 81, 1380, NOW() - INTERVAL '25 days');

-- 9. KEYWORDS & TAGS (M:N)
INSERT INTO keywords (keyword_id, keyword, category) VALUES
(1, '#AI', 'Tech'),
(2, '#WebDev', 'Tech'),
(3, '#PostgreSQL', 'Database'),
(4, '#Database', 'Database'),
(5, '#MusicProducer', 'Music'),
(6, '#BeatMaking', 'Music'),
(7, '#IndieMusic', 'Music'),
(8, '#Cover', 'Music'),
(9, '#UIUXDesign', 'Design'),
(10, '#Figma', 'Design'),
(11, '#Gaming', 'Gaming'),
(12, '#Esports', 'Gaming'),
(13, '#TechReview', 'Tech'),
(14, '#Fitness', 'Fitness'),
(15, '#Calisthenics', 'Fitness'),
(16, '#FoodTravel', 'Lifestyle'),
(17, '#Goa', 'Lifestyle'),
(18, '#Comedy', 'Entertainment'),
(19, '#StudentLife', 'Entertainment');
SELECT setval('keywords_keyword_id_seq', 19);

INSERT INTO content_keywords (content_id, keyword_id) VALUES
(1, 1), (1, 2), (1, 3), (2, 4), (2, 3), (3, 2), (3, 9), (4, 4), (4, 3), (5, 4), (5, 19), (6, 5), (6, 6), (7, 5), (7, 6), (8, 6), (9, 5), (9, 6), (10, 5), (11, 9), (12, 9), (12, 10), (13, 10), (13, 9), (14, 9), (15, 13), (15, 11), (16, 11), (16, 13), (17, 12), (17, 11), (18, 12), (19, 14), (20, 15), (20, 14), (21, 14), (22, 14), (23, 8), (23, 7), (24, 7), (25, 7), (26, 7), (26, 8), (27, 16), (28, 16), (28, 17), (29, 17), (29, 16), (30, 18), (30, 19), (31, 18), (31, 19), (32, 18), (32, 19), (32, 4), (33, 18), (33, 19), (34, 4), (34, 19), (35, 3), (35, 2), (36, 6), (37, 9), (37, 10), (38, 1), (38, 2), (38, 3), (39, 3), (40, 1), (40, 2), (40, 3), (41, 1), (41, 2), (41, 3), (42, 2), (42, 9), (42, 19), (43, 1), (43, 2), (43, 4), (44, 3), (44, 4), (45, 3), (45, 4), (45, 9), (46, 1), (46, 2), (46, 3), (47, 3), (47, 4), (47, 19), (48, 1), (48, 2), (48, 9), (49, 1), (49, 3), (49, 9), (50, 1), (50, 2), (50, 4), (51, 1), (51, 19), (52, 3), (52, 19), (53, 1), (53, 2), (53, 3), (54, 6), (55, 5), (55, 6), (56, 5), (56, 6), (57, 5), (57, 6), (58, 5), (58, 6), (59, 5), (59, 6), (60, 5), (61, 5), (61, 6), (62, 5), (62, 6), (64, 5), (64, 6), (66, 5), (66, 6), (67, 5), (67, 6), (68, 5), (68, 6), (69, 5), (69, 6), (70, 6), (71, 6), (72, 5), (72, 6), (73, 5), (74, 6), (77, 5), (79, 9), (81, 9), (81, 10), (82, 9), (82, 10), (83, 9), (84, 9), (84, 10), (85, 9), (85, 10), (86, 9), (87, 9), (88, 9), (89, 9), (90, 9), (91, 12), (92, 11), (93, 11), (94, 13), (94, 11), (95, 13), (95, 11), (95, 12), (96, 13), (96, 12), (97, 13), (98, 11), (99, 11), (99, 12), (100, 13), (100, 11), (100, 12), (101, 13), (101, 12), (102, 11), (102, 12), (104, 11), (104, 12), (105, 13), (106, 11), (108, 14), (108, 15), (109, 15), (110, 15), (111, 15), (112, 15), (114, 14), (115, 14), (115, 15), (116, 14), (117, 15), (118, 14), (118, 15), (119, 14), (119, 15), (120, 14), (120, 15), (121, 14), (122, 8), (122, 7), (123, 8), (123, 7), (125, 8), (125, 7), (126, 7), (127, 8), (128, 7), (130, 8), (131, 8), (131, 7), (132, 8), (133, 7), (134, 8), (136, 8), (136, 7), (137, 8), (137, 7), (138, 7), (139, 8), (139, 7), (140, 17), (141, 16), (142, 17), (144, 16), (145, 16), (145, 17), (146, 16), (146, 17), (147, 16), (148, 16), (148, 17), (149, 16), (150, 16), (150, 17), (151, 16), (152, 16), (152, 17), (153, 16), (154, 16), (154, 17), (156, 19), (157, 18), (157, 19), (157, 4), (158, 19), (159, 18), (159, 19), (159, 4), (160, 19), (160, 4), (161, 19), (161, 4), (162, 18), (162, 19), (163, 18), (163, 19), (164, 19), (164, 4), (165, 18), (165, 4), (166, 4), (167, 18), (168, 18), (168, 19), (168, 4), (169, 18), (169, 4);

-- 10. MANAGER ⇄ CREATOR (M:N "handles"). Kabir, Mira & Leo are unsigned.
INSERT INTO manager_creators (manager_id, creator_id, assigned_at) VALUES
(1, 1, NOW() - INTERVAL '150 days'),  -- Alex   → Harsh
(1, 3, NOW() - INTERVAL '140 days'),  -- Alex   → Shreya
(1, 5, NOW() - INTERVAL '90 days'),   -- Alex   → Aria   (co-managed)
(2, 2, NOW() - INTERVAL '160 days'),  -- Jordan → Johniton
(2, 4, NOW() - INTERVAL '120 days'),  -- Jordan → Devon
(2, 5, NOW() - INTERVAL '60 days');   -- Jordan → Aria   (co-managed)

-- 11. CAMPAIGNS  (status is derived from these dates in view_campaign_overview)
INSERT INTO campaigns (campaign_id, brand_id, name, start_date, end_date, budget, objective, brief) VALUES
(1, 1, 'Nike Air Velocity Winter Run',     CURRENT_DATE - 20, CURRENT_DATE + 45, 800000, 'Awareness',  'Real runs in the Air Velocity. 1 Reel + 2 Stories per creator, tag the brand, no competitor shoes in frame.'),  -- Active
(2, 2, 'Spotify Radar: Indie Soundwaves',   CURRENT_DATE - 40, CURRENT_DATE + 30, 500000, 'Engagement', 'Show your process behind one track and end on the Spotify link. Saves and shares matter more than views.'),  -- Active
(3, 4, 'Razer Viper V3 Pro Esports Launch', CURRENT_DATE - 60, CURRENT_DATE - 6,  600000, 'Launch',     'Launch-week unboxing + one gameplay clip using the Viper V3 Pro. Embargo lifts on launch day.'),   -- Completed
(4, 3, 'Sony Music: Fresh Voices 2027',     CURRENT_DATE + 14, CURRENT_DATE + 90, 400000, 'Awareness',  'Debut originals from unsigned vocalists. Two performance videos and one behind-the-song post.'),  -- Upcoming
(5, 5, 'Figma Config Creator Program',      CURRENT_DATE - 5,  CURRENT_DATE + 60, 300000, 'Engagement', 'Build something real in Figma and show the file. Tutorials beat ads.'),  -- Active
(6, 2, 'Spotify Wrapped Creator Push',      CURRENT_DATE - 10, CURRENT_DATE + 25, 450000, 'Awareness',  'A skit or reaction about your Wrapped. Funny beats polished.');  -- Active
SELECT setval('campaigns_campaign_id_seq', 6);
-- campaigns are set up ~12 days before they start
UPDATE campaigns SET created_at = (start_date - 12)::timestamptz;

-- participates_in (M:N with attribute "status")
INSERT INTO campaign_creators (campaign_id, creator_id, status, joined_at, fee, deliverables) VALUES
(1, 5, 'Active',    NOW() - INTERVAL '19 days', 250000, 3),  -- Aria runs for Nike
(1, 3, 'Accepted',  NOW() - INTERVAL '15 days', 120000, 2),  -- Shreya designs the visuals
(1, 8, 'Invited',   NOW() - INTERVAL '3 days',  180000, 2),  -- Leo (comedy angle)
(2, 2, 'Active',    NOW() - INTERVAL '38 days', 200000, 3),  -- Johniton on Spotify Radar
(2, 6, 'Invited',   NOW() - INTERVAL '4 days',   60000, 2),  -- Kabir — spotted via discovery
(3, 4, 'Completed', NOW() - INTERVAL '58 days', 350000, 2),  -- Devon delivered the launch
(3, 1, 'Declined',  NOW() - INTERVAL '55 days', 100000, 1),  -- Harsh passed
(4, 6, 'Invited',   NOW() - INTERVAL '2 days',   90000, 2),  -- Sony wants Kabir
(4, 2, 'Accepted',  NOW() - INTERVAL '6 days',  150000, 2),
(5, 3, 'Active',    NOW() - INTERVAL '5 days',  100000, 2),  -- Shreya × Figma
(5, 1, 'Accepted',  NOW() - INTERVAL '4 days',   80000, 1),  -- Harsh builds a plugin demo
(6, 8, 'Active',    NOW() - INTERVAL '9 days',  220000, 2),  -- Leo's Wrapped skit
(6, 4, 'Invited',   NOW() - INTERVAL '1 day',   150000, 1);

-- delivers (campaign_content): posts each creator delivered — checked by trg_guard_campaign_deliverable
INSERT INTO campaign_content (campaign_id, content_id, linked_at) VALUES
(1, 21, NOW() - INTERVAL '9 days'),   -- Aria: Air Velocity tempo run
(2, 7,  NOW() - INTERVAL '33 days'),  -- Johniton: sample flip
(2, 9,  NOW() - INTERVAL '7 days'),   -- Johniton: 90s soul → trap
(3, 16, NOW() - INTERVAL '32 days'),  -- Devon: Viper V3 Pro unboxing
(3, 17, NOW() - INTERVAL '26 days'),  -- Devon: 1v5 clutch with the 49g mouse
(6, 32, NOW() - INTERVAL '4 days');   -- Leo: DBMS viva skit

-- 12. AI INSIGHTS
INSERT INTO ai_insights (creator_id, insight_type, insight_text, generated_at) VALUES
(1, 'Content Optimization', 'Your database explainers average a 7.2% save rate — 2× your other posts. Saves signal "reference content", which the algorithm rewards. Turn the next 3 topics (indexes, transactions, normalization) into a carousel series.', NOW() - INTERVAL '2 days'),
(1, 'Posting Schedule', 'Shorts published between 17:00–19:00 reached 1.6× more views in their first 24 hours than morning uploads. Shift your YouTube Shorts slot to the evening.', NOW() - INTERVAL '9 days'),
(1, 'Campaign Readiness', 'You accepted the Figma Config program. Your Instagram audience grew 133% in 6 months — highlight that growth in the deliverable brief.', NOW() - INTERVAL '4 days'),
(2, 'Trend Analysis', 'TikTok sample-flip Shorts drive two-thirds of your total views while being only 40% of your posts. TikTok followers more than doubled in 6 months (88K → 185K).', NOW() - INTERVAL '1 days'),
(2, 'Growth Forecast', 'At the current 3-month trend, @johniton.wav will cross 220K followers within 60 days — strong leverage for the Spotify Radar renewal.', NOW() - INTERVAL '6 days'),
(3, 'Content Optimization', 'Before/After carousels earn an 8.1% save rate — your highest format. Pair each redesign with a downloadable Figma file to convert saves into followers.', NOW() - INTERVAL '3 days'),
(3, 'Posting Schedule', 'Design posts on Tuesday at noon reach 41% more accounts than weekend posts. Your YouTube channel grows slower than Instagram — cross-post Reel teasers.', NOW() - INTERVAL '11 days'),
(4, 'Trend Analysis', 'TikTok clutch clips get 3× the views of your long YouTube reviews. Your TikTok audience grew 79% in 6 months while YouTube grew 15%.', NOW() - INTERVAL '2 days'),
(4, 'Campaign Readiness', 'Razer launch completed. The unboxing Short hit 280K views with a 1.5% share rate — use it as a case study when pitching the Spotify Wrapped push.', NOW() - INTERVAL '5 days'),
(5, 'Campaign Readiness', 'Your Nike Air Velocity Reel is your best performer this month (148K views). Followers who comment on running gear are 3× more likely to save posts.', NOW() - INTERVAL '1 days'),
(5, 'Content Optimization', 'Meal-prep carousels have an 11.2% save rate. Recipes are your most "bookmarkable" format — publish one every week.', NOW() - INTERVAL '7 days'),
(6, 'Breakout Alert', 'Follower count grew 15× in 6 months (9K → 155K across platforms) — the fastest on the platform. Engagement rate stays above 19%, which is rare at this growth speed.', NOW() - INTERVAL '1 days'),
(6, 'Growth Forecast', 'Original songs outperform your early covers by ~30× in views. ''Monsoon Letters'' snippets alone generated 530K views. Release the full track before the Sony Fresh Voices campaign starts.', NOW() - INTERVAL '3 days'),
(7, 'Trend Analysis', 'Your YouTube channel has plateaued (+5% in 6 months) while Instagram Reels keep climbing. Shift budget travel stories into short Reels first.', NOW() - INTERVAL '4 days'),
(7, 'Content Optimization', 'The Panjim café carousel has an 8.9% save rate. Location guides are saved for later — add maps and prices to each slide.', NOW() - INTERVAL '8 days'),
(8, 'Breakout Alert', 'Two skits crossed 400K views. Student-life comedy has a 5% share rate — the highest on the platform. Brands targeting Gen Z should look here.', NOW() - INTERVAL '2 days'),
(8, 'Campaign Readiness', 'Your Spotify Wrapped skit is live. Comedy creators with your share rate typically deliver 3× the brand recall of static ads.', NOW() - INTERVAL '6 days');

-- Demo anchor: fn_refresh_demo_data() moves every row above forward by the whole days elapsed
-- since this moment, so the demo never goes stale (campaigns stay Active, last-30-days has posts).
INSERT INTO app_meta (key, value) VALUES
  ('demo_anchor', NOW()::text), ('demo_max_user', '17'), ('demo_max_creator', '8'), ('demo_max_campaign', '6')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

-- Re-enable triggers: from now on every follower update is logged automatically
ALTER TABLE social_accounts   ENABLE TRIGGER trg_log_follower_snapshot;
ALTER TABLE campaign_creators ENABLE TRIGGER trg_guard_campaign_join;
