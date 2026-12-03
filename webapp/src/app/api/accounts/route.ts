import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { fetchChannel, normalizeHandle, youtubeEnabled, YouTubeError } from '@/lib/youtube'
import { fetchIgProfile, instagramEnabled, InstagramError } from '@/lib/instagram'
import { apifyEnabled, ApifyError, scrapeInstagramProfile } from '@/lib/apify'

export const dynamic = 'force-dynamic'
export const maxDuration = 60
const PLATFORMS = ['Instagram', 'YouTube', 'TikTok']

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators have social accounts' }, { status: 403 })
  const log: QueryLog = []
  try {
    const accounts = await run(log, 'My social accounts', `
      SELECT account_id, platform, username, followers, created_at
        FROM social_accounts WHERE creator_id = $1 ORDER BY followers DESC`, [session.creatorId])
    return NextResponse.json({ accounts, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can link accounts' }, { status: 403 })

  const { platform, username, followers } = await request.json().catch(() => ({}))
  let handle = normalizeHandle(String(username || ''))
  let count = Math.max(0, Math.floor(Number(followers) || 0))
  if (!PLATFORMS.includes(platform)) return NextResponse.json({ error: 'Pick Instagram, YouTube or TikTok' }, { status: 400 })
  if (!/^[\w.-]{2,100}$/.test(handle)) return NextResponse.json({ error: 'Usernames use letters, numbers, dots, dashes and underscores' }, { status: 400 })

  const log: QueryLog = []

  // With an API key, YouTube handles are verified and the REAL subscriber count is stored.
  if (platform === 'YouTube' && youtubeEnabled()) {
    try {
      const t = performance.now()
      const channel = await fetchChannel(handle)
      log.push({ label: 'YouTube Data API · channels.list', sql: `-- HTTP GET https://www.googleapis.com/youtube/v3/channels?forHandle=@${handle}\n-- → ${channel ? `"${channel.title}" · ${channel.subscribers ?? 'hidden'} subscribers` : 'no channel found'}`, ms: Math.round(performance.now() - t), rows: channel ? 1 : 0 })
      if (!channel) return NextResponse.json({ error: `No YouTube channel found for @${handle}` }, { status: 404 })
      handle = channel.handle
      if (channel.subscribers != null) count = Math.min(2147483647, channel.subscribers)
    } catch (err: any) {
      return NextResponse.json({ error: err.message }, { status: err instanceof YouTubeError ? err.status : 502 })
    }
  }

  // With Apify, any public Instagram handle is verified and its REAL follower count stored.
  if (platform === 'Instagram' && apifyEnabled()) {
    try {
      const t = performance.now()
      const p = await scrapeInstagramProfile(handle)
      log.push({ label: 'Apify · instagram-profile-scraper', sql: `-- HTTP POST .../apify~instagram-profile-scraper  { "usernames": ["${handle}"] }\n-- → @${p.username} · ${p.followers} followers`, ms: Math.round(performance.now() - t), rows: 1 })
      handle = p.username
      count = Math.min(2147483647, p.followers)
    } catch (err: any) {
      if (err instanceof ApifyError && (err.status === 404 || err.status === 400)) return NextResponse.json({ error: err.message }, { status: err.status })
      // provider hiccup: still link the account with the typed count; Sync can fetch real numbers later
    }
  } else if (platform === 'Instagram' && instagramEnabled()) {
    // With a token, linking the token owner's own Instagram stores the REAL follower count.
    try {
      const t = performance.now()
      const profile = await fetchIgProfile(true)
      log.push({ label: 'Instagram API · GET /me', sql: `-- HTTP GET https://graph.instagram.com/v22.0/me?fields=username,followers_count\n-- → @${profile.username} · ${profile.followers} followers`, ms: Math.round(performance.now() - t), rows: 1 })
      if (profile.username.toLowerCase() === handle.toLowerCase()) count = Math.min(2147483647, profile.followers)
    } catch (err: any) {
      if (!(err instanceof InstagramError)) throw err
    }
  }
  try {
    const result = await transaction(async client => {
      const insertSql = `INSERT INTO social_accounts (creator_id, platform, username, followers)
VALUES ($1, $2, $3, $4)
RETURNING account_id, platform, username, followers, created_at`
      let t = performance.now()
      const ins = await client.query(insertSql, [session.creatorId, platform, handle, count])
      log.push({ label: 'Insert account (fires trg_log_follower_snapshot)', sql: insertSql, ms: Math.round(performance.now() - t), rows: ins.rowCount ?? 0 })
      const histSql = `SELECT account_id, recorded_at, follower_count
  FROM account_growth_history
 WHERE account_id = $1`
      t = performance.now()
      const hist = await client.query(histSql, [ins.rows[0].account_id])
      log.push({ label: 'First growth snapshot — written by the trigger', sql: histSql, ms: Math.round(performance.now() - t), rows: hist.rowCount ?? 0 })
      return { account: ins.rows[0], snapshot: hist.rows[0] || null }
    })
    return NextResponse.json({ success: true, ...result, _queries: log })
  } catch (err: any) {
    if (err?.code === '23505') return NextResponse.json({ error: `@${handle} is already linked on ${platform} (UNIQUE platform + username)` }, { status: 409 })
    if (err?.code === '23514') return NextResponse.json({ error: 'That breaks a CHECK constraint' }, { status: 400 })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

export async function DELETE(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  const id = Number(new URL(request.url).searchParams.get('id'))
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Bad account id' }, { status: 400 })
  const log: QueryLog = []

  try {
    const result = await transaction(async client => {
      const countSql = `SELECT (SELECT COUNT(*)::int FROM content WHERE account_id = $1) AS posts,
       (SELECT COUNT(*)::int FROM engagement_metrics em JOIN content ct ON ct.content_id = em.content_id WHERE ct.account_id = $1) AS metrics,
       (SELECT COUNT(*)::int FROM account_growth_history WHERE account_id = $1) AS history`
      let t = performance.now()
      const { rows: [counts] } = await client.query(countSql, [id])
      log.push({ label: 'Count rows that will cascade', sql: countSql, ms: Math.round(performance.now() - t), rows: 1 })
      const delSql = `DELETE FROM social_accounts
 WHERE account_id = $1 AND creator_id = $2
RETURNING platform, username`
      t = performance.now()
      const del = await client.query(delSql, [id, session.creatorId])
      log.push({ label: 'Delete account (ON DELETE CASCADE)', sql: delSql, ms: Math.round(performance.now() - t), rows: del.rowCount ?? 0 })
      if (!del.rowCount) throw Object.assign(new Error('Account not found or not yours'), { status: 403 })
      return { deleted: del.rows[0], cascaded: counts }
    })
    return NextResponse.json({ success: true, ...result, _queries: log })
  } catch (err: any) {
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
