-- ============================================================================
-- Social Media Intelligence & Growth Analytics Platform
-- DBMS Mini Project - Relational Database Schema (PostgreSQL)
-- Team Members: Johniton Mascarenhas (24B-CO-027), Naik Harsh (24B-CO-038), Shreya Upadhayay (24B-CO-060)
-- 
-- Normalization Level: BCNF / 3NF
-- Compliant with: Project Synopsis, ER Document (Doc 3), & Requirement Analysis (Doc 2)
-- ============================================================================

-- Drop existing tables/views if recreating
DROP VIEW IF EXISTS view_creator_discovery CASCADE;
DROP VIEW IF EXISTS view_campaign_overview CASCADE;
DROP VIEW IF EXISTS view_platform_comparison CASCADE;
DROP VIEW IF EXISTS view_top_content_by_engagement CASCADE;
DROP VIEW IF EXISTS view_creator_content_summary CASCADE;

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

-- ============================================================================
-- 1. MASTER & USER AUTHENTICATION ENTITIES
-- ============================================================================

-- ROLES: System roles for access control (FR1, FR2)
CREATE TABLE roles (
    role_id SERIAL PRIMARY KEY,
    role_name VARCHAR(50) NOT NULL UNIQUE
);

-- BRANDS: Organizations running marketing campaigns (FR12)
CREATE TABLE brands (
    brand_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    industry VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- USERS: Central authentication record (FR1, FR2, FR3)
-- Relationship: assigned (Role 1 : N User, User total participation)
-- Relationship: works_for (Brand 1 : N User, partial participation for Brand users)
CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id INT NOT NULL REFERENCES roles(role_id) ON UPDATE CASCADE ON DELETE RESTRICT,
    brand_id INT NULL REFERENCES brands(brand_id) ON UPDATE CASCADE ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- CREATORS: Creator profile extensions (FR4)
-- Relationship: is_creator (User 1 : 1 Creator, Creator total participation)
CREATE TABLE creators (
    creator_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    category VARCHAR(100),
    bio TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- MANAGERS: Manager profile extensions (FR2, FR9)
-- Relationship: is_manager (User 1 : 1 Manager, Manager total participation)
CREATE TABLE managers (
    manager_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- A_R_PROFESSIONALS: Talent scout profile extensions (FR2, FR10, FR11)
-- Relationship: is_A&R (User 1 : 1 A_R_Professional, A_R total participation)
CREATE TABLE a_r_professionals (
    anr_id SERIAL PRIMARY KEY,
    user_id INT NOT NULL UNIQUE REFERENCES users(user_id) ON UPDATE CASCADE ON DELETE CASCADE,
    specialization VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 2. SOCIAL ACCOUNTS & GROWTH TRACKING ENTITIES
-- ============================================================================

-- SOCIAL_ACCOUNTS: Creator social accounts across platforms (FR4, FR8)
-- Relationship: owns (Creator 1 : N Social_Account, Social_Account total participation)
CREATE TABLE social_accounts (
    account_id SERIAL PRIMARY KEY,
    creator_id INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    platform VARCHAR(50) NOT NULL, -- e.g., 'Instagram', 'YouTube', 'TikTok'
    username VARCHAR(100) NOT NULL,
    followers INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_followers_non_negative CHECK (followers >= 0),
    CONSTRAINT uq_platform_username UNIQUE (platform, username)
);

-- ACCOUNT_GROWTH_HISTORY: Follower count history over time (Weak Entity) (FR7, FR8)
-- Relationship: has_history (Identifying: Social_Account 1 : N Account_Growth_History)
CREATE TABLE account_growth_history (
    account_id INT NOT NULL REFERENCES social_accounts(account_id) ON UPDATE CASCADE ON DELETE CASCADE,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL,
    follower_count INT NOT NULL,
    PRIMARY KEY (account_id, recorded_at),
    CONSTRAINT chk_growth_followers_non_negative CHECK (follower_count >= 0)
);

-- ============================================================================
-- 3. CONTENT & ENGAGEMENT METRICS ENTITIES
-- ============================================================================

-- CONTENT: Posts, Reels, Videos published on social accounts (FR5, FR8)
-- Relationship: posts (Social_Account 1 : N Content, Content total participation)
CREATE TABLE content (
    content_id SERIAL PRIMARY KEY,
    account_id INT NOT NULL REFERENCES social_accounts(account_id) ON UPDATE CASCADE ON DELETE CASCADE,
    content_type VARCHAR(50) NOT NULL, -- 'Reel', 'Video', 'Post', 'Short'
    caption TEXT,
    posted_at TIMESTAMP WITH TIME ZONE NOT NULL,
    source_post_id VARCHAR(100),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_account_source_post UNIQUE (account_id, source_post_id)
);

-- ENGAGEMENT_METRICS: Time-stamped performance metrics for content (FR7)
-- Relationship: measured_by (Content 1 : N Engagement_Metrics, Engagement_Metrics total participation)
CREATE TABLE engagement_metrics (
    metric_id SERIAL PRIMARY KEY,
    content_id INT NOT NULL REFERENCES content(content_id) ON UPDATE CASCADE ON DELETE CASCADE,
    likes INT NOT NULL DEFAULT 0,
    comments INT NOT NULL DEFAULT 0,
    shares INT NOT NULL DEFAULT 0,
    views INT NOT NULL DEFAULT 0,
    saves INT NOT NULL DEFAULT 0,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_likes_non_negative CHECK (likes >= 0),
    CONSTRAINT chk_comments_non_negative CHECK (comments >= 0),
    CONSTRAINT chk_shares_non_negative CHECK (shares >= 0),
    CONSTRAINT chk_views_non_negative CHECK (views >= 0),
    CONSTRAINT chk_saves_non_negative CHECK (saves >= 0)
);

-- KEYWORDS: Reusable tags and thematic categories (FR6)
CREATE TABLE keywords (
    keyword_id SERIAL PRIMARY KEY,
    keyword VARCHAR(100) NOT NULL UNIQUE,
    category VARCHAR(100)
);

-- CONTENT_KEYWORDS: Many-to-Many bridge table (FR6)
-- Relationship: tagged_with (Content M : N Keyword)
CREATE TABLE content_keywords (
    content_id INT NOT NULL REFERENCES content(content_id) ON UPDATE CASCADE ON DELETE CASCADE,
    keyword_id INT NOT NULL REFERENCES keywords(keyword_id) ON UPDATE CASCADE ON DELETE CASCADE,
    PRIMARY KEY (content_id, keyword_id)
);

-- ============================================================================
-- 4. COLLABORATION, CAMPAIGN & INSIGHT ENTITIES
-- ============================================================================

-- MANAGER_CREATORS: Many-to-Many management assignments (FR9)
-- Relationship: handles (Manager M : N Creator)
CREATE TABLE manager_creators (
    manager_id INT NOT NULL REFERENCES managers(manager_id) ON UPDATE CASCADE ON DELETE CASCADE,
    creator_id INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    assigned_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (manager_id, creator_id)
);

-- CAMPAIGNS: Marketing and brand sponsorship campaigns (FR12)
-- Relationship: runs (Brand 1 : N Campaign, Campaign total participation)
CREATE TABLE campaigns (
    campaign_id SERIAL PRIMARY KEY,
    brand_id INT NOT NULL REFERENCES brands(brand_id) ON UPDATE CASCADE ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_campaign_dates CHECK (end_date >= start_date)
);

-- CAMPAIGN_CREATORS: Many-to-Many campaign creator rosters (FR12, FR13)
-- Relationship: participates_in (Campaign M : N Creator with 'status' attribute)
CREATE TABLE campaign_creators (
    campaign_id INT NOT NULL REFERENCES campaigns(campaign_id) ON UPDATE CASCADE ON DELETE CASCADE,
    creator_id INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL DEFAULT 'Invited', -- 'Invited', 'Accepted', 'Active', 'Completed', 'Declined'
    joined_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (campaign_id, creator_id)
);

-- AI_INSIGHTS: LLM-generated summaries and growth recommendations (FR15)
-- Relationship: receives (Creator 1 : N AI_Insight, AI_Insight total participation)
CREATE TABLE ai_insights (
    insight_id SERIAL PRIMARY KEY,
    creator_id INT NOT NULL REFERENCES creators(creator_id) ON UPDATE CASCADE ON DELETE CASCADE,
    insight_type VARCHAR(100) NOT NULL, -- 'Trend Analysis', 'Content Optimization', 'Growth Forecast', 'Campaign Readiness'
    insight_text TEXT NOT NULL,
    generated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 5. INDEXES FOR HIGH-PERFORMANCE RETRIEVAL & ANALYTICS
-- ============================================================================

CREATE INDEX idx_users_role_id ON users(role_id);
CREATE INDEX idx_users_brand_id ON users(brand_id);
CREATE INDEX idx_social_accounts_creator_id ON social_accounts(creator_id);
CREATE INDEX idx_social_accounts_platform ON social_accounts(platform);
CREATE INDEX idx_growth_history_account_date ON account_growth_history(account_id, recorded_at);
CREATE INDEX idx_content_account_id ON content(account_id);
CREATE INDEX idx_content_posted_at ON content(posted_at);
CREATE INDEX idx_engagement_metrics_content_id ON engagement_metrics(content_id);
CREATE INDEX idx_engagement_metrics_recorded_at ON engagement_metrics(recorded_at);
CREATE INDEX idx_campaigns_brand_id ON campaigns(brand_id);
CREATE INDEX idx_campaigns_dates ON campaigns(start_date, end_date);
CREATE INDEX idx_ai_insights_creator_id ON ai_insights(creator_id);

-- ============================================================================
-- 6. ANALYTICAL SQL VIEWS (FR10, FR11, FR13, FR14, FR15)
-- ============================================================================

-- View 1: Creator Content Summary (Average and aggregate engagement per creator)
CREATE OR REPLACE VIEW view_creator_content_summary AS
SELECT 
    c.creator_id,
    u.name AS creator_name,
    c.category,
    COUNT(DISTINCT sa.account_id) AS total_social_accounts,
    COUNT(DISTINCT ct.content_id) AS total_posts,
    COALESCE(SUM(em.views), 0) AS total_views,
    COALESCE(SUM(em.likes), 0) AS total_likes,
    COALESCE(SUM(em.comments), 0) AS total_comments,
    COALESCE(SUM(em.shares), 0) AS total_shares,
    COALESCE(SUM(em.saves), 0) AS total_saves,
    COALESCE(ROUND(AVG(em.likes), 2), 0) AS avg_likes_per_post,
    COALESCE(ROUND(AVG(em.comments), 2), 0) AS avg_comments_per_post,
    COALESCE(ROUND(AVG(em.views), 2), 0) AS avg_views_per_post
FROM creators c
JOIN users u ON c.user_id = u.user_id
LEFT JOIN social_accounts sa ON c.creator_id = sa.creator_id
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY c.creator_id, u.name, c.category;

-- View 2: Top Content by Engagement
CREATE OR REPLACE VIEW view_top_content_by_engagement AS
SELECT 
    ct.content_id,
    u.name AS creator_name,
    sa.platform,
    sa.username,
    ct.content_type,
    ct.caption,
    ct.posted_at,
    COALESCE(em.views, 0) AS views,
    COALESCE(em.likes, 0) AS likes,
    COALESCE(em.comments, 0) AS comments,
    COALESCE(em.shares, 0) AS shares,
    COALESCE(em.saves, 0) AS saves,
    (COALESCE(em.likes, 0) + (COALESCE(em.comments, 0) * 2) + (COALESCE(em.shares, 0) * 3) + (COALESCE(em.saves, 0) * 2)) AS engagement_score
FROM content ct
JOIN social_accounts sa ON ct.account_id = sa.account_id
JOIN creators c ON sa.creator_id = c.creator_id
JOIN users u ON c.user_id = u.user_id
LEFT JOIN LATERAL (
    SELECT likes, comments, shares, views, saves 
    FROM engagement_metrics 
    WHERE content_id = ct.content_id 
    ORDER BY recorded_at DESC 
    LIMIT 1
) em ON true;

-- View 3: Platform Comparison
CREATE OR REPLACE VIEW view_platform_comparison AS
SELECT 
    sa.platform,
    COUNT(DISTINCT sa.account_id) AS total_accounts,
    SUM(sa.followers) AS total_audience_reach,
    COUNT(DISTINCT ct.content_id) AS total_posts_published,
    COALESCE(SUM(em.views), 0) AS total_views,
    COALESCE(SUM(em.likes), 0) AS total_likes,
    COALESCE(ROUND(AVG(em.likes), 2), 0) AS avg_likes_per_post,
    COALESCE(ROUND(AVG(em.views), 2), 0) AS avg_views_per_post
FROM social_accounts sa
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY sa.platform;

-- View 4: Campaign Performance Overview
CREATE OR REPLACE VIEW view_campaign_overview AS
SELECT 
    cmp.campaign_id,
    b.name AS brand_name,
    cmp.name AS campaign_name,
    cmp.start_date,
    cmp.end_date,
    COUNT(DISTINCT cc.creator_id) AS participating_creators,
    COUNT(DISTINCT CASE WHEN cc.status = 'Active' THEN cc.creator_id END) AS active_creators,
    COUNT(DISTINCT CASE WHEN cc.status = 'Completed' THEN cc.creator_id END) AS completed_creators
FROM campaigns cmp
JOIN brands b ON cmp.brand_id = b.brand_id
LEFT JOIN campaign_creators cc ON cmp.campaign_id = cc.campaign_id
GROUP BY cmp.campaign_id, b.name, cmp.name, cmp.start_date, cmp.end_date;

-- View 5: Creator Discovery & Shortlisting (for A&Rs and Brand Managers)
CREATE OR REPLACE VIEW view_creator_discovery AS
SELECT 
    c.creator_id,
    u.name AS creator_name,
    u.email,
    c.category,
    COALESCE(SUM(sa.followers), 0) AS total_network_followers,
    COUNT(DISTINCT sa.platform) AS platforms_active,
    STRING_AGG(DISTINCT sa.platform, ', ') AS platforms_list,
    COALESCE(ROUND(AVG(em.likes), 0), 0) AS avg_likes,
    COALESCE(ROUND(AVG(em.views), 0), 0) AS avg_views
FROM creators c
JOIN users u ON c.user_id = u.user_id
LEFT JOIN social_accounts sa ON c.creator_id = sa.creator_id
LEFT JOIN content ct ON sa.account_id = ct.account_id
LEFT JOIN engagement_metrics em ON ct.content_id = em.content_id
GROUP BY c.creator_id, u.name, u.email, c.category;

-- ============================================================================
-- Social Media Intelligence & Growth Analytics Platform
-- Seed Data Script (PostgreSQL)
-- Realistic Sample Data covering All Roles, Use Cases, Metrics & Insights
-- ============================================================================

-- Clean existing data in reverse-dependency order
TRUNCATE TABLE 
    ai_insights, 
    campaign_creators, 
    campaigns, 
    manager_creators, 
    content_keywords, 
    keywords, 
    engagement_metrics, 
    content, 
    account_growth_history, 
    social_accounts, 
    a_r_professionals, 
    managers, 
    creators, 
    users, 
    brands, 
    roles 
RESTART IDENTITY CASCADE;

-- ----------------------------------------------------------------------------
-- 1. ROLES
-- ----------------------------------------------------------------------------
INSERT INTO roles (role_id, role_name) VALUES
(1, 'Administrator'),
(2, 'Creator'),
(3, 'Manager'),
(4, 'A&R / Talent Scout'),
(5, 'Brand / Marketing Professional');

-- ----------------------------------------------------------------------------
-- 2. BRANDS
-- ----------------------------------------------------------------------------
INSERT INTO brands (brand_id, name, industry) VALUES
(1, 'Nike Sportswear', 'Athletic Apparel & Footwear'),
(2, 'Spotify Music', 'Digital Audio Streaming'),
(3, 'Sony Music Entertainment', 'Music & Entertainment'),
(4, 'Razer Gaming', 'Gaming Hardware & Esports');

-- ----------------------------------------------------------------------------
-- 3. USERS
-- ----------------------------------------------------------------------------
-- Note: password_hash uses bcrypt-compatible standard mock hashes
INSERT INTO users (user_id, name, email, password_hash, role_id, brand_id) VALUES
-- Administrator
(1, 'Admin System', 'admin@analyticsplatform.io', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 1, NULL),

-- Managers
(2, 'Alex Rivera', 'alex.rivera@creatornexus.com', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 3, NULL),
(3, 'Jordan Vance', 'jordan.vance@talenthub.io', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 3, NULL),

-- A&R / Talent Scouts
(4, 'Maya Chen', 'maya.chen@sonymusic.com', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 4, NULL),
(5, 'Liam Gallagher', 'liam.g@radarartists.co', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 4, NULL),

-- Brand / Marketing Professionals
(6, 'Sarah Jenkins', 'sarah.jenkins@nike.com', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 5, 1),
(7, 'Marcus Aurel', 'marcus.aurel@spotify.com', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 5, 2),
(8, 'Elena Rostova', 'elena.r@razer.com', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 5, 4),

-- Creators
(9, 'Naik Harsh', 'harsh.naik@creators.net', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 2, NULL),
(10, 'Johniton Mascarenhas', 'johniton.m@creators.net', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 2, NULL),
(11, 'Shreya Upadhayay', 'shreya.u@creators.net', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 2, NULL),
(12, 'Devon Thorne', 'devon.thorne@creators.net', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 2, NULL),
(13, 'Aria Brooks', 'aria.brooks@creators.net', '$2a$12$K8yXvA7wP5ZgP9R4JkXq1e0U2W9sC4yN6gK1o8P7Q3u5w0y8i7z1.', 2, NULL);

-- Reset sequence for users
SELECT setval('users_user_id_seq', (SELECT MAX(user_id) FROM users));

-- ----------------------------------------------------------------------------
-- 4. PROFILE EXTENSIONS (MANAGERS, A&R, CREATORS)
-- ----------------------------------------------------------------------------
INSERT INTO managers (manager_id, user_id) VALUES
(1, 2),
(2, 3);
SELECT setval('managers_manager_id_seq', (SELECT MAX(manager_id) FROM managers));

INSERT INTO a_r_professionals (anr_id, user_id, specialization) VALUES
(1, 4, 'Electronic & Pop Music Talent'),
(2, 5, 'Hip-Hop & Urban Culture');
SELECT setval('a_r_professionals_anr_id_seq', (SELECT MAX(anr_id) FROM a_r_professionals));

INSERT INTO creators (creator_id, user_id, category, bio) VALUES
(1, 9, 'Tech & AI Engineering', 'Building autonomous agents, full-stack architectures, and exploring frontier AI algorithms.'),
(2, 10, 'Music Production & Beats', 'Producer and sound designer creating retro-synthwave, trap beats, and Ableton workflows.'),
(3, 11, 'UI/UX & Product Design', 'Designing intuitive user interfaces, design systems in Figma, and frontend web animations.'),
(4, 12, 'Esports & Gaming Strategy', 'Competitive FPS player, strategy breakdowns, and PC gaming hardware benchmarks.'),
(5, 13, 'Fitness & Calisthenics', 'Functional fitness workouts, endurance training, and athletic nutritional guidance.');
SELECT setval('creators_creator_id_seq', (SELECT MAX(creator_id) FROM creators));

-- ----------------------------------------------------------------------------
-- 5. SOCIAL ACCOUNTS
-- ----------------------------------------------------------------------------
INSERT INTO social_accounts (account_id, creator_id, platform, username, followers) VALUES
(1, 1, 'YouTube', 'harsh_ai_dev', 85000),
(2, 1, 'Instagram', 'harsh.builds', 42000),
(3, 2, 'YouTube', 'johniton_beats', 120000),
(4, 2, 'Instagram', 'johniton_music', 95000),
(5, 2, 'TikTok', 'johniton.wav', 185000),
(6, 3, 'Instagram', 'shreya.designs', 68000),
(7, 3, 'YouTube', 'shreya_uiux', 34000),
(8, 4, 'YouTube', 'devon_fragz', 210000),
(9, 4, 'TikTok', 'devonclips', 340000),
(10, 5, 'Instagram', 'aria_athletics', 115000),
(11, 5, 'YouTube', 'aria_fits', 78000);
SELECT setval('social_accounts_account_id_seq', (SELECT MAX(account_id) FROM social_accounts));

-- ----------------------------------------------------------------------------
-- 6. ACCOUNT GROWTH HISTORY (Time Series)
-- ----------------------------------------------------------------------------
INSERT INTO account_growth_history (account_id, recorded_at, follower_count) VALUES
-- Harsh AI YouTube
(1, '2026-08-01 00:00:00+00', 60000),
(1, '2026-09-01 00:00:00+00', 68500),
(1, '2026-10-01 00:00:00+00', 76000),
(1, '2026-11-01 00:00:00+00', 85000),

-- Harsh AI Instagram
(2, '2026-08-01 00:00:00+00', 25000),
(2, '2026-09-01 00:00:00+00', 31000),
(2, '2026-10-01 00:00:00+00', 37000),
(2, '2026-11-01 00:00:00+00', 42000),

-- Johniton TikTok
(5, '2026-08-01 00:00:00+00', 110000),
(5, '2026-09-01 00:00:00+00', 135000),
(5, '2026-10-01 00:00:00+00', 160000),
(5, '2026-11-01 00:00:00+00', 185000),

-- Shreya Instagram
(6, '2026-08-01 00:00:00+00', 45000),
(6, '2026-09-01 00:00:00+00', 52000),
(6, '2026-10-01 00:00:00+00', 61000),
(6, '2026-11-01 00:00:00+00', 68000),

-- Devon TikTok
(9, '2026-08-01 00:00:00+00', 220000),
(9, '2026-09-01 00:00:00+00', 260000),
(9, '2026-10-01 00:00:00+00', 305000),
(9, '2026-11-01 00:00:00+00', 340000);

-- ----------------------------------------------------------------------------
-- 7. CONTENT (Posts, Reels, Videos)
-- ----------------------------------------------------------------------------
INSERT INTO content (content_id, account_id, content_type, caption, posted_at, source_post_id) VALUES
(1, 1, 'Video', 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch', '2026-10-15 14:00:00+00', 'yt_vid_901'),
(2, 1, 'Short', 'How BCNF Normalization saves your database queries 10x speed', '2026-10-22 17:30:00+00', 'yt_sh_902'),
(3, 2, 'Reel', '3 UI tips to make your dark-mode dashboards pop', '2026-10-25 18:00:00+00', 'ig_rel_903'),
(4, 3, 'Video', 'Producing an EDM Anthem in under 60 minutes in Ableton Live 12', '2026-10-12 16:00:00+00', 'yt_vid_801'),
(5, 5, 'Short', 'Sample flip that went crazy on Spotify #BeatMaker #Synth', '2026-10-28 20:15:00+00', 'tt_vid_802'),
(6, 6, 'Post', 'Component hierarchy rules for high-conversion SaaS landing pages', '2026-10-19 12:00:00+00', 'ig_pst_701'),
(7, 6, 'Reel', 'Micro-interactions in Figma using smart animate', '2026-11-02 18:45:00+00', 'ig_rel_702'),
(8, 8, 'Video', 'Top 5 Mouse Sensors in 2026: Latency and Accuracy Test', '2026-10-10 19:00:00+00', 'yt_vid_601'),
(9, 10, 'Reel', '5-Minute Calisthenics Core Blast for explosive endurance', '2026-10-30 08:00:00+00', 'ig_rel_501');
SELECT setval('content_content_id_seq', (SELECT MAX(content_id) FROM content));

-- ----------------------------------------------------------------------------
-- 8. ENGAGEMENT METRICS
-- ----------------------------------------------------------------------------
INSERT INTO engagement_metrics (metric_id, content_id, likes, comments, shares, views, saves, recorded_at) VALUES
(1, 1, 4850, 312, 620, 58400, 1420, '2026-10-18 12:00:00+00'),
(2, 1, 6200, 480, 890, 84200, 2100, '2026-11-01 12:00:00+00'),
(3, 2, 8900, 195, 1200, 115000, 4300, '2026-10-25 10:00:00+00'),
(4, 3, 3150, 142, 410, 39000, 1850, '2026-10-28 15:00:00+00'),
(5, 4, 9400, 720, 1450, 98000, 3200, '2026-10-20 18:00:00+00'),
(6, 5, 24500, 1830, 6800, 290000, 9400, '2026-11-05 21:00:00+00'),
(7, 6, 4200, 210, 580, 51000, 3100, '2026-10-22 14:00:00+00'),
(8, 7, 7800, 390, 1100, 89000, 5600, '2026-11-05 19:00:00+00'),
(9, 8, 14200, 890, 1950, 168000, 2800, '2026-10-15 22:00:00+00'),
(10, 9, 8100, 340, 920, 92000, 4500, '2026-11-02 11:00:00+00');
SELECT setval('engagement_metrics_metric_id_seq', (SELECT MAX(metric_id) FROM engagement_metrics));

-- ----------------------------------------------------------------------------
-- 9. KEYWORDS & CONTENT_KEYWORDS
-- ----------------------------------------------------------------------------
INSERT INTO keywords (keyword_id, keyword, category) VALUES
(1, '#ArtificialIntelligence', 'Tech'),
(2, '#WebDevelopment', 'Tech'),
(3, '#PostgreSQL', 'Database'),
(4, '#MusicProducer', 'Music'),
(5, '#BeatMaking', 'Music'),
(6, '#UIUXDesign', 'Design'),
(7, '#FigmaTutorial', 'Design'),
(8, '#EsportsHardware', 'Gaming'),
(9, '#Calisthenics', 'Fitness');
SELECT setval('keywords_keyword_id_seq', (SELECT MAX(keyword_id) FROM keywords));

INSERT INTO content_keywords (content_id, keyword_id) VALUES
(1, 1), (1, 2), (1, 3),
(2, 2), (2, 3),
(3, 6), (3, 7),
(4, 4), (4, 5),
(5, 4), (5, 5),
(6, 6), (6, 7),
(7, 6), (7, 7),
(8, 8),
(9, 9);

-- ----------------------------------------------------------------------------
-- 10. MANAGEMENT ASSIGNMENTS (MANAGER_CREATORS)
-- ----------------------------------------------------------------------------
INSERT INTO manager_creators (manager_id, creator_id) VALUES
(1, 1), -- Alex manages Harsh (Tech)
(1, 3), -- Alex manages Shreya (Design)
(2, 2), -- Jordan manages Johniton (Music)
(2, 4); -- Jordan manages Devon (Gaming)

-- ----------------------------------------------------------------------------
-- 11. CAMPAIGNS & CAMPAIGN_CREATORS
-- ----------------------------------------------------------------------------
INSERT INTO campaigns (campaign_id, brand_id, name, start_date, end_date) VALUES
(1, 1, 'Nike Air Velocity Fall Showcase', '2026-10-01', '2026-11-30'),
(2, 2, 'Spotify Radar: Indie Soundwaves 2026', '2026-09-15', '2026-12-15'),
(3, 4, 'Razer Viper V3 Pro Esports Launch', '2026-10-05', '2026-11-25');
SELECT setval('campaigns_campaign_id_seq', (SELECT MAX(campaign_id) FROM campaigns));

INSERT INTO campaign_creators (campaign_id, creator_id, status) VALUES
(1, 5, 'Active'),      -- Aria (Fitness) on Nike campaign
(1, 3, 'Accepted'),    -- Shreya (Design) for visual creative
(2, 2, 'Active'),      -- Johniton (Music) on Spotify Radar
(3, 4, 'Completed'),   -- Devon (Gaming) review completed
(3, 1, 'Invited');     -- Harsh (Tech) invited for developer tooling review

-- ----------------------------------------------------------------------------
-- 12. AI INSIGHTS
-- ----------------------------------------------------------------------------
INSERT INTO ai_insights (insight_id, creator_id, insight_type, insight_text, generated_at) VALUES
(1, 1, 'Content Optimization', 'Short-form videos explaining database optimization achieved a 72% higher save rate than standard programming tutorials. Recommend publishing 2 additional reels on indexing strategies between 17:00-19:00 UTC.', '2026-11-02 09:30:00+00'),
(2, 2, 'Trend Analysis', 'TikTok sound flips created using 90s sample packs saw a 2.4x spike in comment velocity and share ratios. The audience shows strong affinity with Spotify curated playlists; ideal candidate for Spotify Radar.', '2026-11-06 14:15:00+00'),
(3, 3, 'Posting Schedule', 'Visual design carousels posted on Tuesdays at 12:00 PM EST yield 41% higher impressions than weekend posts. Consider pairing interactive Figma demos with downloadable resource links.', '2026-11-04 11:00:00+00'),
(4, 4, 'Growth Forecast', 'Gaming clip engagement on TikTok has outpaced YouTube channel acquisition by 38% month-over-month. Cross-posting TikTok shorts with hardware discount codes is projected to increase brand deal conversions by 25%.', '2026-11-07 16:20:00+00'),
(5, 5, 'Campaign Readiness', 'Engagement stability score is 9.2/10 across calisthenics workout reels. High comment sentiment on athletic footwear makes the creator exceptionally high-value for Nike athletic apparel sponsorships.', '2026-11-03 10:45:00+00');
SELECT setval('ai_insights_insight_id_seq', (SELECT MAX(insight_id) FROM ai_insights));

