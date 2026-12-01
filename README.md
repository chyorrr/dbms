# Post. — Social Media Intelligence & Growth Analytics Platform

**DBMS Mini Project 2026** · Johniton Mascarenhas (24B-CO-027) · Naik Harsh (24B-CO-038) · Shreya Upadhayay (24B-CO-060)

A multi-role analytics platform where **creators** track growth across Instagram, YouTube and TikTok,
**managers** run their creator rosters, **A&R scouts** discover breakout talent, and **brands** run campaigns —
all backed by a normalized (BCNF) PostgreSQL database. Every screen has a **SQL** button that shows the
exact queries that produced it, with live execution times.

Live: https://postdbms.vercel.app

### What it does
| For | Feature |
|---|---|
| Creators | Dashboard, growth history, **follower forecasts & milestone ETAs** (`regr_slope` in Postgres), **best-time-to-post heatmap**, content library with **hashtag suggestions** ranked by real engagement, **content planner** (schedule / reschedule / publish), **AI-written insights + post ideas** (SQL brief → Gemini / Claude → `INSERT … unnest()`, one-click schedule), **public media kit** (`/c/1-naik-harsh`, prints to PDF), live **YouTube & Instagram sync** |
| Managers | Crew roster (sign / release creators), discovery, side-by-side compare |
| A&R scouts | Talent discovery ranked by growth, breakout detection, unsigned filter |
| Brands | Create campaigns, invite creators (trigger-guarded), roster status pipeline, combined reach |
| Everyone | **Ctrl + K** global search, activity feed, CSV export everywhere, the **SQL** drawer, and *Under the Hood* |

---

## Demo logins (password for all: `password123`)

| Role | Email | Lands on |
|---|---|---|
| Creator | `harsh.naik@creators.net` (also `johniton.m@`, `shreya.u@`, `kabir.desai@` …`@creators.net`) | Dashboard |
| Manager | `alex.rivera@creatornexus.com` · `jordan.vance@talenthub.io` | My Crew |
| A&R Scout | `maya.chen@sonymusic.com` | Talent Discovery |
| Brand | `sarah.jenkins@nike.com` · `marcus.aurel@spotify.com` · `elena.r@razer.com` · `nina.patel@figma.com` | Campaigns |
| Admin | `admin@post.io` | Under the Hood |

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
seed.sql              Story-driven demo data (generated; dates relative to NOW())
supabase_setup.sql    schema.sql + seed.sql in one file — paste into the Supabase SQL editor
queries.sql           14 demonstration queries for the report / viva
scripts/gen_seed.js   Regenerates seed.sql + supabase_setup.sql
scripts/reset-db.js   Rebuilds the database on DATABASE_URL
webapp/               Next.js 14 app (App Router, route handlers talk to Postgres via node-postgres)
```

## Running it

```bash
cd webapp
cp .env.example .env.local      # put your Supabase connection string in DATABASE_URL
npm install
npm run db:reset                # creates the schema and loads fresh demo data
npm run dev                     # http://localhost:3000
```

Run `npm run db:reset` again on the morning of the expo so every "x days ago" is fresh.

**AI insights (optional):** add a free `GEMINI_API_KEY` (aistudio.google.com → *Get API key*) to `.env.local` and
Vercel — it uses `gemini-3.8-flash` with a JSON schema (`responseJsonSchema`), so the answer is always valid structured
data. `ANTHROPIC_API_KEY` (Claude) works too; `AI_PROVIDER` picks one when both are set. Without a key the button is
disabled but the brief is still viewable. `AI_DAILY_LIMIT` caps calls per server per day.

**Live platform data (optional):** add `YOUTUBE_API_KEY` (Google Cloud → YouTube Data API v3) and/or
`INSTAGRAM_ACCESS_TOKEN` (Meta developer app → Instagram API with Instagram Login, your own Creator account)
to `.env.local` and Vercel. Without them, *Sync Data* runs a clearly-labelled simulation.

**Use the Supabase *Session pooler* connection string** (`aws-1-<region>.pooler.supabase.com`, IPv4). The direct
`db.<ref>.supabase.co` host is IPv6-only and fails on many networks.

**Supabase free tier pauses after 7 days of inactivity.** `vercel.json` registers a daily cron that pings
`/api/health` to keep it awake. If it does pause, open the Supabase dashboard and click *Restore project*.
