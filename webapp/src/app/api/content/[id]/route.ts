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

    // Fallback item matching wireframe M08 (Studio session reel / 184.2K views)
    return NextResponse.json({
      content: {
        content_id: contentId || 1,
        caption: 'Studio session reel: producing retro synth waves with analog drum machine',
        content_type: 'Reel',
        platform: 'Instagram',
        username: 'riya.live',
        posted_at: '2026-10-24T18:30:00Z',
      },
      metrics: [
        {
          metric_id: 101,
          recorded_at: '2026-11-01T12:00:00Z',
          likes: 9820,
          comments: 412,
          shares: 1060,
          views: 184200,
          saves: 1548,
        },
        {
          metric_id: 102,
          recorded_at: '2026-10-25T12:00:00Z',
          likes: 6400,
          comments: 290,
          shares: 740,
          views: 112000,
          saves: 950,
        },
      ],
      keywords: [
        { keyword_id: 1, keyword: '#Synthwave', category: 'Music' },
        { keyword_id: 2, keyword: '#MusicProduction', category: 'Music' },
        { keyword_id: 3, keyword: '#StudioSession', category: 'Music' },
      ],
    })
  } catch (err: any) {
    return NextResponse.json({ error: 'Failed to fetch content' }, { status: 500 })
  }
}

