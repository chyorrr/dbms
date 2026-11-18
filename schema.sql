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

