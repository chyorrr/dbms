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

export async function GET(request: NextRequest) {
  try {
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

    const data = rows.length > 0 ? rows : FALLBACK_CONTENT

    return NextResponse.json(data, {
      headers: { 'Cache-Control': 'no-store, no-cache, must-revalidate' },
    })
  } catch {
    return NextResponse.json(FALLBACK_CONTENT, {
      headers: { 'Cache-Control': 'no-store' },
    })
  }
}

export async function POST(request: NextRequest) {
  try {
    const { caption, content_type = 'Reel', platform = 'Instagram' } = await request.json()

    if (!caption) {
      return NextResponse.json({ error: 'Caption is required' }, { status: 400 })
    }

    // Step 1: Find a valid account_id in Supabase that matches the chosen platform
    // Fall back to any existing account_id if no platform match
    let account_id = 1
    try {
      const accounts = await query<any>(
        `SELECT account_id FROM social_accounts WHERE LOWER(platform) = LOWER($1) LIMIT 1`,
        [platform]
      )
      if (accounts.length > 0) {
        account_id = accounts[0].account_id
      } else {
        // No account for this platform — grab any valid one
        const any = await query<any>(`SELECT account_id FROM social_accounts LIMIT 1`)
        if (any.length > 0) account_id = any[0].account_id
      }
    } catch (e) {
      console.warn('[Content POST] Could not resolve account_id:', e)
    }

    // Step 2: INSERT with posted_at (required NOT NULL column, no default)
    const now = new Date().toISOString()
    const inserted = await query<any>(
      `INSERT INTO content (account_id, content_type, caption, posted_at)
       VALUES ($1, $2, $3, $4)
       RETURNING content_id, account_id, content_type, caption, posted_at`,
      [account_id, content_type, caption, now]
    ).catch((e) => {
      console.error('[Content POST] INSERT failed:', e?.message)
      return []
    })

    // Step 3: Build UI-friendly response (join with platform/username for display)
    const USERNAME_MAP: Record<string, string> = {
      YouTube: 'harsh_ai_dev',
      Instagram: 'harsh.builds',
      TikTok: 'harsh_clips',
    }

    const dbRow = inserted[0]
    const post = dbRow
      ? {
          content_id: dbRow.content_id,
          caption: dbRow.caption,
          content_type: dbRow.content_type,
          posted_at: dbRow.posted_at,
          platform,
          username: USERNAME_MAP[platform] || 'harsh.builds',
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0,
        }
      : {
          content_id: Date.now(),
          caption,
          content_type,
          platform,
          username: USERNAME_MAP[platform] || 'harsh.builds',
          posted_at: now,
          views: 0,
          likes: 0,
          comments: 0,
          shares: 0,
          saves: 0,
        }

    const savedToDb = !!inserted[0]
    console.log(`[Content POST] ${savedToDb ? 'Saved to Supabase ✓' : 'Supabase failed, using local fallback'} — caption: "${caption}"`)

    return NextResponse.json({ success: true, savedToDb, post })
  } catch (err: any) {
    console.error('[Content POST] Unexpected error:', err?.message)
    return NextResponse.json({ error: err?.message || 'Failed to create post' }, { status: 500 })
  }
}
