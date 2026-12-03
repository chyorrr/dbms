import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession, type Session } from '@/lib/session'
import { CAMPAIGN_COLUMNS, campaignTotals } from '../shared'

export const dynamic = 'force-dynamic'

const BRAND = 'Brand / Marketing Professional'

const INVITE_SQL = `
INSERT INTO campaign_creators (campaign_id, creator_id, status, fee, deliverables)
VALUES ($1, $2, 'Invited', $3, $4)
RETURNING campaign_id, creator_id, status, joined_at, fee, deliverables`

async function loadOwnership(log: QueryLog, id: number) {
  const [row] = await run(log, 'Campaign owner & dates', `
    SELECT campaign_id, brand_id, name, end_date < CURRENT_DATE AS has_ended
      FROM campaigns WHERE campaign_id = $1`, [id])
  return row as { campaign_id: number; brand_id: number; name: string; has_ended: boolean } | undefined
}

const isOwner = (s: Session, brandId: number) => s.role === BRAND && s.brandId === brandId

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad campaign id' }, { status: 400 })
  const log: QueryLog = []

  try {
    const [campaign] = await run(log, 'Campaign (view_campaign_overview — derived status)', `
      SELECT ${CAMPAIGN_COLUMNS}
        FROM view_campaign_overview v
       WHERE v.campaign_id = $1`, [id])
    if (!campaign) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    if (session.role === BRAND && session.brandId !== campaign.brand_id) {
      return NextResponse.json({ error: 'This campaign belongs to another brand' }, { status: 403 })
    }

    const [roster, breakdown, content, performance, deliverables] = await Promise.all([
      run(log, 'Roster (campaign_creators ⋈ view_creator_discovery)', `
        SELECT cc.creator_id, d.creator_name AS name, d.category, cc.status, cc.joined_at,
               cc.fee::float8 AS fee, cc.deliverables,
               d.total_network_followers::int AS followers,
               d.growth_30d_pct::float8 AS growth_30d,
               d.avg_engagement_rate::float8 AS engagement_rate,
               d.platforms_list AS platforms
          FROM campaign_creators cc
          JOIN view_creator_discovery d ON d.creator_id = cc.creator_id
         WHERE cc.campaign_id = $1
         ORDER BY CASE cc.status WHEN 'Active' THEN 0 WHEN 'Accepted' THEN 1 WHEN 'Invited' THEN 2
                                 WHEN 'Completed' THEN 3 ELSE 4 END,
                  d.total_network_followers DESC`, [id]),
      run(log, 'Roster by status (GROUP BY)', `
        SELECT status, COUNT(*)::int AS count
          FROM campaign_creators
         WHERE campaign_id = $1
         GROUP BY status
         ORDER BY count DESC`, [id]),
      run(log, 'Posts by the roster during the campaign window', `
        SELECT t.content_id, t.creator_id, t.creator_name, t.platform, t.content_type, t.caption, t.posted_at,
               t.views::int, t.likes::int, t.engagement_score::int
          FROM view_top_content_by_engagement t
          JOIN campaign_creators cc ON cc.creator_id = t.creator_id
                                   AND cc.campaign_id = $1
                                   AND cc.status IN ('Active', 'Accepted', 'Completed')
          JOIN campaigns cmp ON cmp.campaign_id = cc.campaign_id
         WHERE t.posted_at::date BETWEEN cmp.start_date AND cmp.end_date
         ORDER BY t.engagement_score DESC
         LIMIT 6`, [id]),
      run(log, 'Performance per creator (view_campaign_performance — CPM, CPE)', `
        SELECT creator_id, creator_name, status, fee::float8 AS fee, earned_fee::float8 AS earned_fee, deliverables, posts_delivered,
               views::float8 AS views, interactions::float8 AS interactions,
               cpm::float8 AS cpm, cpe::float8 AS cpe, engagement_rate::float8 AS engagement_rate
          FROM view_campaign_performance
         WHERE campaign_id = $1
         ORDER BY posts_delivered DESC, fee DESC`, [id]),
      run(log, 'Delivered posts (campaign_content ⋈ latest metrics)', `
        SELECT t.content_id, t.creator_id, t.creator_name, t.platform, t.username, t.content_type, t.caption,
               t.posted_at, t.views::int, t.likes::int, t.comments::int, t.shares::int, t.saves::int,
               t.engagement_rate::float8 AS engagement_rate, cct.linked_at
          FROM campaign_content cct
          JOIN view_top_content_by_engagement t ON t.content_id = cct.content_id
         WHERE cct.campaign_id = $1
         ORDER BY t.posted_at DESC`, [id]),
    ])

    if (session.role === 'Creator' && !roster.some(r => r.creator_id === session.creatorId)) {
      return NextResponse.json({ error: 'You are not part of this campaign' }, { status: 403 })
    }

    const owner = isOwner(session, campaign.brand_id)
    let candidates: any[] = []
    if (owner) {
      candidates = await run(log, 'Creators not yet on the roster (NOT EXISTS)', `
        SELECT d.creator_id, d.creator_name AS name, d.category,
               d.total_network_followers::int AS followers,
               d.growth_90d_pct::float8 AS growth_90d,
               d.is_managed
          FROM view_creator_discovery d
         WHERE NOT EXISTS (SELECT 1 FROM campaign_creators cc
                            WHERE cc.campaign_id = $1 AND cc.creator_id = d.creator_id)
         ORDER BY d.growth_90d_pct DESC`, [id])
    }

    const me = roster.find(r => r.creator_id === session.creatorId)
    // Fees are private: a creator sees only their own deal; brand owner, managers and admins see all.
    const seesFees = owner || session.role === 'Administrator' || session.role === 'Manager'
    const hideFee = (r: any) => (seesFees || r.creator_id === session.creatorId ? r : { ...r, fee: null, earned_fee: null, cpm: null, cpe: null })
    return NextResponse.json({
      campaign: seesFees ? campaign : { ...campaign, budget: null, committed_spend: null },
      roster: roster.map(hideFee),
      breakdown,
      content,
      candidates,
      campaignViews: content.reduce((s: number, c: any) => s + c.views, 0),
      performance: performance.map(hideFee),
      deliverables,
      totals: seesFees ? campaignTotals(performance) : null,
      myPosts: me && ['Accepted', 'Active', 'Completed'].includes(me.status)
        ? await run(log, 'My posts I could mark as deliverables (NOT EXISTS)', `
            SELECT t.content_id, t.platform, t.content_type, LEFT(t.caption, 120) AS caption, t.posted_at, t.views::int
              FROM view_top_content_by_engagement t
             WHERE t.creator_id = $2
               AND t.posted_at >= (SELECT start_date - 7 FROM campaigns WHERE campaign_id = $1)
               AND NOT EXISTS (SELECT 1 FROM campaign_content x WHERE x.campaign_id = $1 AND x.content_id = t.content_id)
             ORDER BY t.posted_at DESC LIMIT 20`, [id, session.creatorId])
        : [],
      viewer: {
        role: session.role,
        canManage: owner,
        creatorId: session.creatorId,
        myStatus: me?.status || null,
      },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

// Invite a creator (brand owner). The BEFORE INSERT trigger rejects ended campaigns.
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  const { creatorId, fee, deliverables } = await request.json().catch(() => ({}))
  const offer = Math.max(0, Math.round(Number(fee) || 0))
  const posts = Math.min(50, Math.max(1, Math.round(Number(deliverables) || 1)))
  if (!Number.isInteger(id) || !Number.isInteger(Number(creatorId))) {
    return NextResponse.json({ error: 'campaign and creatorId are required' }, { status: 400 })
  }
  const log: QueryLog = []

  try {
    const owner = await loadOwnership(log, id)
    if (!owner) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    if (!isOwner(session, owner.brand_id)) return NextResponse.json({ error: 'Only the brand that runs this campaign can invite' }, { status: 403 })

    const [row] = await run(log, 'Invite creator (INSERT → trg_guard_campaign_join)', INVITE_SQL, [id, Number(creatorId), offer, posts])
    return NextResponse.json({ success: true, participation: row, campaign: owner.name, _queries: log })
  } catch (err: any) {
    if (err?.code === '23514') {
      log.push({ label: '✋ REJECTED by trigger trg_guard_campaign_join', sql: `${INVITE_SQL.trim()}\n-- ERROR (23514): ${err.message}`, ms: 0, rows: 0 })
      return NextResponse.json({ error: err.message, trigger: 'trg_guard_campaign_join', _queries: log }, { status: 409 })
    }
    if (err?.code === '23505') return NextResponse.json({ error: 'That creator is already on this campaign' }, { status: 409 })
    if (err?.code === '23503') return NextResponse.json({ error: 'That creator does not exist' }, { status: 404 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

// Change a participation status. Creators answer their own invite; the brand moves people to Active / Completed.
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  const { creatorId, status } = await request.json().catch(() => ({}))
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad campaign id' }, { status: 400 })
  const log: QueryLog = []

  try {
    if (session.role === 'Creator') {
      if (!['Accepted', 'Declined'].includes(status)) {
        return NextResponse.json({ error: 'You can accept or decline an invite' }, { status: 400 })
      }
      const rows = await run(log, 'Answer invite (UPDATE campaign_creators)', `
        UPDATE campaign_creators
           SET status = $3
         WHERE campaign_id = $1 AND creator_id = $2 AND status = 'Invited'
        RETURNING campaign_id, creator_id, status`, [id, session.creatorId, status])
      if (!rows.length) return NextResponse.json({ error: 'No open invite to answer' }, { status: 409 })
      return NextResponse.json({ success: true, participation: rows[0], _queries: log })
    }

    const owner = await loadOwnership(log, id)
    if (!owner) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    if (!isOwner(session, owner.brand_id)) return NextResponse.json({ error: 'Only the brand that runs this campaign can change statuses' }, { status: 403 })
    if (!['Active', 'Completed'].includes(status)) {
      return NextResponse.json({ error: 'Brands can mark creators Active or Completed' }, { status: 400 })
    }
    const rows = await run(log, 'Update participation status', `
      UPDATE campaign_creators
         SET status = $3
       WHERE campaign_id = $1 AND creator_id = $2
         AND status = CASE $3 WHEN 'Active' THEN 'Accepted' WHEN 'Completed' THEN 'Active' END
      RETURNING campaign_id, creator_id, status`, [id, Number(creatorId), status])
    if (!rows.length) {
      return NextResponse.json({ error: 'Only Accepted creators can go Active, and only Active creators can be marked Completed' }, { status: 409 })
    }
    return NextResponse.json({ success: true, participation: rows[0], _queries: log })
  } catch (err: any) {
    if (err?.code === '23514') return NextResponse.json({ error: err.message }, { status: 400 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(params.id)
  const creatorId = Number(request.nextUrl.searchParams.get('creatorId'))
  if (!Number.isInteger(id) || !Number.isInteger(creatorId)) return NextResponse.json({ error: 'Bad request' }, { status: 400 })
  const log: QueryLog = []

  try {
    const owner = await loadOwnership(log, id)
    if (!owner) return NextResponse.json({ error: 'Campaign not found' }, { status: 404 })
    if (!isOwner(session, owner.brand_id)) return NextResponse.json({ error: 'Only the brand that runs this campaign can remove creators' }, { status: 403 })
    const rows = await run(log, 'Remove from roster (DELETE)', `
      DELETE FROM campaign_creators
       WHERE campaign_id = $1 AND creator_id = $2
      RETURNING creator_id`, [id, creatorId])
    if (!rows.length) return NextResponse.json({ error: 'Not on the roster' }, { status: 404 })
    return NextResponse.json({ success: true, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
