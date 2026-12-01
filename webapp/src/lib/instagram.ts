// Server-only client for the Instagram API with Instagram Login (graph.instagram.com).
// Needs INSTAGRAM_ACCESS_TOKEN: a long-lived token for YOUR OWN Creator/Business account,
// generated in the Meta developer dashboard. It is read-only and expires after 60 days.
const API = 'https://graph.instagram.com/v22.0'

export interface IgProfile {
  userId: string
  username: string
  name: string | null
  picture: string | null
  followers: number
  mediaCount: number
}

export interface IgMedia {
  id: string
  caption: string
  contentType: 'Reel' | 'Carousel' | 'Post'
  timestamp: string
  likes: number
  comments: number
  views: number
  saves: number
  shares: number
}

export class InstagramError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}

export const instagramEnabled = () => !!process.env.INSTAGRAM_ACCESS_TOKEN

async function call(path: string, params: Record<string, string> = {}) {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN
  if (!token) throw new InstagramError('Instagram access token is not configured', 501)
  let res: Response
  try {
    res = await fetch(`${API}/${path}?${new URLSearchParams({ ...params, access_token: token })}`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    })
  } catch {
    throw new InstagramError('Could not reach the Instagram API')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.error) {
    const e = json.error || {}
    if (e.code === 190) throw new InstagramError('The Instagram access token expired or was revoked — generate a new one', 401)
    if (e.code === 4 || e.code === 17 || e.code === 32) throw new InstagramError('Instagram API rate limit hit — wait a few minutes', 429)
    throw new InstagramError(e.message || `Instagram API error ${res.status}`)
  }
  return json
}

const toInt = (v: unknown) => (v == null ? 0 : parseInt(String(v), 10) || 0)

let cachedProfile: { at: number; profile: IgProfile } | null = null

export async function fetchIgProfile(fresh = false): Promise<IgProfile> {
  if (!fresh && cachedProfile && Date.now() - cachedProfile.at < 10 * 60_000) return cachedProfile.profile
  const j = await call('me', { fields: 'user_id,username,name,profile_picture_url,followers_count,media_count' })
  const profile: IgProfile = {
    userId: String(j.user_id || j.id),
    username: String(j.username || ''),
    name: j.name || null,
    picture: j.profile_picture_url || null,
    followers: toInt(j.followers_count),
    mediaCount: toInt(j.media_count),
  }
  cachedProfile = { at: Date.now(), profile }
  return profile
}

/** The username the token belongs to — only that account can be synced live. Never throws. */
export async function tokenUsername(): Promise<string | null> {
  if (!instagramEnabled()) return null
  try {
    return (await fetchIgProfile()).username.toLowerCase()
  } catch {
    return null
  }
}

function typeOf(m: any): IgMedia['contentType'] {
  if (m.media_product_type === 'REELS') return 'Reel'
  if (m.media_type === 'CAROUSEL_ALBUM') return 'Carousel'
  return 'Post'
}

/** Insights (views/saves/shares) need the instagram_business_manage_insights scope — missing ones become 0. */
async function insightsFor(id: string) {
  try {
    const j = await call(`${id}/insights`, { metric: 'views,saved,shares' })
    const get = (name: string) => toInt(j.data?.find((d: any) => d.name === name)?.values?.[0]?.value)
    return { views: get('views'), saves: get('saved'), shares: get('shares') }
  } catch {
    return { views: 0, saves: 0, shares: 0 }
  }
}

export async function fetchIgMedia(limit = 8): Promise<IgMedia[]> {
  const j = await call('me/media', {
    fields: 'id,caption,media_type,media_product_type,timestamp,like_count,comments_count',
    limit: String(limit),
  })
  const items: any[] = j.data || []
  const insights = await Promise.all(items.map(m => insightsFor(m.id)))
  return items.map((m, i) => ({
    id: String(m.id),
    caption: (m.caption || '(no caption)').slice(0, 500),
    contentType: typeOf(m),
    timestamp: m.timestamp,
    likes: toInt(m.like_count),
    comments: toInt(m.comments_count),
    ...insights[i],
  }))
}
