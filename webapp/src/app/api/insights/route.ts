import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { bestCell, blockLabel, DAYS_LONG, forecastAccounts, heatmap } from '../growth/analytics'

export const dynamic = 'force-dynamic'

export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })

  const type = request.nextUrl.searchParams.get('type')
  const log: QueryLog = []
  try {
    const [insights, types, heatMine, heatAll] = await Promise.all([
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
      heatmap(log, session.creatorId),
      heatmap(log, null),
    ])
    return NextResponse.json({ insights, types, heatmap: { mine: heatMine, everyone: heatAll }, _queries: log })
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
    const [[format], [account], cellsMine, cellsAll, forecast, [{ generated }]] = await Promise.all([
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
      heatmap(log, id),
      heatmap(log, null),
      forecastAccounts(log, id),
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
    // Signal 3 — best weekday × 4-hour slot (IST). Fall back to the platform-wide pattern if I have few posts.
    const myPosts = cellsMine.reduce((n, c) => n + c.posts, 0)
    const useMine = myPosts >= 4
    const cells = useMine ? cellsMine : cellsAll
    const slot = bestCell(cells, useMine ? 1 : 2) || bestCell(cells)
    if (slot) {
      const posts = cells.reduce((n, c) => n + c.posts, 0)
      const avg = cells.reduce((sum, c) => sum + c.avg_rate * c.posts, 0) / Math.max(1, posts)
      const lift = avg > 0 ? Math.round(100 * (slot.avg_rate / avg - 1)) : 0
      candidates.push({
        type: 'Posting Schedule',
        text: `${useMine ? 'Your' : 'Across the platform,'} posts published on ${DAYS_LONG[slot.dow]}s between ${blockLabel(slot.block)} IST average ${slot.avg_rate}% engagement${lift > 0 ? ` — ${lift}% above the ${avg.toFixed(1)}% average` : ''} (${slot.posts} post${slot.posts === 1 ? '' : 's'} in that slot). Schedule your next upload for ${DAYS_LONG[slot.dow]} at ${blockLabel(slot.block).slice(0, 5)}.`,
      })
    }

    // Signal 4 — next follower milestone from the regr_slope forecast.
    const next = forecast.filter(f => f.eta_days != null && f.eta_days > 0).sort((a, b) => (a.eta_days as number) - (b.eta_days as number))[0]
    if (next && next.milestone) {
      candidates.push({
        type: 'Growth Forecast',
        text: `At ${fmt(next.per_day || 0)} new followers a day, @${next.username} on ${next.platform} should cross ${fmt(next.milestone)} followers in about ${next.eta_days} days (around ${new Date(`${next.eta_date}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}).${next.accelerating ? ` Growth is accelerating — last month ran at ${fmt(next.per_day_recent || 0)}/day, so it may arrive sooner.` : ''} The trend fits with R² = ${next.r2.toFixed(2)}.`,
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
