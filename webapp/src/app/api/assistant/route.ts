import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession, type Session } from '@/lib/session'
import { AiError, aiProvider, generateChat, takeBudget, type ChatMessage } from '@/lib/ai'
import { findProfile, loadAudit, parsePlatform, parseProfileRef, profileRef } from '@/lib/tracked'
import { buildBrief } from '../insights/brief'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

// The Strategist: insta-ai's chat, rebuilt on socAil's database.
// Every answer is grounded in a JSON brief computed by SQL for the chosen context,
// and the system prompt changes with the viewer's role (creator / manager / scout / brand).

type Scope = 'me' | 'profile' | 'crew' | 'campaigns'

const AUDIENCE: Record<string, string> = {
  'Creator': 'a content creator who wants to grow, make better content and land brand deals',
  'Manager': 'a talent manager who runs a roster of creators: they care about growth, pitching creators to brands, pricing deals and spotting problems early',
  'A&R / Talent Scout': 'an A&R / talent scout looking for breakout creators worth signing before others notice them',
  'Brand / Marketing Professional': 'a brand marketer deciding which creators to hire, what to pay them and whether campaigns are delivering (CPM, CPE, budget)',
  'Administrator': 'the platform administrator',
}

function system(session: Session, scope: Scope) {
  return `You are "Strategist", the AI analyst inside socAil, a creator-economy intelligence platform.
You are talking to ${session.name}, ${AUDIENCE[session.role] || 'a platform user'}.
Context type: ${scope}. You receive DATA as JSON that the platform computed with SQL from real stored data.

RULES
- Use only facts and numbers from DATA. Never invent statistics, audiences, competitors or trends. If DATA can't answer, say what's missing and how to get it in socAil (e.g. "audit @handle", "sync your Instagram").
- Engagement rate (ER) for Instagram audits = (likes + comments) / followers. For YouTube audits ER = (likes + comments) / views, and reach = median views / subscribers (metrics.view_rate). Compare against the tier benchmark in DATA, never against made-up norms.
- Money is Indian Rupees (₹). Rate estimates in DATA are estimates; say so when quoting them.
- Be specific and practical. No motivational filler, no generic advice that would fit any account.
- Answer only the current question, but stay consistent with earlier turns.

FORMAT (markdown)
- Lead with the single most important finding in one or two sentences, with the key number in **bold**.
- Then short sections with "### " headings when useful, bullets with "- ".
- End with "### Do next" and 2–4 concrete actions.
- Keep it under ~300 words unless asked for more (lists of ideas may be longer).`
}

async function buildContext(log: QueryLog, session: Session, scope: Scope, username?: string): Promise<{ data: any; label: string } | { error: string; status: number }> {
  if (scope === 'me') {
    if (!session.creatorId) return { error: 'Only creators have their own stats — pick another context', status: 400 }
    return { data: await buildBrief(log, session.creatorId), label: 'Your accounts' }
  }
  if (scope === 'profile') {
    const { platform, username: handle } = parseProfileRef(username || '')
    if (!handle) return { error: 'Pick an audited account', status: 400 }
    const found = await findProfile(log, handle, platform)
    if (!found) return { error: `Audit @${handle} on ${platform} first (Analyze page), then ask about it`, status: 404 }
    const a = await loadAudit(log, found.profile_id, session.userId)
    if (!a) return { error: 'Profile not found', status: 404 }
    const { history: _h, ...rest } = a
    return { data: { ...rest, top_posts: a.top_posts.map(p => ({ ...p, caption: p.caption.slice(0, 160) })) }, label: `@${handle} (${platform})` }
  }
  if (scope === 'crew') {
    if (!session.managerId) return { error: 'Only managers have a crew', status: 400 }
    const crew = await run(log, 'Crew brief', `
      SELECT d.creator_name AS name, d.category, d.total_network_followers::int AS followers, d.platforms_list AS platforms,
             d.total_posts::int AS posts, d.avg_engagement_rate::float8 AS avg_er, d.growth_30d_pct::float8 AS growth_30d,
             d.growth_90d_pct::float8 AS growth_90d,
             (SELECT EXTRACT(DAY FROM NOW() - MAX(ct.posted_at))::int FROM content ct JOIN social_accounts sa ON sa.account_id = ct.account_id
               WHERE sa.creator_id = d.creator_id AND ct.posted_at <= NOW()) AS days_since_post,
             (SELECT COALESCE(JSON_AGG(JSON_BUILD_OBJECT('campaign', v.campaign_name, 'brand', v.brand_name, 'status', cc.status, 'fee', cc.fee)), '[]')
                FROM campaign_creators cc JOIN view_campaign_overview v ON v.campaign_id = cc.campaign_id
               WHERE cc.creator_id = d.creator_id AND v.campaign_status <> 'Completed') AS open_deals
        FROM manager_creators mc JOIN view_creator_discovery d ON d.creator_id = mc.creator_id
       WHERE mc.manager_id = $1`, [session.managerId])
    return { data: { crew }, label: 'My crew' }
  }
  if (scope === 'campaigns') {
    const brandId = session.brandId
    const campaigns = await run(log, 'Campaign brief (view_campaign_performance)', `
      SELECT v.campaign_name, v.brand_name, v.campaign_status, c.objective, c.budget::float8 AS budget,
             TO_CHAR(v.start_date, 'YYYY-MM-DD') AS start_date, TO_CHAR(v.end_date, 'YYYY-MM-DD') AS end_date,
             (SELECT JSON_AGG(JSON_BUILD_OBJECT('creator', p.creator_name, 'status', p.status, 'fee', p.fee,
                     'promised', p.deliverables, 'delivered', p.posts_delivered, 'views', p.views,
                     'interactions', p.interactions, 'cpm', p.cpm, 'cpe', p.cpe))
                FROM view_campaign_performance p WHERE p.campaign_id = v.campaign_id) AS creators
        FROM view_campaign_overview v JOIN campaigns c ON c.campaign_id = v.campaign_id
       WHERE ($1::int IS NULL OR v.brand_id = $1)
         AND ($2::int IS NULL OR EXISTS (SELECT 1 FROM campaign_creators cc WHERE cc.campaign_id = v.campaign_id AND cc.creator_id = $2))
       ORDER BY v.start_date DESC LIMIT 10`, [brandId, session.role === 'Creator' ? session.creatorId : null])
    const watch = await run(log, 'My watchlist (shortlisted creators)', `
      SELECT s.platform, s.username, s.followers::int, s.median_er::float8, s.median_views::float8, s.posts_per_week::float8, s.sponsored_pct, w.note
        FROM watchlist w JOIN view_tracked_profile_summary s ON s.profile_id = w.profile_id
       WHERE w.user_id = $1 LIMIT 15`, [session.userId])
    return { data: { campaigns, watchlist: watch }, label: 'Campaigns & shortlist' }
  }
  return { error: 'Unknown context', status: 400 }
}

const SCOPES: Scope[] = ['me', 'profile', 'crew', 'campaigns']

/** Which contexts this role can talk about. */
function scopesFor(session: Session): Scope[] {
  const out: Scope[] = ['profile']
  if (session.creatorId) out.unshift('me')
  if (session.managerId) out.unshift('crew')
  if (session.role !== 'A&R / Talent Scout') out.push('campaigns')
  return out
}

// GET               → my threads + which contexts I can use
// GET ?thread=id    → one thread's messages
export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []
  const threadId = Number(request.nextUrl.searchParams.get('thread'))
  try {
    if (threadId) {
      const [thread] = await run(log, 'Thread (owner check)', `
        SELECT thread_id, scope, subject, title, updated_at FROM chat_threads WHERE thread_id = $1 AND user_id = $2`, [threadId, session.userId])
      if (!thread) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      const messages = await run(log, 'Messages in order', `
        SELECT message_id, role, content, created_at FROM chat_messages WHERE thread_id = $1 ORDER BY created_at, message_id`, [threadId])
      return NextResponse.json({ thread, messages, _queries: log })
    }
    const [threads, audited] = await Promise.all([
      run(log, 'My conversations (+ message count)', `
        SELECT t.thread_id, t.scope, t.subject, t.title, t.updated_at, COUNT(m.message_id)::int AS messages
          FROM chat_threads t LEFT JOIN chat_messages m ON m.thread_id = t.thread_id
         WHERE t.user_id = $1
         GROUP BY t.thread_id
         ORDER BY t.updated_at DESC LIMIT 40`, [session.userId]),
      run(log, 'Audited profiles I can ask about', `
        SELECT platform, username, full_name,
               CASE WHEN platform = 'YouTube' THEN 'yt:' || username ELSE username END AS ref
          FROM tracked_profiles ORDER BY last_scraped_at DESC NULLS LAST LIMIT 30`),
    ])
    return NextResponse.json({ threads, audited, scopes: scopesFor(session), enabled: !!aiProvider(), role: session.role, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

// POST { message, threadId? , scope?, username? } → reply. The thread is created with the first message.
export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!aiProvider()) return NextResponse.json({ error: 'No AI provider configured — add GEMINI_API_KEY (free) or ANTHROPIC_API_KEY' }, { status: 501 })

  const body = await request.json().catch(() => ({}))
  const question = String(body.message || '').trim().slice(0, 4000)
  if (!question) return NextResponse.json({ error: 'Ask a question' }, { status: 400 })
  const log: QueryLog = []

  try {
    let thread: { thread_id: number | null; scope: Scope; subject: string | null }
    let history: ChatMessage[] = []
    if (body.threadId) {
      const [t] = await run(log, 'Thread (owner check)', `
        SELECT thread_id, scope, subject FROM chat_threads WHERE thread_id = $1 AND user_id = $2`, [Number(body.threadId), session.userId])
      if (!t) return NextResponse.json({ error: 'Conversation not found' }, { status: 404 })
      thread = t
      history = (await run(log, 'Last 12 messages (conversation memory)', `
        SELECT role, content FROM (
          SELECT role, content, created_at, message_id FROM chat_messages WHERE thread_id = $1
           ORDER BY created_at DESC, message_id DESC LIMIT 12) x
         ORDER BY created_at, message_id`, [t.thread_id])) as ChatMessage[]
      if (history[0]?.role === 'assistant') history = history.slice(1)
    } else {
      const scope = String(body.scope || '') as Scope
      if (!SCOPES.includes(scope) || !scopesFor(session).includes(scope)) return NextResponse.json({ error: 'Pick what to talk about' }, { status: 400 })
      let subject: string | null = null
      if (scope === 'profile') {
        const raw = String(body.username || '')
        const ref = parsePlatform(body.platform) === 'YouTube' && !/^(yt|youtube):/i.test(raw) ? `yt:${raw}` : raw
        const parsed = parseProfileRef(ref)
        subject = profileRef(parsed.platform, parsed.username)
      }
      thread = { thread_id: null, scope, subject }
    }

    const ctx = await buildContext(log, session, thread.scope, thread.subject || undefined)
    if ('error' in ctx) return NextResponse.json({ error: ctx.error }, { status: ctx.status })

    const blocked = takeBudget(-session.userId)
    if (blocked) return NextResponse.json({ error: blocked }, { status: 429 })

    // DATA rides on the first turn, recomputed on every call, so answers always use current numbers.
    const turns: ChatMessage[] = [...history, { role: 'user', content: question }]
    turns[0] = { role: 'user', content: `DATA (${ctx.label}, computed just now):\n${JSON.stringify(ctx.data)}\n\nQUESTION: ${turns[0].content}` }

    const started = performance.now()
    const out = await generateChat({ system: system(session, thread.scope), messages: turns })
    const ms = Math.round(performance.now() - started)

    const savedId = await transaction(async client => {
      let id = thread.thread_id
      if (!id) {
        const subj = thread.subject ? parseProfileRef(thread.subject) : null
        const title = (subj ? `@${subj.username}${subj.platform === 'YouTube' ? ' (YouTube)' : ''}: ` : '') + question.replace(/\s+/g, ' ').slice(0, 80)
        id = (await client.query(
          `INSERT INTO chat_threads (user_id, scope, subject, title) VALUES ($1, $2, $3, $4) RETURNING thread_id`,
          [session.userId, thread.scope, thread.subject, title])).rows[0].thread_id as number
      } else {
        await client.query(`UPDATE chat_threads SET updated_at = NOW() WHERE thread_id = $1`, [id])
      }
      await client.query(`INSERT INTO chat_messages (thread_id, role, content) VALUES ($1, 'user', $2), ($1, 'assistant', $3)`, [id, question, out.text])
      return id
    })
    log.push({ label: 'Save both turns (one transaction)', sql: `INSERT INTO chat_messages (thread_id, role, content)\nVALUES ($1, 'user', $2), ($1, 'assistant', $3)`, ms: 0, rows: 2 })

    return NextResponse.json({ reply: out.text, threadId: savedId, context: ctx.label, meta: { provider: out.provider, model: out.model, ms }, _queries: log })
  } catch (err) {
    if (err instanceof AiError) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(request.nextUrl.searchParams.get('thread'))
  if (!id) return NextResponse.json({ error: 'Bad thread' }, { status: 400 })
  try {
    await run([], 'Delete thread (CASCADE removes messages)', `DELETE FROM chat_threads WHERE thread_id = $1 AND user_id = $2`, [id, session.userId])
    return NextResponse.json({ success: true })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
