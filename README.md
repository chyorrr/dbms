# socAil — Creator Intelligence, Campaign Management & Growth Analytics

**DBMS Mini Project 2026** · Johniton Mascarenhas (24B-CO-028) · Naik Harsh (24B-CO-038) · Shreya Upadhayay (24B-CO-060)

A multi-role analytics platform where **creators** track growth across Instagram, YouTube and TikTok,
**managers** run their creator rosters, **A&R scouts** discover breakout talent, and **brands** run campaigns —
all backed by a normalized (BCNF) PostgreSQL database. Every screen has a **SQL** button that shows the
exact queries that produced it, with live execution times.

Live: https://postdbms.vercel.app

### What it does
| For | Feature |
|---|---|
| Creators | Dashboard, growth history, **follower forecasts & milestone ETAs** (`regr_slope` in Postgres), **best-time-to-post heatmap**, content library with **hashtag suggestions** ranked by real engagement, **content planner**, **AI insights + post ideas**, **public media kit** (`/c/1-naik-harsh`), **live Instagram sync of any public handle** (Apify) and YouTube sync, **link posts to campaigns as deliverables** |
| Managers | Crew roster with **roster alerts** (gone quiet 14 d+, engagement down >20%, growth stalled, pending invites, breakouts), discovery, compare |
| A&R scouts | Talent discovery ranked by growth, breakout detection, unsigned filter, **audit any Instagram account** before reaching out |
| Brands | Campaigns with **budget, objective and brief**; invites carry a **fee + promised posts**; delivered posts are linked to the campaign, so the page shows **real CPM / CPE** (fee pro-rated by posts delivered) per creator |
| Everyone | **Analyze** (audit any public Instagram account), **Watchlist** (shortlist + growth since added), **Strategist** (an AI chat that answers from SQL over your own data, saved as threads), **Ctrl + K** search, CSV export, the **SQL** drawer, *Under the Hood* |

### Analyze — the Instagram audit
Paste a handle or profile link. The server pulls the public profile and ~12 latest posts through Apify
(`apify~instagram-profile-scraper`), stores them in `tracked_profiles` / `tracked_posts`, and `src/lib/audit.ts` builds:

- **Median engagement rate** vs the follower-tier norm (Nano 4.0% → Celebrity 0.9%), with average ER, volatility and comments per 100 likes (a low ratio is a bought-likes signal).
- **socAil score (0–100, grade A–E)**: engagement vs tier 35, audience quality 20, consistency 10, cadence 20, recency 15. Plus a one-line verdict.
- **What works**: format, opening hook (question / list / story / bold claim …), caption length, day and time slot (IST), and the hashtags and keywords that lift engagement.
- **Sponsored vs organic ER**: the drop a brand should expect on a paid post.
- **Fair rate card in ₹** (Reel / Post / Story) from expected engagements × an industry cost-per-engagement band.
- Flags (risk / watch / good), concrete next actions, and the best and weakest posts.

Results are cached for 12 h. Every repeat audit writes a row to the weak entity `tracked_profile_history`
(through a trigger), so follower growth builds up over time. Instagram hides view counts on photos, so ER is
**(likes + comments) ÷ followers**.

### Analyze — YouTube channels
Switch the toggle to YouTube (or paste a `youtube.com/@…` link). The channel and its latest ~14 videos and Shorts come
from the YouTube Data API when `YOUTUBE_API_KEY` is set (about 1 s), otherwise from Apify's `streamers~youtube-scraper`
with the same `APIFY_API_TOKEN` (30–60 s). YouTube shows views on every video, so the audit is sharper:

- **Engagement per view**, (likes + comments) ÷ views, against a subscriber-tier norm (Nano 5% → Celebrity 1.6%).
- **Reach** = median long-form views ÷ subscribers. Under ~6% means most subscribers are inactive or bought.
  Shorts are judged separately, and the audit warns when a channel's reach comes mostly from Shorts.
- Video vs Short, **video length** buckets, title style, day and time slot, title topics, sponsor-read detection.
- **₹ rate card on expected views**: integration (60–90 s), dedicated video, Short.
  Each is a CPM band, adjusted for how engaged the viewers are.
- Score: engagement per view 20, reach 15, consistency 20, recency 10, audience quality 20, growth 15.

---

## Demo logins (password for all: `password123`)

| Role | Email | Lands on |
|---|---|---|
| Creator | `harsh.naik@creators.net` (also `johniton.m@`, `shreya.u@`, `kabir.desai@` …`@creators.net`) | Dashboard |
| Manager | `alex.rivera@creatornexus.com` · `jordan.vance@talenthub.io` | My Crew |
| A&R Scout | `maya.chen@sonymusic.com` | Talent Discovery |
| Brand | `sarah.jenkins@nike.com` · `marcus.aurel@spotify.com` · `elena.r@razer.com` · `nina.patel@figma.com` | Campaigns |
| Admin | `admin@socail.io` | Under the Hood |

The login page also has one-click demo buttons for every role.

---

## Expo demo script (≈ 5 minutes)

1. **Landing page** — every number in the hero is a live query. Point at the PostgreSQL latency badge.
2. **Log in as Harsh (Creator)** → dashboard. Click **SQL** in the header: the drawer lists every query
   with timings — views, `fn_creator_growth_pct()`, window functions.
3. **Sync Data** → "Sync now" on an account. The app only runs `UPDATE social_accounts SET followers …`;
   the trigger `trg_log_follower_snapshot` writes the growth-history row by itself. The growth chart updates.
4. **Content** → publish a post with `#hashtags` — one transaction inserts the post, its first metrics
   snapshot, any new keywords and the M:N tags. Delete it → `ON DELETE CASCADE` removes metrics + tags.
5. **Log in as Maya (A&R)** → Talent Discovery. Kabir Desai is unsigned and grew **~380% in 90 days** —
   found by `view_creator_discovery`.
6. **Log in as Elena (Razer brand)** → try inviting someone to the *completed* Razer campaign → the trigger
   `trg_guard_campaign_join` rejects it with a Postgres error, shown in the UI.
7. **Growth** (as Harsh) → the dashed forecast line and milestone ETAs are a linear regression computed
   inside PostgreSQL with `regr_slope()` / `regr_r2()`. Open **Media Kit** → the public page a creator sends to brands.
8. **AI Insights** (as Harsh) → *See what the AI sees* shows the JSON brief built by 10 SQL queries (only aggregates,
   no raw rows). *Ask Gemini* → three insights saved with one multi-row `INSERT … SELECT FROM unnest()`, plus three post
   ideas — *Schedule it* drops one straight into the Planner as a future-dated `content` row.
9. **Under the Hood** → live schema map with row counts, query lab (joins, `HAVING`, `DISTINCT ON`, `LAG`,
   `DENSE_RANK`, `INTERSECT`, CTEs), trigger playground (runs inside a rolled-back transaction), BCNF notes.

---

## Database design

**16 tables** = 13 ER entities + 3 many-to-many bridge tables. Every table is in **BCNF**.

| # | Table | Kind | Primary key | Notes |
|---|---|---|---|---|
| 1 | `roles` | Strong | `role_id` | Creator, Manager, A&R, Brand, Admin |
| 2 | `brands` | Strong | `brand_id` | Nike, Spotify, Sony Music, Razer, Figma |
| 3 | `users` | Strong | `user_id` | bcrypt `password_hash`, email `CHECK` + `UNIQUE`; `brand_id` = *works_for* |
| 4 | `creators` | 1:1 specialisation of user | `creator_id` | category, bio |
| 5 | `managers` | 1:1 specialisation of user | `manager_id` | |
| 6 | `a_r_professionals` | 1:1 specialisation of user | `anr_id` | specialization |
| 7 | `social_accounts` | Strong | `account_id` | `UNIQUE(platform, username)`, platform `CHECK` |
| 8 | `account_growth_history` | **Weak** | `(account_id, recorded_at)` | follower snapshots over time |
| 9 | `content` | Strong | `content_id` | type `CHECK` |
| 10 | `engagement_metrics` | Strong | `metric_id` | time-series snapshots per post |
| 11 | `keywords` | Strong | `keyword_id` | hashtags |
| 12 | `content_keywords` | M:N bridge (*tagged_with*) | `(content_id, keyword_id)` | |
| 13 | `manager_creators` | M:N bridge (*handles*) | `(manager_id, creator_id)` | Aria has two managers |
| 14 | `campaigns` | Strong | `campaign_id` | `CHECK (end_date >= start_date)` |
| 15 | `campaign_creators` | M:N bridge (*participates_in*) | `(campaign_id, creator_id)` | relationship attribute `status` |
| 16 | `ai_insights` | Strong | `insight_id` | data-driven recommendations |

### Beyond tables

| Object | What it shows |
|---|---|
| `fn_engagement_score()` | Stored function: `likes + 2·comments + 3·shares + 2·saves` |
| `fn_creator_growth_pct(creator, days)` | Stored function over the weak entity: % follower growth in a window |
| `trg_log_follower_snapshot` | AFTER trigger — any follower change auto-inserts a growth-history row |
| `trg_guard_campaign_join` | BEFORE trigger — blocks joining a campaign that already ended |
| `view_latest_metrics` | `DISTINCT ON` — newest snapshot per post (prevents double counting) |
| `view_top_content_by_engagement` | `DENSE_RANK()` globally and per creator |
| `view_creator_content_summary` | CTEs aggregate followers and posts separately (avoids join fan-out) |
| `view_platform_comparison` | Instagram vs YouTube vs TikTok |
| `view_campaign_overview` | Campaign status **derived** from dates (Active / Upcoming / Completed) |
| `view_creator_discovery` | Growth %, engagement rate, signed/unsigned — used by A&R and brands |
| `view_account_growth` | `LAG()` month-over-month deltas |
| Row Level Security | Enabled on every table so Supabase's public REST API can't read raw rows |

### Added in `migrations/001_intelligence.sql`

| Object | What it does |
|---|---|
| `tracked_profiles`, `tracked_posts`, `tracked_profile_history` (weak) | Audited Instagram accounts, their posts, follower snapshots (`trg_log_tracked_snapshot`) |
| `watchlist` | M:N user ↔ tracked profile, with a note |
| `campaign_content` + `trg_guard_campaign_deliverable` | Posts delivered for a campaign; only accepted / active / completed roster creators can link |
| `campaigns.budget / objective / brief`, `campaign_creators.fee / deliverables` | The deal terms |
| `view_campaign_performance` | Per creator: posts delivered, views, interactions, earned fee, **CPM, CPE** |
| `view_tracked_profile_summary` | `percentile_cont` median ER, posts per week, sponsored share |
| `chat_threads`, `chat_messages` | Strategist conversations |
| `app_meta` + `fn_refresh_demo_data()` | Keeps the demo data current: shifts seed timestamps forward by whole days (runs on login and on `/api/health`), so "posted 2 days ago" never goes stale |
| `view_latest_metrics` (redefined) | ER per view when views exist, otherwise per follower (`rate_basis` column) |

### Added in `migrations/002_youtube.sql`

| Object | What it does |
|---|---|
| `view_tracked_profile_summary` (recreated) | Platform-aware ER (per view on YouTube, per follower on Instagram), plus `median_views` and `view_rate` (long-form only, `percentile_cont … FILTER`) |

### Why BCNF
- Every non-key attribute depends on the whole key and nothing else (no partial or transitive dependencies).
- Derived values — campaign status, engagement score, growth % — are **computed** in views and functions, never
  stored, so they can't go stale (no update anomalies).
- Many-to-many relationships live in bridge tables with composite primary keys; the only relationship attribute
  (`status`) sits on its bridge table.

---

## Files

```
schema.sql            DDL: tables, constraints, indexes, functions, triggers, views, RLS
migrations/*.sql      Idempotent upgrades applied after schema.sql (safe to re-run on a live database)
seed.sql              Story-driven demo data (generated; dates relative to NOW())
supabase_setup.sql    schema + migrations + seed in one file — paste into the Supabase SQL editor
queries.sql           14 demonstration queries for the report / viva
scripts/gen_seed.js   Regenerates seed.sql + supabase_setup.sql
scripts/reset-db.js   Rebuilds the database on DATABASE_URL (wipes data)
scripts/migrate.js    Applies migrations/ to an existing database without touching data
webapp/               Next.js 14 app (App Router, route handlers talk to Postgres via node-postgres)
docs/                 Revised project reports (.docx + .pdf): Document 2 Requirement Analysis, Document 3 ER
docs/_build/          Generators for the reports and diagrams: python docs/_build/build.py
```

> **Renamed:** the project was called "Post." during prototyping. Migration `003_socail.sql` moves the
> admin login to `admin@socail.io`; run `npm run db:migrate` on an existing database.

## Running it

```bash
cd webapp
cp .env.example .env.local      # put your Supabase connection string in DATABASE_URL
npm install
npm run db:reset                # creates the schema and loads fresh demo data
npm run dev                     # http://localhost:3000
```

**Already have a database with data?** Run `npm run db:migrate` instead of `db:reset`. It applies `migrations/`
and keeps your rows. (Or paste `migrations/001_intelligence.sql` into the Supabase SQL editor.)

Demo dates refresh themselves: `fn_refresh_demo_data()` runs on every login and on the daily `/api/health` cron,
so no morning-of reset is needed.

**Instagram (Analyze, Watchlist, live sync):** add `APIFY_API_TOKEN` (apify.com → Settings → API & Integrations).
One audit uses one actor run, billed against your Apify credit. `APIFY_DAILY_LIMIT` (default 200) caps scrapes per
server per day, and each user can start at most one every 8 s. Without the token, Analyze still shows audits stored
earlier.

**AI (Insights + Strategist):** add a free `GEMINI_API_KEY` (aistudio.google.com → *Get API key*). It tries
`GEMINI_MODEL` (default `gemini-3.8-flash`), then each model in `GEMINI_FALLBACKS` whenever one is overloaded or
rate-limited. `ANTHROPIC_API_KEY` (Claude) works too; `AI_PROVIDER` picks one when both are set. `AI_DAILY_LIMIT`
caps calls per server per day.

**YouTube:** YouTube audits work with just `APIFY_API_TOKEN`, but a free `YOUTUBE_API_KEY` (Google Cloud → enable
*YouTube Data API v3* → Credentials → API key) makes them ~50× faster and costs no Apify credit. The audit route
allows up to 120 s (`maxDuration`) for the slower Apify path.

**Own Instagram token (optional):** `INSTAGRAM_ACCESS_TOKEN`
is only needed for private insights on your own account. Without any of these, *Sync Data* runs a
clearly-labelled simulation.

**Use the Supabase *Session pooler* connection string** (`aws-1-<region>.pooler.supabase.com`, IPv4). The direct
`db.<ref>.supabase.co` host is IPv6-only and fails on many networks.

**Supabase free tier pauses after 7 days of inactivity.** `vercel.json` registers a daily cron that pings
`/api/health` to keep it awake. If it does pause, open the Supabase dashboard and click *Restore project*.
