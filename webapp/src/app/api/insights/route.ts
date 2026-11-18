import { NextRequest, NextResponse } from 'next/server'
import { query } from '@/lib/db'

const FALLBACK_INSIGHTS = [
  {
    insight_id: 1,
    creator_id: 1,
    insight_type: 'Content trends',
    insight_text: 'Short-form videos explaining database optimization achieved a 72% higher save rate than standard programming tutorials. Recommend publishing 2 additional reels on indexing strategies between 17:00-19:00 UTC.',
    generated_at: '2026-11-02T09:30:00Z',
  },
  {
    insight_id: 2,
    creator_id: 1,
    insight_type: 'Engagement analysis',
    insight_text: 'Comments posted in the first 2 hours showed 4x higher community reply frequency. Replying within 15 minutes of posting boosts algorithmic feed distribution by 38%.',
    generated_at: '2026-11-06T14:15:00Z',
  },
  {
    insight_id: 3,
    creator_id: 1,
    insight_type: 'Reach',
    insight_text: 'Instagram is your fastest growing channel this month (+18.4% month-over-month). Cross-posting short highlights from YouTube videos drives high conversion to your Instagram bio link.',
    generated_at: '2026-11-04T11:00:00Z',
  },
  {
    insight_id: 4,
    creator_id: 1,
    insight_type: 'Recommendations',
    insight_text: 'Consider collaborating with audio producers in the Spotify Radar network. Creators in your category who do joint cross-platform releases see an average +28% spike in monthly impressions.',
    generated_at: '2026-11-07T16:20:00Z',
  },
]

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const type = searchParams.get('type')

    const rows = await query(
      `SELECT * FROM ai_insights ORDER BY generated_at DESC`
    ).catch(() => [])

    let data = rows.length > 0 ? rows : FALLBACK_INSIGHTS
    if (type && type !== 'All') {
      data = data.filter((i: any) =>
        i.insight_type.toLowerCase().includes(type.toLowerCase())
      )
    }

    return NextResponse.json(data)
  } catch {
    return NextResponse.json(FALLBACK_INSIGHTS)
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}))
    const type = body.type || 'Recommendations'

    const newInsight = {
      insight_id: Date.now(),
      creator_id: 1,
      insight_type: type,
      insight_text: 'AI Analysis: Your audience engagement peaks on Thursday evenings. Experiment with 30-second carousel breakdowns to maximize bookmark saves.',
      generated_at: new Date().toISOString(),
    }

    await query(
      `INSERT INTO ai_insights (creator_id, insight_type, insight_text, generated_at)
       VALUES ($1, $2, $3, NOW())`,
      [1, newInsight.insight_type, newInsight.insight_text]
    ).catch(() => {})

    return NextResponse.json(newInsight)
  } catch {
    return NextResponse.json({ error: 'Failed to generate insight' }, { status: 500 })
  }
}

