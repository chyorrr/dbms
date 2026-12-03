// Document 2 — Requirement Analysis (socAil, revised).
const path = require('path')
const L = require('./lib')
const { P, H1, H2, bullet, numbered, caption, table, image, titleBlock, teamTable, makeDoc, save, PORTRAIT_W } = L
const IMG = f => path.join(__dirname, '..', 'img', f)

const body = []
const add = (...x) => body.push(...x)

add(...titleBlock('REQUIREMENT ANALYSIS DOCUMENT', 'Document 2 · Revised edition (v2.0) · socAil'))

// 1 ─────────────────────────────────────────────
add(H1('1. Project Title'))
add(P('**socAil: Social Media Intelligence, Creator Management & Growth Analytics Platform**', { align: L.AlignmentType.LEFT }))
add(P('The name puts "AI" inside "social". The platform manages social media creators with the help of a relational database and an AI layer.', { align: L.AlignmentType.LEFT }))
add(teamTable())
add(P(''))
add(table(['Revision', 'What changed from the first edition'], [
  ['Name', 'The project was renamed from "Social Media Intelligence & Growth Analytics Platform" (prototype name "Post.") to **socAil**.'],
  ['Scope', 'Added profile audits for **Instagram and YouTube**, a watchlist, roster (crew) alerts, campaign budgets, fees and deliverables with CPM / CPE, the AI Strategist chat, a content planner, CSV export and the database console.'],
  ['Requirements', 'FR1–FR15 were updated and extended to **FR1–FR20**. Use cases were extended from UC01–UC16 to **UC01–UC22**. Modules grew from 8 to **11**.'],
  ['Data', 'Eight new data categories were added: tracked profile, tracked profile history, tracked post, watchlist, campaign content, chat thread, chat message and application setting. Campaign and participation now hold money and deliverable data.'],
  ['Technology', 'Express/Axios were replaced by **Next.js route handlers**. OpenRouter was replaced by **Google Gemini and Anthropic Claude**. The **YouTube Data API** was added, and the database is hosted on **Supabase (PostgreSQL)**.'],
  ['Normal form', 'The objective was raised from Third Normal Form to **Boyce–Codd Normal Form (BCNF)**, which the schema meets.'],
], [1.3, 5]))

// 2 ─────────────────────────────────────────────
add(H1('2. Introduction'))
add(P('socAil is a web-based, database-driven platform that brings the social media data of creators into one place and turns it into decisions. Creators, talent managers, A&R / talent scouts and brands now treat Instagram and YouTube as part of their daily work. Every platform produces a large amount of data about posts, audience response and account growth, but that data is spread across apps and is shown only as current numbers.'))
add(P('socAil stores this data in a PostgreSQL database together with the people and organisations connected to it: creators and their social accounts, content and engagement measurements, keywords, managers, A&R professionals, brands, campaigns, publicly audited profiles and AI conversations. SQL views, triggers and functions do the analysis. They compute engagement against tier benchmarks, growth over time, campaign cost per view (CPM) and cost per engagement (CPE). An AI layer (the "Strategist") explains these figures in plain language and never invents numbers of its own.'))
add(P('Five types of users work on the platform: **Creators**, **Managers**, **A&R / Talent Scouts**, **Brand / Marketing Professionals** and **Administrators**. Each sees a different workspace built on the same database, limited to the records the role is allowed to see.'))

// 3 ─────────────────────────────────────────────
add(H1('3. Problem Statement'))
add(P('Social media performance is normally viewed one account and one platform at a time, inside each platform\'s own app. A manager handling ten creators, a scout looking for new talent or a brand planning a campaign therefore has no common history, no fair way to compare creators of different sizes, and no link between what a creator was paid and what the posts achieved. Decisions such as whom to sign, whom to hire and how much to pay are made from screenshots and spreadsheets.'))
add(P('Existing problems and limitations of the manual approach:'))
add(bullet('A creator\'s data is scattered across Instagram, YouTube and other platforms, with no single consolidated record.'))
add(bullet('Only the current follower or like count is visible. The history needed to measure growth is not kept.'))
add(bullet('A raw engagement rate is misleading because small accounts naturally score higher. Comparing creators without tier benchmarks is unfair.'))
add(bullet('Fake-audience patterns (bought followers, low comment ratios) and undisclosed sponsored posts are hard to spot by hand.'))
add(bullet('Campaign records live in separate sheets, so fees, deliverables and results are not connected, and CPM / CPE are calculated by hand, if at all.'))
add(bullet('Records are duplicated or inconsistent, and nothing enforces valid links between creators, content, engagement and campaigns.'))
add(bullet('There is no controlled access, so managers, scouts and brands cannot be limited to the records relevant to them.'))
add(P('socAil solves this with one centralised, normalised relational database. It keeps historical records automatically, enforces integrity through keys, constraints and triggers, gives each role controlled access, and uses SQL plus an AI layer to produce audits, comparisons, campaign economics and recommendations. A computerised database system is needed because the data must stay consistent, related, time-based and access-controlled.'))

// 4 ─────────────────────────────────────────────
add(H1('4. Objectives'))
add(numbered('To design a relational database in **Boyce–Codd Normal Form** for creators, social accounts, content, engagement, campaigns, publicly audited profiles and AI conversations.'))
add(numbered('To develop a role-based web application for Creators, Managers, A&R / Talent Scouts, Brands and Administrators, with secure login and permissions checked on every request.'))
add(numbered('To implement profile audits for **Instagram and YouTube** that collect public data, store it with its history, and score each profile against tier benchmarks.'))
add(numbered('To maintain historical records and business rules inside the database using **triggers** (follower snapshots, campaign-join and deliverable guards), **views** and **functions**.'))
add(numbered('To implement campaign management with budgets, creator fees and deliverables, and to compute **CPM, CPE** and engagement through SQL views.'))
add(numbered('To develop an AI layer (Strategist chat and insights) that answers only from figures computed by SQL and stores every conversation.'))

// 5 ─────────────────────────────────────────────
add(H1('5. Functional Requirements'))
add(P('The functional requirements describe what the system shall do.'))
const FR = [
  ['FR1', 'The system shall allow users to register and log in, store passwords only as bcrypt hashes, and give each user one role (Creator, Manager, A&R / Talent Scout, Brand / Marketing Professional or Administrator).'],
  ['FR2', 'The system shall restrict pages, actions and records according to the user\'s role, checking the role on every page and every API request.'],
  ['FR3', 'The system shall allow the Administrator to create, view, update and delete users, roles and master records (manager and A&R profiles, keywords, brands) and to assign creators to managers.'],
  ['FR4', 'The system shall allow creator profiles (category, bio) to be maintained, allow each creator to have several social media accounts (Instagram, YouTube, TikTok), and publish a public media kit page for each creator.'],
  ['FR5', 'The system shall allow content (Reel, Post, Carousel, Video, Short) to be added, viewed, updated and deleted against a social account, with its type, caption, posting time and keyword tags.'],
  ['FR6', 'The system shall store engagement measurements (likes, comments, shares, views, saves) for each content item with the date recorded, and shall record follower history automatically whenever a follower count changes.'],
  ['FR7', 'The system shall sync a creator\'s own account data through the data collection layer (Apify, YouTube Data API), validate it, and avoid importing the same post twice.'],
  ['FR8', 'The system shall audit any public Instagram or YouTube profile from a handle or link. It shall fetch the profile and recent posts or videos, store them with history, and report a score (0–100, grade A–E), engagement against the tier benchmark, audience-quality flags, sponsored share, best formats and timing, and an estimated rate card.'],
  ['FR9', 'The system shall allow users to save audited profiles to a personal watchlist with notes and to view the watchlist with the latest metrics.'],
  ['FR10', 'The system shall let a manager view the assigned creators ("crew"), ranked by growth, with alerts for drops in followers or engagement.'],
  ['FR11', 'The system shall allow creators to be searched and filtered by category, platform, followers, engagement and growth (talent discovery).'],
  ['FR12', 'The system shall allow two or more creators, and their platforms, to be compared side by side using stored data.'],
  ['FR13', 'The system shall allow brands to create and maintain campaigns with a name, start and end dates, budget, objective and brief.'],
  ['FR14', 'The system shall allow a brand to invite creators to a campaign with a fee and number of deliverables, allow creators to accept or decline, track the participation status, and reject joins to campaigns that have already ended.'],
  ['FR15', 'The system shall allow delivered content to be linked to a campaign (only for creators who accepted) and shall compute views, interactions, CPM, CPE, engagement rate and budget used per creator.'],
  ['FR16', 'The system shall generate SQL-based reports such as engagement by content type, top content, platform comparison, creator growth and campaign results, and shall export them as CSV files.'],
  ['FR17', 'The system shall generate AI insights from analysed database records, store each insight with its creator and date, and show it to authorised users.'],
  ['FR18', 'The system shall provide an AI Strategist chat. Conversations are scoped to the user\'s own data, an audited profile, the manager\'s crew or the brand\'s campaigns, answers are grounded in SQL results, and every thread and message is stored.'],
  ['FR19', 'The system shall suggest posting times and formats to creators from their historical engagement (content planner).'],
  ['FR20', 'The system shall show the SQL behind each page and give the Administrator a database console to browse tables, views and triggers and to run read-only queries safely.'],
]
add(table(['FR No.', 'Functional Requirement'], FR, [1, 9]))

// 6 ─────────────────────────────────────────────
add(H1('6. User Roles and Permissions'))
add(P('The table below states what each user role is allowed to do and the main restriction on that role.'))
add(table(['Role', 'Permitted Actions', 'Restrictions'], [
  ['Creator', 'Maintain own profile, media kit and social accounts; add content, keyword tags and engagement records; sync own data; view own performance, growth, planner and AI insights; respond to campaign invites and link deliverables; audit public profiles, keep a watchlist and use the Strategist.', 'Cannot see other creators\' private records or other brands\' campaigns; cannot manage users or roles.'],
  ['Manager', 'Handle accounts, content and engagement of assigned creators; view the crew ranked by growth with alerts; discover and compare creators; view campaign results of the crew; audit profiles, watchlist, Strategist, reports.', 'Limited to creators assigned to the manager; cannot manage users, roles or brands.'],
  ['A&R / Talent Scout', 'Search and filter creators; compare creators and growth history; audit any public Instagram / YouTube profile; keep a watchlist; use the Strategist; generate reports.', 'Read-only on creator data; cannot edit creator, content or campaign records.'],
  ['Brand / Marketing Professional', 'Maintain brand campaigns (budget, objective, brief); find and audit creators; invite creators with fee and deliverables; track roster status, deliverables, CPM and CPE; reports, CSV export and Strategist.', 'Limited to the brand\'s own campaigns; cannot edit creators\' content or engagement records.'],
  ['Administrator', 'Manage users, roles and master records; assign creators to managers; browse the database console; access all reports.', 'Only role allowed to delete users and master records.'],
], [1.4, 4.2, 2.6]))
add(P('**External (system) actors.** The Data Collection Service (Apify actors for Instagram and YouTube) and the YouTube Data API supply public social media data. The AI Service (Google Gemini, with Anthropic Claude as an alternative) returns summaries and answers. These systems do not log in. They act only through the server.'))

// 7 ─────────────────────────────────────────────
add(H1('7. Major Modules'))
add(table(['Module', 'Description'], [
  ['1. User & Role Management', 'Registration, login (bcrypt + JWT in an httpOnly cookie), roles, and the access relationships between users, managers, creators and brands.'],
  ['2. Creator & Account Management', 'Creator profiles, categories, public media kit, and the social media accounts connected to each creator.'],
  ['3. Content & Engagement Tracking', 'Content records with keywords, engagement snapshots over time, and automatic follower history (trigger).'],
  ['4. Data Collection & Sync', 'Pulls supported account and post data from Apify and the YouTube Data API, validates it and upserts it without duplicates.'],
  ['5. Profile Audit (Analyze)', 'Audits any public Instagram or YouTube profile: score, tier benchmark, audience quality, sponsored share, best formats and timing, rate card.'],
  ['6. Watchlist & Talent Discovery', 'Saved audited profiles with notes, plus search, filter and side-by-side comparison of creators.'],
  ['7. Roster (Crew) Management', 'A manager\'s assigned creators ranked by 90-day growth, with alerts for drops.'],
  ['8. Campaign Management', 'Brands, campaigns, budgets, invitations with fees and deliverables, status lifecycle, linked deliverables, CPM / CPE.'],
  ['9. Analytics, Reports & Export', 'SQL views and reports (top content, content types, platforms, growth, campaigns), content planner and CSV export.'],
  ['10. AI Strategist & Insights', 'Stored chat threads and AI insights. Figures always come from SQL, and the AI only explains them.'],
  ['11. Database Console', 'Shows the SQL behind each page and lets the Administrator browse the schema and run read-only queries.'],
], [2.2, 5]))

// 8 ─────────────────────────────────────────────
add(H1('8. Use Cases'))
add(P('The major interactions between users and the system are listed below; the diagram follows.'))
const UC = [
  ['UC01', 'Register / Login', 'User (all roles)', 'A new user creates an account and is given a role. A registered user logs in and out and sees only what the role allows.'],
  ['UC02', 'Manage Users & Roles', 'Administrator', 'Adds, views, updates and deletes users, roles and master records (managers, A&Rs, keywords, brands).'],
  ['UC03', 'Assign Creators to Managers', 'Administrator', 'Links creators to the managers who handle them (M:N).'],
  ['UC04', 'Manage Profile & Media Kit', 'Creator', 'Updates category and bio. The public media kit page updates automatically.'],
  ['UC05', 'Manage Social Accounts', 'Creator, Manager', 'Adds, updates and removes the social accounts (platform, username, followers) of a creator.'],
  ['UC06', 'Manage Content & Keywords', 'Creator, Manager', 'Adds, updates and deletes content records and tags them with keywords.'],
  ['UC07', 'Record Engagement Metrics', 'Creator, Manager', 'Stores likes, comments, shares, views and saves for a content item with the date recorded.'],
  ['UC08', 'Sync Social Media Data', 'Creator; Data Collection Service', 'Pulls the creator\'s latest account and post data, validates it and stores it. Includes UC07.'],
  ['UC09', 'View Performance & Growth', 'Creator, Manager', 'Views content performance, top content and how followers and engagement changed over time.'],
  ['UC10', 'Audit Instagram / YouTube Profile', 'User (all roles); Data Collection Service; YouTube Data API', 'Enters a handle or link. The system fetches the public profile and recent posts, stores them and shows the score, benchmarks, flags and rate card.'],
  ['UC11', 'Manage Watchlist', 'User (all roles)', 'Saves an audited profile with a note, or removes it. Extends UC10.'],
  ['UC12', 'Search & Filter Creators', 'Manager, A&R, Brand', 'Finds creators by category, platform, followers, engagement and growth.'],
  ['UC13', 'Compare Creators', 'Manager, A&R, Brand', 'Compares selected creators and their platforms side by side. Includes UC12.'],
  ['UC14', 'Manage Brands & Campaigns', 'Brand / Marketing', 'Creates and edits campaigns with dates, budget, objective and brief.'],
  ['UC15', 'Invite Creators to Campaign', 'Brand / Marketing', 'Invites shortlisted creators with a fee and number of deliverables. Includes UC12.'],
  ['UC16', 'Respond to Campaign Invite', 'Creator', 'Accepts or declines an invite and links delivered posts to the campaign.'],
  ['UC17', 'View Campaign Performance', 'Brand, Manager', 'Reviews roster status, posts delivered, views, interactions, CPM, CPE and budget used.'],
  ['UC18', 'Generate Reports & Export CSV', 'User (all roles)', 'Produces SQL-based reports limited to the user\'s role and downloads them as CSV.'],
  ['UC19', 'Generate AI Insight', 'Creator; AI Service', 'Analysed data goes to the AI layer, which returns a recommendation stored with the creator and date. Extends UC09.'],
  ['UC20', 'Chat with AI Strategist', 'User (all roles); AI Service', 'Asks questions about own data, an audited profile, the crew or campaigns. Answers use SQL results and are stored.'],
  ['UC21', 'Plan Content', 'Creator', 'Views suggested posting days, times and formats from historical engagement.'],
  ['UC22', 'View Database Console', 'Administrator', 'Browses tables, views and triggers and runs read-only queries.'],
]
add(table(['Use Case ID', 'Use Case', 'Actor', 'Description'], UC, [1, 2, 2, 5], PORTRAIT_W, { size: 18 }))
add(H2('Use Case Diagram'))
add(image(IMG('use_case.png'), 6.6))
add(caption('Figure 1: Use Case Diagram of socAil'))
add(bullet('**Abstract actors.** Every role is a specialisation of **User**. **Record Handler** (Creator, Manager) shares UC05, UC06, UC07 and UC09. **Talent Seeker** (Manager, A&R / Talent Scout, Brand) shares UC12 and UC13. Boxes marked «system» are external systems.'))
add(bullet('**Relationships.** UC08 «include»s UC07. UC13 and UC15 «include» UC12. UC11 «extend»s UC10. UC19 «extend»s UC09.'))
add(bullet('**Outside the system boundary:** publishing to social media, private messaging, paid-advertising management and controlling a user\'s social media account.'))

// 9 ─────────────────────────────────────────────
add(H1('9. Data Requirements'))
add(P('The major data that the system needs to store is listed below. New or changed categories in this edition are marked (new) or (updated).'))
add(table(['Data Category', 'Data Items'], [
  ['Role', 'Role ID, Role name'],
  ['User', 'User ID, Name, Email, Password (stored as a hash), Role, Brand (for brand users), Created date'],
  ['Creator', 'Creator ID, User, Category, Bio'],
  ['Manager', 'Manager ID, User'],
  ['A&R Professional', 'A&R ID, User, Specialization'],
  ['Brand', 'Brand ID, Name, Industry'],
  ['Social Account (updated)', 'Account ID, Creator, Platform, Username, Followers, Last synced date'],
  ['Account Growth History', 'Account, Follower count, Date recorded'],
  ['Content', 'Content ID, Account, Content type, Caption, Posted date and time, Source post ID'],
  ['Engagement Metrics', 'Metric ID, Content, Likes, Comments, Shares, Views, Saves, Date recorded'],
  ['Keyword', 'Keyword ID, Keyword, Category'],
  ['Content–Keyword Mapping', 'Content, Keyword'],
  ['Manager–Creator Assignment', 'Manager, Creator, Assigned date'],
  ['Campaign (updated)', 'Campaign ID, Brand, Name, Start date, End date, Budget, Objective, Brief'],
  ['Campaign Participation (updated)', 'Campaign, Creator, Status, Joined date, Fee, Deliverables'],
  ['Campaign Content (new)', 'Campaign, Content, Linked date'],
  ['AI Insight', 'Insight ID, Creator, Insight type, Insight text, Date generated'],
  ['Tracked Profile (new)', 'Profile ID, Platform, Username, Full name, Biography, Category, External URL, Verified / Business / Private flags, Followers, Following, Posts count, Last scraped date'],
  ['Tracked Profile History (new)', 'Profile, Date recorded, Followers, Following, Posts count'],
  ['Tracked Post (new)', 'Post ID, Profile, Shortcode / video ID, Post type, Caption, Posted date, Likes, Comments, Views, Duration, Pinned flag, Sponsored flag'],
  ['Watchlist (new)', 'User, Tracked profile, Note, Added date'],
  ['Chat Thread (new)', 'Thread ID, User, Scope, Subject, Title, Created and updated dates'],
  ['Chat Message (new)', 'Message ID, Thread, Role (user / assistant), Content, Created date'],
  ['Application Setting (new)', 'Key, Value, Updated date'],
], [2.4, 5]))
add(P('The complete ER design is developed in Document 3 (Entity Relationship Document).'))

// 10 ─────────────────────────────────────────────
add(H1('10. Business Rules'))
const BR = [
  'Each user has exactly one role, and one role can be assigned to many users. A brand user belongs to at most one brand.',
  'A creator can have many social media accounts. Each account belongs to exactly one creator, and a username must be unique within a platform.',
  'An account can have many content records, and each content item belongs to exactly one account. The same source post cannot be imported twice for an account.',
  'A content item can have many engagement measurements taken at different dates. Each measurement belongs to one content item, and no count can be negative.',
  'Whenever an account\'s follower count changes, a history row is recorded automatically. History rows cannot exist without their account.',
  'A content item can have many keywords, and a keyword can be used by many content items. A manager can handle many creators, and a creator can have more than one manager.',
  'A brand can run many campaigns, and each campaign belongs to exactly one brand. The end date cannot be earlier than the start date, and the budget cannot be negative.',
  'A campaign can involve many creators, and a creator can join many campaigns. Each participation has a status (Invited, Accepted, Active, Completed, Declined), a fee and a number of deliverables. Nobody can be added to a campaign that has already ended.',
  'Only content posted by a creator who has accepted the campaign (Accepted, Active or Completed) can be linked to it as a deliverable.',
  'A tracked (audited) profile is unique per platform and username. Each refresh records a history snapshot, and its posts are unique per profile.',
  'A user can save many tracked profiles to a watchlist, and a profile can be on many watchlists. A chat thread belongs to one user, and each message belongs to one thread.',
  'Creators see only their own records, managers only those of assigned creators, and brands only their own campaigns. Only the Administrator can delete users and master records. AI output is advisory and does not promise any level of growth.',
]
BR.forEach(b => add(numbered(b, 'numbers2')))

// 11 ─────────────────────────────────────────────
add(H1('11. Input Requirements'))
add(table(['Input', 'Entered By', 'Purpose'], [
  ['User details (name, email, password, role)', 'User (all roles)', 'Registration'],
  ['Login credentials', 'User (all roles)', 'Authentication and role-based access'],
  ['Role assignment, master records', 'Administrator', 'Give correct access; maintain reference data'],
  ['Manager–creator assignment', 'Administrator', 'Decide which creators a manager handles'],
  ['Creator profile (category, bio)', 'Creator', 'Maintain creator information and media kit'],
  ['Social account details (platform, username)', 'Creator, Manager', 'Connect accounts to a creator'],
  ['Content details and keyword tags', 'Creator, Manager', 'Record content and its themes'],
  ['Engagement measurements and date', 'Creator, Manager', 'Store performance over time'],
  ['Collected social media data', 'Data Collection Service, YouTube Data API', 'Bring supported data into the database'],
  ['Instagram / YouTube handle or link to audit', 'User (all roles)', 'Audit a public profile'],
  ['Watchlist note', 'User (all roles)', 'Keep a shortlist of profiles'],
  ['Search, filter and comparison criteria', 'Manager, A&R, Brand', 'Discover and compare creators'],
  ['Campaign details (name, dates, budget, objective, brief)', 'Brand / Marketing Professional', 'Maintain campaigns'],
  ['Invitation (creator, fee, deliverables) and status', 'Brand; Creator (accept / decline)', 'Record campaign participation'],
  ['Deliverable link (content → campaign)', 'Creator, Brand', 'Measure campaign results'],
  ['Strategist question', 'User (all roles)', 'Get an AI answer grounded in the data'],
  ['Report parameters, export request', 'All users', 'Generate reports and CSV files'],
], [3, 2.2, 2.6]))

// 12 ─────────────────────────────────────────────
add(H1('12. Output Requirements'))
add(table(['Output / Report', 'Purpose'], [
  ['Role-specific dashboard', 'Shows each role its own key figures and alerts'],
  ['Profile audit report (score, grade, tier benchmark, flags, rate card)', 'Helps decide whether a creator is worth signing or hiring, and at what price'],
  ['Watchlist with latest metrics', 'Tracks shortlisted profiles over time'],
  ['Creator content summary, top content, engagement by content type', 'Shows what content works'],
  ['Platform comparison and growth history reports', 'Compares platforms and shows change over time'],
  ['Creator comparison and discovery shortlist', 'Supports decisions by managers, scouts and brands'],
  ['Crew ranking with alerts', 'Shows a manager who is growing and who needs attention'],
  ['Campaign performance (status, deliverables, CPM, CPE, budget used)', 'Shows what a campaign cost and achieved per creator'],
  ['Public media kit', 'A shareable, always-current creator profile for brands'],
  ['AI insights and Strategist answers', 'Explains analysed data in plain language'],
  ['CSV exports', 'Lets users take data into other tools'],
  ['SQL drawer and database console', 'Shows the queries behind each page; schema overview for the Administrator'],
], [3.6, 4]))

// 13 ─────────────────────────────────────────────
add(H1('13. System Constraints and Assumptions'))
;[
  'Users are assumed to have valid login credentials, and roles are assigned at sign-up or by the Administrator.',
  'The system requires a PostgreSQL server (hosted on Supabase). The application is used through a modern web browser on desktop or mobile.',
  'Internet connectivity is required for data collection (Apify, YouTube Data API) and the AI services. Stored data can still be queried without them.',
  'Only public social media data is collected. Its accuracy and freshness depend on the source, and private accounts or hidden like counts cannot be measured.',
  'Third-party services have usage limits and costs. A YouTube audit falls back to Apify when no YouTube API key is set.',
  'Historical comparison depends on measurements being recorded at regular intervals.',
  'Only authorised administrators can delete users and master records.',
  'The system does not publish to social media, send private messages, manage paid ads or control a user\'s social account.',
  'AI output is advisory and is not guaranteed to produce any level of reach or growth. Rate cards are estimates.',
  'Passwords are stored as bcrypt hashes, sessions use signed JWTs in httpOnly cookies, and all SQL is parameterised. The database follows BCNF with primary keys, foreign keys, and NOT NULL, UNIQUE and CHECK constraints, and row-level security is enabled.',
  'The system is built as an academic project, so very large data volumes are not considered.',
].forEach(t => add(bullet(t)))

// 14 ─────────────────────────────────────────────
add(H1('14. Proposed Technology Stack'))
add(table(['Component', 'Technology'], [
  ['Front-end', 'Next.js 14 (App Router), React 18, Tailwind CSS, Recharts, Lucide icons'],
  ['Back-end', 'Next.js route handlers on Node.js 20 (REST JSON API); zod for input validation; bcryptjs and JSON Web Tokens for authentication'],
  ['Database', 'PostgreSQL (hosted on Supabase), accessed with node-postgres (pg) through the connection pooler'],
  ['Programming Language', 'TypeScript / JavaScript and SQL (PL/pgSQL for triggers and functions)'],
  ['AI / Analytics', 'Google Gemini (default) and Anthropic Claude for the Strategist and insights; analysis itself is done in SQL'],
  ['Data Collection', 'Apify (Instagram profile scraper, YouTube scraper) and the YouTube Data API v3'],
  ['Hosting / Deployment', 'Vercel (application), Supabase (database)'],
  ['Development Tools', 'Visual Studio Code, Supabase SQL editor, pgAdmin, Git and GitHub, browser developer tools'],
], [2, 5]))

// 15 ─────────────────────────────────────────────
add(H1('15. Preliminary System Flow'))
add(image(IMG('flow.png'), 6.4))
add(caption('Figure 2: Preliminary System Flow'))
;[
  'The user logs in. The password is checked against its bcrypt hash, and a signed session token is stored in an httpOnly cookie.',
  'The role check opens the matching workspace, and the user selects a module (for example Analyze, Watchlist, Campaigns or Reports).',
  'The request goes to a Next.js route handler, which validates the input and the role and runs parameterised SQL on PostgreSQL. Triggers record history and enforce campaign rules.',
  'For an audit or sync, public data is collected from Apify or the YouTube Data API, validated and upserted before it is analysed.',
  'SQL views and queries compute scores, growth, rankings, CPM and CPE. When needed, these figures go to the AI layer, whose answer is stored and shown with the result.',
].forEach(t => add(bullet(t)))

// 16 ─────────────────────────────────────────────
add(H1('16. Traceability of Requirements'))
add(table(['Requirement', 'Module', 'Database Data'], [
  ['FR1', 'User & Role Management', 'User, Role'],
  ['FR2', 'User & Role Management', 'User, Role, Manager–Creator Assignment, Brand'],
  ['FR3', 'User & Role Management', 'User, Role, Manager, A&R Professional, Keyword, Brand, Manager–Creator Assignment'],
  ['FR4', 'Creator & Account Management', 'Creator, Social Account'],
  ['FR5', 'Content & Engagement Tracking', 'Content, Keyword, Content–Keyword Mapping'],
  ['FR6', 'Content & Engagement Tracking', 'Engagement Metrics, Account Growth History'],
  ['FR7', 'Data Collection & Sync', 'Social Account, Content, Engagement Metrics'],
  ['FR8', 'Profile Audit (Analyze)', 'Tracked Profile, Tracked Profile History, Tracked Post'],
  ['FR9', 'Watchlist & Talent Discovery', 'Watchlist, Tracked Profile'],
  ['FR10', 'Roster (Crew) Management', 'Manager–Creator Assignment, Account Growth History, Engagement Metrics'],
  ['FR11, FR12', 'Watchlist & Talent Discovery', 'Creator, Social Account, Engagement Metrics, Account Growth History'],
  ['FR13', 'Campaign Management', 'Brand, Campaign'],
  ['FR14', 'Campaign Management', 'Campaign Participation, Campaign, Creator'],
  ['FR15', 'Campaign Management', 'Campaign Content, Campaign Participation, Content, Engagement Metrics'],
  ['FR16, FR19', 'Analytics, Reports & Export', 'Multiple tables (views and aggregation)'],
  ['FR17', 'AI Strategist & Insights', 'AI Insight, Creator'],
  ['FR18', 'AI Strategist & Insights', 'Chat Thread, Chat Message (+ data of the chosen scope)'],
  ['FR20', 'Database Console', 'All tables, views and triggers (read-only)'],
], [1.3, 2.6, 4]))

// 17 ─────────────────────────────────────────────
add(H1('17. Summary'))
add(P('socAil replaces account-by-account, platform-by-platform viewing of social media performance with one relational database and a role-based workspace. It links users, creators, social accounts, content, engagement, managers, A&R professionals, brands, campaigns, audited Instagram and YouTube profiles and AI conversations. It keeps history automatically through triggers and gives each role controlled access to the data it needs. This edition defines twenty functional requirements, eleven modules and twenty-two use cases, together with the data to be stored and twelve business rules, ready for the ER design in Document 3.'))
add(P('SQL joins, aggregation, window functions and views produce the audits, comparisons, growth reports and campaign economics (CPM, CPE) that were difficult to produce by hand. The AI layer turns these results into readable advice without inventing numbers or promising growth.'))

// 18 ─────────────────────────────────────────────
add(H1('18. References'))
;[
  '[1] J. Mascarenhas, N. Harsh and S. Upadhayay, "Social Media Intelligence & Growth Analytics Platform: Project Synopsis and Requirement Analysis (first edition)," DBMS Mini Project, 2026.',
  '[2] R. Elmasri and S. B. Navathe, Fundamentals of Database Systems, 7th ed. Pearson, 2016.',
  '[3] A. Silberschatz, H. F. Korth and S. Sudarshan, Database System Concepts, 7th ed. McGraw-Hill, 2019.',
  '[4] Object Management Group, "Unified Modeling Language (UML), Version 2.5.1," Dec. 2017. [Online]. Available: https://www.omg.org/spec/UML/2.5.1',
  '[5] PostgreSQL Global Development Group, "PostgreSQL Documentation." [Online]. Available: https://www.postgresql.org/docs/',
  '[6] Supabase, "Supabase Documentation." [Online]. Available: https://supabase.com/docs',
  '[7] Vercel, "Next.js Documentation." [Online]. Available: https://nextjs.org/docs',
  '[8] Tailwind Labs, "Tailwind CSS Documentation." [Online]. Available: https://tailwindcss.com/docs',
  '[9] Apify, "Apify Documentation." [Online]. Available: https://docs.apify.com',
  '[10] Google, "YouTube Data API v3 Reference." [Online]. Available: https://developers.google.com/youtube/v3',
  '[11] Google, "Gemini API Documentation." [Online]. Available: https://ai.google.dev/gemini-api/docs',
  '[12] Anthropic, "Claude API Documentation." [Online]. Available: https://docs.anthropic.com',
].forEach(r => add(P(r, { align: L.AlignmentType.LEFT, para: { indent: { left: 420, hanging: 420 } } })))

const doc = makeDoc({ title: 'Requirement Analysis (Document 2)', sections: [{ children: body }] })
save(doc, path.join(__dirname, '..', 'socAil_Document2_Requirement_Analysis.docx'))
