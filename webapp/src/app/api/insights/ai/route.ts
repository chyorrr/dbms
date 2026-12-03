import { NextResponse } from 'next/server'
import { z } from 'zod'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { aiModel, aiProvider, AiError, generateStructured, takeBudget } from '@/lib/ai'
import { DAYS_LONG } from '../../growth/analytics'
import { buildBrief } from '../brief'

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
    account_id: z.number().int().min(1).max(1000000).describe('Must be one of the account_id values in the brief.'),
    content_type: z.enum(CONTENT_TYPES),
    caption: z.string().describe('A ready-to-post caption in the creator\'s voice, at most 30 words, no hashtags.'),
    hashtags: z.array(z.string()).describe('2 to 4 hashtags without the # sign, preferring ones the brief shows performing well.'),
    day: z.enum(DAYS_LONG as [string, ...string[]]),
    hour: z.number().int().min(0).max(23).describe('Hour of day in IST, 0-23, picked from the best-time data.'),
    why: z.string().describe('One sentence citing the data behind this idea.'),
  })).describe('Exactly 3 post ideas.'),
})

const SYSTEM = `You are the growth strategist inside "socAil", a social media analytics platform.
You receive a JSON brief that the platform computed with SQL from one creator's real posts, engagement metrics and follower history.

Rules:
- Use only facts and numbers that appear in the brief. Never invent statistics, audiences, trends or competitors.
- Quote numbers the way the brief has them (percentages to one decimal, follower counts rounded sensibly).
- Speak directly to the creator ("you", "your"). Be specific and practical, not motivational.
- engagement_rate is (likes + comments + shares + saves) / views as a percentage, or per follower for posts whose platform hides views (public Instagram data). Compare against the brief's platform_benchmark where useful.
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

/** Status + the exact brief the AI would receive (works without an API key, for transparency). */
export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })
  const log: QueryLog = []
  try {
    const brief = await buildBrief(log, session.creatorId)
    const provider = aiProvider()
    return NextResponse.json({ enabled: !!provider, provider, model: await aiModel(provider), brief, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = session.creatorId
  if (!id) return NextResponse.json({ error: 'AI insights are for creators only' }, { status: 403 })
  if (!aiProvider()) {
    return NextResponse.json({ error: 'No AI provider configured — add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY' }, { status: 501 })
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
  let provider: string
  try {
    const res = await generateStructured({
      system: SYSTEM,
      prompt: `Creator brief (computed by SQL just now):\n${JSON.stringify(brief, null, 1)}`,
      schema: Output,
    })
    out = res.data
    usage = { input: res.input, output: res.output }
    servedBy = res.model
    provider = res.provider
  } catch (err) {
    const e = err instanceof AiError ? err : new AiError('AI request failed')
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
    const saved = await run(log, `Save ${provider}'s insights — one multi-row INSERT via unnest()`, `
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
      meta: { provider, model: servedBy, ms, ...usage },
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
