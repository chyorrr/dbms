import { cache } from 'react'
import { run, type QueryLog } from '@/lib/db'
import { creatorSlug } from '@/lib/format'

export interface MediaKit {
  slug: string
  profile: {
    creator_id: number
    name: string
    category: string | null
    bio: string | null
    total_followers: number
    total_views: number
    total_posts: number
    avg_views: number
    avg_likes: number
    avg_engagement_rate: number
    platform_avg_engagement: number
    growth_30d: number
    growth_90d: number
    refreshed_at: string | null
  }
  accounts: { account_id: number; platform: string; username: string; followers: number; audience_share: number; growth_30d: number | null }[]
  growth: { label: string; [platform: string]: number | string }[]
  platforms: string[]
  formats: { content_type: string; posts: number; avg_engagement_rate: number; avg_views: number }[]
  topPosts: { content_id: number; platform: string; username: string; content_type: string; caption: string | null; posted_at: string; views: number; likes: number; comments: number; engagement_rate: number; creator_rank: number }[]
  collabs: { campaign_id: number; brand_name: string; industry: string | null; campaign_name: string; campaign_status: string; status: string; start_date: string; end_date: string }[]
  _queries: QueryLog
}

/** Parses "1-naik-harsh" → 1. */
export function idFromSlug(slug: string): number | null {
  const m = String(slug || '').match(/^(\d{1,9})(?:-|$)/)
  return m ? Number(m[1]) : null
}

// Public data only — no email, no password hash, no private campaign invites.
export const loadMediaKit = cache(async (creatorId: number): Promise<MediaKit | null> => {
  const log: QueryLog = []

  const [profile] = await run(log, 'Creator summary (view_creator_discovery ⋈ view_creator_content_summary)', `
    SELECT d.creator_id,
           d.creator_name                       AS name,
           d.category,
           d.bio,
           d.total_network_followers::int       AS total_followers,
           s.total_views::bigint::float8        AS total_views,
           d.total_posts::int                   AS total_posts,
           d.avg_views::int                     AS avg_views,
           d.avg_likes::int                     AS avg_likes,
           d.avg_engagement_rate::float8        AS avg_engagement_rate,
           d.growth_30d_pct::float8             AS growth_30d,
           d.growth_90d_pct::float8             AS growth_90d,
           (SELECT ROUND(AVG(engagement_rate), 2) FROM view_top_content_by_engagement)::float8 AS platform_avg_engagement,
           (SELECT MAX(h.recorded_at)
              FROM account_growth_history h
              JOIN social_accounts sa ON sa.account_id = h.account_id
             WHERE sa.creator_id = d.creator_id) AS refreshed_at
      FROM view_creator_discovery d
      JOIN view_creator_content_summary s ON s.creator_id = d.creator_id
     WHERE d.creator_id = $1`, [creatorId])
  if (!profile) return null

  const [accounts, growthRows, formats, topPosts, collabs] = await Promise.all([
    run(log, 'Audience by platform — share via SUM() OVER (), 30-day growth via LATERAL', `
      SELECT sa.account_id, sa.platform, sa.username, sa.followers::int,
             ROUND(100.0 * sa.followers / NULLIF(SUM(sa.followers) OVER (), 0), 1)::float8 AS audience_share,
             ROUND(100.0 * (sa.followers - prev.follower_count) / NULLIF(prev.follower_count, 0), 1)::float8 AS growth_30d
        FROM social_accounts sa
        LEFT JOIN LATERAL (
              SELECT h.follower_count FROM account_growth_history h
               WHERE h.account_id = sa.account_id AND h.recorded_at <= NOW() - INTERVAL '30 days'
               ORDER BY h.recorded_at DESC LIMIT 1) prev ON true
       WHERE sa.creator_id = $1
       ORDER BY sa.followers DESC`, [creatorId]),
    run(log, '6-month follower history (weak entity, last snapshot per account per month)', `
      SELECT TO_CHAR(date_trunc('month', h.recorded_at), 'Mon') AS label,
             date_trunc('month', h.recorded_at)                 AS month,
             sa.platform,
             (ARRAY_AGG(h.follower_count ORDER BY h.recorded_at DESC))[1]::int AS followers
        FROM account_growth_history h
        JOIN social_accounts sa ON sa.account_id = h.account_id
       WHERE sa.creator_id = $1
         AND h.recorded_at >= date_trunc('month', NOW()) - INTERVAL '6 months'
       GROUP BY date_trunc('month', h.recorded_at), sa.account_id, sa.platform
       ORDER BY month, sa.platform`, [creatorId]),
    run(log, 'Performance by format (GROUP BY content_type)', `
      SELECT content_type,
             COUNT(*)::int                          AS posts,
             ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate,
             ROUND(AVG(views))::int                 AS avg_views
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       GROUP BY content_type
       ORDER BY avg_engagement_rate DESC`, [creatorId]),
    run(log, 'Top posts (DENSE_RANK per creator)', `
      SELECT content_id, platform, username, content_type, caption, posted_at,
             views::int, likes::int, comments::int,
             engagement_rate::float8, creator_rank::int
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       ORDER BY creator_rank, views DESC
       LIMIT 6`, [creatorId]),
    run(log, 'Brand collaborations (participates_in — confirmed deals only)', `
      SELECT v.campaign_id, v.brand_name, v.industry, v.campaign_name, v.campaign_status,
             cc.status, v.start_date, v.end_date
        FROM campaign_creators cc
        JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id
       WHERE cc.creator_id = $1
         AND cc.status IN ('Accepted', 'Active', 'Completed')
       ORDER BY v.start_date DESC`, [creatorId]),
  ])

  // Pivot: one chart row per month, one key per platform (sum of that platform's accounts).
  const byMonth = new Map<string, Record<string, any>>()
  const platforms = new Set<string>()
  for (const r of growthRows) {
    const key = new Date(r.month).toISOString()
    const row = byMonth.get(key) || { label: r.label }
    row[r.platform] = (row[r.platform] || 0) + r.followers
    byMonth.set(key, row)
    platforms.add(r.platform)
  }
  const growth = Array.from(byMonth.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([, v]) => v as MediaKit['growth'][number])

  return {
    slug: creatorSlug(profile.creator_id, profile.name),
    profile: { ...profile, refreshed_at: profile.refreshed_at ? new Date(profile.refreshed_at).toISOString() : null },
    accounts,
    growth,
    platforms: Array.from(platforms),
    formats,
    topPosts: topPosts.map(p => ({ ...p, posted_at: new Date(p.posted_at).toISOString() })),
    collabs: collabs.map(c => ({ ...c, start_date: new Date(c.start_date).toISOString(), end_date: new Date(c.end_date).toISOString() })),
    _queries: log,
  }
})
