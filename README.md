# Social Media Intelligence & Growth Analytics Platform

**DBMS Mini Project - Relational Database Implementation**  
**Team Members**: Johniton Mascarenhas (24B-CO-027), Naik Harsh (24B-CO-038), Shreya Upadhayay (24B-CO-060)

---

## 1. Project Overview & Relational Architecture

This project implements a centralized relational DBMS (PostgreSQL) in **BCNF (Boyce-Codd Normal Form) / 3NF** for aggregating, tracking, and analyzing social media metrics across creators, accounts, content, campaigns, and AI-driven growth recommendations.

### Core Database Entities (16 Tables)

| # | Entity Name | Type | Primary Key | Description & Relationships |
|---|---|---|---|---|
| 1 | `roles` | Master / Strong | `role_id` | User roles: Creator, Manager, A&R / Scout, Brand, Admin |
| 2 | `brands` | Master / Strong | `brand_id` | Brands/organizations sponsoring campaigns |
| 3 | `users` | Strong | `user_id` | Core authentication entity (email UNIQUE, password_hash) |
| 4 | `creators` | Strong (Subtype) | `creator_id` | 1:1 with `users`, stores category and bio |
| 5 | `managers` | Strong (Subtype) | `manager_id` | 1:1 with `users`, manages multiple creators |
| 6 | `a_r_professionals`| Strong (Subtype) | `anr_id` | 1:1 with `users`, talent scouts with specialization |
| 7 | `social_accounts` | Strong | `account_id` | 1:N with `creators`, platform handle & current followers |
| 8 | `account_growth_history` | **Weak Entity** | `(account_id, recorded_at)` | Follower progression snapshots over time |
| 9 | `content` | Strong | `content_id` | 1:N with `social_accounts`, posts/reels/videos metadata |
| 10| `engagement_metrics` | Strong | `metric_id` | 1:N with `content`, time-series likes, comments, shares, views, saves |
| 11| `keywords` | Master / Strong | `keyword_id` | Reusable hashtags and theme tags |
| 12| `content_keywords` | M:N Bridge | `(content_id, keyword_id)` | Tags assigned to content items |
| 13| `manager_creators` | M:N Bridge | `(manager_id, creator_id)` | Manager-to-creator roster management |
| 14| `campaigns` | Strong | `campaign_id` | 1:N with `brands`, marketing campaign timelines |
| 15| `campaign_creators`| M:N Bridge + Attr| `(campaign_id, creator_id)` | Creator campaign participation with `status` attribute |
| 16| `ai_insights` | Strong | `insight_id` | 1:N with `creators`, LLM-generated summaries and advice |

---

## 2. File Structure

- `schema.sql`: Full DDL script creating all 16 tables, constraints (PK, FK with CASCADE/SET NULL, UNIQUE, CHECK), performance indexes, and analytical views.
- `seed.sql`: Rich, realistic seed data covering all 5 roles, test creators, multiple platforms, growth points, content, metrics, campaigns, and AI insights.
- `queries.sql`: Practical SQL queries demonstrating Joins, Aggregations, Window Functions (LAG, DENSE_RANK), Group By, and Role-Based Filtering.
- `docker-compose.yml`: One-command PostgreSQL 16 + pgAdmin 4 local environment.
- `.env.example`: Standard connection strings for backend APIs.

---

## 3. How to Set Up & Run the Database

### Option A: Using Docker (Fastest & Easiest)
Run the following in this folder:
```bash
docker compose up -d
```
- PostgreSQL runs at `localhost:5432` (User: `postgres`, Password: `password123`, DB: `social_media_analytics`).
- `schema.sql` and `seed.sql` will execute automatically on initial boot!
- pgAdmin web interface runs at `http://localhost:5050` (Email: `admin@analyticsplatform.io`, Password: `admin`).

### Option B: Using Local PostgreSQL (psql / pgAdmin)
1. Open pgAdmin or your terminal with PostgreSQL installed.
2. Create the database:
   ```sql
   CREATE DATABASE social_media_analytics;
   ```
3. Connect to the database and run the schema:
   ```bash
   psql -U postgres -d social_media_analytics -f schema.sql
   ```
4. Load the seed data:
   ```bash
   psql -U postgres -d social_media_analytics -f seed.sql
   ```
5. Test the queries:
   ```bash
   psql -U postgres -d social_media_analytics -f queries.sql
   ```

### Option C: Cloud PostgreSQL (Neon / Supabase / Aiven)
1. Create a free PostgreSQL project on [Neon](https://neon.tech) or [Supabase](https://supabase.com).
2. Copy the SQL commands from `schema.sql` into the SQL Editor and click **Run**.
3. Copy the SQL commands from `seed.sql` and click **Run**.

---

## 4. Analytical Views Included

1. `view_creator_content_summary`: Aggregates total posts, total views, likes, comments, shares, saves, and averages per creator.
2. `view_top_content_by_engagement`: Ranks posts by engagement score formula `likes + 2*comments + 3*shares + 2*saves`.
3. `view_platform_comparison`: Aggregates performance by platform (YouTube vs Instagram vs TikTok).
4. `view_campaign_overview`: Monitors active marketing campaigns, participating creators, and statuses.
5. `view_creator_discovery`: Searchable view for A&R scouts and brands to filter creators by niche and performance.

