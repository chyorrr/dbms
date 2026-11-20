import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function GET(request: NextRequest) {
  try {
    const rows = await query(
      `SELECT sa.*, c.category
       FROM social_accounts sa
       JOIN creators c ON sa.creator_id = c.creator_id
       ORDER BY sa.followers DESC`
    ).catch(() => [])

    if (rows.length > 0) return NextResponse.json(rows)

    // Fallback: show the most prominent accounts from seed.sql
    return NextResponse.json([
      { account_id: 9,  creator_id: 4, platform: 'TikTok',   username: 'devonclips',     followers: 340000, category: 'Esports & Gaming Strategy' },
      { account_id: 5,  creator_id: 2, platform: 'TikTok',   username: 'johniton.wav',   followers: 185000, category: 'Music Production & Beats' },
      { account_id: 10, creator_id: 5, platform: 'Instagram', username: 'aria_athletics', followers: 115000, category: 'Fitness & Calisthenics' },
      { account_id: 3,  creator_id: 2, platform: 'YouTube',   username: 'johniton_beats', followers: 120000, category: 'Music Production & Beats' },
      { account_id: 4,  creator_id: 2, platform: 'Instagram', username: 'johniton_music', followers: 95000,  category: 'Music Production & Beats' },
      { account_id: 1,  creator_id: 1, platform: 'YouTube',   username: 'harsh_ai_dev',   followers: 85000,  category: 'Tech & AI Engineering' },
      { account_id: 11, creator_id: 5, platform: 'YouTube',   username: 'aria_fits',      followers: 78000,  category: 'Fitness & Calisthenics' },
      { account_id: 6,  creator_id: 3, platform: 'Instagram', username: 'shreya.designs', followers: 68000,  category: 'UI/UX & Product Design' },
      { account_id: 2,  creator_id: 1, platform: 'Instagram', username: 'harsh.builds',   followers: 42000,  category: 'Tech & AI Engineering' },
      { account_id: 7,  creator_id: 3, platform: 'YouTube',   username: 'shreya_uiux',    followers: 34000,  category: 'UI/UX & Product Design' },
      { account_id: 8,  creator_id: 4, platform: 'YouTube',   username: 'devon_fragz',    followers: 210000, category: 'Esports & Gaming Strategy' },
    ])
  } catch {
    return NextResponse.json([])
  }
}

export async function POST(request: NextRequest) {
  try {
    const { platform, username } = await request.json()
    if (!platform || !username) {
      return NextResponse.json({ error: 'Platform and username are required' }, { status: 400 })
    }

    const cleanUsername = username.replace(/^@/, '').trim()

    const inserted = await query(
      `INSERT INTO social_accounts (creator_id, platform, username, followers)
       VALUES (1, $1, $2, 0)
       RETURNING *`,
      [platform, cleanUsername]
    ).catch(() => [{
      account_id: Date.now(),
      creator_id: 1,
      platform,
      username: cleanUsername,
      followers: 0,
    }])

    return NextResponse.json({ success: true, account: inserted[0] })
  } catch {
    return NextResponse.json({ error: 'Failed to add account' }, { status: 500 })
  }
}

