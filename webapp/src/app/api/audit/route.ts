import { NextRequest, NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { ApifyError, apifyEnabled, normalizeIgHandle, validIgHandle, type TrackedPlatform } from '@/lib/apify'
import { normalizeYtHandle, validYtHandle } from '@/lib/ytscrape'
import { youtubeEnabled } from '@/lib/youtube'
import { findProfile, loadAudit, parsePlatform, scrapeAndStore, scrapeInProgress, takeScrapeBudget } from '@/lib/tracked'

export const dynamic = 'force-dynamic'
// YouTube via Apify can take ~60 s; Instagram 10–40 s.
export const maxDuration = 120

const liveFor = (p: TrackedPlatform) => (p === 'YouTube' ? youtubeEnabled() || apifyEnabled() : apifyEnabled())
const live = () => ({ Instagram: apifyEnabled(), YouTube: youtubeEnabled() || apifyEnabled() })

function cleanHandle(platform: TrackedPlatform, raw: string) {
  // A pasted link decides the platform on its own
  if (/youtube\.com|youtu\.be/i.test(raw)) platform = 'YouTube'
  else if (/instagram\.com/i.test(raw)) platform = 'Instagram'
  const handle = platform === 'YouTube' ? normalizeYtHandle(raw) : normalizeIgHandle(raw)
  const ok = platform === 'YouTube' ? validYtHandle(handle) : validIgHandle(handle)
  return { platform, handle, ok }
}

// GET /api/audit                 → recent audits on the platform + my handles
// GET /api/audit?u=handle&p=yt   → stored audit for that handle (404 if never audited)
export async function GET(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const log: QueryLog = []
  const sp = request.nextUrl.searchParams
  const raw = sp.get('u')

  try {
    if (raw) {
      const { platform, handle, ok } = cleanHandle(parsePlatform(sp.get('p')), raw)
      const found = ok ? await findProfile(log, handle, platform) : null
      if (!found) return NextResponse.json({ error: `@${handle} hasn't been audited on ${platform} yet`, notTracked: true, live: live() }, { status: 404 })
      const audit = await loadAudit(log, found.profile_id, session.userId)
      return NextResponse.json({ audit, fresh: found.fresh, live: live(), _queries: log })
    }

    const recent = await run(log, 'Recently audited (view_tracked_profile_summary — percentile_cont median)', `
      SELECT s.profile_id, s.platform, s.username, s.full_name, s.category, s.is_verified, s.followers::int,
             s.median_er::float8, s.posts_per_week::float8, s.sponsored_pct, s.last_scraped_at, s.last_post_at,
             s.median_views::float8, s.view_rate::float8,
             EXISTS (SELECT 1 FROM watchlist w WHERE w.profile_id = s.profile_id AND w.user_id = $1) AS watching
        FROM view_tracked_profile_summary s
       ORDER BY s.last_scraped_at DESC NULLS LAST
       LIMIT 24`, [session.userId])
    const mine = session.creatorId ? await run(log, 'My Instagram & YouTube handles (suggested audits)', `
      SELECT platform, LTRIM(username, '@') AS username FROM social_accounts
       WHERE creator_id = $1 AND platform IN ('Instagram', 'YouTube')`, [session.creatorId]) : []
    return NextResponse.json({ recent, myHandles: mine, live: live(), _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

// POST { username, platform?, refresh? } → scrape (unless a fresh copy exists) → store → audit
export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const body = await request.json().catch(() => ({}))
  const { platform, handle, ok } = cleanHandle(parsePlatform(body.platform), String(body.username || ''))
  if (!ok) {
    return NextResponse.json({
      error: platform === 'YouTube' ? 'Enter a YouTube handle like @mkbhd or a channel link' : 'Enter an Instagram username like @natgeo or a profile link',
    }, { status: 400 })
  }
  const log: QueryLog = []

  try {
    // A UC… channel id has no stored row under that name; the scrape resolves it to the handle
    const cached = await findProfile(log, handle, platform)
    if (cached && (cached.fresh || !liveFor(platform)) && !body.refresh) {
      const audit = await loadAudit(log, cached.profile_id, session.userId)
      return NextResponse.json({ audit, cached: true, live: live(), _queries: log })
    }
    if (!liveFor(platform)) {
      return NextResponse.json({
        error: platform === 'YouTube'
          ? 'Live YouTube lookups need YOUTUBE_API_KEY or APIFY_API_TOKEN on the server'
          : 'Live Instagram lookups need APIFY_API_TOKEN on the server (apify.com → Settings → API tokens)',
      }, { status: 501 })
    }
    const busy = scrapeInProgress(handle, platform) ? null : takeScrapeBudget(session.userId)
    if (busy) return NextResponse.json({ error: busy }, { status: 429 })

    const { profileId, scraped } = await scrapeAndStore(log, handle, platform)
    const audit = await loadAudit(log, profileId, session.userId)
    return NextResponse.json({ audit, cached: false, scrapedPosts: scraped.posts.length, live: live(), _queries: log })
  } catch (err: any) {
    if (err instanceof ApifyError) return NextResponse.json({ error: err.message, _queries: log }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
