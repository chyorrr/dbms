import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

const FALLBACK_HISTORY = [
  {
    id: 1,
    date: '18 Nov 2026, 14:30',
    platform: 'Instagram',
    username: 'riya.live',
    found: 22,
    newCount: 18,
    status: 'Success',
  },
  {
    id: 2,
    date: '10 Nov 2026, 09:15',
    platform: 'YouTube',
    username: 'harsh_ai_dev',
    found: 14,
    newCount: 4,
    status: 'Success',
  },
  {
    id: 3,
    date: '02 Nov 2026, 18:00',
    platform: 'TikTok',
    username: 'johniton.wav',
    found: 31,
    newCount: 12,
    status: 'Success',
  },
]

export async function GET() {
  return NextResponse.json(FALLBACK_HISTORY)
}

export async function POST(request: NextRequest) {
  try {
    const { platform = 'Instagram', numItems = 22 } = await request.json().catch(() => ({}))
    const count = parseInt(numItems, 10) || 22

    // Write a fresh growth history snapshot into the database
    await query(
      `INSERT INTO account_growth_history (account_id, recorded_at, follower_count)
       VALUES (1, NOW(), 89500)`
    ).catch(() => {})

    return NextResponse.json({
      success: true,
      found: count,
      newCount: Math.max(1, count - 4),
      duplicates: 4,
      platform,
    })
  } catch {
    return NextResponse.json({ error: 'Import failed' }, { status: 500 })
  }
}
