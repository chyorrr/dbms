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
