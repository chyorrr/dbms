// Server-only client for Apify's Instagram Profile Scraper.
// Works for ANY public Instagram account (no Meta app, no login), which is what makes
// audits, competitor tracking and creator vetting possible. Needs APIFY_API_TOKEN.
//
// What Instagram exposes publicly (and therefore what we can analyse):
//   profile → followers, following, post count, bio, verified, business category
//   posts   → type, caption, likes (null when hidden), comments, timestamp, pinned, duration
// Views are NOT public for most posts, so engagement for scraped accounts is per follower.

const ACTOR = 'apify~instagram-profile-scraper'

export class ApifyError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}

export const apifyEnabled = () => !!process.env.APIFY_API_TOKEN

export type TrackedPlatform = 'Instagram' | 'YouTube'

/** Run an Apify actor synchronously and return its dataset items, with friendly errors. */
export async function runActor(actor: string, input: unknown, what: string): Promise<any[]> {
  const token = process.env.APIFY_API_TOKEN
  if (!token) throw new ApifyError(`Live ${what} data is not configured (APIFY_API_TOKEN missing)`, 501)
  let res: Response
  try {
    res = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?timeout=120`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify(input),
      cache: 'no-store',
      signal: AbortSignal.timeout(150_000),
    })
  } catch (e: any) {
    if (e?.name === 'TimeoutError') throw new ApifyError(`${what} took too long to respond — try again in a minute`, 504)
    throw new ApifyError(`Could not reach the ${what} data provider`)
  }
  if (res.status === 401 || res.status === 403) throw new ApifyError('The Apify token is invalid or out of credit', 502)
  if (res.status === 402) throw new ApifyError('The Apify account is out of credit for this month', 402)
  if (res.status === 429) throw new ApifyError('Too many lookups right now — wait a minute', 429)
  if (!res.ok) throw new ApifyError(`${what} data provider error (${res.status})`)
  const data = await res.json().catch(() => null)
  return Array.isArray(data) ? data : []
}

export interface IgPublicPost {
  shortcode: string
  type: 'Reel' | 'Post' | 'Carousel' | 'Video' | 'Short'
  caption: string
  postedAt: string
  likes: number | null
  comments: number
  views: number | null
  durationSec: number | null
  isPinned: boolean
  isSponsored: boolean
}

/** Same shape for every platform; YouTube maps subscribers → followers, videos → posts, title+description → caption. */
export interface IgPublicProfile {
  platform: TrackedPlatform
  username: string
  fullName: string | null
  biography: string | null
  category: string | null
  externalUrl: string | null
  isVerified: boolean
  isBusiness: boolean
  isPrivate: boolean
  followers: number
  following: number
  postsCount: number
  posts: IgPublicPost[]
}

export function normalizeIgHandle(raw: string) {
  let s = String(raw || '').trim()
  const m = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i)
  if (m) s = m[1]
  return s.replace(/^@+/, '').replace(/\/+$/, '').toLowerCase()
}

export const validIgHandle = (h: string) => /^[a-z0-9._]{1,30}$/.test(h)

export const SPONSORED = /(#ad\b|#sponsored|#paidpartnership|#partner\b|#collab\b|paid partnership|#gifted|#brandambassador|use (my )?code\b|link in bio to shop)/i

const int = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(2147483647, Math.round(n))) : 0
}

function typeOf(p: any): IgPublicPost['type'] {
  if (p.type === 'Sidecar') return 'Carousel'
  if (p.type === 'Video' || p.productType === 'clips') return 'Reel'
  return 'Post'
}

/** Scrapes one public profile + its ~12 latest posts. Takes 10–40 s. */
export async function scrapeInstagramProfile(username: string): Promise<IgPublicProfile> {
  const handle = normalizeIgHandle(username)
  if (!validIgHandle(handle)) throw new ApifyError('That is not a valid Instagram username', 400)

  const data = await runActor(ACTOR, { usernames: [handle] }, 'Instagram')
  const p = data[0] ?? null
  if (!p || p.error || !p.username) {
    const why = String(p?.errorDescription || p?.error || '')
    if (/not found|does not exist|no such/i.test(why) || !p) throw new ApifyError(`@${handle} doesn't exist on Instagram`, 404)
    throw new ApifyError(`Instagram didn't return @${handle}: ${why.slice(0, 120)}`, 502)
  }

  const posts: IgPublicPost[] = (p.latestPosts || [])
    .filter((x: any) => x?.shortCode && x?.timestamp)
    .map((x: any) => {
      const caption = String(x.caption || '')
      const views = x.videoViewCount ?? x.videoPlayCount
      return {
        shortcode: String(x.shortCode),
        type: typeOf(x),
        caption: caption.slice(0, 2200),
        postedAt: new Date(x.timestamp).toISOString(),
        // Instagram returns -1 / null when the creator hides like counts
        likes: x.likesCount == null || Number(x.likesCount) < 0 ? null : int(x.likesCount),
        comments: int(x.commentsCount),
        views: views == null || Number(views) <= 0 ? null : int(views),
        durationSec: x.videoDuration ? Math.round(Number(x.videoDuration)) : null,
        isPinned: !!x.isPinned,
        isSponsored: !!x.isSponsored || !!x.paidPartnership || SPONSORED.test(caption),
      }
    })

  return {
    platform: 'Instagram',
    username: String(p.username).toLowerCase(),
    fullName: p.fullName || null,
    biography: p.biography || null,
    category: p.businessCategoryName || null,
    externalUrl: p.externalUrl || null,
    isVerified: !!p.verified,
    isBusiness: !!p.isBusinessAccount,
    isPrivate: !!p.private,
    followers: int(p.followersCount),
    following: int(p.followsCount),
    postsCount: int(p.postsCount),
    posts,
  }
}
