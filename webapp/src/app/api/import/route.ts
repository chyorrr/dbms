import { NextRequest, NextResponse } from 'next/server'
import { run, transaction, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { fetchChannel, fetchRecentVideos, youtubeEnabled, YouTubeError } from '@/lib/youtube'
import { fetchIgMedia, fetchIgProfile, instagramEnabled, InstagramError, tokenUsername } from '@/lib/instagram'
import { apifyEnabled, ApifyError, scrapeInstagramProfile } from '@/lib/apify'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

export async function GET() {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can sync accounts' }, { status: 403 })
  const log: QueryLog = []

  try {
    const [accounts, history] = await Promise.all([
      run(log, 'My accounts with last snapshot', `
        SELECT sa.account_id, sa.platform, sa.username, sa.followers, sa.last_synced_at,
               last.recorded_at AS last_snapshot,
               (SELECT COUNT(*)::int FROM account_growth_history h WHERE h.account_id = sa.account_id) AS snapshots,
               (SELECT COUNT(*)::int FROM content ct WHERE ct.account_id = sa.account_id
                   AND ct.posted_at >= NOW() - INTERVAL '30 days') AS recent_posts,
               (SELECT g.delta_pct::float8 FROM view_account_growth g
                 WHERE g.account_id = sa.account_id AND g.delta_pct IS NOT NULL
                 ORDER BY g.recorded_at DESC LIMIT 1) AS last_delta_pct
          FROM social_accounts sa
          LEFT JOIN LATERAL (
                SELECT recorded_at FROM account_growth_history h
                 WHERE h.account_id = sa.account_id
                 ORDER BY recorded_at DESC LIMIT 1) last ON true
         WHERE sa.creator_id = $1
         ORDER BY sa.followers DESC`, [session.creatorId]),
      run(log, 'Recent growth snapshots (view_account_growth, LAG)', `
        SELECT account_id, platform, username, recorded_at, follower_count,
               delta::int AS delta, delta_pct::float8 AS delta_pct
          FROM view_account_growth
         WHERE creator_id = $1
         ORDER BY recorded_at DESC
         LIMIT 12`, [session.creatorId]),
    ])
    return NextResponse.json({ accounts, history, youtubeLive: youtubeEnabled(), instagramUser: await tokenUsername(), instagramLive: apifyEnabled(), _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}

const BEFORE_SQL = `
SELECT sa.followers,
       COALESCE((SELECT g.delta_pct FROM view_account_growth g
                  WHERE g.account_id = sa.account_id AND g.delta_pct IS NOT NULL
                  ORDER BY g.recorded_at DESC LIMIT 1), 5)::float8 AS last_month_pct
  FROM social_accounts sa
 WHERE sa.account_id = $1 AND sa.creator_id = $2`

const UPDATE_SQL = `
UPDATE social_accounts
   SET followers = followers + GREATEST(1, ROUND(followers * $3::numeric / 100))::int
 WHERE account_id = $1 AND creator_id = $2
RETURNING followers`

const TRIGGER_ROW_SQL = `
SELECT account_id, recorded_at, follower_count
  FROM account_growth_history
 WHERE account_id = $1
 ORDER BY recorded_at DESC
 LIMIT 1`

const SNAPSHOT_SQL = `
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at)
SELECT lm.content_id,
       g.new_views,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.08)  ELSE ROUND(lm.likes    * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.006) ELSE ROUND(lm.comments * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.012) ELSE ROUND(lm.shares   * g.f) END,
       CASE WHEN lm.views = 0 THEN ROUND(g.new_views * 0.03)  ELSE ROUND(lm.saves    * g.f) END,
       NOW()
  FROM view_latest_metrics lm
  JOIN content ct         ON ct.content_id = lm.content_id
  JOIN social_accounts sa ON sa.account_id = ct.account_id
 CROSS JOIN LATERAL (
       SELECT f, CASE WHEN lm.views = 0
                      THEN ROUND(sa.followers * (0.02 + random() * 0.08))
                      ELSE ROUND(lm.views * f) END::int AS new_views
         FROM (SELECT 1.01 + random() * 0.07 + 0 * lm.content_id AS f) r
       ) g
 WHERE ct.account_id = $1
   AND ct.posted_at >= NOW() - INTERVAL '30 days'
   AND ct.posted_at <= NOW()
ON CONFLICT (content_id, recorded_at) DO NOTHING
RETURNING content_id, views`

const ACCOUNT_SQL = `
SELECT account_id, platform, username
  FROM social_accounts
 WHERE account_id = $1 AND creator_id = $2`

const SET_FOLLOWERS_SQL = `
UPDATE social_accounts
   SET followers = $3
 WHERE account_id = $1 AND creator_id = $2
RETURNING followers`

const UPSERT_VIDEOS_SQL = `
INSERT INTO content (account_id, content_type, caption, posted_at, source_post_id)
SELECT $1, v.content_type, v.caption, v.posted_at, v.source_post_id
  FROM unnest($2::text[], $3::text[], $4::timestamptz[], $5::text[])
       AS v(content_type, caption, posted_at, source_post_id)
ON CONFLICT (account_id, source_post_id)
DO UPDATE SET caption = EXCLUDED.caption
RETURNING content_id, source_post_id, (xmax = 0) AS inserted`

const REAL_SNAPSHOTS_SQL = `
INSERT INTO engagement_metrics (content_id, views, likes, comments, shares, saves, recorded_at)
SELECT ct.content_id, v.views, v.likes, v.comments, v.shares, v.saves, date_trunc('minute', NOW())
  FROM unnest($2::text[], $3::int[], $4::int[], $5::int[], $6::int[], $7::int[])
       AS v(source_post_id, views, likes, comments, shares, saves)
  JOIN content ct ON ct.account_id = $1 AND ct.source_post_id = v.source_post_id
ON CONFLICT (content_id, recorded_at)
DO UPDATE SET views = EXCLUDED.views, likes = EXCLUDED.likes, comments = EXCLUDED.comments,
              shares = EXCLUDED.shares, saves = EXCLUDED.saves
RETURNING content_id`

const INT_MAX = 2147483647
const clampInt = (n: number) => Math.min(INT_MAX, Math.max(0, Math.round(n)))

interface LiveData {
  source: 'youtube' | 'instagram'
  profile: { title: string; handle: string; thumbnail: string | null; followers: number | null; totalViews: number | null; postCount: number }
  items: { sourceId: string; type: string; caption: string; postedAt: string; views: number; likes: number; comments: number; shares: number; saves: number }[]
}

/** Calls the real platform API (outside any DB transaction). Returns null → simulated sync, with a reason. */
async function fetchLive(account: { platform: string; username: string }, log: QueryLog): Promise<{ live: LiveData | null; reason: string | null }> {
  if (account.platform === 'YouTube') {
    if (!youtubeEnabled()) return { live: null, reason: 'No YouTube API key configured — simulated sync' }
    let t = performance.now()
    const channel = await fetchChannel(account.username)
    log.push({
      label: 'YouTube Data API · channels.list',
      sql: `-- HTTP GET https://www.googleapis.com/youtube/v3/channels\n--   part=snippet,statistics,contentDetails  forHandle=@${account.username}\n-- → ${channel ? `"${channel.title}" · ${channel.subscribers ?? 'hidden'} subscribers · ${channel.videoCount} videos` : 'no channel found'}`,
      ms: Math.round(performance.now() - t),
      rows: channel ? 1 : 0,
    })
    if (!channel) return { live: null, reason: `@${account.username} isn't a real YouTube channel — simulated sync. Link a real channel to pull live data.` }
    t = performance.now()
    const videos = channel.uploadsPlaylist ? await fetchRecentVideos(channel.uploadsPlaylist, 8) : []
    log.push({
      label: 'YouTube Data API · playlistItems.list + videos.list',
      sql: `-- HTTP GET .../playlistItems?playlistId=${channel.uploadsPlaylist}&maxResults=8\n-- HTTP GET .../videos?part=snippet,statistics,contentDetails&id=<${videos.length} ids>\n-- → ${videos.length} latest videos with real views / likes / comments`,
      ms: Math.round(performance.now() - t),
      rows: videos.length,
    })
    return {
      reason: null,
      live: {
        source: 'youtube',
        profile: { title: channel.title, handle: channel.handle, thumbnail: channel.thumbnail, followers: channel.subscribers, totalViews: channel.totalViews, postCount: channel.videoCount },
        items: videos.map(v => ({
          sourceId: `yt_${v.videoId}`,
          type: v.durationSec <= 60 || /#shorts/i.test(v.title) ? 'Short' : 'Video',
          caption: v.title, postedAt: v.publishedAt,
          views: v.views, likes: v.likes, comments: v.comments, shares: 0, saves: 0,
        })),
      },
    }
  }

  // Any public Instagram account, via Apify (no Meta app needed). The Graph API path below
  // stays as a fallback for the token owner's own account (it can also see views/saves).
  if (account.platform === 'Instagram' && apifyEnabled() && !(instagramEnabled() && (await tokenUsername()) === account.username.toLowerCase())) {
    const t = performance.now()
    const p = await scrapeInstagramProfile(account.username)
    log.push({
      label: 'Apify · instagram-profile-scraper (public profile + latest posts)',
      sql: `-- HTTP POST https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items\n--   { "usernames": ["${p.username}"] }\n-- → ${p.followers} followers · ${p.posts.length} recent posts with real likes / comments`,
      ms: Math.round(performance.now() - t),
      rows: p.posts.length,
    })
    if (p.isPrivate) return { live: null, reason: `@${p.username} is private — make it public (or a Creator account) to sync real numbers. Simulated sync.` }
    return {
      reason: null,
      live: {
        source: 'instagram',
        profile: { title: p.fullName || p.username, handle: p.username, thumbnail: null, followers: p.followers, totalViews: null, postCount: p.postsCount },
        items: p.posts.map(m => ({
          sourceId: `ig_${m.shortcode}`, type: m.type, caption: m.caption || '(no caption)', postedAt: m.postedAt,
          views: m.views || 0, likes: m.likes || 0, comments: m.comments, shares: 0, saves: 0,
        })),
      },
    }
  }

  if (account.platform === 'Instagram') {
    if (!instagramEnabled()) return { live: null, reason: 'Live Instagram sync needs APIFY_API_TOKEN (or an Instagram access token) on the server — simulated sync' }
    let t = performance.now()
    const profile = await fetchIgProfile(true)
    log.push({
      label: 'Instagram API · GET /me',
      sql: `-- HTTP GET https://graph.instagram.com/v22.0/me?fields=username,followers_count,media_count\n-- → @${profile.username} · ${profile.followers} followers · ${profile.mediaCount} posts`,
      ms: Math.round(performance.now() - t),
      rows: 1,
    })
    if (profile.username.toLowerCase() !== account.username.toLowerCase()) {
      return { live: null, reason: `The Instagram token belongs to @${profile.username}, not @${account.username} — simulated sync. Only your own account can be synced live.` }
    }
    t = performance.now()
    const media = await fetchIgMedia(8)
    log.push({
      label: 'Instagram API · GET /me/media + /{media}/insights',
      sql: `-- HTTP GET https://graph.instagram.com/v22.0/me/media?fields=caption,media_type,timestamp,like_count,comments_count\n-- HTTP GET /{media-id}/insights?metric=views,saved,shares   (× ${media.length})\n-- → ${media.length} latest posts with real likes / comments`,
      ms: Math.round(performance.now() - t),
      rows: media.length,
    })
    return {
      reason: null,
      live: {
        source: 'instagram',
        profile: { title: profile.name || profile.username, handle: profile.username, thumbnail: profile.picture, followers: profile.followers, totalViews: null, postCount: profile.mediaCount },
        items: media.map(m => ({
          sourceId: `ig_${m.id}`, type: m.contentType, caption: m.caption, postedAt: m.timestamp,
          views: m.views, likes: m.likes, comments: m.comments, shares: m.shares, saves: m.saves,
        })),
      },
    }
  }

  return { live: null, reason: null }
}

export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session
  if (!session.creatorId) return NextResponse.json({ error: 'Only creators can sync accounts' }, { status: 403 })
  const { accountId } = await request.json().catch(() => ({}))
  const id = Number(accountId)
  if (!Number.isInteger(id)) return NextResponse.json({ error: 'Pick an account to sync' }, { status: 400 })
  const log: QueryLog = []

  try {
    const [account] = await run(log, '0 · Which account? (ownership check)', ACCOUNT_SQL, [id, session.creatorId])
    if (!account) return NextResponse.json({ error: 'That account is not yours' }, { status: 403 })

    const { live, reason: fallbackReason } = await fetchLive(account, log)

    const result = await transaction(async client => {
      const time = async (label: string, sql: string, params: any[]) => {
        const t = performance.now()
        const res = await client.query(sql, params)
        log.push({ label, sql: sql.trim(), ms: Math.round(performance.now() - t), rows: res.rowCount ?? 0 })
        return res.rows
      }
      const [before] = await time('1 · Fetch current followers + last month growth', BEFORE_SQL, [id, session.creatorId])

      if (live) {
        const real = live.profile.followers
        const after = real == null
          ? before
          : (await time('2 · UPDATE followers to the REAL count (fires trg_log_follower_snapshot)', SET_FOLLOWERS_SQL, [id, session.creatorId, clampInt(real)]))[0]
        const [triggerRow] = await time('3 · Latest row in account_growth_history (written by the trigger if the count changed)', TRIGGER_ROW_SQL, [id])
        await time('3b · Mark the account as live-synced', `UPDATE social_accounts SET last_synced_at = NOW() WHERE account_id = $1`, [id])

        let inserted = 0
        let updated = 0
        let snapshots = 0
        if (live.items.length) {
          const its = live.items
          const upserted = await time('4a · Upsert real posts (ON CONFLICT on UNIQUE(account_id, source_post_id))', UPSERT_VIDEOS_SQL, [
            id, its.map(v => v.type), its.map(v => v.caption.slice(0, 500)), its.map(v => v.postedAt), its.map(v => v.sourceId),
          ])
          inserted = upserted.filter((r: any) => r.inserted).length
          updated = upserted.length - inserted
          const snaps = await time('4b · INSERT real engagement snapshots', REAL_SNAPSHOTS_SQL, [
            id, its.map(v => v.sourceId),
            its.map(v => clampInt(v.views)), its.map(v => clampInt(v.likes)), its.map(v => clampInt(v.comments)),
            its.map(v => clampInt(v.shares)), its.map(v => clampInt(v.saves)),
          ])
          snapshots = snaps.length
        }

        return {
          mode: live.source,
          channel: { title: live.profile.title, handle: live.profile.handle, thumbnail: live.profile.thumbnail, subscribers: live.profile.followers, totalViews: live.profile.totalViews, videoCount: live.profile.postCount },
          videos: live.items.map(v => ({ title: v.caption, views: v.views, likes: v.likes, comments: v.comments, publishedAt: v.postedAt })),
          before: Number(before.followers),
          after: Number(after.followers),
          gained: Number(after.followers) - Number(before.followers),
          triggerRow,
          inserted,
          updated,
          snapshots,
        }
      }

      // ── Simulated sync (TikTok, or a platform without credentials / a non-real handle) ──
      // Monthly growth → a realistic single-sync bump, clamped to 0.5–3%.
      const pct = Math.min(3, Math.max(0.5, Number(before.last_month_pct) / 10))
      const [after] = await time('2 · UPDATE followers (fires trg_log_follower_snapshot)', UPDATE_SQL, [id, session.creatorId, pct.toFixed(2)])
      const [triggerRow] = await time('3 · Row inserted BY THE TRIGGER into account_growth_history', TRIGGER_ROW_SQL, [id])
      const snapshots = await time('4 · INSERT … SELECT new metric snapshots for last-30-day posts', SNAPSHOT_SQL, [id])

      return {
        mode: 'simulated' as const,
        fallbackReason,
        before: Number(before.followers),
        after: Number(after.followers),
        gained: Number(after.followers) - Number(before.followers),
        pct,
        lastMonthPct: Number(before.last_month_pct),
        triggerRow,
        snapshots: snapshots.length,
      }
    })
    return NextResponse.json({ success: true, ...result, _queries: log })
  } catch (err: any) {
    if (err instanceof YouTubeError || err instanceof InstagramError || err instanceof ApifyError) return NextResponse.json({ error: err.message, _queries: log }, { status: err.status })
    if (err?.status) return NextResponse.json({ error: err.message }, { status: err.status })
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
