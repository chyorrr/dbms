import { run, type QueryLog } from '@/lib/db'
import type { Session } from '@/lib/session'

export interface BrandCampaign {
  campaign_id: number
  campaign_name: string
  campaign_status: string
  roster: number[]
}

/** Role-specific context for creator pages: which creators a manager handles, which campaigns a brand can invite into. */
export async function viewerContext(log: QueryLog, session: Session) {
  const ctx: {
    role: string
    canSign: boolean
    canInvite: boolean
    crewIds: number[]
    myCampaigns: BrandCampaign[]
  } = {
    role: session.role,
    canSign: session.role === 'Manager' && !!session.managerId,
    canInvite: session.role === 'Brand / Marketing Professional' && !!session.brandId,
    crewIds: [],
    myCampaigns: [],
  }

  if (ctx.canSign) {
    const rows = await run(log, 'My crew (manager_creators)', `
      SELECT creator_id FROM manager_creators WHERE manager_id = $1`, [session.managerId])
    ctx.crewIds = rows.map(r => r.creator_id)
  }

  if (ctx.canInvite) {
    ctx.myCampaigns = await run(log, "My brand's open campaigns (for invites)", `
      SELECT v.campaign_id, v.campaign_name, v.campaign_status,
             COALESCE(ARRAY_AGG(cc.creator_id) FILTER (WHERE cc.creator_id IS NOT NULL), '{}') AS roster
        FROM view_campaign_overview v
        LEFT JOIN campaign_creators cc ON cc.campaign_id = v.campaign_id
       WHERE v.brand_id = $1 AND v.campaign_status <> 'Completed'
       GROUP BY v.campaign_id, v.campaign_name, v.campaign_status, v.start_date
       ORDER BY v.start_date`, [session.brandId])
  }

  return ctx
}

/** Total followers per creator per month: latest snapshot per account per month, then summed (no double counting). */
export const MONTHLY_SERIES_SQL = `
  WITH monthly AS (
    SELECT DISTINCT ON (h.account_id, date_trunc('month', h.recorded_at))
           h.account_id, date_trunc('month', h.recorded_at) AS month, h.follower_count
      FROM account_growth_history h
     ORDER BY h.account_id, date_trunc('month', h.recorded_at), h.recorded_at DESC
  )
  SELECT sa.creator_id,
         TO_CHAR(m.month, 'YYYY-MM') AS month,
         TO_CHAR(m.month, 'Mon') AS label,
         SUM(m.follower_count)::int AS followers
    FROM monthly m
    JOIN social_accounts sa ON sa.account_id = m.account_id
   WHERE sa.creator_id = ANY($1::int[])
   GROUP BY sa.creator_id, m.month
   ORDER BY sa.creator_id, m.month`

export const DISCOVERY_COLUMNS = `
  d.creator_id, d.creator_name AS name, d.email, d.category, d.bio,
  d.total_network_followers::int AS followers,
  d.platforms_active::int AS platforms_count,
  d.platforms_list AS platforms,
  d.total_posts::int AS posts,
  d.avg_likes::int AS avg_likes,
  d.avg_views::int AS avg_views,
  d.avg_engagement_rate::float8 AS engagement_rate,
  d.growth_30d_pct::float8 AS growth_30d,
  d.growth_90d_pct::float8 AS growth_90d,
  d.is_managed`
