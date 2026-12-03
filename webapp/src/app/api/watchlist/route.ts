import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'

export const dynamic = 'force-dynamic'

// Shortlist of audited profiles (watches: USER M:N TRACKED_PROFILE)
export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []
  try {
    const rows = await run(log, 'My watchlist ⋈ view_tracked_profile_summary + growth since added', `
      SELECT s.profile_id, s.platform, s.username, s.full_name, s.category, s.is_verified,
             s.followers::int, s.median_er::float8, s.avg_likes, s.avg_comments,
             s.median_views::float8, s.view_rate::float8,
             s.posts_per_week::float8, s.sponsored_pct, s.last_post_at, s.last_scraped_at,
             w.note, w.added_at,
             first.followers::int AS followers_when_added,
             CASE WHEN first.followers > 0
                  THEN ROUND(100.0 * (s.followers - first.followers) / first.followers, 1)::float8 END AS growth_since_added_pct,
             (SELECT sa.creator_id FROM social_accounts sa
               WHERE sa.platform = s.platform AND LOWER(LTRIM(sa.username, '@')) = s.username LIMIT 1) AS creator_id
        FROM watchlist w
        JOIN view_tracked_profile_summary s ON s.profile_id = w.profile_id
        LEFT JOIN LATERAL (
              SELECT h.followers FROM tracked_profile_history h
               WHERE h.profile_id = w.profile_id
               ORDER BY ABS(EXTRACT(EPOCH FROM h.recorded_at - w.added_at)) LIMIT 1) first ON true
       WHERE w.user_id = $1
       ORDER BY w.added_at DESC`, [session.userId])
    return NextResponse.json({ rows, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const { profileId, note } = await request.json().catch(() => ({}))
  if (!Number.isInteger(Number(profileId))) return NextResponse.json({ error: 'profileId is required' }, { status: 400 })
  const log: QueryLog = []
  try {
    const [row] = await run(log, 'Add / update watchlist entry (UPSERT)', `
      INSERT INTO watchlist (user_id, profile_id, note)
      VALUES ($1, $2, NULLIF($3, ''))
      ON CONFLICT (user_id, profile_id) DO UPDATE SET note = COALESCE(EXCLUDED.note, watchlist.note)
      RETURNING user_id, profile_id, note, added_at`, [session.userId, Number(profileId), note == null ? null : String(note).slice(0, 500)])
    return NextResponse.json({ success: true, entry: row, _queries: log })
  } catch (err: any) {
    if (err?.code === '23503') return NextResponse.json({ error: 'Audit that profile first' }, { status: 404 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(request.nextUrl.searchParams.get('profileId'))
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad profileId' }, { status: 400 })
  const log: QueryLog = []
  try {
    await run(log, 'Remove from watchlist', `DELETE FROM watchlist WHERE user_id = $1 AND profile_id = $2`, [session.userId, id])
    return NextResponse.json({ success: true, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
