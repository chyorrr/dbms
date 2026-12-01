import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession, type Session } from '@/lib/session'

export const dynamic = 'force-dynamic'

const TZ = 'Asia/Kolkata'
const IST_OFFSET_MS = 5.5 * 3600_000
const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

async function creatorOnly() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'The planner is for creators' }, { status: 403 })
  return session
}

/** Next future moment (≥ 1h from now) that falls on ISO weekday `dow` at `hour`:00 IST. */
function nextSlot(dow: number, hour: number): string {
  const nowIst = new Date(Date.now() + IST_OFFSET_MS)
  const todayDow = ((nowIst.getUTCDay() + 6) % 7) + 1
  for (let add = 0; add <= 7; add++) {
    const d = new Date(Date.UTC(nowIst.getUTCFullYear(), nowIst.getUTCMonth(), nowIst.getUTCDate() + add, hour, 0, 0))
    const utc = d.getTime() - IST_OFFSET_MS
    const dayDow = ((todayDow - 1 + add) % 7) + 1
    if (dayDow === dow && utc > Date.now() + 3600_000) return new Date(utc).toISOString()
  }
  return new Date(Date.now() + 7 * 86_400_000).toISOString()
}

function validFuture(iso: unknown): string | NextResponse {
  const d = new Date(String(iso || ''))
  if (Number.isNaN(d.getTime())) return NextResponse.json({ error: 'That is not a valid date' }, { status: 400 })
  if (d.getTime() <= Date.now() + 60_000) return NextResponse.json({ error: 'Pick a time in the future' }, { status: 400 })
  if (d.getTime() > Date.now() + 365 * 86_400_000) return NextResponse.json({ error: 'You can schedule at most a year ahead' }, { status: 400 })
  return d.toISOString()
}

export async function GET(request: NextRequest) {
  const session = await creatorOnly()
  if (session instanceof NextResponse) return session
  const param = new URL(request.url).searchParams.get('month') || ''
  const nowIst = new Date(Date.now() + IST_OFFSET_MS)
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(param)
    ? param
    : `${nowIst.getUTCFullYear()}-${String(nowIst.getUTCMonth() + 1).padStart(2, '0')}`
  const log: QueryLog = []
  // The calendar shows whole Mon–Sun weeks, so fetch the full visible grid (incl. spill-over days).
  const [yy, mm] = month.split('-').map(Number)
  const first = new Date(Date.UTC(yy, mm - 1, 1))
  const last = new Date(Date.UTC(yy, mm, 0))
  const gridStart = new Date(first.getTime() - ((first.getUTCDay() + 6) % 7) * 86_400_000).toISOString().slice(0, 10)
  const gridEnd = new Date(last.getTime() + (7 - ((last.getUTCDay() + 6) % 7)) * 86_400_000).toISOString().slice(0, 10)

  try {
    const [posts, upcoming, slots] = await Promise.all([
      run(log, `Posts on the ${month} calendar grid — published (with metrics) + scheduled`, `
        SELECT ct.content_id, ct.account_id, sa.platform, sa.username, ct.content_type, ct.caption, ct.posted_at,
               CASE WHEN ct.posted_at > NOW() THEN 'Scheduled' ELSE 'Published' END AS status,
               COALESCE(v.views, 0)::int AS views,
               COALESCE(v.likes, 0)::int AS likes,
               v.engagement_rate::float8 AS engagement_rate
          FROM content ct
          JOIN social_accounts sa ON sa.account_id = ct.account_id
          LEFT JOIN view_top_content_by_engagement v ON v.content_id = ct.content_id
         WHERE sa.creator_id = $1
           AND ct.posted_at >= ($2::date)::timestamp AT TIME ZONE '${TZ}'
           AND ct.posted_at <  ($3::date)::timestamp AT TIME ZONE '${TZ}'
         ORDER BY ct.posted_at`, [session.creatorId, gridStart, gridEnd]),
      run(log, 'Up next — scheduled queue', `
        SELECT ct.content_id, ct.account_id, sa.platform, sa.username, ct.content_type, ct.caption, ct.posted_at,
               (SELECT STRING_AGG(k.keyword, ' ' ORDER BY k.keyword)
                  FROM content_keywords ck JOIN keywords k ON k.keyword_id = ck.keyword_id
                 WHERE ck.content_id = ct.content_id) AS keywords
          FROM content ct
          JOIN social_accounts sa ON sa.account_id = ct.account_id
         WHERE sa.creator_id = $1 AND ct.posted_at > NOW()
         ORDER BY ct.posted_at
         LIMIT 10`, [session.creatorId]),
      run(log, 'Best time to post — weekday × 3-hour block (GROUP BY on EXTRACT)', `
        SELECT EXTRACT(ISODOW FROM posted_at AT TIME ZONE '${TZ}')::int            AS dow,
               (EXTRACT(HOUR FROM posted_at AT TIME ZONE '${TZ}')::int / 3) * 3    AS hour,
               COUNT(*)::int                                                       AS posts,
               ROUND(AVG(engagement_rate), 2)::float8                              AS avg_rate
          FROM view_top_content_by_engagement
         WHERE views > 0
         GROUP BY 1, 2
         ORDER BY (COUNT(*) >= 2) DESC, avg_rate DESC, posts DESC   -- prefer slots backed by 2+ posts
         LIMIT 3`),
    ])

    const bestSlots = slots.map(s => ({
      ...s,
      label: `${DAY_NAMES[s.dow]} ${String(s.hour).padStart(2, '0')}:00–${String(s.hour + 3).padStart(2, '0')}:00 IST`,
      nextAt: nextSlot(s.dow, s.hour),
    }))
    return NextResponse.json({ month, gridStart, gridEnd, posts, upcoming, bestSlots, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

const OWNERSHIP_SQL = `
SELECT ct.content_id, ct.posted_at > NOW() AS is_scheduled
  FROM content ct
  JOIN social_accounts sa ON sa.account_id = ct.account_id
 WHERE ct.content_id = $1 AND sa.creator_id = $2`

async function checkScheduled(log: QueryLog, session: Session, contentId: number) {
  const [row] = await run(log, 'Is it yours and still scheduled?', OWNERSHIP_SQL, [contentId, session.creatorId])
  if (!row) return NextResponse.json({ error: 'That post is not yours' }, { status: 403 })
  if (!row.is_scheduled) return NextResponse.json({ error: 'That post is already published' }, { status: 409 })
  return null
}

export async function PATCH(request: NextRequest) {
  const session = await creatorOnly()
  if (session instanceof NextResponse) return session
  const { contentId, postedAt, publishNow } = await request.json().catch(() => ({}))
  const id = Number(contentId)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Which post?' }, { status: 400 })
  const log: QueryLog = []

  try {
    const blocked = await checkScheduled(log, session, id)
    if (blocked) return blocked

    if (publishNow) {
      // Going live: move posted_at to now and write the first metrics snapshot so it enters the analytics views.
      const post = await transaction(async client => {
        const time = async (label: string, sql: string, params: any[]) => {
          const t = performance.now()
          const res = await client.query(sql, params)
          log.push({ label, sql: sql.trim(), ms: Math.round(performance.now() - t), rows: res.rowCount ?? 0 })
          return res.rows
        }
        const [p] = await time('Publish now (UPDATE posted_at)', `
UPDATE content SET posted_at = NOW()
 WHERE content_id = $1 AND posted_at > NOW()
RETURNING content_id, caption, posted_at`, [id])
        await time('First engagement snapshot (enters view_latest_metrics)', `
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at)
VALUES ($1, 0, 0, 0, 0, 0, NOW())
RETURNING metric_id`, [id])
        return p
      })
      return NextResponse.json({ success: true, published: post, _queries: log })
    }

    const when = validFuture(postedAt)
    if (when instanceof NextResponse) return when
    const [post] = await run(log, 'Reschedule (UPDATE posted_at)', `
      UPDATE content SET posted_at = $2
       WHERE content_id = $1 AND posted_at > NOW()
      RETURNING content_id, caption, posted_at`, [id, when])
    return NextResponse.json({ success: true, rescheduled: post, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await creatorOnly()
  if (session instanceof NextResponse) return session
  const id = Number(new URL(request.url).searchParams.get('id'))
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Which post?' }, { status: 400 })
  const log: QueryLog = []

  try {
    const blocked = await checkScheduled(log, session, id)
    if (blocked) return blocked
    const [tags] = await run(log, 'Tags that will cascade', `SELECT COUNT(*)::int AS n FROM content_keywords WHERE content_id = $1`, [id])
    const [deleted] = await run(log, 'Delete scheduled post (ON DELETE CASCADE)', `
      DELETE FROM content WHERE content_id = $1 AND posted_at > NOW()
      RETURNING content_id, caption`, [id])
    return NextResponse.json({ success: true, deleted, cascadedTags: tags.n, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
