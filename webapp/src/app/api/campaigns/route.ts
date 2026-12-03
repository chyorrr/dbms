import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { CAMPAIGN_COLUMNS, ROSTER_PREVIEW, STATUS_ORDER } from './shared'

export const dynamic = 'force-dynamic'

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []

  try {
    let campaigns: any[]
    let crewIds: number[] = []
    let scope: string

    if (session.role === 'Brand / Marketing Professional') {
      scope = `${session.brandName} campaigns`
      campaigns = await run(log, "My brand's campaigns (view_campaign_overview)", `
        SELECT ${CAMPAIGN_COLUMNS}, ${ROSTER_PREVIEW}
          FROM view_campaign_overview v
         WHERE v.brand_id = $1
         ORDER BY ${STATUS_ORDER}, v.start_date DESC`, [session.brandId])
    } else if (session.role === 'Creator') {
      scope = 'Campaigns you are part of'
      campaigns = await run(log, 'My campaign invitations & deals (participates_in)', `
        SELECT ${CAMPAIGN_COLUMNS}, ${ROSTER_PREVIEW},
               me.status AS my_status, me.joined_at AS my_joined_at
          FROM view_campaign_overview v
          JOIN campaign_creators me ON me.campaign_id = v.campaign_id AND me.creator_id = $1
         ORDER BY CASE me.status WHEN 'Invited' THEN 0 ELSE 1 END, ${STATUS_ORDER}, v.start_date DESC`, [session.creatorId])
    } else if (session.role === 'Manager') {
      scope = 'Campaigns your crew is in'
      campaigns = await run(log, 'Campaigns involving my crew (EXISTS subquery)', `
        SELECT ${CAMPAIGN_COLUMNS}, ${ROSTER_PREVIEW}
          FROM view_campaign_overview v
         WHERE EXISTS (SELECT 1
                         FROM campaign_creators cc
                         JOIN manager_creators mc ON mc.creator_id = cc.creator_id
                        WHERE cc.campaign_id = v.campaign_id AND mc.manager_id = $1)
         ORDER BY ${STATUS_ORDER}, v.start_date DESC`, [session.managerId])
      crewIds = (await run(log, 'My crew ids', `SELECT creator_id FROM manager_creators WHERE manager_id = $1`, [session.managerId]))
        .map(r => r.creator_id)
    } else {
      scope = 'Every campaign on the platform'
      campaigns = await run(log, 'All campaigns (view_campaign_overview)', `
        SELECT ${CAMPAIGN_COLUMNS}, ${ROSTER_PREVIEW}
          FROM view_campaign_overview v
         ORDER BY ${STATUS_ORDER}, v.start_date DESC`)
    }

    // Budgets are the brand's business: creators and scouts don't see them.
    const seesMoney = ['Brand / Marketing Professional', 'Manager', 'Administrator'].includes(session.role)
    return NextResponse.json({
      campaigns: seesMoney ? campaigns : campaigns.map(c => ({ ...c, budget: null, committed_spend: null })),
      crewIds,
      scope,
      viewer: { role: session.role, canCreate: session.role === 'Brand / Marketing Professional' && !!session.brandId, brandName: session.brandName },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (session.role !== 'Brand / Marketing Professional' || !session.brandId) {
    return NextResponse.json({ error: 'Only brand accounts can create campaigns' }, { status: 403 })
  }

  const { name, start_date, end_date, budget, objective, brief } = await request.json().catch(() => ({}))
  const money = Math.max(0, Math.round(Number(budget) || 0))
  const goal = ['Awareness', 'Engagement', 'Conversions', 'Launch'].includes(objective) ? objective : 'Awareness'
  const title = String(name || '').trim()
  if (title.length < 3) return NextResponse.json({ error: 'Give the campaign a name (3+ characters)' }, { status: 400 })
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start_date || '') || !/^\d{4}-\d{2}-\d{2}$/.test(end_date || '')) {
    return NextResponse.json({ error: 'Pick a start and end date' }, { status: 400 })
  }

  const log: QueryLog = []
  try {
    const [campaign] = await run(log, 'Create campaign (INSERT … RETURNING)', `
      INSERT INTO campaigns (brand_id, name, start_date, end_date, budget, objective, brief)
      VALUES ($1, $2, $3, $4, $5, $6, NULLIF($7, ''))
      RETURNING campaign_id, name`, [session.brandId, title.slice(0, 150), start_date, end_date, money, goal, String(brief || '').slice(0, 2000)])
    return NextResponse.json({ success: true, campaign, _queries: log })
  } catch (err: any) {
    if (err?.code === '23514') {
      return NextResponse.json({ error: 'End date must be on or after the start date (CHECK chk_campaign_dates)' }, { status: 400 })
    }
    if (err?.code === '22008' || err?.code === '22007') return NextResponse.json({ error: 'Invalid date' }, { status: 400 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
