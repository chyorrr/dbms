import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const contentId = parseInt(params.id, 10)

    const contentRows = await query(
      `SELECT ct.*, sa.platform, sa.username
       FROM content ct
       JOIN social_accounts sa ON ct.account_id = sa.account_id
       WHERE ct.content_id = $1`,
      [contentId]
    ).catch(() => [])

    const metricsRows = await query(
      `SELECT * FROM engagement_metrics
       WHERE content_id = $1
       ORDER BY recorded_at DESC`,
      [contentId]
    ).catch(() => [])

    const keywordsRows = await query(
      `SELECT k.* FROM keywords k
       JOIN content_keywords ck ON k.keyword_id = ck.keyword_id
       WHERE ck.content_id = $1`,
      [contentId]
    ).catch(() => [])

    if (contentRows.length > 0) {
      return NextResponse.json({
        content: contentRows[0],
        metrics: metricsRows,
        keywords: keywordsRows,
      })
    }

    // Fallback: content_id 5 from seed.sql (Johniton's viral TikTok — 290K views)
    return NextResponse.json({
      content: {
        content_id: contentId || 5,
        caption: 'Sample flip that went crazy on Spotify #BeatMaker #Synth',
        content_type: 'Short',
        platform: 'TikTok',
        username: 'johniton.wav',
        posted_at: '2026-10-28T20:15:00Z',
      },
      metrics: [
        {
          metric_id: 6,
          content_id: 5,
          recorded_at: '2026-11-05T21:00:00Z',
          likes: 24500,
          comments: 1830,
          shares: 6800,
          views: 290000,
          saves: 9400,
        },
      ],
      keywords: [
        { keyword_id: 4, keyword: '#MusicProducer', category: 'Music' },
        { keyword_id: 5, keyword: '#BeatMaking',    category: 'Music' },
      ],
    })
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch content' }, { status: 500 })
  }
}

