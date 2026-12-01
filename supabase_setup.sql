-- ============================================================================
-- Post. — Social Media Intelligence & Growth Analytics Platform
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

DROP VIEW IF EXISTS view_account_growth CASCADE;
DROP VIEW IF EXISTS view_creator_discovery CASCADE;
DROP VIEW IF EXISTS view_campaign_overview CASCADE;
DROP VIEW IF EXISTS view_platform_comparison CASCADE;
DROP VIEW IF EXISTS view_top_content_by_engagement CASCADE;
DROP VIEW IF EXISTS view_creator_content_summary CASCADE;
DROP VIEW IF EXISTS view_latest_metrics CASCADE;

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
-- Post. — Seed data (generated by gen_seed.js, safe to re-run any time)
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

TRUNCATE TABLE ai_insights, campaign_creators, campaigns, manager_creators, content_keywords,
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
(1, 'Admin System', 'admin@post.io', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 1, NULL, NOW() - INTERVAL '200 days'),  -- Administrator
(2, 'Alex Rivera', 'alex.rivera@creatornexus.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 3, NULL, NOW() - INTERVAL '197 days'),  -- Manager
(3, 'Jordan Vance', 'jordan.vance@talenthub.io', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 3, NULL, NOW() - INTERVAL '194 days'),  -- Manager
(4, 'Maya Chen', 'maya.chen@sonymusic.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 4, 3, NOW() - INTERVAL '191 days'),  -- A&R at Sony Music (works_for brand 3)
(5, 'Liam Gallagher', 'liam.g@radarartists.co', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 4, NULL, NOW() - INTERVAL '188 days'),  -- Independent A&R
(6, 'Sarah Jenkins', 'sarah.jenkins@nike.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 5, 1, NOW() - INTERVAL '185 days'),  -- Nike
(7, 'Marcus Aurel', 'marcus.aurel@spotify.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 5, 2, NOW() - INTERVAL '182 days'),  -- Spotify
(8, 'Elena Rostova', 'elena.r@razer.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 5, 4, NOW() - INTERVAL '179 days'),  -- Razer
(9, 'Naik Harsh', 'harsh.naik@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '176 days'),  -- Creator
(10, 'Johniton Mascarenhas', 'johniton.m@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '173 days'),  -- Creator
(11, 'Shreya Upadhayay', 'shreya.u@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '170 days'),  -- Creator
(12, 'Devon Thorne', 'devon.thorne@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '167 days'),  -- Creator
(13, 'Aria Brooks', 'aria.brooks@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '164 days'),  -- Creator
(14, 'Kabir Desai', 'kabir.desai@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '161 days'),  -- Creator — unsigned breakout
(15, 'Mira Fernandes', 'mira.f@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '158 days'),  -- Creator — unsigned
(16, 'Leo Park', 'leo.park@creators.net', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 2, NULL, NOW() - INTERVAL '155 days'),  -- Creator — unsigned
(17, 'Nina Patel', 'nina.patel@figma.com', '$2a$10$k0gIlxHfqshZzvk5wjdAauSSWchGCFlTOrWdSqRwdcioVU92ucFRK', 5, 5, NOW() - INTERVAL '152 days');  -- Figma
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

-- 7. CONTENT  (37 posts, 4 of them scheduled for the future)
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
(37, 6, 'Reel', 'Redesigning the college ERP portal in 60 seconds', (date_trunc('day', NOW() AT TIME ZONE 'Asia/Kolkata') + INTERVAL '3 days 17 hours 30 minutes') AT TIME ZONE 'Asia/Kolkata', 'ig_2332');
SELECT setval('content_content_id_seq', 37);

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
(33, 96000, 9408, 864, 4128, 768, date_trunc('hour', NOW()));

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
(1, 1), (1, 2), (1, 3), (2, 4), (2, 3), (3, 2), (3, 9), (4, 4), (4, 3), (5, 4), (5, 19), (6, 5), (6, 6), (7, 5), (7, 6), (8, 6), (9, 5), (9, 6), (10, 5), (11, 9), (12, 9), (12, 10), (13, 10), (13, 9), (14, 9), (15, 13), (15, 11), (16, 11), (16, 13), (17, 12), (17, 11), (18, 12), (19, 14), (20, 15), (20, 14), (21, 14), (22, 14), (23, 8), (23, 7), (24, 7), (25, 7), (26, 7), (26, 8), (27, 16), (28, 16), (28, 17), (29, 17), (29, 16), (30, 18), (30, 19), (31, 18), (31, 19), (32, 18), (32, 19), (32, 4), (33, 18), (33, 19), (34, 4), (34, 19), (35, 3), (35, 2), (36, 6), (37, 9), (37, 10);

-- 10. MANAGER ⇄ CREATOR (M:N "handles"). Kabir, Mira & Leo are unsigned.
INSERT INTO manager_creators (manager_id, creator_id, assigned_at) VALUES
(1, 1, NOW() - INTERVAL '150 days'),  -- Alex   → Harsh
(1, 3, NOW() - INTERVAL '140 days'),  -- Alex   → Shreya
(1, 5, NOW() - INTERVAL '90 days'),   -- Alex   → Aria   (co-managed)
(2, 2, NOW() - INTERVAL '160 days'),  -- Jordan → Johniton
(2, 4, NOW() - INTERVAL '120 days'),  -- Jordan → Devon
(2, 5, NOW() - INTERVAL '60 days');   -- Jordan → Aria   (co-managed)

-- 11. CAMPAIGNS  (status is derived from these dates in view_campaign_overview)
INSERT INTO campaigns (campaign_id, brand_id, name, start_date, end_date) VALUES
(1, 1, 'Nike Air Velocity Winter Run',        CURRENT_DATE - 20, CURRENT_DATE + 45),  -- Active
(2, 2, 'Spotify Radar: Indie Soundwaves',      CURRENT_DATE - 40, CURRENT_DATE + 30),  -- Active
(3, 4, 'Razer Viper V3 Pro Esports Launch',    CURRENT_DATE - 60, CURRENT_DATE - 6),   -- Completed
(4, 3, 'Sony Music: Fresh Voices 2027',        CURRENT_DATE + 14, CURRENT_DATE + 90),  -- Upcoming
(5, 5, 'Figma Config Creator Program',         CURRENT_DATE - 5,  CURRENT_DATE + 60),  -- Active
(6, 2, 'Spotify Wrapped Creator Push',         CURRENT_DATE - 10, CURRENT_DATE + 25);  -- Active
SELECT setval('campaigns_campaign_id_seq', 6);
-- campaigns are set up ~12 days before they start
UPDATE campaigns SET created_at = (start_date - 12)::timestamptz;

-- participates_in (M:N with attribute "status")
INSERT INTO campaign_creators (campaign_id, creator_id, status, joined_at) VALUES
(1, 5, 'Active',    NOW() - INTERVAL '19 days'),  -- Aria runs for Nike
(1, 3, 'Accepted',  NOW() - INTERVAL '15 days'),  -- Shreya designs the visuals
(1, 8, 'Invited',   NOW() - INTERVAL '3 days'),   -- Leo (comedy angle)
(2, 2, 'Active',    NOW() - INTERVAL '38 days'),  -- Johniton on Spotify Radar
(2, 6, 'Invited',   NOW() - INTERVAL '4 days'),   -- Kabir — spotted via discovery
(3, 4, 'Completed', NOW() - INTERVAL '58 days'),  -- Devon delivered the launch
(3, 1, 'Declined',  NOW() - INTERVAL '55 days'),  -- Harsh passed
(4, 6, 'Invited',   NOW() - INTERVAL '2 days'),   -- Sony wants Kabir
(4, 2, 'Accepted',  NOW() - INTERVAL '6 days'),
(5, 3, 'Active',    NOW() - INTERVAL '5 days'),   -- Shreya × Figma
(5, 1, 'Accepted',  NOW() - INTERVAL '4 days'),   -- Harsh builds a plugin demo
(6, 8, 'Active',    NOW() - INTERVAL '9 days'),   -- Leo's Wrapped skit
(6, 4, 'Invited',   NOW() - INTERVAL '1 day');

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

-- Re-enable triggers: from now on every follower update is logged automatically
ALTER TABLE social_accounts   ENABLE TRIGGER trg_log_follower_snapshot;
ALTER TABLE campaign_creators ENABLE TRIGGER trg_guard_campaign_join;
