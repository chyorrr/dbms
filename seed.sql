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

