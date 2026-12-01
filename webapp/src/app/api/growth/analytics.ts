import { run, type QueryLog } from '@/lib/db'

// Linear regression over the weak entity, done inside PostgreSQL:
//   x = days since epoch, y = follower_count → regr_slope = followers gained per day.
// "3 months" = the last 4 monthly snapshots (+ any syncs); "recent" = the last month only.
const FIT_CTE = `
  WITH pts AS (
    SELECT h.account_id,
           EXTRACT(EPOCH FROM h.recorded_at) / 86400.0 AS x,
           h.follower_count::float8                    AS y,
           h.recorded_at
      FROM account_growth_history h
      JOIN social_accounts sa ON sa.account_id = h.account_id
     WHERE sa.creator_id = $1
       AND h.recorded_at >= date_trunc('month', NOW()) - INTERVAL '3 months'
  ), fit AS (
    SELECT account_id,
           COUNT(*)::int     AS points,
           regr_slope(y, x)  AS slope,
           regr_r2(y, x)     AS r2,
           regr_slope(y, x) FILTER (WHERE recorded_at >= date_trunc('month', NOW()) - INTERVAL '1 month') AS slope_recent
      FROM pts
     GROUP BY account_id
  )`

export interface ForecastRow {
  account_id: number
  platform: string
  username: string
  followers: number
  points: number
  per_day: number | null
  per_day_recent: number | null
  r2: number
  proj_30: number | null
  proj_60: number | null
  proj_90: number | null
  milestone: number | null
  eta_days: number | null
  eta_date: string | null
  accelerating: boolean
}

export function forecastAccounts(log: QueryLog, creatorId: number): Promise<ForecastRow[]> {
  return run<ForecastRow>(log, 'Forecast per account — regr_slope / regr_r2 + next milestone (unnest + LATERAL)', `
    ${FIT_CTE}
    SELECT sa.account_id, sa.platform, sa.username, sa.followers::int,
           COALESCE(f.points, 0)                                AS points,
           ROUND(f.slope::numeric, 1)::float8                   AS per_day,
           ROUND(f.slope_recent::numeric, 1)::float8            AS per_day_recent,
           ROUND(COALESCE(f.r2, 0)::numeric, 3)::float8         AS r2,
           GREATEST(0, ROUND(sa.followers + 30 * f.slope))::int AS proj_30,
           GREATEST(0, ROUND(sa.followers + 60 * f.slope))::int AS proj_60,
           GREATEST(0, ROUND(sa.followers + 90 * f.slope))::int AS proj_90,
           ms.milestone::int,
           CASE WHEN f.slope > 0 THEN CEIL((ms.milestone - sa.followers) / f.slope)::int END                AS eta_days,
           CASE WHEN f.slope > 0 THEN (CURRENT_DATE + CEIL((ms.milestone - sa.followers) / f.slope)::int)::text END AS eta_date,
           COALESCE(f.slope_recent > f.slope * 1.15, false)     AS accelerating
      FROM social_accounts sa
      LEFT JOIN fit f ON f.account_id = sa.account_id
     CROSS JOIN LATERAL (
           SELECT MIN(m) AS milestone
             FROM unnest(ARRAY[1000, 5000, 10000, 25000, 50000, 100000, 250000, 500000,
                               1000000, 2500000, 5000000, 10000000]) AS m
            WHERE m > sa.followers) ms
     WHERE sa.creator_id = $1
     ORDER BY sa.followers DESC`, [creatorId])
}

export interface ProjectionPoint { account_id: number; platform: string; label: string; month: string; projected: number }

export function forecastSeries(log: QueryLog, creatorId: number) {
  return run<ProjectionPoint>(log, 'Projected followers for the next 3 month-starts (generate_series × regression)', `
    ${FIT_CTE}
    SELECT sa.account_id, sa.platform,
           TO_CHAR(fm, 'Mon') AS label,
           fm                 AS month,
           GREATEST(0, ROUND(sa.followers + COALESCE(f.slope, 0) * EXTRACT(EPOCH FROM fm - NOW()) / 86400.0))::int AS projected
      FROM social_accounts sa
      LEFT JOIN fit f ON f.account_id = sa.account_id
     CROSS JOIN generate_series(date_trunc('month', NOW()) + INTERVAL '1 month',
                                date_trunc('month', NOW()) + INTERVAL '3 months',
                                INTERVAL '1 month') AS fm
     WHERE sa.creator_id = $1
     ORDER BY fm, sa.platform`, [creatorId])
}

export interface HeatCell { dow: number; block: number; posts: number; avg_rate: number; avg_views: number }

/** Day-of-week × 4-hour block (IST) engagement. creatorId = null → whole platform. */
export function heatmap(log: QueryLog, creatorId: number | null) {
  return run<HeatCell>(log, creatorId ? 'Best time to post — my posts (EXTRACT DOW / HOUR, IST)' : 'Best time to post — every creator on the platform', `
    SELECT EXTRACT(DOW  FROM posted_at AT TIME ZONE 'Asia/Kolkata')::int      AS dow,
           EXTRACT(HOUR FROM posted_at AT TIME ZONE 'Asia/Kolkata')::int / 4  AS block,
           COUNT(*)::int                                                     AS posts,
           ROUND(AVG(engagement_rate), 2)::float8                            AS avg_rate,
           ROUND(AVG(views))::int                                            AS avg_views
      FROM view_top_content_by_engagement
     WHERE ($1::int IS NULL OR creator_id = $1)
     GROUP BY 1, 2
     ORDER BY 1, 2`, [creatorId])
}

export const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const DAYS_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
export const blockLabel = (b: number) => `${String(b * 4).padStart(2, '0')}:00–${String((b * 4 + 4) % 24).padStart(2, '0')}:00`

/** Best slot: highest avg engagement among cells with at least minPosts posts. */
export function bestCell(cells: HeatCell[], minPosts = 1) {
  return cells.filter(c => c.posts >= minPosts).sort((a, b) => b.avg_rate - a.avg_rate || b.posts - a.posts)[0] || null
}
