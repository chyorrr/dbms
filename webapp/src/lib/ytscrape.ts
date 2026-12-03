// Public YouTube channel data for audits — any channel, no OAuth.
//   • YOUTUBE_API_KEY set  → YouTube Data API v3 (free quota, ~1 s)
//   • otherwise            → Apify streamers~youtube-scraper with APIFY_API_TOKEN (~30–60 s)
// Unlike Instagram, YouTube shows views on every video, so engagement is measured per VIEW
// and reach as views ÷ subscribers.
import { ApifyError, SPONSORED, runActor, type IgPublicPost, type IgPublicProfile } from './apify'
import { fetchChannel, fetchRecentVideos, youtubeEnabled, YouTubeError } from './youtube'

const ACTOR = 'streamers~youtube-scraper'

/** Accepts @handle, handle, youtube.com/@handle, youtube.com/channel/UC… or a bare UC… channel id. */
export function normalizeYtHandle(raw: string) {
  const s = String(raw || '').trim()
  const id = s.match(/(?:youtube\.com\/channel\/)?(UC[\w-]{22})\b/)?.[1]
  if (id) return id // channel ids are case-sensitive
  const fromUrl = s.match(/youtube\.com\/@([\w.-]+)/i)?.[1] || s.match(/youtube\.com\/(?:c|user)\/([\w.-]+)/i)?.[1]
  return (fromUrl || s).replace(/^@+/, '').replace(/[/?#].*$/, '').toLowerCase()
}

export const validYtHandle = (h: string) => /^UC[\w-]{22}$/.test(h) || /^[a-z0-9._-]{3,30}$/.test(h)

// YouTube integrations are rarely hashtagged, so also look for sponsor read phrasing in descriptions.
const YT_SPONSORED = /(sponsored by|\bsponsor(ed|ship)?\b|thanks? (to )?\S+ for (sponsoring|supporting)|partnered with|in partnership with|paid promotion|use (my )?code\b|promo code|coupon code|affiliate link|\b\d{1,2}% off\b|#ad\b|#sponsored)/i

const int = (v: unknown) => {
  const n = Number(v)
  return Number.isFinite(n) ? Math.max(0, Math.min(2147483647, Math.round(n))) : 0
}

const hms = (s: string | null | undefined) => {
  if (!s) return null
  const parts = String(s).split(':').map(Number)
  if (parts.some(n => !Number.isFinite(n))) return null
  return parts.reduce((acc, n) => acc * 60 + n, 0)
}

const caption = (title: string, description: string) => `${title}\n${(description || '').slice(0, 2000)}`

export async function scrapeYouTubeChannel(input: string): Promise<IgPublicProfile> {
  const handle = normalizeYtHandle(input)
  if (!validYtHandle(handle)) throw new ApifyError('Enter a YouTube handle like @mkbhd or a channel link', 400)
  return youtubeEnabled() ? viaDataApi(handle) : viaApify(handle)
}

async function viaDataApi(handle: string): Promise<IgPublicProfile> {
  try {
    const ch = await fetchChannel(handle)
    if (!ch) throw new ApifyError(`@${handle} doesn't exist on YouTube`, 404)
    const videos = ch.uploadsPlaylist ? await fetchRecentVideos(ch.uploadsPlaylist, 20) : []
    return {
      platform: 'YouTube',
      username: ch.handle.toLowerCase(),
      fullName: ch.title,
      biography: ch.description || null,
      category: ch.country ? `Channel · ${ch.country}` : 'Channel',
      externalUrl: `https://www.youtube.com/@${ch.handle}`,
      isVerified: false, // not exposed by the Data API
      isBusiness: false,
      isPrivate: false,
      followers: int(ch.subscribers),
      following: 0,
      postsCount: int(ch.videoCount),
      posts: videos.map((v): IgPublicPost => ({
        shortcode: v.videoId,
        // The Data API has no Shorts flag; Shorts are vertical and at most 3 minutes
        type: v.durationSec > 0 && v.durationSec <= 180 && /#shorts?\b/i.test(v.title + ' ' + (v.description || '')) ? 'Short'
          : v.durationSec > 0 && v.durationSec <= 60 ? 'Short' : 'Video',
        caption: caption(v.title, v.description || ''),
        postedAt: new Date(v.publishedAt).toISOString(),
        likes: v.likes || null,
        comments: v.comments,
        views: v.views || null,
        durationSec: v.durationSec || null,
        isPinned: false,
        isSponsored: YT_SPONSORED.test(v.description || '') || SPONSORED.test(v.title),
      })),
    }
  } catch (e: any) {
    if (e instanceof YouTubeError) throw new ApifyError(e.message, e.status)
    throw e
  }
}

async function viaApify(handle: string): Promise<IgPublicProfile> {
  const url = /^UC/.test(handle) ? `https://www.youtube.com/channel/${handle}` : `https://www.youtube.com/@${handle}`
  const items = await runActor(ACTOR, {
    startUrls: [{ url }],
    // Each video is a page load for the scraper; 10 + 4 keeps a lookup around 30–60 s.
    // (With YOUTUBE_API_KEY set the Data API path above is used instead: ~1 s, 20 videos.)
    maxResults: 10,       // latest long-form videos
    maxResultsShorts: 4,  // latest Shorts
    maxResultStreams: 0,
  }, 'YouTube')
  const rows = items.filter(x => x && x.id && x.date && !x.error)
  const first = rows[0] || items.find(x => x?.channelName)
  if (!first || (!first.channelName && !first.channelUsername)) {
    throw new ApifyError(`@${handle} doesn't exist on YouTube or has no public videos`, 404)
  }
  const username = String(first.channelUsername || handle).replace(/^@/, '').toLowerCase()
  return {
    platform: 'YouTube',
    username,
    fullName: first.channelName || null,
    biography: first.channelDescription || null,
    category: first.channelLocation ? `Channel · ${first.channelLocation}` : 'Channel',
    externalUrl: `https://www.youtube.com/@${username}`,
    isVerified: !!first.isChannelVerified,
    isBusiness: false,
    isPrivate: false,
    followers: int(first.numberOfSubscribers),
    following: 0,
    postsCount: int(first.channelTotalVideos),
    posts: rows.map((v): IgPublicPost => {
      const description = String(v.text || '')
      return {
        shortcode: String(v.id),
        type: v.type === 'shorts' ? 'Short' : 'Video',
        caption: caption(String(v.title || 'Untitled video'), description),
        postedAt: new Date(v.date).toISOString(),
        likes: v.likes == null ? null : int(v.likes),
        comments: int(v.commentsCount),
        views: v.viewCount ? int(v.viewCount) : null,
        durationSec: hms(v.duration),
        isPinned: false,
        isSponsored: !!v.isPaidContent || YT_SPONSORED.test(description) || SPONSORED.test(String(v.title || '')),
      }
    }),
  }
}
