import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

const FALLBACK_CONTENT = [
  {
    content_id: 1,
    caption: 'Building a Full-Stack AI Agent with PostgreSQL and Next.js from Scratch',
    content_type: 'Video',
    platform: 'YouTube',
    username: 'harsh_ai_dev',
    posted_at: '2026-10-15T14:00:00Z',
    views: 84200,
    likes: 6200,
    comments: 480,
    shares: 890,
    saves: 2100,
  },
  {
    content_id: 2,
    caption: 'How BCNF Normalization saves your database queries 10x speed',
    content_type: 'Short',
    platform: 'YouTube',
    username: 'harsh_ai_dev',
    posted_at: '2026-10-22T17:30:00Z',
    views: 115000,
    likes: 8900,
    comments: 195,
    shares: 1200,
    saves: 4300,
  },
  {
    content_id: 3,
    caption: '3 UI tips to make your dark-mode dashboards pop',
    content_type: 'Reel',
    platform: 'Instagram',
    username: 'harsh.builds',
    posted_at: '2026-10-25T18:00:00Z',
    views: 39000,
    likes: 3150,
    comments: 142,
    shares: 410,
    saves: 1850,
  },
  {
    content_id: 7,
    caption: 'Micro-interactions in Figma using smart animate',
    content_type: 'Reel',
    platform: 'Instagram',
    username: 'shreya.designs',
    posted_at: '2026-11-02T18:45:00Z',
    views: 89000,
    likes: 7800,
    comments: 390,
    shares: 1100,
    saves: 5600,
  },
  {
    content_id: 5,
    caption: 'Sample flip that went crazy on Spotify #BeatMaker #Synth',
    content_type: 'Short',
    platform: 'TikTok',
    username: 'johniton.wav',
    posted_at: '2026-10-28T20:15:00Z',
    views: 290000,
    likes: 24500,
    comments: 1830,
    shares: 6800,
    saves: 9400,
  },
]

// Map platform name → account_id in Supabase seed data
const PLATFORM_ACCOUNT_MAP: Record<string, number> = {
  youtube: 1,
  instagram: 2,
  tiktok: 3,
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const platform = searchParams.get('platform')
    const type = searchParams.get('type')

    const rows = await query(
      `SELECT 
         ct.content_id,
         ct.caption,
         ct.content_type,
         ct.posted_at,
         sa.platform,
         sa.username,
         COALESCE(em.views, 0) AS views,
         COALESCE(em.likes, 0) AS likes,
         COALESCE(em.comments, 0) AS comments,
         COALESCE(em.shares, 0) AS shares,
         COALESCE(em.saves, 0) AS saves
       FROM content ct
       JOIN social_accounts sa ON ct.account_id = sa.account_id
       LEFT JOIN LATERAL (
         SELECT views, likes, comments, shares, saves
         FROM engagement_metrics
         WHERE content_id = ct.content_id
         ORDER BY recorded_at DESC LIMIT 1
       ) em ON true
       ORDER BY ct.posted_at DESC`
    ).catch(() => [])

    let data = rows.length > 0 ? rows : FALLBACK_CONTENT

    if (platform && platform !== 'All') {
      data = data.filter((c: any) => c.platform?.toLowerCase() === platform.toLowerCase())
    }
    if (type && type !== 'All') {
      data = data.filter((c: any) => c.content_type?.toLowerCase() === type.toLowerCase())
    }

    return NextResponse.json(data, {
      headers: {
        // No-cache so every page visit fetches fresh data from Supabase
        'Cache-Control': 'no-store, no-cache, must-revalidate',
      },
    })
  } catch (err: any) {
    return NextResponse.json(FALLBACK_CONTENT)
  }
}

export async function POST(request: NextRequest) {
  try {
    const { caption, content_type = 'Reel', platform = 'Instagram' } = await request.json()
    if (!caption) {
      return NextResponse.json({ error: 'Caption is required' }, { status: 400 })
    }

    // Resolve account_id from platform (matches Supabase seed data)
    const account_id = PLATFORM_ACCOUNT_MAP[platform.toLowerCase()] ?? 1

    // username for display
    const USERNAME_MAP: Record<string, string> = {
      YouTube: 'harsh_ai_dev',
      Instagram: 'harsh.builds',
      TikTok: 'harsh_clips',
    }
    const username = USERNAME_MAP[platform] || 'harsh.builds'

    // INSERT with exactly $1 and $2 — no extra params
    const inserted = await query(
      `INSERT INTO content (account_id, content_type, caption)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [account_id, content_type, caption]
    ).catch((e) => {
      console.error('[Content POST] Insert failed:', e?.message)
      return []
    })

    // Build the post object to return to the UI
    const dbRow = inserted[0]
    const post = dbRow
      ? { ...dbRow, platform, username, views: 0, likes: 0, comments: 0, shares: 0, saves: 0 }
      : {
          content_id: Date.now(),
          caption,
          content_type,
          platform,
          username,
          posted_at: new Date().toISOString(),
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0,
        }

    return NextResponse.json({ success: true, post })
  } catch (err: any) {
    console.error('[Content POST] Unexpected error:', err?.message)
    return NextResponse.json({ error: 'Failed to create post' }, { status: 500 })
  }
}
