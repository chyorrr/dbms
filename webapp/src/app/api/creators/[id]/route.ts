import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { viewerContext, DISCOVERY_COLUMNS } from '../viewer'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad creator id' }, { status: 400 })

  const log: QueryLog = []
  try {
    const [creator] = await run(log, 'Creator profile (view_creator_discovery)', `
      SELECT ${DISCOVERY_COLUMNS},
             d.total_posts::int AS total_posts,
             s.total_views::int AS total_views,
             s.total_likes::int AS total_likes
        FROM view_creator_discovery d
        JOIN view_creator_content_summary s ON s.creator_id = d.creator_id
       WHERE d.creator_id = $1`, [id])
    if (!creator) return NextResponse.json({ error: 'Creator not found' }, { status: 404 })

    const [accounts, growth, topPosts, campaigns, managers, insights, viewer] = await Promise.all([
      run(log, 'Social accounts + latest month-over-month change', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers::int,
               g.delta::int AS last_delta, g.delta_pct::float8 AS last_delta_pct
          FROM social_accounts sa
          LEFT JOIN LATERAL (
                SELECT delta, delta_pct FROM view_account_growth v
                 WHERE v.account_id = sa.account_id
                 ORDER BY v.recorded_at DESC LIMIT 1) g ON true
         WHERE sa.creator_id = $1
         ORDER BY sa.followers DESC`, [id]),
      run(log, 'Monthly followers per platform (view_account_growth)', `
        SELECT DISTINCT ON (g.account_id, date_trunc('month', g.recorded_at))
               g.platform,
               TO_CHAR(date_trunc('month', g.recorded_at), 'YYYY-MM') AS month,
               TO_CHAR(g.recorded_at, 'Mon') AS label,
               g.follower_count::int
          FROM view_account_growth g
         WHERE g.creator_id = $1
         ORDER BY g.account_id, date_trunc('month', g.recorded_at), g.recorded_at DESC`, [id]),
      run(log, 'Top posts (DENSE_RANK per creator)', `
        SELECT content_id, platform, content_type, caption, posted_at,
               views::int, likes::int, engagement_score::int, engagement_rate::float8, creator_rank::int
          FROM view_top_content_by_engagement
         WHERE creator_id = $1
         ORDER BY creator_rank
         LIMIT 5`, [id]),
      run(log, 'Campaign history (participates_in)', `
        SELECT v.campaign_id, v.campaign_name, v.brand_name, v.campaign_status,
               TO_CHAR(v.start_date, 'YYYY-MM-DD') AS start_date,
               TO_CHAR(v.end_date, 'YYYY-MM-DD') AS end_date,
               cc.status AS participation, cc.joined_at
          FROM campaign_creators cc
          JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id
         WHERE cc.creator_id = $1
         ORDER BY v.start_date DESC`, [id]),
      run(log, 'Managers who handle this creator (M:N)', `
        SELECT m.manager_id, u.name, u.email, mc.assigned_at
          FROM manager_creators mc
          JOIN managers m ON m.manager_id = mc.manager_id
          JOIN users u    ON u.user_id = m.user_id
         WHERE mc.creator_id = $1
         ORDER BY mc.assigned_at`, [id]),
      run(log, 'Latest AI insights', `
        SELECT insight_id, insight_type, insight_text, generated_at
          FROM ai_insights
         WHERE creator_id = $1
         ORDER BY generated_at DESC
         LIMIT 3`, [id]),
      viewerContext(log, session),
    ])

    // Public work (accounts, growth, top posts) is visible to everyone signed in. The private side —
    // AI insights, manager contacts and deal history — only to the creator, their managers and admins.
    // A brand sees just its own deals with this creator.
    const crewOfMine = session.managerId
      ? (await run(log, 'Is this creator in my crew?', `
          SELECT 1 FROM manager_creators WHERE manager_id = $1 AND creator_id = $2`, [session.managerId, id])).length > 0
      : false
    const privileged = session.role === 'Administrator' || session.creatorId === id || crewOfMine
    let visibleCampaigns = campaigns
    if (!privileged) {
      if (session.brandId && session.role === 'Brand / Marketing Professional') {
        const own = new Set((await run(log, "My brand's campaigns", `SELECT campaign_id FROM campaigns WHERE brand_id = $1`, [session.brandId]))
          .map((r: { campaign_id: number }) => r.campaign_id))
        visibleCampaigns = campaigns.filter((c: { campaign_id: number }) => own.has(c.campaign_id))
      } else visibleCampaigns = []
    }
    const visibleManagers = privileged ? managers : managers.map(({ email, ...m }: { email: string }) => m)
    const visibleInsights = privileged ? insights : []

    // Pivot: one row per month, one column per platform
    const months = new Map<string, Record<string, any>>()
    for (const g of growth) {
      const row = months.get(g.month) || { month: g.month, label: g.label }
      row[g.platform] = (row[g.platform] || 0) + g.follower_count
      months.set(g.month, row)
    }
    const chart = Array.from(months.values()).sort((a, b) => a.month.localeCompare(b.month))
    const platforms = Array.from(new Set(growth.map(g => g.platform)))

    return NextResponse.json({
      creator: { ...creator, in_my_crew: viewer.crewIds.includes(id) },
      accounts, chart, platforms, topPosts, campaigns: visibleCampaigns, managers: visibleManagers, insights: visibleInsights,
      viewer: { ...viewer, privileged },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
