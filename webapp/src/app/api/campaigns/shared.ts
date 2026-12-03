/** Shared SELECT for campaign cards — status is DERIVED in view_campaign_overview, never stored. */
export const CAMPAIGN_COLUMNS = `
  v.campaign_id, v.brand_id, v.brand_name, v.industry, v.campaign_name,
  TO_CHAR(v.start_date, 'YYYY-MM-DD') AS start_date,
  TO_CHAR(v.end_date, 'YYYY-MM-DD')   AS end_date,
  v.campaign_status,
  v.participating_creators::int, v.active_creators::int, v.completed_creators::int,
  v.total_reach::int,
  (v.end_date - v.start_date + 1)                                        AS total_days,
  GREATEST(0, LEAST(v.end_date, CURRENT_DATE) - v.start_date + 1)        AS elapsed_days,
  (v.start_date - CURRENT_DATE)                                          AS starts_in_days,
  (SELECT c.budget::float8 FROM campaigns c WHERE c.campaign_id = v.campaign_id)    AS budget,
  (SELECT c.objective FROM campaigns c WHERE c.campaign_id = v.campaign_id)         AS objective,
  (SELECT c.brief FROM campaigns c WHERE c.campaign_id = v.campaign_id)             AS brief,
  (SELECT COALESCE(SUM(cc.fee), 0)::float8 FROM campaign_creators cc
    WHERE cc.campaign_id = v.campaign_id AND cc.status <> 'Declined')               AS committed_spend`

export const ROSTER_PREVIEW = `
  (SELECT COALESCE(JSON_AGG(JSON_BUILD_OBJECT('creator_id', c.creator_id, 'name', u.name, 'status', cc.status)
                            ORDER BY cc.joined_at), '[]')
     FROM campaign_creators cc
     JOIN creators c ON c.creator_id = cc.creator_id
     JOIN users u    ON u.user_id = c.user_id
    WHERE cc.campaign_id = v.campaign_id) AS roster`

export const STATUS_ORDER = `CASE v.campaign_status WHEN 'Active' THEN 0 WHEN 'Upcoming' THEN 1 ELSE 2 END`

export interface PerfRow { creator_id: number; status: string; fee: number; deliverables: number; posts_delivered: number; views: number; interactions: number; earned_fee: number }

/** Campaign totals. CPM / CPE use the fee earned so far (pro-rated by posts delivered). */
export function campaignTotals(perf: PerfRow[]) {
  const live = perf.filter(p => p.status !== 'Declined')
  const views = perf.reduce((s, p) => s + p.views, 0)
  const interactions = perf.reduce((s, p) => s + p.interactions, 0)
  const paidFor = live.reduce((s, p) => s + (p.earned_fee || 0), 0)
  return {
    committed: live.reduce((s, p) => s + p.fee, 0),
    promised: live.reduce((s, p) => s + p.deliverables, 0),
    delivered: perf.reduce((s, p) => s + p.posts_delivered, 0),
    views,
    interactions,
    cpm: views ? Math.round((paidFor * 1000 / views) * 100) / 100 : null,
    cpe: interactions ? Math.round((paidFor / interactions) * 100) / 100 : null,
  }
}
