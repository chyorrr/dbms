// Document 3 — Entity Relationship Document (socAil, revised).
const path = require('path')
const L = require('./lib')
const { P, H1, H2, bullet, caption, table, image, titleBlock, teamTable, makeDoc, save, PORTRAIT_W, LANDSCAPE_W, pageBreak } = L
const IMG = f => path.join(__dirname, '..', 'img', f)

const s1 = [], s2 = [], s3 = []
const a1 = (...x) => s1.push(...x), a2 = (...x) => s2.push(...x), a3 = (...x) => s3.push(...x)

a1(...titleBlock('ENTITY RELATIONSHIP DOCUMENT', 'Document 3 · Revised edition (v2.0) · socAil: Social Media Intelligence, Creator Management & Growth Analytics Platform'))
a1(teamTable(), P(''))

a1(H1('1. Introduction'))
a1(P('This document presents the data design of **socAil**. It is derived from the Project Synopsis (Document 1) and the revised Requirement Analysis Document (Document 2), mainly from section 9 (Data Requirements) and section 10 (Business Rules).'))
a1(P('It gives: (a) the ER diagram, (b) the entities with their attributes, (c) the relationships with cardinality and participation, (d) the conversion of the ER diagram into a relational schema with primary and foreign keys, (e) the functional dependencies with a normalization check up to BCNF, and (f) the views, triggers and functions that keep derived data and multi-table rules out of the base tables.'))
a1(P('Following standard practice, the ER diagrams show only entities, their own attributes and relationships. Foreign keys do not appear in the ER diagram; they appear in the relational schema (section 6), where they come from the relationships.'))
a1(table(['Revision', 'What changed from the first edition'], [
  ['Entities', '13 → **19** entities. New: TRACKED_PROFILE, TRACKED_PROFILE_HISTORY (weak), TRACKED_POST, CHAT_THREAD, CHAT_MESSAGE, APP_META.'],
  ['Relationships', '14 → **20**. New: delivers (CAMPAIGN–CONTENT, M:N), watches (USER–TRACKED_PROFILE, M:N), has_snapshot (identifying), publishes, starts, contains.'],
  ['Attributes', 'CAMPAIGN gained budget, objective and brief. participates_in gained fee and deliverables (with joined_at). handles has assigned_at. SOCIAL_ACCOUNT gained last_synced_at. Every entity records created_at where relevant.'],
  ['Tables', '16 → **24** tables, with 9 views, 4 triggers and 3 utility functions. The schema is in **BCNF**.'],
], [1.4, 6]))

// ER diagrams on landscape pages
a2(H1('2. ER Diagram'))
a2(P('The design is split into two figures for readability. Figure 1 is the core platform (users, creators, content, engagement, campaigns). Figure 2 is the intelligence layer added in this edition (audited public profiles, watchlist and AI Strategist). USER appears in both figures; the dashed box in Figure 2 refers to the same entity.'))
a2(image(IMG('er_core.png'), 7.9))
a2(caption('Figure 1: ER diagram, core platform'))
a2(image(IMG('er_intel.png'), 8.8))
a2(caption('Figure 2: ER diagram, intelligence layer (audits, watchlist, Strategist)'))
a2(P('Notation: rectangle = entity (primary key bold and underlined); double rectangle = weak entity (partial key dashed); diamond = relationship; double diamond = identifying relationship; double line = total participation; single line = partial participation; oval on a diamond = relationship attribute; 1, M, N = cardinality.', { run: { size: 18, italics: true } }))

a3(H1('3. Entities and Attributes'))
a3(table(['Entity', 'Attributes', 'Primary key', 'Type'], [
  ['ROLE', 'role_id, role_name', 'role_id', 'Strong'],
  ['USER', 'user_id, name, email, password_hash, created_at', 'user_id', 'Strong'],
  ['CREATOR', 'creator_id, category, bio, created_at', 'creator_id', 'Strong'],
  ['MANAGER', 'manager_id, created_at', 'manager_id', 'Strong'],
  ['A_R_PROFESSIONAL', 'anr_id, specialization, created_at', 'anr_id', 'Strong'],
  ['BRAND', 'brand_id, name, industry, created_at', 'brand_id', 'Strong'],
  ['SOCIAL_ACCOUNT', 'account_id, platform, username, followers, last_synced_at, created_at', 'account_id', 'Strong'],
  ['ACCOUNT_GROWTH_HISTORY', 'recorded_at, follower_count', 'recorded_at (partial) + SOCIAL_ACCOUNT', 'Weak'],
  ['CONTENT', 'content_id, content_type, caption, posted_at, source_post_id, created_at', 'content_id', 'Strong'],
  ['ENGAGEMENT_METRICS', 'metric_id, likes, comments, shares, views, saves, recorded_at', 'metric_id', 'Strong'],
  ['KEYWORD', 'keyword_id, keyword, category', 'keyword_id', 'Strong'],
  ['CAMPAIGN', 'campaign_id, name, start_date, end_date, budget, objective, brief, created_at', 'campaign_id', 'Strong'],
  ['AI_INSIGHT', 'insight_id, insight_type, insight_text, generated_at', 'insight_id', 'Strong'],
  ['TRACKED_PROFILE (new)', 'profile_id, platform, username, full_name, biography, category, external_url, is_verified, is_business, is_private, followers, following, posts_count, last_scraped_at, created_at', 'profile_id', 'Strong'],
  ['TRACKED_PROFILE_HISTORY (new)', 'recorded_at, followers, following, posts_count', 'recorded_at (partial) + TRACKED_PROFILE', 'Weak'],
  ['TRACKED_POST (new)', 'post_id, shortcode, post_type, caption, posted_at, likes, comments, views, duration_sec, is_pinned, is_sponsored, updated_at', 'post_id', 'Strong'],
  ['CHAT_THREAD (new)', 'thread_id, scope, subject, title, created_at, updated_at', 'thread_id', 'Strong'],
  ['CHAT_MESSAGE (new)', 'message_id, role, content, created_at', 'message_id', 'Strong'],
  ['APP_META (new)', 'key, value, updated_at', 'key', 'Strong'],
], [2.2, 4.4, 1.6, 0.8], PORTRAIT_W, { size: 18 }))
a3(P('**Notes on the entities**'))
;[
  '**ACCOUNT_GROWTH_HISTORY** and **TRACKED_PROFILE_HISTORY** are weak entities. A follower count means nothing without its account or profile, and a row is identified by the owner together with the time recorded. The owner entity holds the latest value, and the weak entity holds the history. Both are filled by triggers, never by hand.',
  '**TRACKED_PROFILE** is any public Instagram or YouTube profile that someone audited. It is kept separate from CREATOR / SOCIAL_ACCOUNT because an audited profile is not necessarily a registered creator. The two are matched in queries by (platform, username) when they are the same person.',
  '**TRACKED_POST** stores a post or video of an audited profile. likes and views may be NULL when the platform hides them; NULL means "not public", which is different from 0. For YouTube, shortcode holds the video ID and duration_sec separates long videos from Shorts.',
  '**APP_META** is a stand-alone key/value entity for system settings (for example the anchor date used to keep demo data current). It takes part in no relationship.',
  'Engagement rate, growth percentage, score, CPM and CPE are **derived** values. They are not stored in any table and are calculated in views and queries (section 8).',
  'All attributes are single-valued and atomic. There are no multivalued or composite attributes; keywords, for example, are a separate entity rather than a list inside CONTENT.',
].forEach(t => a3(bullet(t)))

a3(H1('4. Relationships, Cardinality and Participation'))
a3(table(['#', 'Relationship', 'Entities', 'Card.', 'Participation', 'Attributes'], [
  ['1', 'assigned', 'ROLE – USER', '1:N', 'USER total; ROLE partial', '–'],
  ['2', 'is_creator', 'USER – CREATOR', '1:1', 'CREATOR total; USER partial', '–'],
  ['3', 'is_manager', 'USER – MANAGER', '1:1', 'MANAGER total; USER partial', '–'],
  ['4', 'is_A&R', 'USER – A_R_PROFESSIONAL', '1:1', 'A_R_PROFESSIONAL total; USER partial', '–'],
  ['5', 'works_for', 'BRAND – USER', '1:N', 'Both partial (only brand users belong to a brand)', '–'],
  ['6', 'owns', 'CREATOR – SOCIAL_ACCOUNT', '1:N', 'SOCIAL_ACCOUNT total; CREATOR partial', '–'],
  ['7', 'has_history (identifying)', 'SOCIAL_ACCOUNT – ACCOUNT_GROWTH_HISTORY', '1:N', 'History total; SOCIAL_ACCOUNT partial', '–'],
  ['8', 'posts', 'SOCIAL_ACCOUNT – CONTENT', '1:N', 'CONTENT total; SOCIAL_ACCOUNT partial', '–'],
  ['9', 'measured_by', 'CONTENT – ENGAGEMENT_METRICS', '1:N', 'ENGAGEMENT_METRICS total; CONTENT partial', '–'],
  ['10', 'tagged_with', 'CONTENT – KEYWORD', 'M:N', 'Both partial', '–'],
  ['11', 'handles', 'MANAGER – CREATOR', 'M:N', 'Both partial', 'assigned_at'],
  ['12', 'runs', 'BRAND – CAMPAIGN', '1:N', 'CAMPAIGN total; BRAND partial', '–'],
  ['13', 'participates_in', 'CAMPAIGN – CREATOR', 'M:N', 'Both partial', 'status, joined_at, fee, deliverables'],
  ['14', 'receives', 'CREATOR – AI_INSIGHT', '1:N', 'AI_INSIGHT total; CREATOR partial', '–'],
  ['15', 'delivers (new)', 'CAMPAIGN – CONTENT', 'M:N', 'Both partial', 'linked_at'],
  ['16', 'watches (new)', 'USER – TRACKED_PROFILE', 'M:N', 'Both partial', 'note, added_at'],
  ['17', 'has_snapshot (new, identifying)', 'TRACKED_PROFILE – TRACKED_PROFILE_HISTORY', '1:N', 'History total; TRACKED_PROFILE partial', '–'],
  ['18', 'publishes (new)', 'TRACKED_PROFILE – TRACKED_POST', '1:N', 'TRACKED_POST total; TRACKED_PROFILE partial', '–'],
  ['19', 'starts (new)', 'USER – CHAT_THREAD', '1:N', 'CHAT_THREAD total; USER partial', '–'],
  ['20', 'contains (new)', 'CHAT_THREAD – CHAT_MESSAGE', '1:N', 'CHAT_MESSAGE total; CHAT_THREAD partial', '–'],
], [0.4, 1.7, 2.4, 0.6, 2.4, 1.5], PORTRAIT_W, { size: 17 }))
a3(P('Each relationship follows from the business rules in Document 2 (section 10). Rule 1 gives relationships 1 and 5. Rule 2 gives 6, rule 3 gives 8, rule 4 gives 9, and rule 5 gives 7. Rule 6 gives 10 and 11, rule 7 gives 12, rule 8 gives 13, and rule 9 gives 15. Rule 10 gives 17 and 18, and rule 11 gives 16, 19 and 20. Relationship 14 comes from FR17.'))

a3(H1('5. ER to Relational Mapping'))
;[
  '**Strong entity:** becomes a table with its attributes, and the key attribute becomes the primary key.',
  '**Weak entity:** becomes a table whose primary key is the owner\'s primary key plus the partial key: ACCOUNT_GROWTH_HISTORY (account_id, recorded_at) and TRACKED_PROFILE_HISTORY (profile_id, recorded_at). ON DELETE CASCADE removes history with its owner.',
  '**1:N relationship:** the primary key of the "1" side is added as a foreign key on the "N" side (for example role_id in USERS, creator_id in SOCIAL_ACCOUNTS, profile_id in TRACKED_POSTS, thread_id in CHAT_MESSAGES).',
  '**1:1 relationship:** the foreign key goes on the side with total participation and is made UNIQUE (user_id in CREATORS, MANAGERS and A_R_PROFESSIONALS).',
  '**M:N relationship:** becomes a separate table holding the primary keys of both entities as foreign keys, which together form the composite primary key: CONTENT_KEYWORDS, MANAGER_CREATORS, CAMPAIGN_CREATORS, CAMPAIGN_CONTENT and WATCHLIST. Relationship attributes go into that table (for example status, fee and deliverables in CAMPAIGN_CREATORS, and note in WATCHLIST).',
  '**Total participation** on the "N" side is enforced with NOT NULL on the foreign key. Value rules are enforced with CHECK constraints, and rules that span several tables are enforced with triggers.',
].forEach(t => a3(bullet(t)))

a3(H1('6. Relational Schema'))
a3(P('PK = primary key, FK = foreign key. The schema is written in PostgreSQL terms. All FKs use ON UPDATE CASCADE; ON DELETE behaviour is shown where it is not CASCADE.'))
a3(table(['Table', 'Attributes', 'Primary key', 'Foreign keys and constraints'], [
  ['ROLES', 'role_id, role_name', 'role_id', 'role_name UNIQUE NOT NULL'],
  ['BRANDS', 'brand_id, name, industry, created_at', 'brand_id', 'name UNIQUE NOT NULL'],
  ['USERS', 'user_id, name, email, password_hash, role_id, brand_id, created_at', 'user_id', 'role_id → ROLES NOT NULL (ON DELETE RESTRICT)\nbrand_id → BRANDS NULL (ON DELETE SET NULL)\nemail UNIQUE NOT NULL, CHECK email format\npassword_hash NOT NULL'],
  ['CREATORS', 'creator_id, user_id, category, bio, created_at', 'creator_id', 'user_id → USERS UNIQUE NOT NULL'],
  ['MANAGERS', 'manager_id, user_id, created_at', 'manager_id', 'user_id → USERS UNIQUE NOT NULL'],
  ['A_R_PROFESSIONALS', 'anr_id, user_id, specialization, created_at', 'anr_id', 'user_id → USERS UNIQUE NOT NULL'],
  ['SOCIAL_ACCOUNTS', 'account_id, creator_id, platform, username, followers, last_synced_at, created_at', 'account_id', 'creator_id → CREATORS NOT NULL\nUNIQUE (platform, username)\nCHECK platform IN (Instagram, YouTube, TikTok)\nCHECK followers ≥ 0'],
  ['ACCOUNT_GROWTH_HISTORY', 'account_id, recorded_at, follower_count', '(account_id, recorded_at)', 'account_id → SOCIAL_ACCOUNTS\nCHECK follower_count ≥ 0'],
  ['CONTENT', 'content_id, account_id, content_type, caption, posted_at, source_post_id, created_at', 'content_id', 'account_id → SOCIAL_ACCOUNTS NOT NULL\nUNIQUE (account_id, source_post_id)\nCHECK content_type IN (Video, Short, Reel, Post, Carousel)'],
  ['ENGAGEMENT_METRICS', 'metric_id, content_id, likes, comments, shares, views, saves, recorded_at', 'metric_id', 'content_id → CONTENT NOT NULL\nUNIQUE (content_id, recorded_at)\nCHECK all counts ≥ 0'],
  ['KEYWORDS', 'keyword_id, keyword, category', 'keyword_id', 'keyword UNIQUE NOT NULL'],
  ['CONTENT_KEYWORDS', 'content_id, keyword_id', '(content_id, keyword_id)', 'content_id → CONTENT; keyword_id → KEYWORDS'],
  ['MANAGER_CREATORS', 'manager_id, creator_id, assigned_at', '(manager_id, creator_id)', 'manager_id → MANAGERS; creator_id → CREATORS'],
  ['CAMPAIGNS', 'campaign_id, brand_id, name, start_date, end_date, budget, objective, brief, created_at', 'campaign_id', 'brand_id → BRANDS NOT NULL\nCHECK end_date ≥ start_date; CHECK budget ≥ 0\nCHECK objective IN (Awareness, Engagement, Conversions, Launch)'],
  ['CAMPAIGN_CREATORS', 'campaign_id, creator_id, status, joined_at, fee, deliverables', '(campaign_id, creator_id)', 'campaign_id → CAMPAIGNS; creator_id → CREATORS\nCHECK status IN (Invited, Accepted, Active, Completed, Declined)\nCHECK fee ≥ 0 AND deliverables ≥ 0\nTrigger: cannot join an ended campaign'],
  ['CAMPAIGN_CONTENT', 'campaign_id, content_id, linked_at', '(campaign_id, content_id)', 'campaign_id → CAMPAIGNS; content_id → CONTENT\nTrigger: creator must have accepted the campaign'],
  ['AI_INSIGHTS', 'insight_id, creator_id, insight_type, insight_text, generated_at', 'insight_id', 'creator_id → CREATORS NOT NULL\ninsight_type, insight_text NOT NULL'],
  ['TRACKED_PROFILES', 'profile_id, platform, username, full_name, biography, category, external_url, is_verified, is_business, is_private, followers, following, posts_count, last_scraped_at, created_at', 'profile_id', 'UNIQUE (platform, username)\nCHECK platform IN (Instagram, YouTube, TikTok)\nCHECK followers, following, posts_count ≥ 0'],
  ['TRACKED_PROFILE_HISTORY', 'profile_id, recorded_at, followers, following, posts_count', '(profile_id, recorded_at)', 'profile_id → TRACKED_PROFILES'],
  ['TRACKED_POSTS', 'post_id, profile_id, shortcode, post_type, caption, posted_at, likes, comments, views, duration_sec, is_pinned, is_sponsored, updated_at', 'post_id', 'profile_id → TRACKED_PROFILES NOT NULL\nUNIQUE (profile_id, shortcode)\nCHECK post_type IN (Reel, Post, Carousel, Video, Short)\nCHECK counts ≥ 0 (likes, views may be NULL)'],
  ['WATCHLIST', 'user_id, profile_id, note, added_at', '(user_id, profile_id)', 'user_id → USERS; profile_id → TRACKED_PROFILES'],
  ['CHAT_THREADS', 'thread_id, user_id, scope, subject, title, created_at, updated_at', 'thread_id', 'user_id → USERS NOT NULL\nCHECK scope IN (me, profile, crew, campaigns)\ntitle NOT NULL'],
  ['CHAT_MESSAGES', 'message_id, thread_id, role, content, created_at', 'message_id', 'thread_id → CHAT_THREADS NOT NULL\nCHECK role IN (user, assistant)\ncontent NOT NULL'],
  ['APP_META', 'key, value, updated_at', 'key', 'value NOT NULL'],
], [1.9, 3, 1.5, 3.4], PORTRAIT_W, { size: 17 }))
a3(P('Indexes are created on the foreign keys and on the columns used for sorting and searching, for example (account_id, posted_at), (profile_id, posted_at DESC) and tracked_profiles(platform). Row-level security is enabled on every table, and the application connects through a server-side role.'))

a3(H1('7. Functional Dependencies and Normalization'))
a3(H2('7.1 Functional dependencies'))
a3(table(['Table', 'Functional dependencies'], [
  ['ROLES', 'role_id → role_name;  role_name → role_id'],
  ['BRANDS', 'brand_id → name, industry, created_at;  name → brand_id'],
  ['USERS', 'user_id → name, email, password_hash, role_id, brand_id, created_at;  email → user_id'],
  ['CREATORS', 'creator_id → user_id, category, bio, created_at;  user_id → creator_id'],
  ['MANAGERS', 'manager_id → user_id, created_at;  user_id → manager_id'],
  ['A_R_PROFESSIONALS', 'anr_id → user_id, specialization, created_at;  user_id → anr_id'],
  ['SOCIAL_ACCOUNTS', 'account_id → creator_id, platform, username, followers, last_synced_at, created_at;  (platform, username) → account_id'],
  ['ACCOUNT_GROWTH_HISTORY', '(account_id, recorded_at) → follower_count'],
  ['CONTENT', 'content_id → account_id, content_type, caption, posted_at, source_post_id, created_at;  (account_id, source_post_id) → content_id'],
  ['ENGAGEMENT_METRICS', 'metric_id → content_id, likes, comments, shares, views, saves, recorded_at;  (content_id, recorded_at) → metric_id'],
  ['KEYWORDS', 'keyword_id → keyword, category;  keyword → keyword_id'],
  ['CONTENT_KEYWORDS', 'No non-trivial dependency (all-key table)'],
  ['MANAGER_CREATORS', '(manager_id, creator_id) → assigned_at'],
  ['CAMPAIGNS', 'campaign_id → brand_id, name, start_date, end_date, budget, objective, brief, created_at'],
  ['CAMPAIGN_CREATORS', '(campaign_id, creator_id) → status, joined_at, fee, deliverables'],
  ['CAMPAIGN_CONTENT', '(campaign_id, content_id) → linked_at'],
  ['AI_INSIGHTS', 'insight_id → creator_id, insight_type, insight_text, generated_at'],
  ['TRACKED_PROFILES', 'profile_id → platform, username, full_name, biography, category, external_url, is_verified, is_business, is_private, followers, following, posts_count, last_scraped_at, created_at;  (platform, username) → profile_id'],
  ['TRACKED_PROFILE_HISTORY', '(profile_id, recorded_at) → followers, following, posts_count'],
  ['TRACKED_POSTS', 'post_id → profile_id, shortcode, post_type, caption, posted_at, likes, comments, views, duration_sec, is_pinned, is_sponsored, updated_at;  (profile_id, shortcode) → post_id'],
  ['WATCHLIST', '(user_id, profile_id) → note, added_at'],
  ['CHAT_THREADS', 'thread_id → user_id, scope, subject, title, created_at, updated_at'],
  ['CHAT_MESSAGES', 'message_id → thread_id, role, content, created_at'],
  ['APP_META', 'key → value, updated_at'],
], [2.2, 6], PORTRAIT_W, { size: 18 }))
a3(H2('7.2 Normalization check'))
;[
  '**1NF:** every attribute is atomic and every table has a primary key, so there are no repeating groups. Keywords, deliverables and chat messages are stored as rows in their own tables, not as lists inside a parent row.',
  '**2NF:** in tables with composite keys (both history tables, CAMPAIGN_CREATORS, CAMPAIGN_CONTENT, MANAGER_CREATORS, WATCHLIST), every non-key attribute depends on the whole key. For example, fee depends on (campaign_id, creator_id) and not on either part alone. There are no partial dependencies, and all other tables have single-attribute keys.',
  '**3NF:** no non-key attribute depends on another non-key attribute. The role name is stored only in ROLES, the brand industry only in BRANDS and the creator\'s category only in CREATORS. Engagement rate, growth, score, CPM and CPE are derived in views instead of being stored next to the values they are calculated from.',
  '**BCNF:** in every dependency listed above, the determinant is the primary key or a candidate key (for example email in USERS, (platform, username) in SOCIAL_ACCOUNTS and TRACKED_PROFILES, and (profile_id, shortcode) in TRACKED_POSTS). The schema is therefore in **BCNF**, which also satisfies 3NF.',
  '**Design note:** TRACKED_PROFILES and SOCIAL_ACCOUNTS share the attributes (platform, username), but they describe different things: any public profile someone audited, versus an account owned by a registered creator. Neither table determines the other, so keeping both causes no redundancy anomaly. They are joined in queries when they refer to the same person.',
].forEach(t => a3(bullet(t)))

a3(H1('8. Views, Triggers and Functions'))
a3(P('Derived data and rules that span several tables are kept out of the base tables so the schema stays in BCNF.'))
a3(table(['Object', 'Type', 'Purpose'], [
  ['view_latest_metrics', 'View', 'Latest engagement snapshot for each content item'],
  ['view_top_content_by_engagement', 'View', 'Content ranked by engagement (window functions)'],
  ['view_creator_content_summary', 'View', 'Average engagement and content volume per creator'],
  ['view_platform_comparison', 'View', 'Engagement and volume by platform'],
  ['view_campaign_overview', 'View', 'Campaign status, roster counts and dates'],
  ['view_creator_discovery', 'View', 'Search-ready creator rows (followers, engagement, growth)'],
  ['view_account_growth', 'View', 'Follower growth from ACCOUNT_GROWTH_HISTORY'],
  ['view_tracked_profile_summary', 'View', 'Median engagement, cadence, sponsored share, median views and view rate of audited profiles (Instagram ER by followers, YouTube ER by views)'],
  ['view_campaign_performance', 'View', 'Per campaign × creator: fee earned, posts delivered, views, interactions, CPM, CPE, engagement rate'],
  ['trg_log_follower_snapshot', 'Trigger', 'After a follower change on SOCIAL_ACCOUNTS, writes ACCOUNT_GROWTH_HISTORY'],
  ['trg_log_tracked_snapshot', 'Trigger', 'After each audit of TRACKED_PROFILES, writes TRACKED_PROFILE_HISTORY'],
  ['trg_guard_campaign_join', 'Trigger', 'Blocks adding a creator to a campaign that has already ended'],
  ['trg_guard_campaign_deliverable', 'Trigger', 'Allows a post to be linked to a campaign only if its creator accepted the campaign'],
  ['fn_engagement_score', 'Function', 'Weighted engagement from likes, comments, shares and saves'],
  ['fn_creator_growth_pct', 'Function', 'A creator\'s follower growth over N days'],
  ['fn_refresh_demo_data', 'Function', 'Shifts demo dates forward so the sample data always looks current'],
], [2.6, 0.9, 4.5], PORTRAIT_W, { size: 18 }))

a3(H1('9. Traceability to Requirements'))
a3(table(['Requirement (Document 2)', 'Tables used'], [
  ['FR1, FR2, FR3 (users, roles, master data, assignment)', 'ROLES, USERS, MANAGERS, A_R_PROFESSIONALS, BRANDS, KEYWORDS, MANAGER_CREATORS'],
  ['FR4 (creators and accounts)', 'CREATORS, SOCIAL_ACCOUNTS'],
  ['FR5 (content and keywords)', 'CONTENT, KEYWORDS, CONTENT_KEYWORDS'],
  ['FR6, FR7 (engagement, history, sync)', 'ENGAGEMENT_METRICS, ACCOUNT_GROWTH_HISTORY, SOCIAL_ACCOUNTS, CONTENT'],
  ['FR8 (Instagram / YouTube audit)', 'TRACKED_PROFILES, TRACKED_PROFILE_HISTORY, TRACKED_POSTS'],
  ['FR9 (watchlist)', 'WATCHLIST, TRACKED_PROFILES'],
  ['FR10 (crew and alerts)', 'MANAGER_CREATORS, ACCOUNT_GROWTH_HISTORY, ENGAGEMENT_METRICS'],
  ['FR11, FR12 (search and compare)', 'CREATORS, SOCIAL_ACCOUNTS, ENGAGEMENT_METRICS, ACCOUNT_GROWTH_HISTORY (view_creator_discovery)'],
  ['FR13, FR14, FR15 (campaigns, invites, deliverables)', 'BRANDS, CAMPAIGNS, CAMPAIGN_CREATORS, CAMPAIGN_CONTENT (view_campaign_performance)'],
  ['FR16, FR19 (reports, export, planner)', 'Multiple tables through views, joins and aggregation'],
  ['FR17 (AI insights)', 'AI_INSIGHTS, CREATORS'],
  ['FR18 (Strategist chat)', 'CHAT_THREADS, CHAT_MESSAGES'],
  ['FR20 (database console)', 'All tables and views (read-only); APP_META'],
], [3.4, 5]))

const doc = makeDoc({
  title: 'ER Document (Document 3)',
  sections: [{ children: s1 }, { landscape: true, children: s2 }, { children: s3 }],
})
save(doc, path.join(__dirname, '..', 'socAil_Document3_ER_Document.docx'))
