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
    CONSTRAINT chk_platform CHECK (platform IN ('Instagram', 'YouTube')),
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
-- Views-based when the platform reports views (YouTube, own-account IG insights);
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
    CONSTRAINT chk_tracked_platform  CHECK (platform IN ('Instagram', 'YouTube')),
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
-- THE STORY  (15 Indian creators, different niches, 20K – 1M followers)
--   • The 3 team members (Naik Harsh, Johniton, Shreya) plus 6 more creators are signed
--     to two managers. Ananya is handled by BOTH managers → the M:N "handles" relationship.
--   • Kabir (indie music) and Ishaan (study & careers) are UNSIGNED breakouts that the
--     Sony A&R (Maya) is scouting. Talent Discovery surfaces them by growth.
--   • 8 campaigns across 7 brands — Active, Completed and Upcoming are all DERIVED
--     from dates in view_campaign_overview, never stored.
--   • Every post has up to 3 engagement snapshots (day 1, day 7, latest) so
--     time-series and "latest snapshot" logic (DISTINCT ON) can be shown.
--   • Platforms: Instagram and YouTube.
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
(5, 'Figma', 'Design Software'),
(6, 'boAt', 'Consumer Audio & Wearables'),
(7, 'Nykaa', 'Beauty & Fashion Retail');
SELECT setval('brands_brand_id_seq', 7);

-- 3. USERS  (bcrypt hash of "password123")
INSERT INTO users (user_id, name, email, password_hash, role_id, brand_id, created_at) VALUES
(1, 'Admin System', 'admin@socail.io', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 1, NULL, NOW() - INTERVAL '220 days'),  -- Administrator
(2, 'Alex Rivera', 'alex.rivera@creatornexus.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 3, NULL, NOW() - INTERVAL '217 days'),  -- Manager
(3, 'Jordan Vance', 'jordan.vance@talenthub.io', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 3, NULL, NOW() - INTERVAL '214 days'),  -- Manager
(4, 'Maya Chen', 'maya.chen@sonymusic.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 4, 3, NOW() - INTERVAL '211 days'),  -- A&R at Sony Music (works_for brand 3)
(5, 'Liam Gallagher', 'liam.g@radarartists.co', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 4, NULL, NOW() - INTERVAL '208 days'),  -- Independent A&R
(6, 'Sarah Jenkins', 'sarah.jenkins@nike.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 5, 1, NOW() - INTERVAL '205 days'),  -- Nike
(7, 'Marcus Aurel', 'marcus.aurel@spotify.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 5, 2, NOW() - INTERVAL '202 days'),  -- Spotify
(8, 'Elena Rostova', 'elena.r@razer.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 5, 4, NOW() - INTERVAL '199 days'),  -- Razer
(9, 'Naik Harsh', 'harsh.naik@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '196 days'),  -- Creator — tech & AI
(10, 'Johniton Mascarenhas', 'johniton.m@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '193 days'),  -- Creator — music production
(11, 'Shreya Upadhayay', 'shreya.u@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '190 days'),  -- Creator — UI/UX design
(12, 'Rohan Verma', 'rohan.verma@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '187 days'),  -- Creator — gaming
(13, 'Ananya Iyer', 'ananya.iyer@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '184 days'),  -- Creator — fitness & yoga
(14, 'Kabir Desai', 'kabir.desai@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '181 days'),  -- Creator — unsigned breakout
(15, 'Mira Fernandes', 'mira.f@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '178 days'),  -- Creator — unsigned
(16, 'Aditya Kulkarni', 'aditya.k@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '175 days'),  -- Creator — unsigned
(17, 'Nina Patel', 'nina.patel@figma.com', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 5, 5, NOW() - INTERVAL '172 days'),  -- Figma
(18, 'Priya Sharma', 'priya.sharma@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '169 days'),  -- Creator — personal finance
(19, 'Zoya Khan', 'zoya.khan@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '166 days'),  -- Creator — fashion & beauty
(20, 'Arjun Nair', 'arjun.nair@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '163 days'),  -- Creator — tech reviews, unsigned
(21, 'Meher Kaur', 'meher.kaur@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '160 days'),  -- Creator — dance
(22, 'Siddharth Rao', 'siddharth.rao@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '157 days'),  -- Creator — cricket analysis
(23, 'Tanvi Joshi', 'tanvi.joshi@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '154 days'),  -- Creator — home cooking, unsigned
(24, 'Ishaan Mehta', 'ishaan.mehta@creators.net', '$2a$10$YokMWz8YQy.7ismoYY91RepTrR9z/7UJvfyMDEZyi87YHGHgHfsEi', 2, NULL, NOW() - INTERVAL '151 days');  -- Creator — study & careers, unsigned breakout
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
(1, 9, 'Tech & AI Engineering', 'Building AI agents and full-stack apps from Mumbai. Explains databases so they finally make sense.'),
(2, 10, 'Music Production & Beats', 'Goa-based producer — Bollywood sample flips, trap and Ableton workflows.'),
(3, 11, 'UI/UX & Product Design', 'Designing interfaces people love. Figma systems, micro-interactions and redesigns of apps you use daily.'),
(4, 12, 'Gaming & Esports', 'BGMI and Valorant from Lucknow. Clutch clips, sensitivity settings and budget gear tests.'),
(5, 13, 'Fitness & Yoga', 'Bengaluru yoga and strength coach. Desk-job mobility, vegetarian protein and 10K training.'),
(6, 14, 'Indie Music & Vocals', 'Singer-songwriter from Pune. Original songs, late-night covers and metro request sessions.'),
(7, 15, 'Food & Travel', 'Eating my way through Goa and beyond on a student budget.'),
(8, 16, 'Comedy & Skits', 'Hinglish skits from a Pune engineering college. Hostel life, vivas and group projects.'),
(9, 18, 'Personal Finance', 'Ex-CA from Mumbai making money simple: SIPs, taxes and first-salary budgets.'),
(10, 19, 'Fashion & Beauty', 'Delhi stylist. Affordable outfits, desi-fusion looks and honest skincare reviews.'),
(11, 20, 'Tech Reviews', 'Phones and gadgets from Kochi, tested for Indian buyers: battery, heat and value for money.'),
(12, 21, 'Dance & Choreography', 'Bhangra and Bollywood choreography from Chandigarh. Sangeet routines anyone can learn.'),
(13, 22, 'Cricket & Sports Analysis', 'Match breakdowns, fantasy picks and stats from IPL to Ranji, straight from Hyderabad.'),
(14, 23, 'Home Cooking', 'Gujarati home recipes from Ahmedabad. 20-minute dinners and tiffin ideas.'),
(15, 24, 'Study & Careers', 'IIT Bombay grad. Study systems, placement prep and honest college advice.');
SELECT setval('creators_creator_id_seq', 15);

-- 5. SOCIAL ACCOUNTS  (followers = the latest growth snapshot below)
INSERT INTO social_accounts (account_id, creator_id, platform, username, followers, created_at) VALUES
(1, 1, 'YouTube', 'harsh_ai_dev', 85000, NOW() - INTERVAL '7 months'),
(2, 1, 'Instagram', 'harsh.builds', 42000, NOW() - INTERVAL '7 months'),
(3, 2, 'YouTube', 'johniton_beats', 120000, NOW() - INTERVAL '7 months'),
(4, 2, 'Instagram', 'johniton_music', 95000, NOW() - INTERVAL '7 months'),
(5, 3, 'Instagram', 'shreya.designs', 68000, NOW() - INTERVAL '7 months'),
(6, 3, 'YouTube', 'shreya_uiux', 34000, NOW() - INTERVAL '7 months'),
(7, 4, 'YouTube', 'rohan.plays', 640000, NOW() - INTERVAL '7 months'),
(8, 4, 'Instagram', 'rohanverma.gg', 210000, NOW() - INTERVAL '7 months'),
(9, 5, 'Instagram', 'ananya.moves', 380000, NOW() - INTERVAL '7 months'),
(10, 5, 'YouTube', 'ananyaiyer_yoga', 145000, NOW() - INTERVAL '7 months'),
(11, 6, 'Instagram', 'kabir.sings', 94000, NOW() - INTERVAL '7 months'),
(12, 6, 'YouTube', 'kabirdesai_music', 61000, NOW() - INTERVAL '7 months'),
(13, 7, 'Instagram', 'mira.eats', 47000, NOW() - INTERVAL '7 months'),
(14, 7, 'YouTube', 'miraontheroad', 29500, NOW() - INTERVAL '7 months'),
(15, 8, 'Instagram', 'adi.kulkarni', 520000, NOW() - INTERVAL '7 months'),
(16, 8, 'YouTube', 'adityakulkarni_skits', 205000, NOW() - INTERVAL '7 months'),
(17, 9, 'YouTube', 'priyasharma.money', 410000, NOW() - INTERVAL '7 months'),
(18, 9, 'Instagram', 'priya.paisa', 180000, NOW() - INTERVAL '7 months'),
(19, 10, 'Instagram', 'zoyakhan.style', 860000, NOW() - INTERVAL '7 months'),
(20, 11, 'YouTube', 'arjunnair_tech', 920000, NOW() - INTERVAL '7 months'),
(21, 11, 'Instagram', 'arjun.reviews', 150000, NOW() - INTERVAL '7 months'),
(22, 12, 'Instagram', 'meher.dances', 310000, NOW() - INTERVAL '7 months'),
(23, 12, 'YouTube', 'meherkaur_choreo', 88000, NOW() - INTERVAL '7 months'),
(24, 13, 'YouTube', 'sid.cricketbrain', 230000, NOW() - INTERVAL '7 months'),
(25, 13, 'Instagram', 'siddharth.rao.cricket', 65000, NOW() - INTERVAL '7 months'),
(26, 14, 'YouTube', 'tanvi.ki.rasoi', 260000, NOW() - INTERVAL '7 months'),
(27, 14, 'Instagram', 'tanvijoshi.cooks', 120000, NOW() - INTERVAL '7 months'),
(28, 15, 'YouTube', 'ishaan.studies', 72000, NOW() - INTERVAL '7 months'),
(29, 15, 'Instagram', 'ishaanmehta.notes', 38000, NOW() - INTERVAL '7 months');
SELECT setval('social_accounts_account_id_seq', 29);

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
-- @shreya.designs
(5, date_trunc('month', NOW()) - INTERVAL '6 months', 39000),
(5, date_trunc('month', NOW()) - INTERVAL '5 months', 42300),
(5, date_trunc('month', NOW()) - INTERVAL '4 months', 46600),
(5, date_trunc('month', NOW()) - INTERVAL '3 months', 52000),
(5, date_trunc('month', NOW()) - INTERVAL '2 months', 56300),
(5, date_trunc('month', NOW()) - INTERVAL '1 months', 62600),
(5, date_trunc('month', NOW()) - INTERVAL '0 months', 68000),
-- @shreya_uiux
(6, date_trunc('month', NOW()) - INTERVAL '6 months', 21000),
(6, date_trunc('month', NOW()) - INTERVAL '5 months', 23400),
(6, date_trunc('month', NOW()) - INTERVAL '4 months', 25500),
(6, date_trunc('month', NOW()) - INTERVAL '3 months', 27300),
(6, date_trunc('month', NOW()) - INTERVAL '2 months', 29600),
(6, date_trunc('month', NOW()) - INTERVAL '1 months', 31900),
(6, date_trunc('month', NOW()) - INTERVAL '0 months', 34000),
-- @rohan.plays
(7, date_trunc('month', NOW()) - INTERVAL '6 months', 520000),
(7, date_trunc('month', NOW()) - INTERVAL '5 months', 543700),
(7, date_trunc('month', NOW()) - INTERVAL '4 months', 567200),
(7, date_trunc('month', NOW()) - INTERVAL '3 months', 589000),
(7, date_trunc('month', NOW()) - INTERVAL '2 months', 610000),
(7, date_trunc('month', NOW()) - INTERVAL '1 months', 620900),
(7, date_trunc('month', NOW()) - INTERVAL '0 months', 640000),
-- @rohanverma.gg
(8, date_trunc('month', NOW()) - INTERVAL '6 months', 160000),
(8, date_trunc('month', NOW()) - INTERVAL '5 months', 168400),
(8, date_trunc('month', NOW()) - INTERVAL '4 months', 174900),
(8, date_trunc('month', NOW()) - INTERVAL '3 months', 185300),
(8, date_trunc('month', NOW()) - INTERVAL '2 months', 193500),
(8, date_trunc('month', NOW()) - INTERVAL '1 months', 202300),
(8, date_trunc('month', NOW()) - INTERVAL '0 months', 210000),
-- @ananya.moves
(9, date_trunc('month', NOW()) - INTERVAL '6 months', 290000),
(9, date_trunc('month', NOW()) - INTERVAL '5 months', 306200),
(9, date_trunc('month', NOW()) - INTERVAL '4 months', 322300),
(9, date_trunc('month', NOW()) - INTERVAL '3 months', 337100),
(9, date_trunc('month', NOW()) - INTERVAL '2 months', 348100),
(9, date_trunc('month', NOW()) - INTERVAL '1 months', 367500),
(9, date_trunc('month', NOW()) - INTERVAL '0 months', 380000),
-- @ananyaiyer_yoga
(10, date_trunc('month', NOW()) - INTERVAL '6 months', 120000),
(10, date_trunc('month', NOW()) - INTERVAL '5 months', 124800),
(10, date_trunc('month', NOW()) - INTERVAL '4 months', 130400),
(10, date_trunc('month', NOW()) - INTERVAL '3 months', 132400),
(10, date_trunc('month', NOW()) - INTERVAL '2 months', 138300),
(10, date_trunc('month', NOW()) - INTERVAL '1 months', 140600),
(10, date_trunc('month', NOW()) - INTERVAL '0 months', 145000),
-- @kabir.sings
(11, date_trunc('month', NOW()) - INTERVAL '6 months', 6200),
(11, date_trunc('month', NOW()) - INTERVAL '5 months', 7000),
(11, date_trunc('month', NOW()) - INTERVAL '4 months', 11200),
(11, date_trunc('month', NOW()) - INTERVAL '3 months', 20500),
(11, date_trunc('month', NOW()) - INTERVAL '2 months', 36500),
(11, date_trunc('month', NOW()) - INTERVAL '1 months', 61400),
(11, date_trunc('month', NOW()) - INTERVAL '0 months', 94000),
-- @kabirdesai_music
(12, date_trunc('month', NOW()) - INTERVAL '6 months', 3100),
(12, date_trunc('month', NOW()) - INTERVAL '5 months', 3500),
(12, date_trunc('month', NOW()) - INTERVAL '4 months', 5800),
(12, date_trunc('month', NOW()) - INTERVAL '3 months', 11400),
(12, date_trunc('month', NOW()) - INTERVAL '2 months', 21800),
(12, date_trunc('month', NOW()) - INTERVAL '1 months', 37900),
(12, date_trunc('month', NOW()) - INTERVAL '0 months', 61000),
-- @mira.eats
(13, date_trunc('month', NOW()) - INTERVAL '6 months', 41000),
(13, date_trunc('month', NOW()) - INTERVAL '5 months', 42300),
(13, date_trunc('month', NOW()) - INTERVAL '4 months', 43100),
(13, date_trunc('month', NOW()) - INTERVAL '3 months', 44100),
(13, date_trunc('month', NOW()) - INTERVAL '2 months', 44600),
(13, date_trunc('month', NOW()) - INTERVAL '1 months', 45800),
(13, date_trunc('month', NOW()) - INTERVAL '0 months', 47000),
-- @miraontheroad
(14, date_trunc('month', NOW()) - INTERVAL '6 months', 28000),
(14, date_trunc('month', NOW()) - INTERVAL '5 months', 28300),
(14, date_trunc('month', NOW()) - INTERVAL '4 months', 29000),
(14, date_trunc('month', NOW()) - INTERVAL '3 months', 29300),
(14, date_trunc('month', NOW()) - INTERVAL '2 months', 29000),
(14, date_trunc('month', NOW()) - INTERVAL '1 months', 29500),
(14, date_trunc('month', NOW()) - INTERVAL '0 months', 29500),
-- @adi.kulkarni
(15, date_trunc('month', NOW()) - INTERVAL '6 months', 330000),
(15, date_trunc('month', NOW()) - INTERVAL '5 months', 350200),
(15, date_trunc('month', NOW()) - INTERVAL '4 months', 380200),
(15, date_trunc('month', NOW()) - INTERVAL '3 months', 409200),
(15, date_trunc('month', NOW()) - INTERVAL '2 months', 442600),
(15, date_trunc('month', NOW()) - INTERVAL '1 months', 479300),
(15, date_trunc('month', NOW()) - INTERVAL '0 months', 520000),
-- @adityakulkarni_skits
(16, date_trunc('month', NOW()) - INTERVAL '6 months', 120000),
(16, date_trunc('month', NOW()) - INTERVAL '5 months', 129500),
(16, date_trunc('month', NOW()) - INTERVAL '4 months', 142900),
(16, date_trunc('month', NOW()) - INTERVAL '3 months', 158600),
(16, date_trunc('month', NOW()) - INTERVAL '2 months', 172000),
(16, date_trunc('month', NOW()) - INTERVAL '1 months', 187800),
(16, date_trunc('month', NOW()) - INTERVAL '0 months', 205000),
-- @priyasharma.money
(17, date_trunc('month', NOW()) - INTERVAL '6 months', 260000),
(17, date_trunc('month', NOW()) - INTERVAL '5 months', 273800),
(17, date_trunc('month', NOW()) - INTERVAL '4 months', 296700),
(17, date_trunc('month', NOW()) - INTERVAL '3 months', 320400),
(17, date_trunc('month', NOW()) - INTERVAL '2 months', 345200),
(17, date_trunc('month', NOW()) - INTERVAL '1 months', 380300),
(17, date_trunc('month', NOW()) - INTERVAL '0 months', 410000),
-- @priya.paisa
(18, date_trunc('month', NOW()) - INTERVAL '6 months', 110000),
(18, date_trunc('month', NOW()) - INTERVAL '5 months', 118000),
(18, date_trunc('month', NOW()) - INTERVAL '4 months', 129600),
(18, date_trunc('month', NOW()) - INTERVAL '3 months', 139500),
(18, date_trunc('month', NOW()) - INTERVAL '2 months', 153600),
(18, date_trunc('month', NOW()) - INTERVAL '1 months', 166300),
(18, date_trunc('month', NOW()) - INTERVAL '0 months', 180000),
-- @zoyakhan.style
(19, date_trunc('month', NOW()) - INTERVAL '6 months', 700000),
(19, date_trunc('month', NOW()) - INTERVAL '5 months', 730500),
(19, date_trunc('month', NOW()) - INTERVAL '4 months', 755300),
(19, date_trunc('month', NOW()) - INTERVAL '3 months', 779800),
(19, date_trunc('month', NOW()) - INTERVAL '2 months', 805300),
(19, date_trunc('month', NOW()) - INTERVAL '1 months', 828900),
(19, date_trunc('month', NOW()) - INTERVAL '0 months', 860000),
-- @arjunnair_tech
(20, date_trunc('month', NOW()) - INTERVAL '6 months', 820000),
(20, date_trunc('month', NOW()) - INTERVAL '5 months', 835600),
(20, date_trunc('month', NOW()) - INTERVAL '4 months', 858600),
(20, date_trunc('month', NOW()) - INTERVAL '3 months', 878100),
(20, date_trunc('month', NOW()) - INTERVAL '2 months', 888500),
(20, date_trunc('month', NOW()) - INTERVAL '1 months', 915300),
(20, date_trunc('month', NOW()) - INTERVAL '0 months', 920000),
-- @arjun.reviews
(21, date_trunc('month', NOW()) - INTERVAL '6 months', 120000),
(21, date_trunc('month', NOW()) - INTERVAL '5 months', 125800),
(21, date_trunc('month', NOW()) - INTERVAL '4 months', 130200),
(21, date_trunc('month', NOW()) - INTERVAL '3 months', 133900),
(21, date_trunc('month', NOW()) - INTERVAL '2 months', 141300),
(21, date_trunc('month', NOW()) - INTERVAL '1 months', 145200),
(21, date_trunc('month', NOW()) - INTERVAL '0 months', 150000),
-- @meher.dances
(22, date_trunc('month', NOW()) - INTERVAL '6 months', 140000),
(22, date_trunc('month', NOW()) - INTERVAL '5 months', 154100),
(22, date_trunc('month', NOW()) - INTERVAL '4 months', 175200),
(22, date_trunc('month', NOW()) - INTERVAL '3 months', 202800),
(22, date_trunc('month', NOW()) - INTERVAL '2 months', 237900),
(22, date_trunc('month', NOW()) - INTERVAL '1 months', 272600),
(22, date_trunc('month', NOW()) - INTERVAL '0 months', 310000),
-- @meherkaur_choreo
(23, date_trunc('month', NOW()) - INTERVAL '6 months', 52000),
(23, date_trunc('month', NOW()) - INTERVAL '5 months', 57000),
(23, date_trunc('month', NOW()) - INTERVAL '4 months', 63100),
(23, date_trunc('month', NOW()) - INTERVAL '3 months', 69000),
(23, date_trunc('month', NOW()) - INTERVAL '2 months', 75600),
(23, date_trunc('month', NOW()) - INTERVAL '1 months', 81200),
(23, date_trunc('month', NOW()) - INTERVAL '0 months', 88000),
-- @sid.cricketbrain
(24, date_trunc('month', NOW()) - INTERVAL '6 months', 180000),
(24, date_trunc('month', NOW()) - INTERVAL '5 months', 186900),
(24, date_trunc('month', NOW()) - INTERVAL '4 months', 196500),
(24, date_trunc('month', NOW()) - INTERVAL '3 months', 203200),
(24, date_trunc('month', NOW()) - INTERVAL '2 months', 215100),
(24, date_trunc('month', NOW()) - INTERVAL '1 months', 221000),
(24, date_trunc('month', NOW()) - INTERVAL '0 months', 230000),
-- @siddharth.rao.cricket
(25, date_trunc('month', NOW()) - INTERVAL '6 months', 48000),
(25, date_trunc('month', NOW()) - INTERVAL '5 months', 51000),
(25, date_trunc('month', NOW()) - INTERVAL '4 months', 53700),
(25, date_trunc('month', NOW()) - INTERVAL '3 months', 56000),
(25, date_trunc('month', NOW()) - INTERVAL '2 months', 58800),
(25, date_trunc('month', NOW()) - INTERVAL '1 months', 62200),
(25, date_trunc('month', NOW()) - INTERVAL '0 months', 65000),
-- @tanvi.ki.rasoi
(26, date_trunc('month', NOW()) - INTERVAL '6 months', 210000),
(26, date_trunc('month', NOW()) - INTERVAL '5 months', 219700),
(26, date_trunc('month', NOW()) - INTERVAL '4 months', 230700),
(26, date_trunc('month', NOW()) - INTERVAL '3 months', 234600),
(26, date_trunc('month', NOW()) - INTERVAL '2 months', 246900),
(26, date_trunc('month', NOW()) - INTERVAL '1 months', 254600),
(26, date_trunc('month', NOW()) - INTERVAL '0 months', 260000),
-- @tanvijoshi.cooks
(27, date_trunc('month', NOW()) - INTERVAL '6 months', 95000),
(27, date_trunc('month', NOW()) - INTERVAL '5 months', 99400),
(27, date_trunc('month', NOW()) - INTERVAL '4 months', 103600),
(27, date_trunc('month', NOW()) - INTERVAL '3 months', 107600),
(27, date_trunc('month', NOW()) - INTERVAL '2 months', 111600),
(27, date_trunc('month', NOW()) - INTERVAL '1 months', 115900),
(27, date_trunc('month', NOW()) - INTERVAL '0 months', 120000),
-- @ishaan.studies
(28, date_trunc('month', NOW()) - INTERVAL '6 months', 22000),
(28, date_trunc('month', NOW()) - INTERVAL '5 months', 23500),
(28, date_trunc('month', NOW()) - INTERVAL '4 months', 28000),
(28, date_trunc('month', NOW()) - INTERVAL '3 months', 35100),
(28, date_trunc('month', NOW()) - INTERVAL '2 months', 45000),
(28, date_trunc('month', NOW()) - INTERVAL '1 months', 57900),
(28, date_trunc('month', NOW()) - INTERVAL '0 months', 72000),
-- @ishaanmehta.notes
(29, date_trunc('month', NOW()) - INTERVAL '6 months', 12000),
(29, date_trunc('month', NOW()) - INTERVAL '5 months', 13300),
(29, date_trunc('month', NOW()) - INTERVAL '4 months', 15900),
(29, date_trunc('month', NOW()) - INTERVAL '3 months', 20100),
(29, date_trunc('month', NOW()) - INTERVAL '2 months', 24900),
(29, date_trunc('month', NOW()) - INTERVAL '1 months', 31200),
(29, date_trunc('month', NOW()) - INTERVAL '0 months', 38000);

-- 7. CONTENT  (278 posts, 5 of them scheduled for the future)
INSERT INTO content (content_id, account_id, content_type, caption, posted_at, source_post_id) VALUES
(1, 1, 'Video', 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch', NOW() - INTERVAL '48 days 9 hours', 'yt_1000'),
(2, 1, 'Short', 'How BCNF normalization makes your queries 10x faster', NOW() - INTERVAL '40 days 14 hours', 'yt_1037'),
(3, 2, 'Reel', '3 UI tips to make your dark-mode dashboards pop', NOW() - INTERVAL '37 days 19 hours', 'ig_1074'),
(4, 1, 'Short', 'Indexes explained in 60 seconds — B-Tree vs Hash', NOW() - INTERVAL '12 days 12 hours', 'yt_1111'),
(5, 2, 'Carousel', 'SQL JOINs cheat sheet — save this for your next interview', NOW() - INTERVAL '6 days 17 hours', 'ig_1148'),
(6, 3, 'Video', 'Producing an EDM anthem in under 60 minutes in Ableton Live 12', NOW() - INTERVAL '51 days 10 hours', 'yt_1185'),
(7, 3, 'Short', 'Bollywood sample flip that went crazy on Spotify', NOW() - INTERVAL '34 days 15 hours', 'yt_1222'),
(8, 4, 'Reel', 'Making a beat using only kitchen sounds 🍳', NOW() - INTERVAL '20 days 20 hours', 'ig_1259'),
(9, 3, 'Short', '90s Kishore Kumar sample → trap banger in 30 seconds', NOW() - INTERVAL '8 days 13 hours', 'yt_1296'),
(10, 3, 'Video', 'Mixing vocals like the pros: a free plugin chain', NOW() - INTERVAL '3 days 18 hours', 'yt_1333'),
(11, 5, 'Post', 'Component hierarchy rules for high-conversion SaaS landing pages', NOW() - INTERVAL '44 days 11 hours', 'ig_1370'),
(12, 5, 'Reel', 'Micro-interactions in Figma using Smart Animate', NOW() - INTERVAL '29 days 16 hours', 'ig_1407'),
(13, 6, 'Video', 'Design system from scratch: tokens, variants & auto-layout', NOW() - INTERVAL '22 days 9 hours', 'yt_1444'),
(14, 5, 'Carousel', 'Before/After: redesigning a UPI app onboarding', NOW() - INTERVAL '9 days 14 hours', 'ig_1481'),
(15, 7, 'Video', 'Top 5 gaming mice under ₹5,000 — latency tested', NOW() - INTERVAL '52 days 19 hours', 'yt_1518'),
(16, 7, 'Short', 'Razer Viper V3 Pro unboxing in 15 seconds', NOW() - INTERVAL '33 days 12 hours', 'yt_1555'),
(17, 8, 'Reel', '1v4 clutch in BGMI with 3% health 😤', NOW() - INTERVAL '27 days 17 hours', 'ig_1592'),
(18, 7, 'Video', 'Valorant crosshair codes Indian pros actually use', NOW() - INTERVAL '15 days 10 hours', 'yt_1629'),
(19, 10, 'Video', '20-minute yoga flow for stiff desk-job backs', NOW() - INTERVAL '46 days 15 hours', 'yt_1666'),
(20, 9, 'Reel', '5-minute core routine before office', NOW() - INTERVAL '32 days 20 hours', 'ig_1703'),
(21, 9, 'Reel', 'Testing Nike Air Velocity on a 10K at Cubbon Park', NOW() - INTERVAL '10 days 13 hours', 'ig_1740'),
(22, 9, 'Carousel', 'High-protein vegetarian meal prep for the week', NOW() - INTERVAL '4 days 18 hours', 'ig_1777'),
(23, 11, 'Reel', 'Acoustic cover of ''Tum Hi Ho'' at 2am', NOW() - INTERVAL '70 days 11 hours', 'ig_1814'),
(24, 12, 'Short', 'Original song snippet — ''Monsoon Letters'' 🌧️', NOW() - INTERVAL '41 days 16 hours', 'yt_1851'),
(25, 11, 'Reel', '''Monsoon Letters'' full chorus — you asked for it', NOW() - INTERVAL '25 days 9 hours', 'ig_1888'),
(26, 12, 'Short', 'Singing strangers'' song requests on the Pune metro', NOW() - INTERVAL '7 days 14 hours', 'yt_1925'),
(27, 14, 'Video', '3 days in Hampi on a budget', NOW() - INTERVAL '55 days 19 hours', 'yt_1962'),
(28, 13, 'Reel', '₹100 street food challenge in Goa', NOW() - INTERVAL '39 days 12 hours', 'ig_1999'),
(29, 13, 'Carousel', 'Best cafés in Panjim for remote work', NOW() - INTERVAL '16 days 17 hours', 'ig_2036'),
(30, 16, 'Short', 'When the professor says ''this won''t be on the exam''', NOW() - INTERVAL '36 days 10 hours', 'yt_2073'),
(31, 15, 'Reel', 'Types of people in a group project', NOW() - INTERVAL '19 days 15 hours', 'ig_2110'),
(32, 15, 'Reel', 'DBMS viva in 30 seconds 💀', NOW() - INTERVAL '5 days 20 hours', 'ig_2147'),
(33, 16, 'Short', 'POV: the WiFi dies during your project demo', NOW() - INTERVAL '2 days 13 hours', 'yt_2184'),
(34, 17, 'Video', 'SIP vs lump sum: what actually works on a ₹30K salary', NOW() - INTERVAL '28 days 18 hours', 'yt_2221'),
(35, 18, 'Carousel', 'New tax regime vs old: which one saves you more?', NOW() - INTERVAL '12 days 11 hours', 'ig_2258'),
(36, 17, 'Short', 'The 50-30-20 rule for your first salary', NOW() - INTERVAL '6 days 16 hours', 'yt_2295'),
(37, 19, 'Reel', '5 kurta styling hacks under ₹1,500', NOW() - INTERVAL '22 days 9 hours', 'ig_2332'),
(38, 19, 'Reel', 'Honest review: 7 sunscreens for Indian summers', NOW() - INTERVAL '14 days 14 hours', 'ig_2369'),
(39, 19, 'Carousel', 'Wedding-guest looks for every budget', NOW() - INTERVAL '5 days 19 hours', 'ig_2406'),
(40, 20, 'Video', 'Best phones under ₹25,000 — tested for 30 days', NOW() - INTERVAL '30 days 12 hours', 'yt_2443'),
(41, 20, 'Short', 'boAt vs Noise: earbuds bass test', NOW() - INTERVAL '16 days 17 hours', 'yt_2480'),
(42, 21, 'Reel', 'Does your phone overheat in Kerala humidity? We tested', NOW() - INTERVAL '7 days 10 hours', 'ig_2517'),
(43, 22, 'Reel', 'Easy sangeet routine for the whole family 💃', NOW() - INTERVAL '18 days 15 hours', 'ig_2554'),
(44, 22, 'Reel', 'Bhangra basics in 30 seconds', NOW() - INTERVAL '9 days 20 hours', 'ig_2591'),
(45, 23, 'Video', 'Full choreography: Bollywood medley for weddings', NOW() - INTERVAL '25 days 13 hours', 'yt_2628'),
(46, 24, 'Video', 'Why India keeps losing the middle overs — a data breakdown', NOW() - INTERVAL '20 days 18 hours', 'yt_2665'),
(47, 25, 'Carousel', 'Fantasy XI picks for this weekend', NOW() - INTERVAL '3 days 11 hours', 'ig_2702'),
(48, 26, 'Video', 'Full Gujarati thali at home in 45 minutes', NOW() - INTERVAL '35 days 16 hours', 'yt_2739'),
(49, 27, 'Reel', '3 tiffin ideas kids actually finish', NOW() - INTERVAL '11 days 9 hours', 'ig_2776'),
(50, 28, 'Video', 'How I study 6 hours a day without burning out', NOW() - INTERVAL '24 days 14 hours', 'yt_2813'),
(51, 29, 'Carousel', 'Placement prep roadmap: 90 days, all free resources', NOW() - INTERVAL '8 days 19 hours', 'ig_2850'),
(52, 28, 'Short', 'My Notion setup for engineering students', NOW() - INTERVAL '3 days 12 hours', 'yt_2887'),
(53, 2, 'Carousel', 'ACID properties explained with a bank transfer — save for exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '2 days 18 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2924'),
(54, 1, 'Video', 'I built a Notion clone with PostgreSQL row-level security', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '5 days 19 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2961'),
(55, 3, 'Short', 'Flipping a Bollywood sample live — part 2', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '1 days 17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_2998'),
(56, 5, 'Reel', 'Redesigning the college ERP portal in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '3 days 18 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3035'),
(57, 18, 'Reel', 'How to budget your first ₹50K salary', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '2 days 19 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3072'),
(58, 1, 'Short', 'I replaced my ORM with raw SQL. Here is what happened', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '52 days' + INTERVAL '18 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3109'),
(59, 1, 'Short', 'Vector search inside Postgres with pgvector', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '129 days' + INTERVAL '8 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3146'),
(60, 1, 'Short', 'Rate limiting an API in 20 lines', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '70 days' + INTERVAL '17 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3183'),
(61, 1, 'Video', 'Next.js server actions vs route handlers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '147 days' + INTERVAL '19 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3220'),
(62, 1, 'Video', 'Debugging a slow query live', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '140 days' + INTERVAL '19 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3257'),
(63, 1, 'Short', 'Designing a schema for a SaaS app', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '117 days' + INTERVAL '11 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3294'),
(64, 1, 'Short', 'Why your JOIN returns duplicate rows', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '75 days' + INTERVAL '8 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3331'),
(65, 1, 'Video', 'Building a RAG chatbot over my notes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '38 days' + INTERVAL '21 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3368'),
(66, 1, 'Short', 'Postgres EXPLAIN ANALYZE, read like a pro', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '157 days' + INTERVAL '8 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3405'),
(67, 2, 'Carousel', 'Vector search inside Postgres with pgvector', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '29 days' + INTERVAL '20 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3442'),
(68, 2, 'Carousel', 'Rate limiting an API in 20 lines', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '52 days' + INTERVAL '17 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3479'),
(69, 2, 'Carousel', 'Next.js server actions vs route handlers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '53 days' + INTERVAL '18 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3516'),
(70, 2, 'Post', 'Debugging a slow query live', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '34 days' + INTERVAL '11 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3553'),
(71, 2, 'Reel', 'Designing a schema for a SaaS app', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '60 days' + INTERVAL '13 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3590'),
(72, 2, 'Reel', 'Why your JOIN returns duplicate rows', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '41 days' + INTERVAL '23 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3627'),
(73, 2, 'Reel', 'Building a RAG chatbot over my notes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '100 days' + INTERVAL '21 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3664'),
(74, 3, 'Video', '808 glide tutorial, the right way', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '33 days' + INTERVAL '21 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3701'),
(75, 3, 'Video', 'Reacting to your beats, part 4', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '126 days' + INTERVAL '19 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3738'),
(76, 3, 'Short', 'Sidechain explained with a pillow', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '62 days' + INTERVAL '8 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3775'),
(77, 3, 'Video', 'Free Bollywood sample pack drop 🎁', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '64 days' + INTERVAL '21 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3812'),
(78, 3, 'Short', 'Making a beat for a stranger on Calangute beach', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '121 days' + INTERVAL '20 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3849'),
(79, 3, 'Video', 'Mixing on headphones only: myth or not?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '26 days' + INTERVAL '23 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3886'),
(80, 3, 'Video', 'Lo-fi beat from a Goa monsoon recording', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '158 days' + INTERVAL '17 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_3923'),
(81, 4, 'Post', 'Reacting to your beats, part 4', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '149 days' + INTERVAL '13 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3960'),
(82, 4, 'Reel', 'Sidechain explained with a pillow', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '157 days' + INTERVAL '17 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_3997'),
(83, 4, 'Reel', 'Free Bollywood sample pack drop 🎁', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '141 days' + INTERVAL '11 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4034'),
(84, 4, 'Reel', 'Making a beat for a stranger on Calangute beach', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '58 days' + INTERVAL '8 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4071'),
(85, 4, 'Post', 'Mixing on headphones only: myth or not?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '81 days' + INTERVAL '20 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4108'),
(86, 4, 'Post', 'Lo-fi beat from a Goa monsoon recording', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '146 days' + INTERVAL '21 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4145'),
(87, 5, 'Reel', 'Portfolio review: what recruiters skip', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '95 days' + INTERVAL '18 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4182'),
(88, 5, 'Post', 'Variables in Figma, explained simply', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '25 days' + INTERVAL '20 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4219'),
(89, 5, 'Post', 'From wireframe to hi-fi in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '143 days' + INTERVAL '20 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4256'),
(90, 5, 'Post', 'Icon grid basics', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '156 days' + INTERVAL '21 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4293'),
(91, 5, 'Reel', 'Fixing a cluttered dashboard in 3 moves', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '162 days' + INTERVAL '17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4330'),
(92, 5, 'Carousel', 'Auto-layout tricks nobody shows you', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '158 days' + INTERVAL '11 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4367'),
(93, 6, 'Video', 'Variables in Figma, explained simply', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '137 days' + INTERVAL '19 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4404'),
(94, 6, 'Video', 'From wireframe to hi-fi in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '126 days' + INTERVAL '18 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4441'),
(95, 6, 'Short', 'Icon grid basics', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '69 days' + INTERVAL '20 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4478'),
(96, 6, 'Video', 'Fixing a cluttered dashboard in 3 moves', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '40 days' + INTERVAL '23 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4515'),
(97, 6, 'Short', 'Auto-layout tricks nobody shows you', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '18 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4552'),
(98, 6, 'Short', 'Redesigning a food-delivery checkout (concept)', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '41 days' + INTERVAL '23 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4589'),
(99, 7, 'Short', 'Keyboard sound test: 5 switches', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '95 days' + INTERVAL '23 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4626'),
(100, 7, 'Video', 'LAN tournament day vlog in Noida', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '136 days' + INTERVAL '13 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4663'),
(101, 7, 'Short', 'Aim training routine I use every day', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '18 days' + INTERVAL '19 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4700'),
(102, 7, 'Video', 'Ranking every budget mouse under ₹3K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '52 days' + INTERVAL '18 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4737'),
(103, 7, 'Short', 'Clutch or kick? You decide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '63 days' + INTERVAL '23 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4774'),
(104, 7, 'Video', 'Pro BGMI sensitivity settings for a week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '149 days' + INTERVAL '13 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_4811'),
(105, 8, 'Reel', 'LAN tournament day vlog in Noida', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '156 days' + INTERVAL '21 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4848'),
(106, 8, 'Reel', 'Aim training routine I use every day', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '121 days' + INTERVAL '20 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4885'),
(107, 8, 'Reel', 'Ranking every budget mouse under ₹3K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '151 days' + INTERVAL '11 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4922'),
(108, 8, 'Reel', 'Clutch or kick? You decide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '129 days' + INTERVAL '21 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4959'),
(109, 8, 'Reel', 'Pro BGMI sensitivity settings for a week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '24 days' + INTERVAL '23 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_4996'),
(110, 8, 'Post', 'Ace on Ascent, full breakdown', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '36 days' + INTERVAL '21 hours 43 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5033'),
(111, 8, 'Post', '144Hz vs 240Hz blind test', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '74 days' + INTERVAL '23 hours 50 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5070'),
(112, 9, 'Reel', '10-minute mobility routine for desk workers', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '13 hours 57 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5107'),
(113, 9, 'Post', 'Surya namaskar, done right', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '28 days' + INTERVAL '11 hours 4 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5144'),
(114, 9, 'Reel', 'What I eat in a day: 120g protein, vegetarian', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '28 days' + INTERVAL '23 hours 11 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5181'),
(115, 9, 'Carousel', 'Running form fixes that saved my knees', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '158 days' + INTERVAL '23 hours 18 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5218'),
(116, 9, 'Post', 'Push day without a gym', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '16 days' + INTERVAL '19 hours 25 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5255'),
(117, 9, 'Carousel', '5K under 25 minutes: training plan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '145 days' + INTERVAL '19 hours 32 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5292'),
(118, 9, 'Post', 'Headstand drills for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '162 days' + INTERVAL '8 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5329'),
(119, 9, 'Reel', 'Recovery day routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '49 days' + INTERVAL '23 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5366'),
(120, 9, 'Reel', 'Budget gym bag essentials', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '72 days' + INTERVAL '8 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5403'),
(121, 10, 'Short', 'Surya namaskar, done right', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '78 days' + INTERVAL '13 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5440'),
(122, 10, 'Short', 'What I eat in a day: 120g protein, vegetarian', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '82 days' + INTERVAL '23 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5477'),
(123, 10, 'Video', 'Running form fixes that saved my knees', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '112 days' + INTERVAL '13 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5514'),
(124, 10, 'Video', 'Push day without a gym', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '141 days' + INTERVAL '13 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5551'),
(125, 10, 'Short', '5K under 25 minutes: training plan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '136 days' + INTERVAL '8 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5588'),
(126, 10, 'Video', 'Headstand drills for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '28 days' + INTERVAL '18 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5625'),
(127, 10, 'Short', 'Recovery day routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '21 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_5662'),
(128, 11, 'Reel', 'Harmonising with myself on a loop pedal', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '129 days' + INTERVAL '11 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5699'),
(129, 11, 'Reel', 'Original: ''Paper Boats'' demo', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '19 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5736'),
(130, 11, 'Carousel', 'Singing at a Koregaon Park café open mic', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '47 days' + INTERVAL '23 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5773'),
(131, 11, 'Reel', 'You sent lyrics, I made a chorus', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '44 days' + INTERVAL '18 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5810'),
(132, 11, 'Post', 'Acoustic mashup of 3 Arijit songs', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '121 days' + INTERVAL '8 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5847'),
(133, 11, 'Carousel', 'The vocal warm-up I do before every take', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '25 days' + INTERVAL '19 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5884'),
(134, 11, 'Reel', 'Metro sessions: the encore', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '94 days' + INTERVAL '17 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5921'),
(135, 11, 'Reel', 'Late-night cover request, round 3', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '162 days' + INTERVAL '17 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5958'),
(136, 11, 'Post', 'Writing a song in 30 minutes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '24 days' + INTERVAL '11 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_5995'),
(137, 12, 'Short', 'Original: ''Paper Boats'' demo', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '17 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6032'),
(138, 12, 'Short', 'Singing at a Koregaon Park café open mic', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '102 days' + INTERVAL '13 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6069'),
(139, 12, 'Short', 'You sent lyrics, I made a chorus', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '114 days' + INTERVAL '11 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6106'),
(140, 12, 'Video', 'Acoustic mashup of 3 Arijit songs', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '83 days' + INTERVAL '17 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6143'),
(141, 12, 'Short', 'The vocal warm-up I do before every take', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '24 days' + INTERVAL '19 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6180'),
(142, 12, 'Short', 'Metro sessions: the encore', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '119 days' + INTERVAL '13 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6217'),
(143, 12, 'Short', 'Late-night cover request, round 3', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '135 days' + INTERVAL '13 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6254'),
(144, 13, 'Reel', 'Street momos ranked', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '67 days' + INTERVAL '17 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6291'),
(145, 13, 'Post', 'Packing list for a ₹5K weekend', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '75 days' + INTERVAL '23 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6328'),
(146, 13, 'Reel', 'Chai spots in Fontainhas', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '18 days' + INTERVAL '19 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6365'),
(147, 13, 'Reel', 'Monsoon trek to Dudhsagar', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '37 days' + INTERVAL '20 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6402'),
(148, 13, 'Reel', 'Cheapest stays in North Goa', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '124 days' + INTERVAL '13 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6439'),
(149, 13, 'Post', 'Goa fish thali under ₹200', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '42 days' + INTERVAL '19 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6476'),
(150, 14, 'Video', 'Packing list for a ₹5K weekend', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '115 days' + INTERVAL '8 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6513'),
(151, 14, 'Short', 'Chai spots in Fontainhas', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '8 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6550'),
(152, 14, 'Short', 'Monsoon trek to Dudhsagar', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '31 days' + INTERVAL '18 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6587'),
(153, 14, 'Video', 'Cheapest stays in North Goa', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '128 days' + INTERVAL '11 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6624'),
(154, 14, 'Short', 'Goa fish thali under ₹200', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '50 days' + INTERVAL '20 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6661'),
(155, 14, 'Video', 'Hidden beaches near Palolem', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '15 days' + INTERVAL '20 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_6698'),
(156, 15, 'Reel', 'Internship interview: expectations vs reality', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '109 days' + INTERVAL '13 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6735'),
(157, 15, 'Post', 'POV: you are the group project leader', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '163 days' + INTERVAL '21 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6772'),
(158, 15, 'Reel', 'Canteen queue survival guide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '145 days' + INTERVAL '21 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6809'),
(159, 15, 'Post', 'When the attendance is 74.9%', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '46 days' + INTERVAL '23 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6846'),
(160, 15, 'Carousel', 'Types of people at a hackathon', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '79 days' + INTERVAL '20 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6883'),
(161, 15, 'Reel', 'Me explaining my code in a viva', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '42 days' + INTERVAL '11 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6920'),
(162, 15, 'Reel', 'Hostel mess on a Sunday', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '40 days' + INTERVAL '23 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6957'),
(163, 15, 'Reel', 'Group chat at 3 AM before exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '32 days' + INTERVAL '20 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_6994'),
(164, 15, 'Carousel', 'When the teacher says ''any doubts?''', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '159 days' + INTERVAL '13 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7031'),
(165, 16, 'Short', 'POV: you are the group project leader', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '40 days' + INTERVAL '23 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7068'),
(166, 16, 'Short', 'Canteen queue survival guide', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '81 days' + INTERVAL '13 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7105'),
(167, 16, 'Short', 'When the attendance is 74.9%', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '87 days' + INTERVAL '18 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7142'),
(168, 16, 'Short', 'Types of people at a hackathon', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '144 days' + INTERVAL '21 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7179'),
(169, 16, 'Video', 'Me explaining my code in a viva', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '110 days' + INTERVAL '18 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7216'),
(170, 16, 'Video', 'Hostel mess on a Sunday', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '23 days' + INTERVAL '11 hours 43 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7253'),
(171, 16, 'Short', 'Group chat at 3 AM before exams', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '162 days' + INTERVAL '8 hours 50 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7290'),
(172, 16, 'Video', 'When the teacher says ''any doubts?''', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '62 days' + INTERVAL '21 hours 57 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7327'),
(173, 17, 'Short', 'UPI spending tracker that actually works', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '82 days' + INTERVAL '23 hours 4 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7364'),
(174, 17, 'Video', 'Emergency fund: how much is enough?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '139 days' + INTERVAL '21 hours 11 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7401'),
(175, 17, 'Short', 'Credit card mistakes I made at 23', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '163 days' + INTERVAL '21 hours 18 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7438'),
(176, 17, 'Short', 'Index funds explained with chai', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '72 days' + INTERVAL '17 hours 25 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7475'),
(177, 17, 'Short', 'How to read your salary slip', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '101 days' + INTERVAL '23 hours 32 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7512'),
(178, 17, 'Video', 'Term insurance vs ULIP, honestly', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '27 days' + INTERVAL '8 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7549'),
(179, 17, 'Short', 'Saving ₹1 lakh in a year on ₹35K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '109 days' + INTERVAL '13 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7586'),
(180, 17, 'Short', 'PPF vs ELSS for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '152 days' + INTERVAL '18 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_7623'),
(181, 18, 'Post', 'Emergency fund: how much is enough?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '57 days' + INTERVAL '18 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7660'),
(182, 18, 'Post', 'Credit card mistakes I made at 23', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '24 days' + INTERVAL '13 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7697'),
(183, 18, 'Carousel', 'Index funds explained with chai', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '55 days' + INTERVAL '21 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7734'),
(184, 18, 'Reel', 'How to read your salary slip', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '103 days' + INTERVAL '19 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7771'),
(185, 18, 'Carousel', 'Term insurance vs ULIP, honestly', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '108 days' + INTERVAL '8 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7808'),
(186, 18, 'Carousel', 'Saving ₹1 lakh in a year on ₹35K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '29 days' + INTERVAL '8 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7845'),
(187, 18, 'Reel', 'PPF vs ELSS for beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '116 days' + INTERVAL '11 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7882'),
(188, 18, 'Reel', 'What I would do with my first bonus', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '133 days' + INTERVAL '17 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7919'),
(189, 18, 'Post', 'UPI spending tracker that actually works', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '122 days' + INTERVAL '20 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7956'),
(190, 19, 'Reel', 'Styling one saree three ways', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '19 days' + INTERVAL '19 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_7993'),
(191, 19, 'Carousel', 'Drugstore makeup that looks expensive', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '126 days' + INTERVAL '11 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8030'),
(192, 19, 'Carousel', 'Monsoon hair routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '14 days' + INTERVAL '19 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8067'),
(193, 19, 'Reel', 'Sarojini Nagar haul and styling', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '125 days' + INTERVAL '17 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8104'),
(194, 19, 'Reel', 'Skincare for oily skin in Delhi heat', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '79 days' + INTERVAL '11 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8141'),
(195, 19, 'Post', 'Accessorising an ethnic look', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '142 days' + INTERVAL '20 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8178'),
(196, 19, 'Reel', 'Capsule wardrobe for college', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '44 days' + INTERVAL '11 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8215'),
(197, 20, 'Short', 'Best budget smartwatch right now', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '106 days' + INTERVAL '17 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8252'),
(198, 20, 'Short', 'Laptop for students under ₹50K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '94 days' + INTERVAL '18 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8289'),
(199, 20, 'Short', 'Is 5G worth it in a tier-2 city?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '122 days' + INTERVAL '23 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8326'),
(200, 20, 'Short', 'Earbuds for gym vs commute', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '22 days' + INTERVAL '21 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8363'),
(201, 20, 'Short', 'Battery drain test: 5 phones', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '19 days' + INTERVAL '8 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8400'),
(202, 20, 'Short', 'Unboxing the cheapest foldable', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '67 days' + INTERVAL '20 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8437'),
(203, 20, 'Short', 'Phone settings you should change today', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '141 days' + INTERVAL '23 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8474'),
(204, 20, 'Short', 'Phone camera blind test: guess the price', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '80 days' + INTERVAL '18 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8511'),
(205, 20, 'Short', 'Fast charging myths busted', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '54 days' + INTERVAL '23 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_8548'),
(206, 21, 'Reel', 'Laptop for students under ₹50K', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '80 days' + INTERVAL '18 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8585'),
(207, 21, 'Reel', 'Is 5G worth it in a tier-2 city?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '104 days' + INTERVAL '19 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8622'),
(208, 21, 'Reel', 'Earbuds for gym vs commute', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '118 days' + INTERVAL '20 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8659'),
(209, 21, 'Reel', 'Battery drain test: 5 phones', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '153 days' + INTERVAL '8 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8696'),
(210, 21, 'Reel', 'Unboxing the cheapest foldable', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '21 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8733'),
(211, 21, 'Post', 'Phone settings you should change today', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '140 days' + INTERVAL '21 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8770'),
(212, 21, 'Post', 'Phone camera blind test: guess the price', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '18 days' + INTERVAL '8 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8807'),
(213, 21, 'Reel', 'Fast charging myths busted', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '153 days' + INTERVAL '18 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8844'),
(214, 22, 'Post', 'Bollywood classics medley', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '131 days' + INTERVAL '23 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8881'),
(215, 22, 'Reel', 'Freestyle in Sector 17 plaza', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '35 days' + INTERVAL '23 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8918'),
(216, 22, 'Reel', 'Teaching my students a new routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '88 days' + INTERVAL '23 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8955'),
(217, 22, 'Reel', 'Garba basics for Navratri', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '148 days' + INTERVAL '17 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_8992'),
(218, 22, 'Carousel', 'Dance warm-up you can do anywhere', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '91 days' + INTERVAL '19 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9029'),
(219, 22, 'Reel', 'Sangeet couple routine in 5 steps', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '32 days' + INTERVAL '23 hours 26 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9066'),
(220, 22, 'Post', 'Hook step tutorial, slowed down', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '152 days' + INTERVAL '23 hours 33 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9103'),
(221, 22, 'Reel', 'Bhangra cardio for 15 minutes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '122 days' + INTERVAL '18 hours 40 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9140'),
(222, 23, 'Video', 'Freestyle in Sector 17 plaza', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '122 days' + INTERVAL '11 hours 47 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9177'),
(223, 23, 'Video', 'Teaching my students a new routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '147 days' + INTERVAL '21 hours 54 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9214'),
(224, 23, 'Video', 'Garba basics for Navratri', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '19 hours 1 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9251'),
(225, 23, 'Video', 'Dance warm-up you can do anywhere', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '150 days' + INTERVAL '18 hours 8 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9288'),
(226, 23, 'Short', 'Sangeet couple routine in 5 steps', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '11 hours 15 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9325'),
(227, 23, 'Video', 'Hook step tutorial, slowed down', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '96 days' + INTERVAL '11 hours 22 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9362'),
(228, 23, 'Video', 'Bhangra cardio for 15 minutes', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '117 days' + INTERVAL '20 hours 29 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9399'),
(229, 23, 'Video', 'Dancing with my dadi', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '34 days' + INTERVAL '11 hours 36 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9436'),
(230, 24, 'Short', 'Death bowling stats, ranked', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '37 days' + INTERVAL '17 hours 43 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9473'),
(231, 24, 'Video', 'Power-play strategy breakdown', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '86 days' + INTERVAL '11 hours 50 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9510'),
(232, 24, 'Short', 'Women’s Premier League standouts', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '71 days' + INTERVAL '17 hours 57 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9547'),
(233, 24, 'Video', 'IPL auction: who overpaid?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '61 days' + INTERVAL '20 hours 4 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9584'),
(234, 24, 'Video', 'Strike rate vs average, explained', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '54 days' + INTERVAL '8 hours 11 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9621'),
(235, 24, 'Short', 'Kohli''s chase numbers that nobody talks about', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '37 days' + INTERVAL '13 hours 18 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9658'),
(236, 24, 'Short', 'Ranji Trophy players to watch', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '149 days' + INTERVAL '18 hours 25 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9695'),
(237, 24, 'Short', 'How to pick a fantasy captain', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '58 days' + INTERVAL '13 hours 32 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9732'),
(238, 24, 'Short', 'Test cricket is not boring: here is why', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '44 days' + INTERVAL '21 hours 39 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_9769'),
(239, 25, 'Post', 'Power-play strategy breakdown', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '144 days' + INTERVAL '23 hours 46 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9806'),
(240, 25, 'Reel', 'Women’s Premier League standouts', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '129 days' + INTERVAL '11 hours 53 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9843'),
(241, 25, 'Carousel', 'IPL auction: who overpaid?', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '130 days' + INTERVAL '21 hours 0 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9880'),
(242, 25, 'Post', 'Strike rate vs average, explained', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '20 hours 7 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9917'),
(243, 25, 'Carousel', 'Kohli''s chase numbers that nobody talks about', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '61 days' + INTERVAL '19 hours 14 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9954'),
(244, 25, 'Reel', 'Ranji Trophy players to watch', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '13 hours 21 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_9991'),
(245, 25, 'Post', 'How to pick a fantasy captain', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '109 days' + INTERVAL '18 hours 28 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10028'),
(246, 25, 'Post', 'Test cricket is not boring: here is why', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '16 days' + INTERVAL '13 hours 35 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10065'),
(247, 26, 'Short', 'Masala chai the way my mother makes it', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '14 days' + INTERVAL '19 hours 42 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10102'),
(248, 26, 'Short', 'Methi thepla for the week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '160 days' + INTERVAL '18 hours 49 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10139'),
(249, 26, 'Video', 'Undhiyu without the hassle', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '127 days' + INTERVAL '11 hours 56 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10176'),
(250, 26, 'Short', '15-minute dal dhokli', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '42 days' + INTERVAL '23 hours 3 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10213'),
(251, 26, 'Video', 'Kids lunchbox: paneer wraps', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '8 hours 10 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10250'),
(252, 26, 'Short', 'Khandvi that does not break', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '136 days' + INTERVAL '11 hours 17 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10287'),
(253, 26, 'Video', 'Monsoon snacks: bhajiya three ways', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '116 days' + INTERVAL '23 hours 24 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10324'),
(254, 26, 'Short', 'Healthy handvo in a pan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '51 days' + INTERVAL '19 hours 31 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10361'),
(255, 27, 'Post', 'Methi thepla for the week', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '150 days' + INTERVAL '18 hours 38 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10398'),
(256, 27, 'Reel', 'Undhiyu without the hassle', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '22 days' + INTERVAL '13 hours 45 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10435'),
(257, 27, 'Carousel', '15-minute dal dhokli', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '36 days' + INTERVAL '8 hours 52 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10472'),
(258, 27, 'Reel', 'Kids lunchbox: paneer wraps', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '57 days' + INTERVAL '23 hours 59 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10509'),
(259, 27, 'Reel', 'Khandvi that does not break', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '96 days' + INTERVAL '17 hours 6 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10546'),
(260, 27, 'Reel', 'Monsoon snacks: bhajiya three ways', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '163 days' + INTERVAL '20 hours 13 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10583'),
(261, 27, 'Carousel', 'Healthy handvo in a pan', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '43 days' + INTERVAL '13 hours 20 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10620'),
(262, 27, 'Carousel', 'Leftover roti makeover', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '108 days' + INTERVAL '20 hours 27 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_10657'),
(263, 28, 'Video', 'How I take notes in lectures', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '89 days' + INTERVAL '20 hours 34 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10694'),
(264, 28, 'Short', 'DSA roadmap for complete beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '134 days' + INTERVAL '19 hours 41 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10731'),
(265, 28, 'Short', 'Resume mistakes that cost interviews', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '126 days' + INTERVAL '17 hours 48 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10768'),
(266, 28, 'Short', 'My exam-week routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '104 days' + INTERVAL '8 hours 55 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10805'),
(267, 28, 'Video', 'Free courses better than paid ones', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '82 days' + INTERVAL '18 hours 2 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10842'),
(268, 28, 'Video', 'How to talk to seniors for referrals', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '78 days' + INTERVAL '17 hours 9 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10879'),
(269, 28, 'Short', 'Internship cold email template', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '48 days' + INTERVAL '8 hours 16 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10916'),
(270, 28, 'Short', 'GATE vs placements: what I chose', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '70 days' + INTERVAL '11 hours 23 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10953'),
(271, 28, 'Video', 'Pomodoro vs time blocking: I tried both', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '35 days' + INTERVAL '18 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'yt_10990'),
(272, 29, 'Post', 'DSA roadmap for complete beginners', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '160 days' + INTERVAL '11 hours 37 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11027'),
(273, 29, 'Carousel', 'Resume mistakes that cost interviews', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '64 days' + INTERVAL '8 hours 44 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11064'),
(274, 29, 'Reel', 'My exam-week routine', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '40 days' + INTERVAL '8 hours 51 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11101'),
(275, 29, 'Reel', 'Free courses better than paid ones', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '56 days' + INTERVAL '19 hours 58 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11138'),
(276, 29, 'Reel', 'How to talk to seniors for referrals', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '140 days' + INTERVAL '23 hours 5 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11175'),
(277, 29, 'Carousel', 'Internship cold email template', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '132 days' + INTERVAL '11 hours 12 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11212'),
(278, 29, 'Reel', 'GATE vs placements: what I chose', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') - INTERVAL '154 days' + INTERVAL '20 hours 19 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_11249');
SELECT setval('content_content_id_seq', 278);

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
(15, 143500, 9328, 761, 1665, 2440, NOW() - INTERVAL '51 days'),
(15, 328000, 21320, 1738, 3805, 5576, NOW() - INTERVAL '45 days'),
(15, 410000, 26650, 2173, 4756, 6970, NOW() - INTERVAL '22 days'),
(16, 182000, 12922, 746, 2730, 2184, NOW() - INTERVAL '32 days'),
(16, 416000, 29536, 1706, 6240, 4992, NOW() - INTERVAL '26 days'),
(16, 520000, 36920, 2132, 7800, 6240, NOW() - INTERVAL '3 days'),
(17, 241500, 22460, 1642, 6762, 2657, NOW() - INTERVAL '26 days'),
(17, 552000, 51336, 3754, 15456, 6072, NOW() - INTERVAL '20 days'),
(17, 690000, 64170, 4692, 19320, 7590, date_trunc('hour', NOW())),
(18, 98000, 7742, 696, 960, 3332, NOW() - INTERVAL '14 days'),
(18, 224000, 17696, 1590, 2195, 7616, NOW() - INTERVAL '8 days'),
(18, 280000, 22120, 1988, 2744, 9520, date_trunc('hour', NOW())),
(19, 33600, 2150, 134, 302, 1747, NOW() - INTERVAL '45 days'),
(19, 76800, 4915, 307, 691, 3994, NOW() - INTERVAL '39 days'),
(19, 96000, 6144, 384, 864, 4992, NOW() - INTERVAL '16 days'),
(20, 73500, 6468, 272, 735, 3602, NOW() - INTERVAL '31 days'),
(20, 168000, 14784, 622, 1680, 8232, NOW() - INTERVAL '25 days'),
(20, 210000, 18480, 777, 2100, 10290, NOW() - INTERVAL '2 days'),
(21, 115500, 9587, 670, 1386, 3927, NOW() - INTERVAL '9 days'),
(21, 264000, 21912, 1531, 3168, 8976, NOW() - INTERVAL '3 days'),
(21, 330000, 27390, 1914, 3960, 11220, date_trunc('hour', NOW())),
(22, 49000, 3871, 240, 784, 5488, NOW() - INTERVAL '3 days'),
(22, 140000, 11060, 686, 2240, 15680, date_trunc('hour', NOW())),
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
(30, 217000, 22134, 1736, 10416, 1953, NOW() - INTERVAL '35 days'),
(30, 496000, 50592, 3968, 23808, 4464, NOW() - INTERVAL '29 days'),
(30, 620000, 63240, 4960, 29760, 5580, NOW() - INTERVAL '6 days'),
(31, 308000, 32956, 2772, 16016, 3080, NOW() - INTERVAL '18 days'),
(31, 704000, 75328, 6336, 36608, 7040, NOW() - INTERVAL '12 days'),
(31, 880000, 94160, 7920, 45760, 8800, date_trunc('hour', NOW())),
(32, 189000, 21168, 2079, 11529, 2646, NOW() - INTERVAL '4 days'),
(32, 540000, 60480, 5940, 32940, 7560, date_trunc('hour', NOW())),
(33, 56000, 5488, 504, 2408, 448, NOW() - INTERVAL '1 days'),
(33, 160000, 15680, 1440, 6880, 1280, date_trunc('hour', NOW())),
(34, 133000, 7714, 1197, 1596, 5985, NOW() - INTERVAL '27 days'),
(34, 304000, 17632, 2736, 3648, 13680, NOW() - INTERVAL '21 days'),
(34, 380000, 22040, 3420, 4560, 17100, date_trunc('hour', NOW())),
(35, 73500, 5218, 588, 1911, 10290, NOW() - INTERVAL '11 days'),
(35, 168000, 11928, 1344, 4368, 23520, NOW() - INTERVAL '5 days'),
(35, 210000, 14910, 1680, 5460, 29400, date_trunc('hour', NOW())),
(36, 157500, 11655, 945, 4725, 9450, NOW() - INTERVAL '5 days'),
(36, 450000, 33300, 2700, 13500, 27000, date_trunc('hour', NOW())),
(37, 385000, 26180, 1925, 6930, 26950, NOW() - INTERVAL '21 days'),
(37, 880000, 59840, 4400, 15840, 61600, NOW() - INTERVAL '15 days'),
(37, 1100000, 74800, 5500, 19800, 77000, date_trunc('hour', NOW())),
(38, 322000, 23184, 2576, 4830, 30590, NOW() - INTERVAL '13 days'),
(38, 736000, 52992, 5888, 11040, 69920, NOW() - INTERVAL '7 days'),
(38, 920000, 66240, 7360, 13800, 87400, date_trunc('hour', NOW())),
(39, 196000, 15876, 1176, 3920, 25480, NOW() - INTERVAL '4 days'),
(39, 560000, 45360, 3360, 11200, 72800, date_trunc('hour', NOW())),
(40, 490000, 25480, 3430, 4410, 14700, NOW() - INTERVAL '29 days'),
(40, 1120000, 58240, 7840, 10080, 33600, NOW() - INTERVAL '23 days'),
(40, 1400000, 72800, 9800, 12600, 42000, date_trunc('hour', NOW())),
(41, 266000, 16226, 1330, 3724, 5320, NOW() - INTERVAL '15 days'),
(41, 608000, 37088, 3040, 8512, 12160, NOW() - INTERVAL '9 days'),
(41, 760000, 46360, 3800, 10640, 15200, date_trunc('hour', NOW())),
(42, 66500, 4655, 399, 1064, 1663, NOW() - INTERVAL '6 days'),
(42, 152000, 10640, 912, 2432, 3800, NOW() - INTERVAL '0 days'),
(42, 190000, 13300, 1140, 3040, 4750, date_trunc('hour', NOW())),
(43, 420000, 39900, 3360, 17640, 27300, NOW() - INTERVAL '17 days'),
(43, 960000, 91200, 7680, 40320, 62400, NOW() - INTERVAL '11 days'),
(43, 1200000, 114000, 9600, 50400, 78000, date_trunc('hour', NOW())),
(44, 224000, 22848, 1568, 8512, 11200, NOW() - INTERVAL '8 days'),
(44, 512000, 52224, 3584, 19456, 25600, NOW() - INTERVAL '2 days'),
(44, 640000, 65280, 4480, 24320, 32000, date_trunc('hour', NOW())),
(45, 52500, 4200, 472, 788, 3150, NOW() - INTERVAL '24 days'),
(45, 120000, 9600, 1080, 1800, 7200, NOW() - INTERVAL '18 days'),
(45, 150000, 12000, 1350, 2250, 9000, date_trunc('hour', NOW())),
(46, 108500, 7161, 1302, 1085, 3255, NOW() - INTERVAL '19 days'),
(46, 248000, 16368, 2976, 2480, 7440, NOW() - INTERVAL '13 days'),
(46, 310000, 20460, 3720, 3100, 9300, date_trunc('hour', NOW())),
(47, 31500, 2363, 284, 693, 2520, NOW() - INTERVAL '2 days'),
(47, 90000, 6750, 810, 1980, 7200, date_trunc('hour', NOW())),
(48, 98000, 5880, 686, 784, 4900, NOW() - INTERVAL '34 days'),
(48, 224000, 13440, 1568, 1792, 11200, NOW() - INTERVAL '28 days'),
(48, 280000, 16800, 1960, 2240, 14000, NOW() - INTERVAL '5 days'),
(49, 84000, 7140, 504, 2100, 10080, NOW() - INTERVAL '10 days'),
(49, 192000, 16320, 1152, 4800, 23040, NOW() - INTERVAL '4 days'),
(49, 240000, 20400, 1440, 6000, 28800, date_trunc('hour', NOW())),
(50, 49000, 3822, 539, 686, 4410, NOW() - INTERVAL '23 days'),
(50, 112000, 8736, 1232, 1568, 10080, NOW() - INTERVAL '17 days'),
(50, 140000, 10920, 1540, 1960, 12600, date_trunc('hour', NOW())),
(51, 33600, 3024, 235, 1176, 6048, NOW() - INTERVAL '7 days'),
(51, 76800, 6912, 538, 2688, 13824, NOW() - INTERVAL '1 days'),
(51, 96000, 8640, 672, 3360, 17280, date_trunc('hour', NOW())),
(52, 42000, 3444, 252, 840, 4620, NOW() - INTERVAL '2 days'),
(52, 120000, 9840, 720, 2400, 13200, date_trunc('hour', NOW())),
(58, 41799, 3431, 186, 1140, 1596, NOW() - INTERVAL '51 days'),
(58, 95541, 7842, 425, 2606, 3648, NOW() - INTERVAL '45 days'),
(58, 119426, 9802, 531, 3258, 4560, NOW() - INTERVAL '22 days'),
(59, 13400, 899, 44, 380, 138, NOW() - INTERVAL '128 days'),
(59, 30630, 2055, 100, 869, 315, NOW() - INTERVAL '122 days'),
(59, 38287, 2569, 125, 1086, 394, NOW() - INTERVAL '99 days'),
(60, 39094, 3364, 275, 790, 757, NOW() - INTERVAL '69 days'),
(60, 89358, 7690, 628, 1806, 1730, NOW() - INTERVAL '63 days'),
(60, 111698, 9612, 785, 2257, 2163, NOW() - INTERVAL '40 days'),
(61, 17431, 1589, 140, 191, 200, NOW() - INTERVAL '146 days'),
(61, 39842, 3633, 319, 436, 458, NOW() - INTERVAL '140 days'),
(61, 49803, 4541, 399, 544, 573, NOW() - INTERVAL '117 days'),
(62, 5157, 469, 33, 33, 77, NOW() - INTERVAL '139 days'),
(62, 11787, 1073, 75, 76, 175, NOW() - INTERVAL '133 days'),
(62, 14734, 1341, 94, 95, 219, NOW() - INTERVAL '110 days'),
(63, 8937, 512, 72, 241, 183, NOW() - INTERVAL '116 days'),
(63, 20426, 1170, 165, 550, 418, NOW() - INTERVAL '110 days'),
(63, 25533, 1463, 206, 688, 523, NOW() - INTERVAL '87 days'),
(64, 9689, 656, 59, 151, 314, NOW() - INTERVAL '74 days'),
(64, 22146, 1499, 136, 345, 717, NOW() - INTERVAL '68 days'),
(64, 27683, 1874, 169, 431, 897, NOW() - INTERVAL '45 days'),
(65, 11023, 1036, 41, 106, 144, NOW() - INTERVAL '37 days'),
(65, 25196, 2367, 94, 242, 330, NOW() - INTERVAL '31 days'),
(65, 31495, 2959, 118, 302, 412, NOW() - INTERVAL '8 days'),
(66, 20965, 1364, 107, 334, 601, NOW() - INTERVAL '156 days'),
(66, 47920, 3117, 244, 763, 1373, NOW() - INTERVAL '150 days'),
(66, 59900, 3897, 305, 953, 1717, NOW() - INTERVAL '127 days'),
(67, 8091, 425, 66, 88, 842, NOW() - INTERVAL '28 days'),
(67, 18494, 971, 151, 202, 1924, NOW() - INTERVAL '22 days'),
(67, 23117, 1214, 189, 253, 2405, date_trunc('hour', NOW())),
(68, 8942, 815, 60, 40, 880, NOW() - INTERVAL '51 days'),
(68, 20438, 1864, 137, 92, 2011, NOW() - INTERVAL '45 days'),
(68, 25548, 2330, 171, 115, 2514, NOW() - INTERVAL '22 days'),
(69, 7062, 551, 30, 39, 691, NOW() - INTERVAL '52 days'),
(69, 16142, 1260, 68, 89, 1579, NOW() - INTERVAL '46 days'),
(69, 20177, 1575, 85, 111, 1974, NOW() - INTERVAL '23 days'),
(70, 5799, 329, 47, 42, 102, NOW() - INTERVAL '33 days'),
(70, 13254, 752, 108, 95, 233, NOW() - INTERVAL '27 days'),
(70, 16568, 940, 135, 119, 291, NOW() - INTERVAL '4 days'),
(71, 5005, 353, 23, 133, 165, NOW() - INTERVAL '59 days'),
(71, 11440, 806, 52, 304, 377, NOW() - INTERVAL '53 days'),
(71, 14300, 1007, 65, 380, 471, NOW() - INTERVAL '30 days'),
(72, 7233, 502, 59, 178, 151, NOW() - INTERVAL '40 days'),
(72, 16533, 1148, 135, 407, 346, NOW() - INTERVAL '34 days'),
(72, 20666, 1435, 169, 509, 433, NOW() - INTERVAL '11 days'),
(73, 8961, 529, 71, 265, 116, NOW() - INTERVAL '99 days'),
(73, 20482, 1209, 162, 605, 264, NOW() - INTERVAL '93 days'),
(73, 25603, 1511, 203, 757, 330, NOW() - INTERVAL '70 days'),
(74, 7622, 602, 38, 42, 247, NOW() - INTERVAL '32 days'),
(74, 17422, 1376, 86, 97, 564, NOW() - INTERVAL '26 days'),
(74, 21777, 1719, 107, 121, 705, NOW() - INTERVAL '3 days'),
(75, 24921, 2462, 149, 276, 369, NOW() - INTERVAL '125 days'),
(75, 56963, 5627, 340, 632, 843, NOW() - INTERVAL '119 days'),
(75, 71204, 7033, 425, 789, 1054, NOW() - INTERVAL '96 days'),
(76, 37340, 2746, 305, 1092, 1258, NOW() - INTERVAL '61 days'),
(76, 85349, 6277, 696, 2496, 2876, NOW() - INTERVAL '55 days'),
(76, 106686, 7846, 871, 3121, 3595, NOW() - INTERVAL '32 days'),
(77, 12494, 1178, 73, 96, 281, NOW() - INTERVAL '63 days'),
(77, 28558, 2693, 166, 219, 643, NOW() - INTERVAL '57 days'),
(77, 35698, 3366, 207, 273, 804, NOW() - INTERVAL '34 days'),
(78, 58855, 5491, 218, 1195, 1600, NOW() - INTERVAL '120 days'),
(78, 134525, 12552, 499, 2730, 3657, NOW() - INTERVAL '114 days'),
(78, 168156, 15690, 623, 3413, 4571, NOW() - INTERVAL '91 days'),
(79, 14693, 1231, 52, 102, 286, NOW() - INTERVAL '25 days'),
(79, 33583, 2813, 120, 232, 654, NOW() - INTERVAL '19 days'),
(79, 41979, 3517, 150, 291, 817, date_trunc('hour', NOW())),
(80, 11697, 783, 43, 103, 373, NOW() - INTERVAL '157 days'),
(80, 26735, 1791, 98, 235, 852, NOW() - INTERVAL '151 days'),
(80, 33419, 2238, 122, 294, 1064, NOW() - INTERVAL '128 days'),
(81, 13221, 1226, 85, 98, 333, NOW() - INTERVAL '148 days'),
(81, 30220, 2802, 194, 223, 760, NOW() - INTERVAL '142 days'),
(81, 37775, 3503, 243, 279, 951, NOW() - INTERVAL '119 days'),
(82, 27261, 2639, 237, 706, 780, NOW() - INTERVAL '156 days'),
(82, 62311, 6032, 541, 1614, 1782, NOW() - INTERVAL '150 days'),
(82, 77889, 7540, 677, 2018, 2228, NOW() - INTERVAL '127 days'),
(83, 21526, 1157, 125, 445, 312, NOW() - INTERVAL '140 days'),
(83, 49202, 2644, 285, 1018, 713, NOW() - INTERVAL '134 days'),
(83, 61502, 3305, 356, 1272, 892, NOW() - INTERVAL '111 days'),
(84, 14753, 1360, 44, 244, 561, NOW() - INTERVAL '57 days'),
(84, 33722, 3109, 102, 557, 1283, NOW() - INTERVAL '51 days'),
(84, 42152, 3886, 127, 696, 1603, NOW() - INTERVAL '28 days'),
(85, 9480, 907, 75, 95, 250, NOW() - INTERVAL '80 days'),
(85, 21668, 2073, 173, 218, 571, NOW() - INTERVAL '74 days'),
(85, 27085, 2591, 216, 272, 714, NOW() - INTERVAL '51 days'),
(86, 18318, 1168, 75, 113, 272, NOW() - INTERVAL '145 days'),
(86, 41870, 2670, 172, 259, 622, NOW() - INTERVAL '139 days'),
(86, 52338, 3337, 215, 324, 777, NOW() - INTERVAL '116 days'),
(87, 16984, 1427, 137, 465, 529, NOW() - INTERVAL '94 days'),
(87, 38821, 3261, 314, 1063, 1210, NOW() - INTERVAL '88 days'),
(87, 48526, 4077, 392, 1328, 1513, NOW() - INTERVAL '65 days'),
(88, 8157, 787, 67, 70, 167, NOW() - INTERVAL '24 days'),
(88, 18646, 1799, 153, 159, 382, NOW() - INTERVAL '18 days'),
(88, 23307, 2248, 191, 199, 478, date_trunc('hour', NOW())),
(89, 13067, 999, 77, 115, 407, NOW() - INTERVAL '142 days'),
(89, 29866, 2282, 176, 262, 930, NOW() - INTERVAL '136 days'),
(89, 37333, 2853, 220, 328, 1163, NOW() - INTERVAL '113 days'),
(90, 14061, 1292, 58, 128, 291, NOW() - INTERVAL '155 days'),
(90, 32140, 2953, 133, 293, 666, NOW() - INTERVAL '149 days'),
(90, 40175, 3691, 166, 366, 833, NOW() - INTERVAL '126 days'),
(91, 38602, 2560, 265, 483, 619, NOW() - INTERVAL '161 days'),
(91, 88232, 5851, 605, 1103, 1416, NOW() - INTERVAL '155 days'),
(91, 110290, 7314, 757, 1379, 1770, NOW() - INTERVAL '132 days'),
(92, 5610, 352, 33, 58, 384, NOW() - INTERVAL '157 days'),
(92, 12823, 805, 76, 132, 878, NOW() - INTERVAL '151 days'),
(92, 16029, 1006, 95, 165, 1097, NOW() - INTERVAL '128 days'),
(93, 6897, 530, 58, 33, 100, NOW() - INTERVAL '136 days'),
(93, 15764, 1213, 132, 76, 229, NOW() - INTERVAL '130 days'),
(93, 19705, 1516, 165, 95, 286, NOW() - INTERVAL '107 days'),
(94, 5149, 409, 40, 35, 147, NOW() - INTERVAL '125 days'),
(94, 11769, 934, 92, 80, 337, NOW() - INTERVAL '119 days'),
(94, 14711, 1167, 115, 100, 421, NOW() - INTERVAL '96 days'),
(95, 12540, 800, 53, 268, 156, NOW() - INTERVAL '68 days'),
(95, 28663, 1829, 122, 613, 357, NOW() - INTERVAL '62 days'),
(95, 35829, 2286, 153, 766, 446, NOW() - INTERVAL '39 days'),
(96, 2849, 277, 9, 29, 76, NOW() - INTERVAL '39 days'),
(96, 6511, 633, 20, 67, 173, NOW() - INTERVAL '33 days'),
(96, 8139, 792, 25, 83, 217, NOW() - INTERVAL '10 days'),
(97, 18703, 1312, 114, 483, 520, NOW() - INTERVAL '131 days'),
(97, 42749, 2998, 260, 1103, 1189, NOW() - INTERVAL '125 days'),
(97, 53436, 3748, 325, 1379, 1486, NOW() - INTERVAL '102 days'),
(98, 4832, 411, 28, 137, 146, NOW() - INTERVAL '40 days'),
(98, 11046, 939, 64, 313, 334, NOW() - INTERVAL '34 days'),
(98, 13807, 1173, 80, 391, 417, NOW() - INTERVAL '11 days'),
(99, 144990, 9166, 885, 1791, 4272, NOW() - INTERVAL '94 days'),
(99, 331406, 20950, 2023, 4095, 9765, NOW() - INTERVAL '88 days'),
(99, 414258, 26188, 2528, 5118, 12206, NOW() - INTERVAL '65 days'),
(100, 40382, 3401, 353, 186, 444, NOW() - INTERVAL '135 days'),
(100, 92302, 7773, 806, 426, 1014, NOW() - INTERVAL '129 days'),
(100, 115378, 9717, 1008, 532, 1268, NOW() - INTERVAL '106 days'),
(101, 191741, 10719, 1121, 6106, 6139, NOW() - INTERVAL '17 days'),
(101, 438266, 24500, 2562, 13957, 14032, NOW() - INTERVAL '11 days'),
(101, 547832, 30625, 3203, 17447, 17540, date_trunc('hour', NOW())),
(102, 48524, 4809, 199, 243, 603, NOW() - INTERVAL '51 days'),
(102, 110911, 10993, 454, 556, 1379, NOW() - INTERVAL '45 days'),
(102, 138639, 13741, 567, 695, 1724, NOW() - INTERVAL '22 days'),
(103, 223756, 22063, 856, 5873, 4103, NOW() - INTERVAL '62 days'),
(103, 511442, 50430, 1955, 13425, 9379, NOW() - INTERVAL '56 days'),
(103, 639302, 63038, 2444, 16781, 11724, NOW() - INTERVAL '33 days'),
(104, 62428, 4485, 532, 480, 813, NOW() - INTERVAL '148 days'),
(104, 142692, 10252, 1216, 1097, 1858, NOW() - INTERVAL '142 days'),
(104, 178365, 12815, 1520, 1371, 2323, NOW() - INTERVAL '119 days'),
(105, 50493, 3386, 444, 793, 1050, NOW() - INTERVAL '155 days'),
(105, 115413, 7739, 1015, 1811, 2400, NOW() - INTERVAL '149 days'),
(105, 144266, 9674, 1268, 2264, 3000, NOW() - INTERVAL '126 days'),
(106, 113590, 6624, 390, 1606, 2540, NOW() - INTERVAL '120 days'),
(106, 259634, 15140, 892, 3670, 5806, NOW() - INTERVAL '114 days'),
(106, 324542, 18925, 1115, 4588, 7257, NOW() - INTERVAL '91 days'),
(107, 25757, 1946, 135, 627, 263, NOW() - INTERVAL '150 days'),
(107, 58874, 4449, 309, 1433, 601, NOW() - INTERVAL '144 days'),
(107, 73592, 5561, 387, 1791, 751, NOW() - INTERVAL '121 days'),
(108, 80510, 6968, 398, 1150, 2747, NOW() - INTERVAL '128 days'),
(108, 184023, 15928, 910, 2629, 6278, NOW() - INTERVAL '122 days'),
(108, 230029, 19910, 1137, 3286, 7848, NOW() - INTERVAL '99 days'),
(109, 25839, 1394, 92, 769, 866, NOW() - INTERVAL '23 days'),
(109, 59060, 3186, 211, 1758, 1979, NOW() - INTERVAL '17 days'),
(109, 73825, 3983, 264, 2198, 2474, date_trunc('hour', NOW())),
(110, 17386, 1620, 58, 166, 592, NOW() - INTERVAL '35 days'),
(110, 39740, 3703, 133, 380, 1354, NOW() - INTERVAL '29 days'),
(110, 49675, 4628, 166, 475, 1693, NOW() - INTERVAL '6 days'),
(111, 21645, 1623, 139, 156, 635, NOW() - INTERVAL '73 days'),
(111, 49474, 3709, 318, 357, 1451, NOW() - INTERVAL '67 days'),
(111, 61842, 4636, 398, 446, 1814, NOW() - INTERVAL '44 days'),
(112, 92761, 8628, 668, 2049, 1439, NOW() - INTERVAL '55 days'),
(112, 212026, 19720, 1527, 4684, 3289, NOW() - INTERVAL '49 days'),
(112, 265032, 24650, 1909, 5855, 4111, NOW() - INTERVAL '26 days'),
(113, 21793, 1807, 121, 91, 472, NOW() - INTERVAL '27 days'),
(113, 49812, 4130, 277, 207, 1078, NOW() - INTERVAL '21 days'),
(113, 62265, 5162, 347, 259, 1347, date_trunc('hour', NOW())),
(114, 116795, 9112, 994, 2555, 1283, NOW() - INTERVAL '27 days'),
(114, 266961, 20828, 2271, 5840, 2932, NOW() - INTERVAL '21 days'),
(114, 333701, 26035, 2839, 7300, 3665, date_trunc('hour', NOW())),
(115, 51869, 2882, 401, 338, 6057, NOW() - INTERVAL '157 days'),
(115, 118557, 6588, 916, 774, 13845, NOW() - INTERVAL '151 days'),
(115, 148196, 8235, 1145, 967, 17307, NOW() - INTERVAL '128 days'),
(116, 80361, 4313, 446, 428, 1993, NOW() - INTERVAL '15 days'),
(116, 183682, 9858, 1019, 978, 4555, NOW() - INTERVAL '9 days'),
(116, 229603, 12322, 1274, 1222, 5694, date_trunc('hour', NOW())),
(117, 32763, 3113, 283, 347, 3049, NOW() - INTERVAL '144 days'),
(117, 74888, 7116, 648, 794, 6969, NOW() - INTERVAL '138 days'),
(117, 93610, 8895, 809, 993, 8712, NOW() - INTERVAL '115 days'),
(118, 45444, 3442, 165, 306, 1658, NOW() - INTERVAL '161 days'),
(118, 103872, 7868, 377, 699, 3789, NOW() - INTERVAL '155 days'),
(118, 129840, 9835, 471, 874, 4737, NOW() - INTERVAL '132 days'),
(119, 103705, 6144, 788, 1673, 1163, NOW() - INTERVAL '48 days'),
(119, 237040, 14043, 1800, 3825, 2658, NOW() - INTERVAL '42 days'),
(119, 296300, 17554, 2250, 4781, 3322, NOW() - INTERVAL '19 days'),
(120, 67518, 5253, 557, 847, 950, NOW() - INTERVAL '71 days'),
(120, 154326, 12007, 1273, 1936, 2171, NOW() - INTERVAL '65 days'),
(120, 192908, 15008, 1591, 2420, 2714, NOW() - INTERVAL '42 days'),
(121, 52708, 3917, 274, 772, 629, NOW() - INTERVAL '77 days'),
(121, 120475, 8954, 627, 1764, 1438, NOW() - INTERVAL '71 days'),
(121, 150594, 11192, 784, 2205, 1797, NOW() - INTERVAL '48 days'),
(122, 19601, 1580, 68, 352, 343, NOW() - INTERVAL '81 days'),
(122, 44803, 3611, 154, 805, 784, NOW() - INTERVAL '75 days'),
(122, 56004, 4513, 193, 1007, 980, NOW() - INTERVAL '52 days'),
(123, 9977, 940, 63, 52, 223, NOW() - INTERVAL '111 days'),
(123, 22806, 2148, 145, 118, 510, NOW() - INTERVAL '105 days'),
(123, 28507, 2685, 181, 148, 637, NOW() - INTERVAL '82 days'),
(124, 16446, 893, 127, 179, 212, NOW() - INTERVAL '140 days'),
(124, 37590, 2042, 291, 410, 486, NOW() - INTERVAL '134 days'),
(124, 46988, 2552, 364, 512, 607, NOW() - INTERVAL '111 days'),
(125, 44691, 4268, 378, 815, 677, NOW() - INTERVAL '135 days'),
(125, 102151, 9755, 864, 1863, 1547, NOW() - INTERVAL '129 days'),
(125, 127689, 12194, 1080, 2329, 1934, NOW() - INTERVAL '106 days'),
(126, 12746, 1093, 66, 149, 181, NOW() - INTERVAL '27 days'),
(126, 29134, 2497, 151, 342, 415, NOW() - INTERVAL '21 days'),
(126, 36417, 3122, 188, 427, 518, date_trunc('hour', NOW())),
(127, 36229, 3369, 276, 638, 755, NOW() - INTERVAL '54 days'),
(127, 82808, 7701, 631, 1459, 1726, NOW() - INTERVAL '48 days'),
(127, 103510, 9626, 788, 1823, 2157, NOW() - INTERVAL '25 days'),
(128, 24035, 1272, 82, 499, 279, NOW() - INTERVAL '128 days'),
(128, 54936, 2906, 188, 1140, 637, NOW() - INTERVAL '122 days'),
(128, 68670, 3633, 235, 1425, 797, NOW() - INTERVAL '99 days'),
(129, 26415, 2101, 127, 544, 648, NOW() - INTERVAL '131 days'),
(129, 60377, 4803, 291, 1244, 1482, NOW() - INTERVAL '125 days'),
(129, 75471, 6004, 363, 1555, 1853, NOW() - INTERVAL '102 days'),
(130, 9385, 600, 61, 82, 657, NOW() - INTERVAL '46 days'),
(130, 21451, 1372, 139, 187, 1503, NOW() - INTERVAL '40 days'),
(130, 26814, 1715, 174, 234, 1879, NOW() - INTERVAL '17 days'),
(131, 18171, 1763, 79, 351, 512, NOW() - INTERVAL '43 days'),
(131, 41533, 4029, 180, 802, 1171, NOW() - INTERVAL '37 days'),
(131, 51916, 5037, 225, 1002, 1463, NOW() - INTERVAL '14 days'),
(132, 4684, 255, 32, 22, 98, NOW() - INTERVAL '120 days'),
(132, 10706, 584, 74, 50, 224, NOW() - INTERVAL '114 days'),
(132, 13383, 730, 92, 63, 280, NOW() - INTERVAL '91 days'),
(133, 14640, 1245, 107, 132, 1158, NOW() - INTERVAL '24 days'),
(133, 33463, 2847, 244, 301, 2646, NOW() - INTERVAL '18 days'),
(133, 41829, 3558, 305, 377, 3308, date_trunc('hour', NOW())),
(134, 23336, 1368, 152, 335, 825, NOW() - INTERVAL '93 days'),
(134, 53339, 3128, 346, 767, 1885, NOW() - INTERVAL '87 days'),
(134, 66674, 3909, 433, 958, 2356, NOW() - INTERVAL '64 days'),
(135, 47650, 4720, 318, 1355, 803, NOW() - INTERVAL '161 days'),
(135, 108914, 10789, 727, 3097, 1836, NOW() - INTERVAL '155 days'),
(135, 136142, 13486, 908, 3871, 2295, NOW() - INTERVAL '132 days'),
(136, 9624, 787, 60, 66, 322, NOW() - INTERVAL '23 days'),
(136, 21997, 1799, 136, 152, 737, NOW() - INTERVAL '17 days'),
(136, 27496, 2248, 171, 190, 921, date_trunc('hour', NOW())),
(137, 29722, 2128, 164, 689, 995, NOW() - INTERVAL '50 days'),
(137, 67936, 4865, 375, 1576, 2273, NOW() - INTERVAL '44 days'),
(137, 84920, 6081, 469, 1970, 2842, NOW() - INTERVAL '21 days'),
(138, 20943, 1197, 142, 599, 301, NOW() - INTERVAL '101 days'),
(138, 47870, 2735, 325, 1368, 689, NOW() - INTERVAL '95 days'),
(138, 59838, 3419, 406, 1710, 861, NOW() - INTERVAL '72 days'),
(139, 12096, 1040, 44, 336, 406, NOW() - INTERVAL '113 days'),
(139, 27649, 2377, 100, 768, 929, NOW() - INTERVAL '107 days'),
(139, 34561, 2971, 124, 960, 1161, NOW() - INTERVAL '84 days'),
(140, 3896, 251, 32, 26, 134, NOW() - INTERVAL '82 days'),
(140, 8905, 574, 74, 59, 305, NOW() - INTERVAL '76 days'),
(140, 11131, 718, 93, 74, 382, NOW() - INTERVAL '53 days'),
(141, 13599, 817, 105, 169, 326, NOW() - INTERVAL '23 days'),
(141, 31084, 1867, 241, 387, 745, NOW() - INTERVAL '17 days'),
(141, 38855, 2333, 301, 484, 931, date_trunc('hour', NOW())),
(142, 14758, 1141, 47, 444, 340, NOW() - INTERVAL '118 days'),
(142, 33732, 2607, 107, 1014, 777, NOW() - INTERVAL '112 days'),
(142, 42165, 3259, 133, 1268, 971, NOW() - INTERVAL '89 days'),
(143, 14899, 1344, 75, 458, 251, NOW() - INTERVAL '134 days'),
(143, 34056, 3072, 171, 1048, 574, NOW() - INTERVAL '128 days'),
(143, 42570, 3840, 214, 1309, 718, NOW() - INTERVAL '105 days'),
(144, 22652, 1904, 77, 621, 784, NOW() - INTERVAL '66 days'),
(144, 51777, 4353, 177, 1419, 1792, NOW() - INTERVAL '60 days'),
(144, 64721, 5441, 221, 1774, 2240, NOW() - INTERVAL '37 days'),
(145, 4938, 460, 34, 28, 59, NOW() - INTERVAL '74 days'),
(145, 11286, 1052, 77, 64, 136, NOW() - INTERVAL '68 days'),
(145, 14108, 1315, 96, 80, 170, NOW() - INTERVAL '45 days'),
(146, 14583, 769, 101, 264, 256, NOW() - INTERVAL '17 days'),
(146, 33334, 1759, 230, 604, 585, NOW() - INTERVAL '11 days'),
(146, 41667, 2198, 288, 755, 732, date_trunc('hour', NOW())),
(147, 16770, 1092, 145, 475, 648, NOW() - INTERVAL '36 days'),
(147, 38330, 2495, 332, 1086, 1482, NOW() - INTERVAL '30 days'),
(147, 47913, 3119, 415, 1358, 1853, NOW() - INTERVAL '7 days'),
(148, 15237, 1436, 108, 223, 356, NOW() - INTERVAL '123 days'),
(148, 34826, 3281, 246, 510, 814, NOW() - INTERVAL '117 days'),
(148, 43533, 4101, 307, 637, 1017, NOW() - INTERVAL '94 days'),
(149, 9381, 930, 64, 101, 118, NOW() - INTERVAL '41 days'),
(149, 21442, 2126, 147, 231, 269, NOW() - INTERVAL '35 days'),
(149, 26802, 2657, 184, 289, 336, NOW() - INTERVAL '12 days'),
(150, 1109, 78, 7, 9, 24, NOW() - INTERVAL '114 days'),
(150, 2534, 179, 15, 21, 56, NOW() - INTERVAL '108 days'),
(150, 3168, 224, 19, 26, 69, NOW() - INTERVAL '85 days'),
(151, 9360, 825, 76, 164, 278, NOW() - INTERVAL '131 days'),
(151, 21394, 1886, 174, 375, 636, NOW() - INTERVAL '125 days'),
(151, 26742, 2358, 217, 468, 794, NOW() - INTERVAL '102 days'),
(152, 9508, 542, 45, 200, 372, NOW() - INTERVAL '30 days'),
(152, 21732, 1238, 104, 458, 851, NOW() - INTERVAL '24 days'),
(152, 27165, 1548, 129, 573, 1063, NOW() - INTERVAL '1 days'),
(153, 2758, 158, 19, 28, 43, NOW() - INTERVAL '127 days'),
(153, 6304, 362, 43, 63, 99, NOW() - INTERVAL '121 days'),
(153, 7880, 452, 53, 79, 123, NOW() - INTERVAL '98 days'),
(154, 5100, 496, 25, 87, 68, NOW() - INTERVAL '49 days'),
(154, 11657, 1133, 57, 198, 156, NOW() - INTERVAL '43 days'),
(154, 14571, 1417, 72, 248, 195, NOW() - INTERVAL '20 days'),
(155, 5692, 517, 40, 32, 66, NOW() - INTERVAL '14 days'),
(155, 13010, 1183, 90, 73, 152, NOW() - INTERVAL '8 days'),
(155, 16262, 1478, 113, 91, 190, date_trunc('hour', NOW())),
(156, 113254, 5771, 724, 1453, 3204, NOW() - INTERVAL '108 days'),
(156, 258866, 13191, 1654, 3321, 7322, NOW() - INTERVAL '102 days'),
(156, 323583, 16489, 2067, 4152, 9153, NOW() - INTERVAL '79 days'),
(157, 94598, 5668, 351, 794, 1715, NOW() - INTERVAL '162 days'),
(157, 216223, 12955, 803, 1814, 3920, NOW() - INTERVAL '156 days'),
(157, 270279, 16193, 1004, 2268, 4900, NOW() - INTERVAL '133 days'),
(158, 271193, 17318, 979, 7118, 5227, NOW() - INTERVAL '144 days'),
(158, 619870, 39584, 2237, 16269, 11947, NOW() - INTERVAL '138 days'),
(158, 774838, 49480, 2797, 20336, 14934, NOW() - INTERVAL '115 days'),
(159, 36089, 2241, 182, 178, 831, NOW() - INTERVAL '45 days'),
(159, 82489, 5122, 416, 408, 1899, NOW() - INTERVAL '39 days'),
(159, 103111, 6403, 520, 509, 2374, NOW() - INTERVAL '16 days'),
(160, 48784, 3956, 235, 487, 3419, NOW() - INTERVAL '78 days'),
(160, 111506, 9042, 538, 1114, 7814, NOW() - INTERVAL '72 days'),
(160, 139383, 11303, 672, 1393, 9768, NOW() - INTERVAL '49 days'),
(161, 73057, 3888, 578, 1924, 1768, NOW() - INTERVAL '41 days'),
(161, 166987, 8886, 1321, 4398, 4041, NOW() - INTERVAL '35 days'),
(161, 208734, 11107, 1651, 5497, 5051, NOW() - INTERVAL '12 days'),
(162, 163663, 9656, 1096, 3431, 3247, NOW() - INTERVAL '39 days'),
(162, 374087, 22071, 2506, 7841, 7422, NOW() - INTERVAL '33 days'),
(162, 467609, 27589, 3132, 9802, 9278, NOW() - INTERVAL '10 days'),
(163, 185599, 11197, 947, 3419, 7052, NOW() - INTERVAL '31 days'),
(163, 424227, 25593, 2165, 7816, 16118, NOW() - INTERVAL '25 days'),
(163, 530284, 31991, 2706, 9769, 20147, NOW() - INTERVAL '2 days'),
(164, 58742, 5213, 405, 650, 5863, NOW() - INTERVAL '158 days'),
(164, 134268, 11916, 925, 1485, 13400, NOW() - INTERVAL '152 days'),
(164, 167835, 14895, 1156, 1856, 16750, NOW() - INTERVAL '129 days'),
(165, 32344, 2457, 272, 636, 331, NOW() - INTERVAL '39 days'),
(165, 73929, 5617, 621, 1453, 756, NOW() - INTERVAL '33 days'),
(165, 92411, 7021, 777, 1816, 945, NOW() - INTERVAL '10 days'),
(166, 26076, 2023, 197, 790, 683, NOW() - INTERVAL '80 days'),
(166, 59602, 4624, 451, 1807, 1560, NOW() - INTERVAL '74 days'),
(166, 74502, 5780, 564, 2259, 1950, NOW() - INTERVAL '51 days'),
(167, 79052, 4063, 357, 1493, 1614, NOW() - INTERVAL '86 days'),
(167, 180690, 9287, 816, 3413, 3689, NOW() - INTERVAL '80 days'),
(167, 225863, 11609, 1020, 4266, 4611, NOW() - INTERVAL '57 days'),
(168, 63233, 5533, 308, 1281, 1322, NOW() - INTERVAL '143 days'),
(168, 144534, 12648, 703, 2928, 3021, NOW() - INTERVAL '137 days'),
(168, 180667, 15810, 879, 3660, 3776, NOW() - INTERVAL '114 days'),
(169, 34771, 2268, 180, 337, 1158, NOW() - INTERVAL '109 days'),
(169, 79477, 5183, 411, 770, 2647, NOW() - INTERVAL '103 days'),
(169, 99346, 6479, 513, 962, 3309, NOW() - INTERVAL '80 days'),
(170, 7967, 790, 65, 45, 220, NOW() - INTERVAL '22 days'),
(170, 18211, 1805, 148, 103, 503, NOW() - INTERVAL '16 days'),
(170, 22764, 2257, 185, 129, 629, date_trunc('hour', NOW())),
(171, 63177, 3847, 253, 1275, 665, NOW() - INTERVAL '161 days'),
(171, 144405, 8793, 578, 2914, 1520, NOW() - INTERVAL '155 days'),
(171, 180506, 10991, 722, 3643, 1900, NOW() - INTERVAL '132 days'),
(172, 15226, 990, 116, 155, 312, NOW() - INTERVAL '61 days'),
(172, 34802, 2263, 265, 355, 712, NOW() - INTERVAL '55 days'),
(172, 43502, 2829, 331, 444, 890, NOW() - INTERVAL '32 days'),
(173, 72755, 5082, 462, 2076, 779, NOW() - INTERVAL '81 days'),
(173, 166298, 11617, 1055, 4745, 1782, NOW() - INTERVAL '75 days'),
(173, 207872, 14521, 1319, 5931, 2227, NOW() - INTERVAL '52 days'),
(174, 42335, 3019, 180, 460, 726, NOW() - INTERVAL '138 days'),
(174, 96766, 6900, 411, 1052, 1659, NOW() - INTERVAL '132 days'),
(174, 120957, 8625, 513, 1315, 2074, NOW() - INTERVAL '109 days'),
(175, 178464, 10265, 1288, 3064, 3067, NOW() - INTERVAL '162 days'),
(175, 407917, 23463, 2944, 7004, 7011, NOW() - INTERVAL '156 days'),
(175, 509896, 29329, 3680, 8755, 8763, NOW() - INTERVAL '133 days'),
(176, 126086, 8067, 873, 3283, 2197, NOW() - INTERVAL '71 days'),
(176, 288198, 18439, 1996, 7503, 5023, NOW() - INTERVAL '65 days'),
(176, 360247, 23049, 2495, 9379, 6279, NOW() - INTERVAL '42 days'),
(177, 81041, 6396, 546, 2591, 851, NOW() - INTERVAL '100 days'),
(177, 185236, 14620, 1249, 5921, 1944, NOW() - INTERVAL '94 days'),
(177, 231545, 18274, 1561, 7402, 2430, NOW() - INTERVAL '71 days'),
(178, 56648, 3713, 421, 583, 1948, NOW() - INTERVAL '26 days'),
(178, 129482, 8487, 963, 1333, 4453, NOW() - INTERVAL '20 days'),
(178, 161852, 10608, 1204, 1666, 5567, date_trunc('hour', NOW())),
(179, 127454, 7085, 386, 3302, 2409, NOW() - INTERVAL '108 days'),
(179, 291323, 16193, 883, 7547, 5507, NOW() - INTERVAL '102 days'),
(179, 364154, 20242, 1104, 9434, 6883, NOW() - INTERVAL '79 days'),
(180, 202941, 15407, 1150, 4935, 3968, NOW() - INTERVAL '151 days'),
(180, 463866, 35216, 2630, 11280, 9071, NOW() - INTERVAL '145 days'),
(180, 579832, 44020, 3287, 14100, 11338, NOW() - INTERVAL '122 days'),
(181, 23442, 1638, 96, 133, 919, NOW() - INTERVAL '56 days'),
(181, 53582, 3743, 218, 304, 2101, NOW() - INTERVAL '50 days'),
(181, 66977, 4679, 273, 379, 2626, NOW() - INTERVAL '27 days'),
(182, 12917, 920, 107, 125, 299, NOW() - INTERVAL '23 days'),
(182, 29525, 2103, 245, 286, 683, NOW() - INTERVAL '17 days'),
(182, 36906, 2629, 306, 358, 854, date_trunc('hour', NOW())),
(183, 18056, 1716, 132, 111, 1215, NOW() - INTERVAL '54 days'),
(183, 41271, 3921, 302, 253, 2778, NOW() - INTERVAL '48 days'),
(183, 51589, 4902, 378, 317, 3472, NOW() - INTERVAL '25 days'),
(184, 53688, 4405, 365, 1281, 1867, NOW() - INTERVAL '102 days'),
(184, 122714, 10069, 835, 2928, 4267, NOW() - INTERVAL '96 days'),
(184, 153393, 12586, 1044, 3660, 5333, NOW() - INTERVAL '73 days'),
(185, 9545, 501, 77, 75, 617, NOW() - INTERVAL '107 days'),
(185, 21816, 1146, 175, 171, 1411, NOW() - INTERVAL '101 days'),
(185, 27270, 1432, 219, 214, 1763, NOW() - INTERVAL '78 days'),
(186, 16886, 1632, 90, 157, 1337, NOW() - INTERVAL '28 days'),
(186, 38597, 3731, 206, 360, 3056, NOW() - INTERVAL '22 days'),
(186, 48246, 4663, 258, 449, 3820, date_trunc('hour', NOW())),
(187, 64284, 3800, 322, 1388, 1943, NOW() - INTERVAL '115 days'),
(187, 146934, 8686, 735, 3173, 4441, NOW() - INTERVAL '109 days'),
(187, 183668, 10857, 919, 3967, 5551, NOW() - INTERVAL '86 days'),
(188, 42926, 3890, 342, 1139, 776, NOW() - INTERVAL '132 days'),
(188, 98116, 8892, 782, 2603, 1774, NOW() - INTERVAL '126 days'),
(188, 122645, 11114, 977, 3253, 2217, NOW() - INTERVAL '103 days'),
(189, 21346, 2040, 138, 199, 402, NOW() - INTERVAL '121 days'),
(189, 48790, 4663, 315, 456, 918, NOW() - INTERVAL '115 days'),
(189, 60988, 5829, 394, 570, 1148, NOW() - INTERVAL '92 days'),
(190, 232500, 18195, 1691, 4216, 8391, NOW() - INTERVAL '18 days'),
(190, 531430, 41589, 3865, 9636, 19179, NOW() - INTERVAL '12 days'),
(190, 664287, 51986, 4831, 12045, 23974, date_trunc('hour', NOW())),
(191, 38393, 2378, 126, 284, 2816, NOW() - INTERVAL '125 days'),
(191, 87754, 5436, 289, 650, 6437, NOW() - INTERVAL '119 days'),
(191, 109693, 6795, 361, 812, 8047, NOW() - INTERVAL '96 days'),
(192, 122909, 10041, 1079, 568, 10629, NOW() - INTERVAL '13 days'),
(192, 280935, 22951, 2465, 1299, 24295, NOW() - INTERVAL '7 days'),
(192, 351169, 28689, 3082, 1623, 30369, date_trunc('hour', NOW())),
(193, 227239, 21121, 1095, 3602, 8781, NOW() - INTERVAL '124 days'),
(193, 519403, 48276, 2503, 8233, 20070, NOW() - INTERVAL '118 days'),
(193, 649254, 60345, 3129, 10291, 25088, NOW() - INTERVAL '95 days'),
(194, 226476, 12956, 1009, 3770, 4852, NOW() - INTERVAL '78 days'),
(194, 517659, 29615, 2306, 8617, 11089, NOW() - INTERVAL '72 days'),
(194, 647074, 37019, 2883, 10771, 13862, NOW() - INTERVAL '49 days'),
(195, 101496, 9433, 761, 934, 2039, NOW() - INTERVAL '141 days'),
(195, 231990, 21561, 1739, 2135, 4661, NOW() - INTERVAL '135 days'),
(195, 289988, 26951, 2174, 2668, 5826, NOW() - INTERVAL '112 days'),
(196, 234904, 15842, 921, 7240, 4005, NOW() - INTERVAL '43 days'),
(196, 536922, 36210, 2106, 16548, 9154, NOW() - INTERVAL '37 days'),
(196, 671153, 45262, 2633, 20685, 11443, NOW() - INTERVAL '14 days'),
(197, 290388, 22798, 2263, 4506, 7580, NOW() - INTERVAL '105 days'),
(197, 663744, 52110, 5174, 10299, 17326, NOW() - INTERVAL '99 days'),
(197, 829680, 65138, 6467, 12874, 21658, NOW() - INTERVAL '76 days'),
(198, 408602, 21508, 2665, 7057, 9320, NOW() - INTERVAL '93 days'),
(198, 933946, 49161, 6092, 16129, 21302, NOW() - INTERVAL '87 days'),
(198, 1167433, 61451, 7615, 20162, 26628, NOW() - INTERVAL '64 days'),
(199, 145464, 14371, 567, 4135, 2905, NOW() - INTERVAL '121 days'),
(199, 332490, 32847, 1296, 9452, 6640, NOW() - INTERVAL '115 days'),
(199, 415612, 41059, 1620, 11816, 8300, NOW() - INTERVAL '92 days'),
(200, 427396, 30249, 1700, 6632, 9837, NOW() - INTERVAL '21 days'),
(200, 976905, 69142, 3886, 15158, 22484, NOW() - INTERVAL '15 days'),
(200, 1221131, 86427, 4857, 18947, 28105, date_trunc('hour', NOW())),
(201, 182674, 9961, 1125, 5558, 6046, NOW() - INTERVAL '18 days'),
(201, 417540, 22768, 2571, 12703, 13818, NOW() - INTERVAL '12 days'),
(201, 521925, 28460, 3213, 15879, 17273, date_trunc('hour', NOW())),
(202, 453180, 23495, 3901, 10698, 7707, NOW() - INTERVAL '66 days'),
(202, 1035839, 53704, 8916, 24453, 17617, NOW() - INTERVAL '60 days'),
(202, 1294799, 67130, 11145, 30567, 22021, NOW() - INTERVAL '37 days'),
(203, 265084, 17868, 2263, 5763, 10002, NOW() - INTERVAL '140 days'),
(203, 605907, 40841, 5174, 13173, 22861, NOW() - INTERVAL '134 days'),
(203, 757384, 51051, 6467, 16467, 28577, NOW() - INTERVAL '111 days'),
(204, 403782, 35502, 2372, 6858, 7770, NOW() - INTERVAL '79 days'),
(204, 922930, 81147, 5422, 15676, 17760, NOW() - INTERVAL '73 days'),
(204, 1153663, 101434, 6777, 19595, 22200, NOW() - INTERVAL '50 days'),
(205, 161219, 8760, 871, 4333, 4995, NOW() - INTERVAL '53 days'),
(205, 368501, 20024, 1992, 9904, 11417, NOW() - INTERVAL '47 days'),
(205, 460626, 25030, 2490, 12380, 14272, NOW() - INTERVAL '24 days'),
(206, 52188, 2878, 309, 875, 1594, NOW() - INTERVAL '79 days'),
(206, 119286, 6579, 706, 2000, 3644, NOW() - INTERVAL '73 days'),
(206, 149108, 8223, 882, 2500, 4555, NOW() - INTERVAL '50 days'),
(207, 29339, 1504, 189, 399, 756, NOW() - INTERVAL '103 days'),
(207, 67062, 3439, 432, 911, 1729, NOW() - INTERVAL '97 days'),
(207, 83827, 4298, 540, 1139, 2161, NOW() - INTERVAL '74 days'),
(208, 85380, 4726, 621, 2487, 1076, NOW() - INTERVAL '117 days'),
(208, 195154, 10802, 1420, 5685, 2460, NOW() - INTERVAL '111 days'),
(208, 243942, 13503, 1775, 7107, 3075, NOW() - INTERVAL '88 days'),
(209, 44198, 2997, 257, 651, 1173, NOW() - INTERVAL '152 days'),
(209, 101025, 6851, 587, 1487, 2682, NOW() - INTERVAL '146 days'),
(209, 126281, 8564, 733, 1859, 3353, NOW() - INTERVAL '123 days'),
(210, 27501, 2369, 142, 782, 426, NOW() - INTERVAL '50 days'),
(210, 62859, 5416, 323, 1788, 974, NOW() - INTERVAL '44 days'),
(210, 78574, 6770, 404, 2235, 1218, NOW() - INTERVAL '21 days'),
(211, 16145, 1171, 67, 157, 407, NOW() - INTERVAL '139 days'),
(211, 36903, 2676, 153, 358, 930, NOW() - INTERVAL '133 days'),
(211, 46129, 3344, 191, 448, 1163, NOW() - INTERVAL '110 days'),
(212, 18737, 1214, 146, 202, 236, NOW() - INTERVAL '17 days'),
(212, 42827, 2774, 335, 461, 540, NOW() - INTERVAL '11 days'),
(212, 53534, 3468, 418, 576, 675, date_trunc('hour', NOW())),
(213, 32992, 2298, 192, 715, 695, NOW() - INTERVAL '152 days'),
(213, 75411, 5252, 438, 1634, 1589, NOW() - INTERVAL '146 days'),
(213, 94264, 6565, 547, 2043, 1986, NOW() - INTERVAL '123 days'),
(214, 13196, 1007, 59, 68, 159, NOW() - INTERVAL '130 days'),
(214, 30162, 2301, 134, 156, 364, NOW() - INTERVAL '124 days'),
(214, 37702, 2876, 167, 195, 455, NOW() - INTERVAL '101 days'),
(215, 64725, 3393, 372, 957, 1701, NOW() - INTERVAL '34 days'),
(215, 147943, 7756, 850, 2187, 3889, NOW() - INTERVAL '28 days'),
(215, 184929, 9695, 1063, 2734, 4861, NOW() - INTERVAL '5 days'),
(216, 81769, 6112, 395, 1519, 950, NOW() - INTERVAL '87 days'),
(216, 186902, 13970, 902, 3473, 2172, NOW() - INTERVAL '81 days'),
(216, 233627, 17463, 1128, 4341, 2715, NOW() - INTERVAL '58 days'),
(217, 130270, 10963, 1013, 2607, 3666, NOW() - INTERVAL '147 days'),
(217, 297760, 25058, 2316, 5958, 8378, NOW() - INTERVAL '141 days'),
(217, 372200, 31322, 2895, 7448, 10473, NOW() - INTERVAL '118 days'),
(218, 20160, 1595, 144, 225, 2379, NOW() - INTERVAL '90 days'),
(218, 46081, 3647, 329, 514, 5438, NOW() - INTERVAL '84 days'),
(218, 57601, 4558, 411, 643, 6798, NOW() - INTERVAL '61 days'),
(219, 49752, 4885, 383, 889, 735, NOW() - INTERVAL '31 days'),
(219, 113718, 11165, 875, 2032, 1681, NOW() - INTERVAL '25 days'),
(219, 142148, 13956, 1094, 2540, 2101, NOW() - INTERVAL '2 days'),
(220, 14668, 1247, 115, 91, 274, NOW() - INTERVAL '151 days'),
(220, 33527, 2851, 262, 207, 625, NOW() - INTERVAL '145 days'),
(220, 41909, 3564, 328, 259, 782, NOW() - INTERVAL '122 days'),
(221, 167242, 15903, 1170, 4679, 2089, NOW() - INTERVAL '121 days'),
(221, 382267, 36350, 2675, 10695, 4775, NOW() - INTERVAL '115 days'),
(221, 477834, 45437, 3344, 13368, 5968, NOW() - INTERVAL '92 days'),
(222, 8853, 785, 78, 100, 242, NOW() - INTERVAL '121 days'),
(222, 20236, 1794, 179, 229, 554, NOW() - INTERVAL '115 days'),
(222, 25295, 2243, 224, 286, 693, NOW() - INTERVAL '92 days'),
(223, 12996, 845, 55, 78, 427, NOW() - INTERVAL '146 days'),
(223, 29704, 1931, 125, 179, 975, NOW() - INTERVAL '140 days'),
(223, 37130, 2414, 157, 224, 1219, NOW() - INTERVAL '117 days'),
(224, 6341, 507, 44, 27, 229, NOW() - INTERVAL '55 days'),
(224, 14493, 1160, 101, 62, 522, NOW() - INTERVAL '49 days'),
(224, 18116, 1450, 126, 77, 653, NOW() - INTERVAL '26 days'),
(225, 6088, 337, 31, 71, 83, NOW() - INTERVAL '149 days'),
(225, 13916, 771, 71, 161, 191, NOW() - INTERVAL '143 days'),
(225, 17395, 964, 89, 202, 239, NOW() - INTERVAL '120 days'),
(226, 28138, 2179, 180, 612, 1043, NOW() - INTERVAL '50 days'),
(226, 64316, 4981, 412, 1400, 2385, NOW() - INTERVAL '44 days'),
(226, 80395, 6226, 515, 1750, 2981, NOW() - INTERVAL '21 days'),
(227, 7994, 458, 35, 52, 185, NOW() - INTERVAL '95 days'),
(227, 18271, 1048, 80, 118, 423, NOW() - INTERVAL '89 days'),
(227, 22839, 1309, 100, 148, 528, NOW() - INTERVAL '66 days'),
(228, 13454, 763, 88, 75, 238, NOW() - INTERVAL '116 days'),
(228, 30753, 1745, 201, 172, 544, NOW() - INTERVAL '110 days'),
(228, 38441, 2181, 251, 215, 680, NOW() - INTERVAL '87 days'),
(229, 6620, 652, 24, 54, 92, NOW() - INTERVAL '33 days'),
(229, 15131, 1490, 55, 122, 211, NOW() - INTERVAL '27 days'),
(229, 18914, 1863, 69, 153, 264, NOW() - INTERVAL '4 days'),
(230, 45982, 4173, 227, 792, 1336, NOW() - INTERVAL '36 days'),
(230, 105101, 9538, 519, 1809, 3053, NOW() - INTERVAL '30 days'),
(230, 131376, 11923, 648, 2262, 3817, NOW() - INTERVAL '7 days'),
(231, 28527, 2772, 227, 275, 908, NOW() - INTERVAL '85 days'),
(231, 65206, 6337, 519, 628, 2075, NOW() - INTERVAL '79 days'),
(231, 81507, 7921, 649, 785, 2594, NOW() - INTERVAL '56 days'),
(232, 91843, 5509, 748, 2796, 3138, NOW() - INTERVAL '70 days'),
(232, 209926, 12592, 1709, 6392, 7173, NOW() - INTERVAL '64 days'),
(232, 262408, 15740, 2136, 7990, 8966, NOW() - INTERVAL '41 days'),
(233, 31510, 3000, 273, 326, 911, NOW() - INTERVAL '60 days'),
(233, 72023, 6856, 625, 745, 2082, NOW() - INTERVAL '54 days'),
(233, 90029, 8571, 781, 931, 2603, NOW() - INTERVAL '31 days'),
(234, 13953, 920, 112, 160, 405, NOW() - INTERVAL '53 days'),
(234, 31894, 2103, 256, 367, 925, NOW() - INTERVAL '47 days'),
(234, 39867, 2628, 320, 458, 1157, NOW() - INTERVAL '24 days'),
(235, 77222, 7105, 340, 1884, 2234, NOW() - INTERVAL '36 days'),
(235, 176508, 16241, 776, 4307, 5106, NOW() - INTERVAL '30 days'),
(235, 220635, 20301, 970, 5384, 6382, NOW() - INTERVAL '7 days'),
(236, 40685, 3294, 234, 975, 785, NOW() - INTERVAL '148 days'),
(236, 92994, 7529, 534, 2228, 1793, NOW() - INTERVAL '142 days'),
(236, 116242, 9412, 667, 2785, 2242, NOW() - INTERVAL '119 days'),
(237, 52626, 3589, 172, 791, 1053, NOW() - INTERVAL '57 days'),
(237, 120289, 8204, 394, 1809, 2406, NOW() - INTERVAL '51 days'),
(237, 150361, 10255, 493, 2261, 3008, NOW() - INTERVAL '28 days'),
(238, 128661, 7685, 1105, 2661, 4049, NOW() - INTERVAL '43 days'),
(238, 294083, 17565, 2526, 6082, 9255, NOW() - INTERVAL '37 days'),
(238, 367604, 21956, 3157, 7603, 11569, NOW() - INTERVAL '14 days'),
(239, 6200, 618, 24, 65, 90, NOW() - INTERVAL '143 days'),
(239, 14170, 1411, 54, 148, 205, NOW() - INTERVAL '137 days'),
(239, 17713, 1764, 67, 185, 256, NOW() - INTERVAL '114 days'),
(240, 13030, 1060, 73, 186, 160, NOW() - INTERVAL '128 days'),
(240, 29782, 2422, 167, 424, 365, NOW() - INTERVAL '122 days'),
(240, 37228, 3027, 209, 531, 456, NOW() - INTERVAL '99 days'),
(241, 13509, 737, 57, 144, 1419, NOW() - INTERVAL '129 days'),
(241, 30878, 1685, 130, 329, 3243, NOW() - INTERVAL '123 days'),
(241, 38598, 2106, 162, 412, 4054, NOW() - INTERVAL '100 days'),
(242, 7895, 396, 47, 91, 292, NOW() - INTERVAL '50 days'),
(242, 18046, 904, 108, 207, 667, NOW() - INTERVAL '44 days'),
(242, 22557, 1130, 135, 259, 834, NOW() - INTERVAL '21 days'),
(243, 11891, 1132, 69, 94, 1030, NOW() - INTERVAL '60 days'),
(243, 27178, 2588, 159, 214, 2355, NOW() - INTERVAL '54 days'),
(243, 33973, 3235, 198, 267, 2943, NOW() - INTERVAL '31 days'),
(244, 15373, 1355, 102, 225, 154, NOW() - INTERVAL '55 days'),
(244, 35139, 3097, 234, 515, 352, NOW() - INTERVAL '49 days'),
(244, 43924, 3871, 292, 644, 440, NOW() - INTERVAL '26 days'),
(245, 7246, 369, 30, 66, 177, NOW() - INTERVAL '108 days'),
(245, 16563, 843, 69, 151, 404, NOW() - INTERVAL '102 days'),
(245, 20704, 1054, 87, 189, 505, NOW() - INTERVAL '79 days'),
(246, 6747, 552, 21, 72, 147, NOW() - INTERVAL '15 days'),
(246, 15422, 1261, 48, 165, 335, NOW() - INTERVAL '9 days'),
(246, 19278, 1577, 61, 206, 419, date_trunc('hour', NOW())),
(247, 43671, 3926, 306, 963, 1238, NOW() - INTERVAL '13 days'),
(247, 99818, 8973, 699, 2200, 2829, NOW() - INTERVAL '7 days'),
(247, 124773, 11216, 874, 2750, 3537, date_trunc('hour', NOW())),
(248, 53598, 3615, 289, 1639, 1600, NOW() - INTERVAL '159 days'),
(248, 122510, 8262, 662, 3747, 3656, NOW() - INTERVAL '153 days'),
(248, 153138, 10328, 827, 4684, 4571, NOW() - INTERVAL '130 days'),
(249, 30229, 2951, 143, 265, 758, NOW() - INTERVAL '126 days'),
(249, 69095, 6744, 326, 607, 1732, NOW() - INTERVAL '120 days'),
(249, 86369, 8430, 408, 758, 2166, NOW() - INTERVAL '97 days'),
(250, 52637, 2927, 294, 1030, 974, NOW() - INTERVAL '41 days'),
(250, 120314, 6691, 671, 2353, 2227, NOW() - INTERVAL '35 days'),
(250, 150392, 8364, 839, 2942, 2784, NOW() - INTERVAL '12 days'),
(251, 34593, 1951, 226, 264, 899, NOW() - INTERVAL '55 days'),
(251, 79070, 4460, 517, 603, 2056, NOW() - INTERVAL '49 days'),
(251, 98838, 5576, 646, 754, 2570, NOW() - INTERVAL '26 days'),
(252, 86978, 6304, 529, 1452, 2389, NOW() - INTERVAL '135 days'),
(252, 198806, 14410, 1209, 3320, 5461, NOW() - INTERVAL '129 days'),
(252, 248508, 18012, 1511, 4150, 6827, NOW() - INTERVAL '106 days'),
(253, 14639, 935, 130, 116, 171, NOW() - INTERVAL '115 days'),
(253, 33460, 2138, 297, 266, 391, NOW() - INTERVAL '109 days'),
(253, 41825, 2672, 372, 332, 489, NOW() - INTERVAL '86 days'),
(254, 96045, 6868, 613, 1174, 2919, NOW() - INTERVAL '50 days'),
(254, 219530, 15699, 1402, 2683, 6673, NOW() - INTERVAL '44 days'),
(254, 274413, 19623, 1752, 3353, 8341, NOW() - INTERVAL '21 days'),
(255, 8306, 718, 66, 41, 157, NOW() - INTERVAL '149 days'),
(255, 18984, 1642, 151, 94, 360, NOW() - INTERVAL '143 days'),
(255, 23730, 2052, 189, 117, 450, NOW() - INTERVAL '120 days'),
(256, 25674, 2331, 137, 380, 954, NOW() - INTERVAL '21 days'),
(256, 58683, 5328, 313, 870, 2180, NOW() - INTERVAL '15 days'),
(256, 73354, 6660, 391, 1087, 2725, date_trunc('hour', NOW())),
(257, 8857, 884, 34, 92, 896, NOW() - INTERVAL '35 days'),
(257, 20244, 2020, 79, 211, 2048, NOW() - INTERVAL '29 days'),
(257, 25305, 2525, 98, 264, 2561, NOW() - INTERVAL '6 days'),
(258, 41507, 2379, 304, 1263, 1136, NOW() - INTERVAL '56 days'),
(258, 94873, 5437, 695, 2888, 2597, NOW() - INTERVAL '50 days'),
(258, 118591, 6796, 869, 3610, 3246, NOW() - INTERVAL '27 days'),
(259, 43224, 3257, 389, 1151, 1361, NOW() - INTERVAL '95 days'),
(259, 98797, 7444, 888, 2630, 3110, NOW() - INTERVAL '89 days'),
(259, 123496, 9304, 1111, 3287, 3888, NOW() - INTERVAL '66 days'),
(260, 43210, 2539, 293, 1318, 1574, NOW() - INTERVAL '162 days'),
(260, 98765, 5802, 670, 3013, 3597, NOW() - INTERVAL '156 days'),
(260, 123456, 7253, 837, 3767, 4497, NOW() - INTERVAL '133 days'),
(261, 5523, 361, 25, 24, 358, NOW() - INTERVAL '42 days'),
(261, 12623, 824, 57, 55, 818, NOW() - INTERVAL '36 days'),
(261, 15779, 1030, 71, 69, 1023, NOW() - INTERVAL '13 days'),
(262, 8664, 522, 42, 64, 552, NOW() - INTERVAL '107 days'),
(262, 19804, 1194, 96, 145, 1261, NOW() - INTERVAL '101 days'),
(262, 24755, 1493, 120, 181, 1576, NOW() - INTERVAL '78 days'),
(263, 5537, 552, 42, 59, 102, NOW() - INTERVAL '88 days'),
(263, 12657, 1261, 96, 135, 232, NOW() - INTERVAL '82 days'),
(263, 15821, 1576, 120, 169, 290, NOW() - INTERVAL '59 days'),
(264, 18321, 1306, 119, 516, 356, NOW() - INTERVAL '133 days'),
(264, 41876, 2985, 272, 1178, 815, NOW() - INTERVAL '127 days'),
(264, 52345, 3731, 340, 1473, 1018, NOW() - INTERVAL '104 days'),
(265, 25901, 1435, 134, 484, 417, NOW() - INTERVAL '125 days'),
(265, 59202, 3280, 307, 1107, 954, NOW() - INTERVAL '119 days'),
(265, 74003, 4100, 383, 1383, 1192, NOW() - INTERVAL '96 days'),
(266, 18767, 939, 153, 386, 428, NOW() - INTERVAL '103 days'),
(266, 42897, 2146, 350, 882, 977, NOW() - INTERVAL '97 days'),
(266, 53621, 2682, 437, 1102, 1221, NOW() - INTERVAL '74 days'),
(267, 11207, 782, 73, 50, 422, NOW() - INTERVAL '81 days'),
(267, 25616, 1788, 167, 115, 965, NOW() - INTERVAL '75 days'),
(267, 32020, 2234, 208, 143, 1207, NOW() - INTERVAL '52 days'),
(268, 8039, 541, 59, 36, 184, NOW() - INTERVAL '77 days'),
(268, 18374, 1235, 135, 83, 420, NOW() - INTERVAL '71 days'),
(268, 22968, 1544, 168, 104, 525, NOW() - INTERVAL '48 days'),
(269, 9424, 724, 33, 132, 171, NOW() - INTERVAL '47 days'),
(269, 21541, 1655, 74, 302, 390, NOW() - INTERVAL '41 days'),
(269, 26926, 2069, 93, 378, 487, NOW() - INTERVAL '18 days'),
(270, 8507, 630, 54, 167, 301, NOW() - INTERVAL '69 days'),
(270, 19446, 1441, 124, 382, 687, NOW() - INTERVAL '63 days'),
(270, 24307, 1801, 155, 477, 859, NOW() - INTERVAL '40 days'),
(271, 14263, 1135, 92, 166, 402, NOW() - INTERVAL '34 days'),
(271, 32601, 2595, 211, 378, 920, NOW() - INTERVAL '28 days'),
(271, 40751, 3244, 263, 473, 1150, NOW() - INTERVAL '5 days'),
(272, 3763, 260, 27, 35, 122, NOW() - INTERVAL '159 days'),
(272, 8602, 595, 61, 81, 279, NOW() - INTERVAL '153 days'),
(272, 10752, 744, 77, 101, 348, NOW() - INTERVAL '130 days'),
(273, 3909, 206, 23, 46, 335, NOW() - INTERVAL '63 days'),
(273, 8934, 470, 53, 104, 765, NOW() - INTERVAL '57 days'),
(273, 11168, 587, 66, 130, 956, NOW() - INTERVAL '34 days'),
(274, 10905, 806, 43, 327, 261, NOW() - INTERVAL '39 days'),
(274, 24926, 1843, 98, 747, 596, NOW() - INTERVAL '33 days'),
(274, 31158, 2304, 123, 934, 745, NOW() - INTERVAL '10 days'),
(275, 9664, 518, 46, 239, 283, NOW() - INTERVAL '55 days'),
(275, 22088, 1183, 106, 546, 646, NOW() - INTERVAL '49 days'),
(275, 27610, 1479, 133, 682, 807, NOW() - INTERVAL '26 days'),
(276, 6026, 333, 19, 107, 125, NOW() - INTERVAL '139 days'),
(276, 13773, 762, 43, 244, 285, NOW() - INTERVAL '133 days'),
(276, 17216, 953, 54, 305, 356, NOW() - INTERVAL '110 days'),
(277, 3056, 260, 20, 20, 324, NOW() - INTERVAL '131 days'),
(277, 6986, 595, 47, 45, 740, NOW() - INTERVAL '125 days'),
(277, 8732, 744, 58, 56, 925, NOW() - INTERVAL '102 days'),
(278, 8615, 665, 37, 247, 117, NOW() - INTERVAL '153 days'),
(278, 19690, 1521, 85, 564, 266, NOW() - INTERVAL '147 days'),
(278, 24613, 1901, 107, 705, 333, NOW() - INTERVAL '124 days');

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
(13, '#BGMI', 'Gaming'),
(14, '#TechReview', 'Tech'),
(15, '#Smartphones', 'Tech'),
(16, '#Audio', 'Tech'),
(17, '#Fitness', 'Fitness'),
(18, '#Yoga', 'Fitness'),
(19, '#Running', 'Fitness'),
(20, '#FoodTravel', 'Lifestyle'),
(21, '#Goa', 'Lifestyle'),
(22, '#HomeCooking', 'Food'),
(23, '#Gujarati', 'Food'),
(24, '#Tiffin', 'Food'),
(25, '#Comedy', 'Entertainment'),
(26, '#StudentLife', 'Entertainment'),
(27, '#PersonalFinance', 'Finance'),
(28, '#Investing', 'Finance'),
(29, '#Tax', 'Finance'),
(30, '#Fashion', 'Fashion'),
(31, '#DesiStyle', 'Fashion'),
(32, '#Skincare', 'Beauty'),
(33, '#Beauty', 'Beauty'),
(34, '#Dance', 'Dance'),
(35, '#Bhangra', 'Dance'),
(36, '#Bollywood', 'Dance'),
(37, '#Cricket', 'Sports'),
(38, '#IPL', 'Sports'),
(39, '#Fantasy', 'Sports'),
(40, '#StudyWithMe', 'Education'),
(41, '#Productivity', 'Education'),
(42, '#Placements', 'Education'),
(43, '#Careers', 'Education');
SELECT setval('keywords_keyword_id_seq', 43);

INSERT INTO content_keywords (content_id, keyword_id) VALUES
(1, 1), (1, 2), (1, 3), (2, 4), (2, 3), (3, 2), (3, 9), (4, 4), (4, 3), (5, 4), (5, 26), (6, 5), (6, 6), (7, 5), (7, 6), (8, 6), (9, 5), (9, 6), (10, 5), (11, 9), (12, 9), (12, 10), (13, 10), (13, 9), (14, 9), (15, 14), (15, 11), (16, 11), (16, 14), (17, 13), (17, 11), (18, 12), (18, 11), (19, 18), (19, 17), (20, 17), (21, 17), (21, 19), (22, 17), (23, 8), (23, 7), (24, 7), (25, 7), (26, 7), (26, 8), (27, 20), (28, 20), (28, 21), (29, 21), (29, 20), (30, 25), (30, 26), (31, 25), (31, 26), (32, 25), (32, 26), (32, 4), (33, 25), (33, 26), (34, 27), (34, 28), (35, 27), (35, 29), (36, 27), (37, 30), (37, 31), (38, 32), (38, 33), (39, 30), (39, 31), (40, 14), (40, 15), (41, 14), (41, 16), (42, 14), (42, 15), (43, 34), (43, 35), (44, 34), (44, 35), (45, 34), (45, 36), (46, 37), (46, 38), (47, 37), (47, 39), (48, 22), (48, 23), (49, 22), (49, 24), (50, 40), (50, 41), (51, 42), (51, 43), (52, 41), (52, 40), (53, 4), (53, 26), (54, 3), (54, 2), (55, 6), (56, 9), (56, 10), (57, 27), (58, 1), (58, 2), (58, 3), (59, 2), (59, 4), (59, 26), (60, 4), (60, 9), (60, 26), (61, 1), (61, 2), (61, 3), (62, 1), (62, 2), (62, 3), (63, 1), (63, 3), (64, 2), (64, 3), (64, 4), (65, 2), (65, 4), (65, 9), (66, 1), (66, 2), (66, 3), (67, 2), (67, 3), (68, 2), (68, 3), (68, 9), (69, 1), (70, 1), (70, 2), (70, 3), (71, 2), (71, 3), (71, 4), (72, 1), (72, 3), (72, 9), (73, 2), (73, 9), (73, 26), (74, 5), (75, 5), (75, 6), (76, 6), (77, 5), (78, 6), (80, 6), (81, 5), (81, 6), (82, 5), (82, 6), (83, 5), (83, 6), (84, 5), (85, 6), (87, 9), (87, 10), (88, 10), (90, 10), (91, 10), (92, 9), (92, 10), (94, 10), (95, 9), (95, 10), (96, 9), (96, 10), (97, 10), (98, 9), (98, 10), (99, 11), (99, 12), (100, 11), (100, 13), (101, 14), (101, 12), (102, 11), (102, 13), (103, 14), (103, 11), (103, 12), (104, 14), (104, 11), (105, 14), (105, 13), (106, 14), (106, 11), (106, 12), (107, 14), (107, 11), (107, 13), (108, 14), (108, 11), (108, 13), (109, 11), (110, 11), (111, 13), (111, 12), (112, 18), (112, 17), (113, 17), (114, 18), (115, 17), (115, 19), (118, 19), (119, 18), (119, 17), (119, 19), (120, 18), (120, 17), (120, 19), (121, 18), (121, 17), (121, 19), (122, 18), (122, 17), (122, 19), (123, 18), (123, 19), (124, 18), (124, 17), (124, 19), (125, 18), (125, 17), (125, 19), (126, 17), (127, 17), (127, 19), (128, 8), (128, 7), (129, 8), (129, 7), (130, 8), (132, 8), (133, 8), (133, 7), (134, 7), (135, 8), (135, 7), (136, 8), (137, 8), (138, 8), (139, 8), (140, 7), (141, 7), (142, 7), (143, 8), (144, 21), (145, 20), (145, 21), (146, 21), (147, 21), (148, 20), (149, 21), (150, 21), (151, 20), (151, 21), (152, 21), (153, 21), (154, 20), (154, 21), (155, 20), (155, 21), (156, 26), (157, 4), (158, 25), (158, 26), (158, 4), (159, 25), (159, 4), (160, 25), (160, 26), (161, 4), (162, 26), (162, 4), (163, 26), (164, 4), (165, 25), (165, 26), (165, 4), (166, 4), (167, 26), (167, 4), (168, 26), (168, 4), (169, 25), (169, 26), (170, 25), (170, 4), (172, 25), (172, 26), (173, 27), (173, 28), (175, 28), (175, 29), (176, 28), (176, 29), (177, 27), (177, 29), (178, 28), (178, 29), (179, 27), (179, 28), (179, 29), (180, 29), (181, 27), (181, 28), (182, 28), (182, 29), (183, 27), (183, 28), (184, 28), (184, 29), (185, 27), (185, 28), (185, 29), (186, 27), (187, 27), (187, 29), (188, 27), (188, 28), (189, 27), (189, 28), (190, 32), (190, 33), (191, 31), (191, 33), (192, 30), (192, 32), (192, 33), (193, 30), (193, 31), (193, 32), (194, 30), (194, 31), (194, 33), (195, 32), (195, 33), (196, 31), (196, 32), (196, 33), (197, 15), (197, 16), (198, 15), (198, 16), (199, 16), (200, 15), (200, 16), (201, 14), (201, 15), (201, 16), (202, 14), (202, 15), (203, 14), (204, 14), (204, 16), (205, 15), (206, 15), (207, 14), (207, 15), (208, 14), (208, 16), (209, 15), (209, 16), (210, 14), (210, 15), (211, 14), (211, 16), (212, 15), (212, 16), (213, 14), (213, 16), (214, 34), (214, 35), (215, 34), (215, 35), (215, 36), (216, 36), (217, 34), (217, 35), (218, 36), (220, 34), (220, 35), (221, 34), (222, 34), (223, 34), (223, 35), (224, 34), (224, 35), (224, 36), (225, 34), (225, 35), (226, 34), (226, 35), (226, 36), (227, 34), (227, 35), (227, 36), (228, 34), (228, 36), (229, 35), (229, 36), (231, 37), (231, 38), (231, 39), (233, 37), (233, 38), (233, 39), (234, 37), (234, 38), (234, 39), (235, 38), (236, 37), (236, 39), (237, 37), (237, 38), (238, 38), (238, 39), (240, 39), (241, 37), (241, 39), (242, 38), (242, 39), (243, 37), (243, 38), (243, 39), (244, 37), (244, 38), (245, 37), (245, 38), (245, 39), (246, 38), (246, 39), (247, 23), (248, 22), (248, 23), (249, 22), (249, 23), (250, 22), (250, 23), (250, 24), (251, 22), (251, 23), (251, 24), (252, 23), (253, 24), (254, 22), (254, 23), (255, 24), (256, 23), (256, 24), (258, 22), (258, 23), (258, 24), (259, 22), (259, 23), (259, 24), (260, 22), (260, 23), (260, 24), (261, 23), (261, 24), (262, 24), (263, 42), (264, 41), (264, 42), (265, 40), (265, 43), (266, 40), (266, 43), (267, 40), (267, 43), (268, 42), (268, 43), (269, 40), (269, 42), (269, 43), (270, 40), (270, 41), (270, 42), (271, 41), (271, 43), (272, 42), (273, 41), (273, 42), (274, 40), (274, 41), (274, 42), (275, 40), (275, 41), (275, 42), (276, 42), (276, 43), (277, 40), (277, 42), (278, 40), (278, 41), (278, 43);

-- 10. MANAGER ⇄ CREATOR (M:N "handles"). Kabir, Mira, Aditya, Arjun, Tanvi & Ishaan are unsigned.
INSERT INTO manager_creators (manager_id, creator_id, assigned_at) VALUES
(1, 1,  NOW() - INTERVAL '150 days'),  -- Alex   → Naik Harsh
(1, 3,  NOW() - INTERVAL '140 days'),  -- Alex   → Shreya
(1, 5,  NOW() - INTERVAL '90 days'),   -- Alex   → Ananya  (co-managed)
(1, 10, NOW() - INTERVAL '130 days'),  -- Alex   → Zoya
(1, 13, NOW() - INTERVAL '70 days'),   -- Alex   → Siddharth
(2, 2,  NOW() - INTERVAL '160 days'),  -- Jordan → Johniton
(2, 4,  NOW() - INTERVAL '120 days'),  -- Jordan → Rohan
(2, 5,  NOW() - INTERVAL '60 days'),   -- Jordan → Ananya  (co-managed)
(2, 9,  NOW() - INTERVAL '110 days'),  -- Jordan → Priya
(2, 12, NOW() - INTERVAL '80 days');   -- Jordan → Meher

-- 11. CAMPAIGNS  (status is derived from these dates in view_campaign_overview)
INSERT INTO campaigns (campaign_id, brand_id, name, start_date, end_date, budget, objective, brief) VALUES
(1, 1, 'Nike Air Velocity Winter Run',     CURRENT_DATE - 20, CURRENT_DATE + 45, 800000, 'Awareness',  'Real runs in the Air Velocity. 1 Reel + 2 Stories per creator, tag the brand, no competitor shoes in frame.'),  -- Active
(2, 2, 'Spotify Radar: Indie Soundwaves',   CURRENT_DATE - 40, CURRENT_DATE + 30, 500000, 'Engagement', 'Show your process behind one track and end on the Spotify link. Saves and shares matter more than views.'),  -- Active
(3, 4, 'Razer Viper V3 Pro Esports Launch', CURRENT_DATE - 60, CURRENT_DATE - 6,  600000, 'Launch',     'Launch-week unboxing + one gameplay clip using the Viper V3 Pro. Embargo lifts on launch day.'),   -- Completed
(4, 3, 'Sony Music: Fresh Voices 2027',     CURRENT_DATE + 14, CURRENT_DATE + 90, 400000, 'Awareness',  'Debut originals from unsigned vocalists. Two performance videos and one behind-the-song post.'),  -- Upcoming
(5, 5, 'Figma Config Creator Program',      CURRENT_DATE - 5,  CURRENT_DATE + 60, 300000, 'Engagement', 'Build something real in Figma and show the file. Tutorials beat ads.'),  -- Active
(6, 2, 'Spotify Wrapped Creator Push',      CURRENT_DATE - 10, CURRENT_DATE + 25, 450000, 'Awareness',  'A skit or reaction about your Wrapped. Funny beats polished.'),  -- Active
(7, 6, 'boAt Airdopes Festive Drop',        CURRENT_DATE - 25, CURRENT_DATE + 20, 900000, 'Launch',     'Honest first-week review or a real-life test. Mention the festive price, link in bio.'),  -- Active
(8, 7, 'Nykaa Summer Skin Edit',            CURRENT_DATE - 18, CURRENT_DATE + 30, 700000, 'Engagement', 'Show a real routine for Indian summers using products from the edit. Before/after only with natural light.');  -- Active
SELECT setval('campaigns_campaign_id_seq', 8);
-- campaigns are set up ~12 days before they start
UPDATE campaigns SET created_at = (start_date - 12)::timestamptz;

-- participates_in (M:N with attribute "status")
INSERT INTO campaign_creators (campaign_id, creator_id, status, joined_at, fee, deliverables) VALUES
(1, 5,  'Active',    NOW() - INTERVAL '19 days', 250000, 3),  -- Ananya runs for Nike
(1, 3,  'Accepted',  NOW() - INTERVAL '15 days', 120000, 2),  -- Shreya designs the visuals
(1, 8,  'Invited',   NOW() - INTERVAL '3 days',  180000, 2),  -- Aditya (comedy angle)
(2, 2,  'Active',    NOW() - INTERVAL '38 days', 200000, 3),  -- Johniton on Spotify Radar
(2, 6,  'Invited',   NOW() - INTERVAL '4 days',   60000, 2),  -- Kabir — spotted via discovery
(3, 4,  'Completed', NOW() - INTERVAL '58 days', 350000, 2),  -- Rohan delivered the launch
(3, 1,  'Declined',  NOW() - INTERVAL '55 days', 100000, 1),  -- Harsh passed
(4, 6,  'Invited',   NOW() - INTERVAL '2 days',   90000, 2),  -- Sony wants Kabir
(4, 2,  'Accepted',  NOW() - INTERVAL '6 days',  150000, 2),
(5, 3,  'Active',    NOW() - INTERVAL '5 days',  100000, 2),  -- Shreya × Figma
(5, 1,  'Accepted',  NOW() - INTERVAL '4 days',   80000, 1),  -- Harsh builds a plugin demo
(5, 15, 'Invited',   NOW() - INTERVAL '2 days',   40000, 1),  -- Ishaan: study templates in Figma
(6, 8,  'Active',    NOW() - INTERVAL '9 days',  220000, 2),  -- Aditya's Wrapped skit
(6, 12, 'Invited',   NOW() - INTERVAL '1 day',   160000, 1),  -- Meher: Wrapped dance trend
(7, 11, 'Active',    NOW() - INTERVAL '24 days', 300000, 2),  -- Arjun reviews the Airdopes
(7, 4,  'Accepted',  NOW() - INTERVAL '12 days', 180000, 1),  -- Rohan: gaming latency test
(7, 2,  'Invited',   NOW() - INTERVAL '3 days',  120000, 1),
(8, 10, 'Active',    NOW() - INTERVAL '17 days', 280000, 2),  -- Zoya's summer routine
(8, 12, 'Invited',   NOW() - INTERVAL '5 days',  140000, 1);

-- delivers (campaign_content): posts each creator delivered — checked by trg_guard_campaign_deliverable
INSERT INTO campaign_content (campaign_id, content_id, linked_at) VALUES
(1, 21, NOW() - INTERVAL '9 days'),
(2, 7, NOW() - INTERVAL '33 days'),
(2, 9, NOW() - INTERVAL '7 days'),
(3, 16, NOW() - INTERVAL '32 days'),
(3, 17, NOW() - INTERVAL '26 days'),
(6, 32, NOW() - INTERVAL '4 days'),
(7, 41, NOW() - INTERVAL '15 days'),
(8, 38, NOW() - INTERVAL '13 days');

-- 12. AI INSIGHTS
INSERT INTO ai_insights (creator_id, insight_type, insight_text, generated_at) VALUES
(1, 'Content Optimization', 'Your database explainers get saved twice as often as your other posts. Turn the next three topics (indexes, transactions, normalisation) into a carousel series.', NOW() - INTERVAL '2 days'),
(1, 'Posting Schedule', 'Shorts posted between 5 and 7 pm reached 1.6× more people in their first day than morning uploads. Move your Shorts to the evening.', NOW() - INTERVAL '9 days'),
(1, 'Campaign Readiness', 'You accepted the Figma Config program. Your Instagram grew 133% in 6 months — put that growth in your pitch.', NOW() - INTERVAL '4 days'),
(2, 'Trend Analysis', 'Bollywood sample flips bring in about two-thirds of your views from only 40% of your posts. Make them a weekly series.', NOW() - INTERVAL '1 days'),
(2, 'Growth Forecast', 'At this pace @johniton_beats will pass 150K subscribers in about 2 months — useful leverage for the Spotify Radar renewal.', NOW() - INTERVAL '6 days'),
(3, 'Content Optimization', 'Before/after redesign carousels are your most-saved format. Add a free Figma file to each one to turn saves into followers.', NOW() - INTERVAL '3 days'),
(3, 'Posting Schedule', 'Design posts on Tuesday at noon reach 41% more people than weekend posts. Your YouTube grows slower than Instagram — cross-post short teasers.', NOW() - INTERVAL '11 days'),
(4, 'Trend Analysis', 'BGMI clutch Reels get 2× the views of your long YouTube reviews. Cut every review into one 30-second highlight.', NOW() - INTERVAL '2 days'),
(4, 'Campaign Readiness', 'The Razer launch is done. The unboxing Short reached 520K views — use it as your case study for the boAt latency test.', NOW() - INTERVAL '5 days'),
(5, 'Campaign Readiness', 'Your Nike Air Velocity Reel is your best post this month (330K views). People who comment on running gear also save your posts 3× more.', NOW() - INTERVAL '1 days'),
(5, 'Content Optimization', 'Meal-prep carousels are saved more than anything else you post. Publish one every week.', NOW() - INTERVAL '7 days'),
(6, 'Breakout Alert', 'Followers grew 15× in 6 months (9K → 155K across platforms) — the fastest on socAil — and engagement stays above 12%.', NOW() - INTERVAL '1 days'),
(6, 'Growth Forecast', 'Your originals get about 30× the views of your early covers. Release the full ''Monsoon Letters'' before Sony''s Fresh Voices campaign starts.', NOW() - INTERVAL '3 days'),
(7, 'Trend Analysis', 'YouTube has flattened (+5% in 6 months) while Instagram Reels keep climbing. Post travel stories as short Reels first.', NOW() - INTERVAL '4 days'),
(7, 'Content Optimization', 'The Panjim café guide is your most-saved post. Add maps and prices to every location guide.', NOW() - INTERVAL '8 days'),
(8, 'Breakout Alert', 'Two skits crossed 600K views and people share your comedy more than anyone else on socAil. Brands that want Gen Z should look here.', NOW() - INTERVAL '2 days'),
(8, 'Campaign Readiness', 'Your Spotify Wrapped skit is live. Comedy with your share rate tends to be remembered far better than a static ad.', NOW() - INTERVAL '6 days'),
(9, 'Content Optimization', 'Tax and budgeting carousels are saved 3× more than your other posts. Make a monthly "money checklist" carousel.', NOW() - INTERVAL '2 days'),
(9, 'Growth Forecast', 'Your YouTube channel added 150K subscribers in 6 months. At this pace you pass 500K in about 4 months.', NOW() - INTERVAL '5 days'),
(10, 'Campaign Readiness', 'The Nykaa sunscreen review is your most-commented post this month. Follow up with a "one month later" update.', NOW() - INTERVAL '1 days'),
(10, 'Posting Schedule', 'Styling Reels posted on Friday evenings reach about 30% more people than weekday mornings.', NOW() - INTERVAL '6 days'),
(11, 'Trend Analysis', 'Budget phone comparisons get your highest views. Viewers watch to the end when the price is in the title.', NOW() - INTERVAL '3 days'),
(11, 'Campaign Readiness', 'Your boAt bass test reached 760K views. Brands in audio are a natural fit — you are not signed to a manager yet.', NOW() - INTERVAL '4 days'),
(12, 'Breakout Alert', 'Your sangeet routine crossed 1.2M views and Instagram followers more than doubled in 6 months. Wedding season is your peak — plan a series.', NOW() - INTERVAL '1 days'),
(12, 'Content Optimization', 'Tutorial Reels with slowed-down steps are shared 4× more than performance-only videos.', NOW() - INTERVAL '5 days'),
(13, 'Content Optimization', 'Data-backed match breakdowns get the most comments. Pin a question in every video to keep the debate going.', NOW() - INTERVAL '3 days'),
(13, 'Posting Schedule', 'Fantasy picks posted the evening before a match get 2× the saves of match-day posts.', NOW() - INTERVAL '7 days'),
(14, 'Content Optimization', 'Tiffin idea Reels are saved more than any other format. Turn the top three into a weekly series.', NOW() - INTERVAL '2 days'),
(14, 'Growth Forecast', 'Your YouTube recipes keep growing steadily. Adding short Reel cuts of each recipe could speed up Instagram growth.', NOW() - INTERVAL '8 days'),
(15, 'Breakout Alert', 'YouTube subscribers more than tripled in 6 months (22K → 72K). Placement and study content is saved more than anything else on socAil.', NOW() - INTERVAL '1 days'),
(15, 'Content Optimization', 'Your 90-day placement roadmap is saved by almost 1 in 5 viewers. Make a part 2 for internships.', NOW() - INTERVAL '4 days');

-- Demo anchor: fn_refresh_demo_data() moves every row above forward by the whole days elapsed
-- since this moment, so the demo never goes stale (campaigns stay Active, last-30-days has posts).
INSERT INTO app_meta (key, value) VALUES
  ('demo_anchor', NOW()::text), ('demo_max_user', '24'), ('demo_max_creator', '15'), ('demo_max_campaign', '8')
ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();

-- Re-enable triggers: from now on every follower update is logged automatically
ALTER TABLE social_accounts   ENABLE TRIGGER trg_log_follower_snapshot;
ALTER TABLE campaign_creators ENABLE TRIGGER trg_guard_campaign_join;
