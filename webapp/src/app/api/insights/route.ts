import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })

  const type = request.nextUrl.searchParams.get('type')
  const log: QueryLog = []
  try {
    const [insights, types] = await Promise.all([
      run(log, 'My insights (optionally filtered by type)', `
        SELECT insight_id, insight_type, insight_text, generated_at
          FROM ai_insights
         WHERE creator_id = $1
           AND ($2::text IS NULL OR insight_type = $2)
         ORDER BY generated_at DESC`, [session.creatorId, type && type !== 'All' ? type : null]),
      run(log, 'Insight count per type (GROUP BY)', `
        SELECT insight_type, COUNT(*)::int AS count
          FROM ai_insights
         WHERE creator_id = $1
         GROUP BY insight_type
         ORDER BY count DESC, insight_type`, [session.creatorId]),
    ])
    return NextResponse.json({ insights, types, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

const fmt = (n: number) => Math.round(n).toLocaleString('en-IN')

export async function POST() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })

  const id = session.creatorId
  const log: QueryLog = []
  try {
    const [[format], [account], [slot], [{ generated }]] = await Promise.all([
      run(log, 'Signal 1 — best format vs my average (CTE + GROUP BY HAVING)', `
        WITH mine AS (
          SELECT content_type, engagement_rate, views FROM view_top_content_by_engagement WHERE creator_id = $1
        ), overall AS (
          SELECT AVG(engagement_rate) AS avg_rate FROM mine
        )
        SELECT m.content_type,
               COUNT(*)::int AS posts,
               ROUND(AVG(m.engagement_rate), 2)::float8 AS avg_rate,
               ROUND(o.avg_rate, 2)::float8 AS overall_rate
          FROM mine m CROSS JOIN overall o
         GROUP BY m.content_type, o.avg_rate
        HAVING COUNT(*) >= 1
         ORDER BY avg_rate DESC
         LIMIT 1`, [id]),
      run(log, 'Signal 2 — fastest-growing account last month (DISTINCT ON + LAG view)', `
        SELECT DISTINCT ON (account_id) account_id, platform, username,
               follower_count::int, delta::int, delta_pct::float8
          FROM view_account_growth
         WHERE creator_id = $1 AND delta_pct IS NOT NULL
         ORDER BY account_id, recorded_at DESC`, [id]).then(rows =>
        [rows.sort((a, b) => b.delta_pct - a.delta_pct)[0]]),
      run(log, 'Signal 3 — best 3-hour posting window (EXTRACT hour)', `
        WITH posts AS (
          SELECT (FLOOR(EXTRACT(HOUR FROM posted_at) / 3) * 3)::int AS slot, views
            FROM view_top_content_by_engagement WHERE creator_id = $1
        )
        SELECT slot, COUNT(*)::int AS posts, ROUND(AVG(views))::int AS avg_views,
               (SELECT ROUND(AVG(views)) FROM posts)::int AS overall_views
          FROM posts
         GROUP BY slot
         ORDER BY avg_views DESC
         LIMIT 1`, [id]),
      run(log, 'How many insights exist (to rotate the insight type)', `
        SELECT COUNT(*)::int AS generated FROM ai_insights WHERE creator_id = $1`, [id]),
    ])

    const candidates: { type: string; text: string }[] = []
    if (format && format.overall_rate > 0) {
      const x = format.avg_rate / format.overall_rate
      candidates.push({
        type: 'Content Optimization',
        text: `${format.content_type}s are your strongest format: ${format.avg_rate}% average engagement across ${format.posts} post${format.posts === 1 ? '' : 's'}, versus ${format.overall_rate}% for all your content${x >= 1.05 ? ` (${x.toFixed(1)}× better)` : ''}. Make your next two uploads ${format.content_type.toLowerCase()}s.`,
      })
    }
    if (account && account.delta > 0) {
      const projected = account.follower_count * (1 + account.delta_pct / 100)
      candidates.push({
        type: 'Growth Forecast',
        text: `@${account.username} on ${account.platform} is your fastest-growing account: +${fmt(account.delta)} followers (+${account.delta_pct}%) in the latest month. If that pace holds it reaches about ${fmt(projected)} followers next month.`,
      })
    }
    if (slot && slot.overall_views > 0) {
      const lift = Math.round(100 * (slot.avg_views / slot.overall_views - 1))
      const pad = (h: number) => String(h % 24).padStart(2, '0')
      candidates.push({
        type: 'Posting Schedule',
        text: `Posts published between ${pad(slot.slot)}:00 and ${pad(slot.slot + 3)}:00 UTC average ${fmt(slot.avg_views)} views${lift > 0 ? ` — ${lift}% above your overall average of ${fmt(slot.overall_views)}` : ''}. Schedule your next upload in that window.`,
      })
    }
    if (!candidates.length) {
      return NextResponse.json({ error: 'Not enough data yet — publish a few posts first' }, { status: 422 })
    }

    const pick = candidates[generated % candidates.length]
    const [insight] = await run(log, 'Save the insight', `
      INSERT INTO ai_insights (creator_id, insight_type, insight_text)
      VALUES ($1, $2, $3)
      RETURNING insight_id, insight_type, insight_text, generated_at`, [id, pick.type, pick.text])

    return NextResponse.json({ success: true, insight, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
