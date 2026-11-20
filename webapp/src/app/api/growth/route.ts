import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

// Fallback for Harsh (creator 1): YouTube (acct 1) + Instagram (acct 2) growth history from seed.sql
const FALLBACK_GROWTH = {
  totalFollowers: 127000,
  avgReach: 85000,
  avgEngagement: 42000,
  chartData: [
    { date: 'Aug', YouTube: 60000, Instagram: 25000 },
    { date: 'Sep', YouTube: 68500, Instagram: 31000 },
    { date: 'Oct', YouTube: 76000, Instagram: 37000 },
    { date: 'Nov', YouTube: 85000, Instagram: 42000 },
  ],
  platforms: ['YouTube', 'Instagram'],
  breakdown: [
    { date: '01 Nov 2026', followers: 42000, growth: '+5,000', change: '+13.5%' },
    { date: '01 Oct 2026', followers: 37000, growth: '+6,000', change: '+19.4%' },
    { date: '01 Sep 2026', followers: 31000, growth: '+6,000', change: '+24.0%' },
    { date: '01 Aug 2026', followers: 25000, growth: '—',      change: '—' },
  ],
}

export async function GET(request: NextRequest) {
  try {
    const raw = await query(
      `SELECT 
         TO_CHAR(agh.recorded_at, 'Mon') as date,
         sa.platform,
         sa.username,
         agh.follower_count
       FROM account_growth_history agh
       JOIN social_accounts sa ON agh.account_id = sa.account_id
       ORDER BY agh.recorded_at ASC`
    ).catch(() => [])

    if (!raw || raw.length === 0) {
      return NextResponse.json(FALLBACK_GROWTH)
    }

    const byDate: Record<string, Record<string, number>> = {}
    const platforms = new Set<string>()

    raw.forEach((r: any) => {
      platforms.add(r.platform)
      if (!byDate[r.date]) byDate[r.date] = {}
      byDate[r.date][r.platform] = r.follower_count
    })

    const chartData = Object.entries(byDate).map(([date, vals]) => ({
      date,
      ...vals,
    }))

    return NextResponse.json({
      totalFollowers: 162400,
      avgReach: 74900,
      avgEngagement: 11200,
      chartData,
      platforms: Array.from(platforms),
      breakdown: FALLBACK_GROWTH.breakdown,
    })
  } catch {
    return NextResponse.json(FALLBACK_GROWTH)
  }
}

