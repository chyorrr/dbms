// Server-only client for the YouTube Data API v3 (needs YOUTUBE_API_KEY).
const API = 'https://www.googleapis.com/youtube/v3'

export interface YtChannel {
  channelId: string
  title: string
  handle: string
  thumbnail: string | null
  subscribers: number | null
  totalViews: number
  videoCount: number
  uploadsPlaylist: string | null
  description?: string
  country?: string | null
}

export interface YtVideo {
  videoId: string
  title: string
  publishedAt: string
  views: number
  likes: number
  comments: number
  durationSec: number
  description?: string
}

export class YouTubeError extends Error {
  constructor(message: string, public status = 502) {
    super(message)
  }
}

export const youtubeEnabled = () => !!process.env.YOUTUBE_API_KEY

/** Accepts "@handle", "handle", or a youtube.com/@handle URL. */
export function normalizeHandle(input: string) {
  const s = String(input || '').trim()
  const fromUrl = s.match(/youtube\.com\/(@[\w.-]+)/i)?.[1]
  return (fromUrl || s).replace(/^@+/, '').replace(/\/.*$/, '')
}

async function call(path: string, params: Record<string, string>) {
  const key = process.env.YOUTUBE_API_KEY
  if (!key) throw new YouTubeError('YouTube API key is not configured', 501)
  const url = `${API}/${path}?${new URLSearchParams({ ...params, key })}`
  let res: Response
  try {
    res = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) })
  } catch {
    throw new YouTubeError('Could not reach the YouTube API')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const reason = json?.error?.errors?.[0]?.reason || ''
    if (reason === 'quotaExceeded') throw new YouTubeError('YouTube API daily quota used up — try again tomorrow', 429)
    if (/keyInvalid|API_KEY_INVALID/.test(reason + JSON.stringify(json))) throw new YouTubeError('The YouTube API key is invalid', 502)
    if (reason === 'accessNotConfigured') throw new YouTubeError('Enable "YouTube Data API v3" for this API key in Google Cloud', 502)
    throw new YouTubeError(json?.error?.message || `YouTube API error ${res.status}`)
  }
  return json
}

const toInt = (v: unknown) => (v == null ? 0 : parseInt(String(v), 10) || 0)

export async function fetchChannel(handleOrId: string): Promise<YtChannel | null> {
  const h = normalizeHandle(handleOrId)
  if (!h) return null
  const params: Record<string, string> = /^UC[\w-]{22}$/.test(h) ? { id: h } : { forHandle: `@${h}` }
  const json = await call('channels', { part: 'snippet,statistics,contentDetails', ...params })
  const c = json.items?.[0]
  if (!c) return null
  return {
    channelId: c.id,
    title: c.snippet?.title || h,
    handle: (c.snippet?.customUrl || `@${h}`).replace(/^@/, ''),
    thumbnail: c.snippet?.thumbnails?.default?.url || null,
    subscribers: c.statistics?.hiddenSubscriberCount ? null : toInt(c.statistics?.subscriberCount),
    totalViews: toInt(c.statistics?.viewCount),
    videoCount: toInt(c.statistics?.videoCount),
    uploadsPlaylist: c.contentDetails?.relatedPlaylists?.uploads || null,
    description: c.snippet?.description || '',
    country: c.snippet?.country || null,
  }
}

function isoDurationToSec(iso: string) {
  const m = iso?.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/)
  if (!m) return 0
  return toInt(m[1]) * 86400 + toInt(m[2]) * 3600 + toInt(m[3]) * 60 + toInt(m[4])
}

export async function fetchRecentVideos(uploadsPlaylist: string, max = 8): Promise<YtVideo[]> {
  const list = await call('playlistItems', { part: 'contentDetails', playlistId: uploadsPlaylist, maxResults: String(max) })
  const ids: string[] = (list.items || []).map((i: any) => i.contentDetails?.videoId).filter(Boolean)
  if (!ids.length) return []
  const json = await call('videos', { part: 'snippet,statistics,contentDetails', id: ids.join(',') })
  return (json.items || []).map((v: any) => ({
    videoId: v.id,
    title: v.snippet?.title || 'Untitled video',
    publishedAt: v.snippet?.publishedAt,
    views: toInt(v.statistics?.viewCount),
    likes: toInt(v.statistics?.likeCount),
    comments: toInt(v.statistics?.commentCount),
    durationSec: isoDurationToSec(v.contentDetails?.duration),
    description: v.snippet?.description || '',
  }))
}
