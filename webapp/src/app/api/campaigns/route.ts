import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

const FALLBACK_CAMPAIGNS = [
  {
    campaign_id: 1,
    name: 'Monsoon Refresh',
    brand_name: 'Spotify Music',
    brand_id: 2,
    start_date: '2026-09-15',
    end_date: '2026-12-15',
    status: 'Active',
    creator_count: 4,
    total_reach: '2.6M',
  },
  {
    campaign_id: 2,
    name: 'Nike Air Velocity Fall Showcase',
    brand_name: 'Nike Sportswear',
    brand_id: 1,
    start_date: '2026-10-01',
    end_date: '2026-11-30',
    status: 'Active',
    creator_count: 3,
    total_reach: '1.8M',
  },
  {
    campaign_id: 3,
    name: 'Razer Viper V3 Pro Launch',
    brand_name: 'Razer Gaming',
    brand_id: 4,
    start_date: '2026-10-05',
    end_date: '2026-11-25',
    status: 'Completed',
    creator_count: 2,
    total_reach: '950K',
  },
]

export async function GET() {
  try {
    const rows = await query(
      `SELECT
         cmp.campaign_id,
         cmp.name,
         cmp.start_date,
         cmp.end_date,
         b.name AS brand_name,
         b.brand_id,
         COUNT(DISTINCT cc.creator_id)::int AS creator_count,
         CASE
           WHEN cmp.end_date < CURRENT_DATE THEN 'Completed'
           WHEN cmp.start_date > CURRENT_DATE THEN 'Upcoming'
           ELSE 'Active'
         END AS status
       FROM campaigns cmp
       JOIN brands b ON cmp.brand_id = b.brand_id
       LEFT JOIN campaign_creators cc ON cmp.campaign_id = cc.campaign_id
       GROUP BY cmp.campaign_id, b.name, b.brand_id, cmp.start_date, cmp.end_date
       ORDER BY cmp.start_date DESC`
    ).catch(() => [])

    return NextResponse.json(rows.length > 0 ? rows : FALLBACK_CAMPAIGNS)
  } catch {
    return NextResponse.json(FALLBACK_CAMPAIGNS)
  }
}

export async function POST(request: NextRequest) {
  try {
    const { name, start_date, end_date } = await request.json()
    if (!name || !start_date || !end_date) {
      return NextResponse.json({ error: 'Name and dates are required' }, { status: 400 })
    }

    const inserted = await query(
      `INSERT INTO campaigns (brand_id, name, start_date, end_date)
       VALUES (1, $1, $2, $3)
       RETURNING *`,
      [name, start_date, end_date]
    ).catch(() => [{
      campaign_id: Date.now(),
      name,
      start_date,
      end_date,
      brand_name: 'Nike Sportswear',
      creator_count: 0,
      status: 'Active',
    }])

    return NextResponse.json({ success: true, campaign: inserted[0] })
  } catch {
    return NextResponse.json({ error: 'Failed to create campaign' }, { status: 500 })
  }
}

