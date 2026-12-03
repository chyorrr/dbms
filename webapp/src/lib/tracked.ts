// Storage for audited (tracked) Instagram profiles: scrape → upsert → load → buildAudit.
import type { PoolClient } from 'pg'
import { run, transaction, type QueryLog } from './db'
import { buildAudit, type AuditHistoryRow, type AuditPostRow, type AuditProfileRow } from './audit'
import { normalizeIgHandle, scrapeInstagramProfile, type IgPublicProfile, type TrackedPlatform } from './apify'
import { normalizeYtHandle, scrapeYouTubeChannel } from './ytscrape'
import { youtubeEnabled } from './youtube'

/** Cached audits are reused for this long before Instagram is asked again. */
export const FRESH_HOURS = 12

const UPSERT_PROFILE_SQL = `
INSERT INTO tracked_profiles (platform, username, full_name, biography, category, external_url,
                              is_verified, is_business, is_private, followers, following, posts_count, last_scraped_at)
VALUES ($12, $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, NOW())
ON CONFLICT (platform, username) DO UPDATE
   SET full_name = EXCLUDED.full_name, biography = EXCLUDED.biography, category = EXCLUDED.category,
       external_url = EXCLUDED.external_url, is_verified = EXCLUDED.is_verified,
       is_business = EXCLUDED.is_business, is_private = EXCLUDED.is_private,
       followers = EXCLUDED.followers, following = EXCLUDED.following,
       posts_count = EXCLUDED.posts_count, last_scraped_at = NOW()
RETURNING profile_id`

const UPSERT_POSTS_SQL = `
INSERT INTO tracked_posts (profile_id, shortcode, post_type, caption, posted_at, likes, comments, views,
                           duration_sec, is_pinned, is_sponsored, updated_at)
SELECT $1, p.shortcode, p.post_type, p.caption, p.posted_at, p.likes, p.comments, p.views,
       p.duration_sec, p.is_pinned, p.is_sponsored, NOW()
  FROM unnest($2::text[], $3::text[], $4::text[], $5::timestamptz[], $6::int[], $7::int[], $8::int[],
              $9::int[], $10::bool[], $11::bool[])
       AS p(shortcode, post_type, caption, posted_at, likes, comments, views, duration_sec, is_pinned, is_sponsored)
ON CONFLICT (profile_id, shortcode) DO UPDATE
   SET likes = EXCLUDED.likes, comments = EXCLUDED.comments, views = EXCLUDED.views,
       caption = EXCLUDED.caption, is_pinned = EXCLUDED.is_pinned, is_sponsored = EXCLUDED.is_sponsored,
       updated_at = NOW()`

async function timed(client: PoolClient, log: QueryLog, label: string, sql: string, params: any[]) {
  const t = performance.now()
  const res = await client.query(sql, params)
  log.push({ label, sql: sql.trim(), ms: Math.round(performance.now() - t), rows: res.rowCount ?? 0 })
  return res.rows
}

/** Writes a scrape in one transaction. The UPDATE of last_scraped_at fires trg_log_tracked_snapshot. */
export async function storeScrape(log: QueryLog, p: IgPublicProfile): Promise<number> {
  return transaction(async client => {
    const [{ profile_id }] = await timed(client, log, 'Upsert profile (fires trg_log_tracked_snapshot → history row)', UPSERT_PROFILE_SQL, [
      p.username, p.fullName, p.biography, p.category, p.externalUrl,
      p.isVerified, p.isBusiness, p.isPrivate, p.followers, p.following, p.postsCount, p.platform,
    ])
    if (p.posts.length) {
      const ps = p.posts
      await timed(client, log, `Upsert ${ps.length} posts (unnest arrays, ON CONFLICT updates counts)`, UPSERT_POSTS_SQL, [
        profile_id, ps.map(x => x.shortcode), ps.map(x => x.type), ps.map(x => x.caption), ps.map(x => x.postedAt),
        ps.map(x => x.likes), ps.map(x => x.comments), ps.map(x => x.views), ps.map(x => x.durationSec),
        ps.map(x => x.isPinned), ps.map(x => x.isSponsored),
      ])
    }
    return profile_id as number
  })
}

export async function findProfile(log: QueryLog, username: string, platform: TrackedPlatform = 'Instagram') {
  const [row] = await run<AuditProfileRow & { fresh: boolean }>(log, `Tracked ${platform} profile (cache lookup)`, `
    SELECT profile_id, platform, username, full_name, biography, category, external_url, is_verified, is_business,
           is_private, followers, following, posts_count, last_scraped_at,
           last_scraped_at > NOW() - make_interval(hours => $2) AS fresh
      FROM tracked_profiles
     WHERE platform = $3 AND username = $1`, [username.toLowerCase(), FRESH_HOURS, platform])
  return row || null
}

/** "mkbhd" + YouTube → "yt:mkbhd". Used where one string has to name a profile (Strategist subject). */
export const profileRef = (platform: string, username: string) => (platform === 'YouTube' ? `yt:${username}` : username)
export function parseProfileRef(ref: string): { platform: TrackedPlatform; username: string } {
  const m = String(ref || '').match(/^(yt|youtube):(.+)$/i)
  return m ? { platform: 'YouTube', username: normalizeYtHandle(m[2]) } : { platform: 'Instagram', username: normalizeIgHandle(ref) }
}
export const parsePlatform = (p: unknown): TrackedPlatform => (/^(yt|youtube)$/i.test(String(p || '')) ? 'YouTube' : 'Instagram')

/** Loads everything an audit needs and runs the analysis. */
export async function loadAudit(log: QueryLog, profileId: number, userId: number) {
  const [[profile], posts, history, [ctx]] = await Promise.all([
    run<AuditProfileRow>(log, 'Profile', `
      SELECT profile_id, platform, username, full_name, biography, category, external_url, is_verified, is_business,
             is_private, followers, following, posts_count, last_scraped_at
        FROM tracked_profiles WHERE profile_id = $1`, [profileId]),
    run<AuditPostRow>(log, 'Posts (newest 60)', `
      SELECT shortcode, post_type, caption, posted_at, likes, comments, views, duration_sec, is_pinned, is_sponsored
        FROM tracked_posts WHERE profile_id = $1
       ORDER BY posted_at DESC LIMIT 60`, [profileId]),
    run<AuditHistoryRow>(log, 'Follower history from repeat audits (weak entity)', `
      SELECT recorded_at, followers FROM tracked_profile_history
       WHERE profile_id = $1 ORDER BY recorded_at`, [profileId]),
    run(log, 'Is it on my watchlist? Is it a socAil creator?', `
      SELECT EXISTS (SELECT 1 FROM watchlist w WHERE w.user_id = $2 AND w.profile_id = $1) AS watching,
             (SELECT w.note FROM watchlist w WHERE w.user_id = $2 AND w.profile_id = $1) AS note,
             (SELECT sa.creator_id FROM social_accounts sa JOIN tracked_profiles tp ON tp.profile_id = $1
               WHERE sa.platform = tp.platform AND LOWER(LTRIM(sa.username, '@')) = tp.username LIMIT 1) AS creator_id`, [profileId, userId]),
  ])
  if (!profile) return null
  return { ...buildAudit(profile, posts, history), watching: !!ctx?.watching, note: ctx?.note ?? null, creator_id: ctx?.creator_id ?? null }
}

/** Concurrent lookups of the same handle share one scrape (double clicks, two tabs, two teammates). */
const inFlight = new Map<string, Promise<{ profileId: number; scraped: IgPublicProfile }>>()

const flightKey = (platform: TrackedPlatform, username: string) => `${platform}:${username.toLowerCase()}`

export function scrapeAndStore(log: QueryLog, username: string, platform: TrackedPlatform = 'Instagram') {
  const key = flightKey(platform, username)
  const running = inFlight.get(key)
  if (running) {
    log.push({ label: 'Joined a lookup already in progress for this handle', sql: `-- waiting for the running ${platform} scrape of @${username}`, ms: 0, rows: 0 })
    return running
  }
  const p = doScrapeAndStore(log, username, platform).finally(() => inFlight.delete(key))
  inFlight.set(key, p)
  return p
}

export const scrapeInProgress = (username: string, platform: TrackedPlatform = 'Instagram') => inFlight.has(flightKey(platform, username))

async function doScrapeAndStore(log: QueryLog, username: string, platform: TrackedPlatform) {
  const t = performance.now()
  const scraped = platform === 'YouTube' ? await scrapeYouTubeChannel(username) : await scrapeInstagramProfile(username)
  const tail = `-- → ${scraped.followers.toLocaleString('en-IN')} ${platform === 'YouTube' ? 'subscribers' : 'followers'} · ${scraped.posts.length} recent ${platform === 'YouTube' ? 'videos' : 'posts'}`
  log.push(platform === 'YouTube'
    ? {
      label: youtubeEnabled() ? 'YouTube Data API v3 (channels + videos)' : 'Apify · youtube-scraper (public data)',
      sql: youtubeEnabled()
        ? `-- GET https://www.googleapis.com/youtube/v3/channels?forHandle=@${scraped.username}\n-- GET …/playlistItems + …/videos?part=snippet,statistics,contentDetails\n${tail}`
        : `-- HTTP POST https://api.apify.com/v2/acts/streamers~youtube-scraper/run-sync-get-dataset-items\n--   { "startUrls": ["https://www.youtube.com/@${scraped.username}"] }\n${tail}`,
      ms: Math.round(performance.now() - t),
      rows: scraped.posts.length,
    }
    : {
      label: 'Apify · instagram-profile-scraper (public data)',
      sql: `-- HTTP POST https://api.apify.com/v2/acts/apify~instagram-profile-scraper/run-sync-get-dataset-items\n--   { "usernames": ["${scraped.username}"] }\n${tail}`,
      ms: Math.round(performance.now() - t),
      rows: scraped.posts.length,
    })
  const profileId = await storeScrape(log, scraped)
  return { profileId, scraped }
}

/** Small guard so one user can't burn the Apify credit: 1 scrape / 8 s per user, daily cap per server. */
const lastScrape = new Map<number, number>()
let day = ''
let used = 0
export function takeScrapeBudget(userId: number): string | null {
  const today = new Date().toISOString().slice(0, 10)
  if (today !== day) { day = today; used = 0 }
  const wait = 8000 - (Date.now() - (lastScrape.get(userId) || 0))
  if (wait > 0) return `One lookup at a time. Try again in ${Math.ceil(wait / 1000)}s`
  if (used >= Number(process.env.APIFY_DAILY_LIMIT || 200)) return 'Daily Instagram lookup limit reached for this server'
  lastScrape.set(userId, Date.now())
  used++
  return null
}
