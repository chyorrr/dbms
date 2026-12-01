import { NextResponse } from 'next/server'
import { z } from 'zod'
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { claude, claudeEnabled, claudeErrorMessage, ClaudeError, CLAUDE_MODEL, takeBudget } from '@/lib/claude'
import { blockLabel, DAYS_LONG, forecastAccounts, heatmap, type HeatCell } from '../../growth/analytics'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

const INSIGHT_TYPES = ['Content Optimization', 'Posting Schedule', 'Growth Forecast', 'Trend Analysis', 'Breakout Alert', 'Campaign Readiness'] as const
const CONTENT_TYPES = ['Video', 'Short', 'Reel', 'Post', 'Carousel'] as const
const PLATFORM_TYPES: Record<string, string[]> = {
  Instagram: ['Reel', 'Post', 'Carousel'],
  YouTube: ['Video', 'Short'],
  TikTok: ['Video'],
}

const Output = z.object({
  headline: z.string().describe('One punchy sentence (at most 16 words) on where this creator stands right now.'),
  insights: z.array(z.object({
    type: z.enum(INSIGHT_TYPES),
    text: z.string().describe('At most 55 words, second person, citing the exact numbers from the brief that justify it, ending with one concrete action.'),
  })).describe('Exactly 3 insights, each a different type.'),
  post_ideas: z.array(z.object({
    account_id: z.number().int().describe('Must be one of the account_id values in the brief.'),
    content_type: z.enum(CONTENT_TYPES),
    caption: z.string().describe('A ready-to-post caption in the creator\'s voice, at most 30 words, no hashtags.'),
    hashtags: z.array(z.string()).describe('2 to 4 hashtags without the # sign, preferring ones the brief shows performing well.'),
    day: z.enum(DAYS_LONG as [string, ...string[]]),
    hour: z.number().int().describe('Hour of day in IST, 0-23, picked from the best-time data.'),
    why: z.string().describe('One sentence citing the data behind this idea.'),
  })).describe('Exactly 3 post ideas.'),
})

const SYSTEM = `You are the growth strategist inside "Post.", a social media analytics platform.
You receive a JSON brief that the platform computed with SQL from one creator's real posts, engagement metrics and follower history.

Rules:
- Use only facts and numbers that appear in the brief. Never invent statistics, audiences, trends or competitors.
- Quote numbers the way the brief has them (percentages to one decimal, follower counts rounded sensibly).
- Speak directly to the creator ("you", "your"). Be specific and practical, not motivational.
- engagement_rate is (likes + comments + shares + saves) / views as a percentage. Compare against the brief's platform_benchmark where useful.
- Times in the brief are IST. Post ideas must use an account_id from the brief and a content_type that exists on that account's platform: Instagram → Reel, Post or Carousel; YouTube → Video or Short; TikTok → Video.
- If the data is thin (few posts), say so briefly instead of overclaiming.`

/** Short-form stays short-form, long-form stays long-form, when a type doesn't exist on the platform. */
function closestType(type: string, allowed: string[]) {
  const short = ['Reel', 'Short']
  return allowed.find(t => short.includes(type) === short.includes(t)) || allowed[0]
}

/** Next occurrence of a weekday + hour in IST, at least two hours from now, as an ISO timestamp. */
function nextSlot(day: string, hour: number) {
  const IST = 330 * 60_000
  const now = new Date(Date.now() + IST)
  const dow = Math.max(0, DAYS_LONG.indexOf(day))
  const h = Math.min(23, Math.max(0, Math.round(hour)))
  let ahead = (dow - now.getUTCDay() + 7) % 7
  if (ahead === 0 && h <= now.getUTCHours() + 1) ahead = 7
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + ahead, h) - IST).toISOString()
}

const topCells = (cells: HeatCell[], minPosts: number) =>
  cells.filter(c => c.posts >= minPosts)
    .sort((a, b) => b.avg_rate - a.avg_rate)
    .slice(0, 3)
    .map(c => ({ day: DAYS_LONG[c.dow], time_ist: blockLabel(c.block), posts: c.posts, avg_engagement_rate: c.avg_rate, avg_views: c.avg_views }))

async function buildBrief(log: QueryLog, id: number): Promise<Record<string, any>> {
  const [[profile], accounts, formats, top, bottom, cellsMine, cellsAll, hashtags, [benchmark], [pipeline]] = await Promise.all([
    run(log, 'Brief 1 — who the creator is (view_creator_discovery)', `
      SELECT creator_name AS name, category, total_network_followers::int AS total_followers,
             platforms_active::int, ROUND(growth_30d_pct, 1)::float8 AS growth_30d_pct,
             ROUND(growth_90d_pct, 1)::float8 AS growth_90d_pct, is_managed
        FROM view_creator_discovery
       WHERE creator_id = $1`, [id]),
    forecastAccounts(log, id),
    run(log, 'Brief 2 — performance by format (GROUP BY content_type)', `
      SELECT platform, content_type, COUNT(*)::int AS posts,
             ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate,
             ROUND(AVG(views))::int AS avg_views
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       GROUP BY platform, content_type
       ORDER BY avg_engagement_rate DESC`, [id]),
    run(log, 'Brief 3 — best posts (creator_rank from DENSE_RANK view)', `
      SELECT platform, content_type, LEFT(caption, 140) AS caption, views::int,
             ROUND(engagement_rate, 2)::float8 AS engagement_rate,
             TO_CHAR(posted_at AT TIME ZONE 'Asia/Kolkata', 'Dy DD Mon HH24:MI') AS posted_ist
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       ORDER BY creator_rank, views DESC
       LIMIT 4`, [id]),
    run(log, 'Brief 4 — weakest posts', `
      SELECT platform, content_type, LEFT(caption, 140) AS caption, views::int,
             ROUND(engagement_rate, 2)::float8 AS engagement_rate,
             TO_CHAR(posted_at AT TIME ZONE 'Asia/Kolkata', 'Dy DD Mon HH24:MI') AS posted_ist
        FROM view_top_content_by_engagement
       WHERE creator_id = $1
       ORDER BY engagement_rate ASC
       LIMIT 2`, [id]),
    heatmap(log, id),
    heatmap(log, null),
    run(log, 'Brief 5 — hashtag performance (M:N content_keywords ⋈ view_latest_metrics)', `
      SELECT k.keyword AS hashtag, COUNT(*)::int AS posts,
             ROUND(AVG(lm.engagement_rate), 2)::float8 AS avg_engagement_rate,
             BOOL_OR(sa.creator_id = $1) AS used_by_me
        FROM keywords k
        JOIN content_keywords ck    ON ck.keyword_id = k.keyword_id
        JOIN content ct             ON ct.content_id = ck.content_id AND ct.posted_at <= NOW()
        JOIN social_accounts sa     ON sa.account_id = ct.account_id
        JOIN view_latest_metrics lm ON lm.content_id = ct.content_id
        JOIN creators me            ON me.creator_id = $1
       WHERE lm.views > 0
       GROUP BY k.keyword, k.category, me.category
      HAVING BOOL_OR(sa.creator_id = $1) OR me.category ILIKE '%' || k.category || '%'
       ORDER BY avg_engagement_rate DESC
       LIMIT 10`, [id]),
    run(log, 'Brief 6 — platform benchmark (AVG over every creator)', `
      SELECT ROUND(AVG(engagement_rate), 2)::float8 AS avg_engagement_rate,
             ROUND(AVG(views))::int AS avg_views,
             COUNT(*)::int AS posts
        FROM view_top_content_by_engagement`),
    run(log, 'Brief 7 — what is already planned (scheduled posts + live campaigns)', `
      SELECT (SELECT COUNT(*)::int FROM content ct JOIN social_accounts sa ON sa.account_id = ct.account_id
               WHERE sa.creator_id = $1 AND ct.posted_at > NOW()) AS scheduled_posts,
             (SELECT COALESCE(JSON_AGG(JSON_BUILD_OBJECT('campaign', vo.campaign_name, 'brand', vo.brand_name,
                                                         'status', vo.campaign_status, 'my_status', cc.status)), '[]')
                FROM campaign_creators cc JOIN view_campaign_overview vo ON vo.campaign_id = cc.campaign_id
               WHERE cc.creator_id = $1 AND vo.campaign_status <> 'Completed') AS campaigns`, [id]),
  ])

  const myPosts = cellsMine.reduce((n, c) => n + c.posts, 0)
  return {
    today_ist: new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10),
    creator: profile,
    accounts: accounts.map(a => ({
      account_id: a.account_id, platform: a.platform, username: a.username, followers: a.followers,
      followers_per_day_trend: a.per_day, followers_per_day_last_month: a.per_day_recent,
      trend_fit_r2: a.r2, projected_in_90_days: a.proj_90, next_milestone: a.milestone,
      days_to_milestone: a.eta_days, accelerating: a.accelerating,
    })),
    published_posts: myPosts,
    by_format: formats,
    best_posts: top,
    weakest_posts: myPosts >= 6 ? bottom : [],
    best_times_mine: topCells(cellsMine, 1),
    best_times_platform: topCells(cellsAll, 2),
    hashtags,
    platform_benchmark: benchmark,
    already_planned: pipeline,
  }
}

/** Status + the exact brief Claude would receive (works without an API key, for transparency). */
export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })
  const log: QueryLog = []
  try {
    const brief = await buildBrief(log, session.creatorId)
    return NextResponse.json({ enabled: claudeEnabled(), model: CLAUDE_MODEL, brief, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = session.creatorId
  if (!id) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })
  if (!claudeEnabled()) {
    return NextResponse.json({ error: 'Claude is not configured — add ANTHROPIC_API_KEY to the environment' }, { status: 501 })
  }

  const log: QueryLog = []
  let brief: Record<string, any>
  try {
    brief = await buildBrief(log, id)
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }

  const blocked = takeBudget(id)
  if (blocked) return NextResponse.json({ error: blocked }, { status: 429 })

  const started = performance.now()
  let out: z.infer<typeof Output>
  let usage: { input: number; output: number }
  let servedBy: string
  try {
    const res = await claude().beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium', format: betaZodOutputFormat(Output) },
      system: SYSTEM,
      messages: [{ role: 'user', content: `Creator brief (computed by SQL just now):\n${JSON.stringify(brief, null, 1)}` }],
    })
    if (res.stop_reason === 'refusal') throw new ClaudeError('Claude declined to answer for this data', 502)
    if (res.stop_reason === 'max_tokens' || !res.parsed_output) throw new ClaudeError('Claude returned an incomplete answer — try again', 502)
    out = res.parsed_output
    usage = { input: res.usage.input_tokens, output: res.usage.output_tokens }
    servedBy = res.model
  } catch (err) {
    const e = claudeErrorMessage(err)
    return NextResponse.json({ error: e.message, brief }, { status: e.status })
  }
  const ms = Math.round(performance.now() - started)

  // Keep the model honest: only the creator's own accounts, and a content type that exists on that platform.
  const accounts = brief.accounts as { account_id: number; platform: string; username: string }[]
  const ideas = out.post_ideas.slice(0, 3).flatMap(idea => {
    const acc = accounts.find(a => a.account_id === idea.account_id)
    if (!acc) return []
    const allowed = PLATFORM_TYPES[acc.platform] || [...CONTENT_TYPES]
    const tags = idea.hashtags.slice(0, 4).map(t => t.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '')).filter(Boolean)
    return [{
      accountId: acc.account_id,
      platform: acc.platform,
      username: acc.username,
      contentType: allowed.includes(idea.content_type) ? idea.content_type : closestType(idea.content_type, allowed),
      caption: `${idea.caption.trim()}${tags.length ? `\n\n${tags.map(t => `#${t}`).join(' ')}` : ''}`,
      hashtags: tags,
      day: idea.day,
      hour: idea.hour,
      scheduledAt: nextSlot(idea.day, idea.hour),
      why: idea.why,
    }]
  })

  try {
    const picked = out.insights.slice(0, 3)
    const saved = await run(log, 'Save Claude\'s insights — one multi-row INSERT via unnest()', `
      INSERT INTO ai_insights (creator_id, insight_type, insight_text)
      SELECT $1, t, x FROM unnest($2::text[], $3::text[]) AS u(t, x)
      RETURNING insight_id, insight_type, insight_text, generated_at`,
      [id, picked.map(i => i.type), picked.map(i => i.text.trim())])

    return NextResponse.json({
      success: true,
      headline: out.headline,
      insights: saved,
      ideas,
      brief,
      meta: { model: servedBy, ms, ...usage },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
