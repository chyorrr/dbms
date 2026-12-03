// Instagram profile audit — pure functions over rows from tracked_profiles / tracked_posts.
// Grew out of insta-ai's processor (hook types, keyword lift) and adds what creators,
// managers and brands actually decide on: engagement vs the tier norm, audience-quality
// red flags, posting discipline, sponsored-post performance, a 0–100 score and a rate estimate.

export interface AuditProfileRow {
  profile_id: number
  platform?: string
  username: string
  full_name: string | null
  biography: string | null
  category: string | null
  external_url: string | null
  is_verified: boolean
  is_business: boolean
  is_private: boolean
  followers: number
  following: number
  posts_count: number
  last_scraped_at: string
}

export interface AuditPostRow {
  shortcode: string
  post_type: string
  caption: string | null
  posted_at: string
  likes: number | null
  comments: number
  views: number | null
  duration_sec?: number | null
  is_pinned: boolean
  is_sponsored: boolean
}

export interface AuditHistoryRow { recorded_at: string; followers: number }

// YouTube: typical MEDIAN engagement per VIEW ((likes + comments) / views) by subscriber tier.
// Big channels earn more passive views, so the ratio falls with size. Rule-of-thumb values.
export const YT_TIERS = [
  { name: 'Nano', min: 0, max: 10_000, benchmark: 5.0 },
  { name: 'Micro', min: 10_000, max: 100_000, benchmark: 4.0 },
  { name: 'Mid-tier', min: 100_000, max: 500_000, benchmark: 3.2 },
  { name: 'Macro', min: 500_000, max: 1_000_000, benchmark: 2.6 },
  { name: 'Mega', min: 1_000_000, max: 10_000_000, benchmark: 2.0 },
  { name: 'Celebrity', min: 10_000_000, max: Infinity, benchmark: 1.6 },
]

// Typical MEDIAN Instagram engagement rate ((likes + comments) / followers) by follower tier.
// Rule-of-thumb values consistent with 2024–25 industry reports; used for "vs the norm" only.
export const TIERS = [
  { name: 'Nano', min: 0, max: 10_000, benchmark: 4.0 },
  { name: 'Micro', min: 10_000, max: 50_000, benchmark: 2.4 },
  { name: 'Mid-tier', min: 50_000, max: 100_000, benchmark: 1.8 },
  { name: 'Macro', min: 100_000, max: 500_000, benchmark: 1.4 },
  { name: 'Mega', min: 500_000, max: 1_000_000, benchmark: 1.1 },
  { name: 'Celebrity', min: 1_000_000, max: Infinity, benchmark: 0.9 },
]
export const tierOf = (followers: number, platform = 'Instagram') => {
  const list = platform === 'YouTube' ? YT_TIERS : TIERS
  return list.find(t => followers < t.max) || list[list.length - 1]
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const STOP = new Set(('about above after again against their there these those would could should which while where every other because before being below between your yours youre ourselves itself '
  + 'this that with from have will what when just like into been were they them then than more most some such only over very also make made here time much many need know dont cant thats').split(' '))

const r1 = (n: number) => Math.round(n * 10) / 10
const r2 = (n: number) => Math.round(n * 100) / 100
const sum = (a: number[]) => a.reduce((s, x) => s + x, 0)
const mean = (a: number[]) => (a.length ? sum(a) / a.length : 0)
export function median(a: number[]) {
  if (!a.length) return 0
  const s = [...a].sort((x, y) => x - y)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2
}
const cv = (a: number[]) => {
  const m = mean(a)
  if (a.length < 3 || m === 0) return 0
  return Math.sqrt(mean(a.map(x => (x - m) ** 2))) / m
}

/** insta-ai's hook classifier, extended with POV / How-to / emoji-led openers. */
export function hookType(caption: string | null) {
  const first = (caption || '').split('\n')[0].trim()
  if (!first) return 'No caption'
  if (/^pov\b/i.test(first)) return 'POV'
  if (first.includes('?')) return 'Question'
  if (/^(how to|how i|why|what)\b/i.test(first)) return 'How-to / Why'
  if (/^\d/.test(first)) return 'List / Number'
  if (/^\p{Extended_Pictographic}/u.test(first)) return 'Emoji-led'
  if (first.length < 40) return 'Short & punchy'
  return 'Story / Statement'
}

const lengthBucket = (c: string | null) => {
  const n = (c || '').length
  return n < 60 ? 'Short (<60 chars)' : n < 300 ? 'Medium (60–300)' : 'Long (300+)'
}

const durationBucket = (sec: number | null | undefined) => {
  if (!sec) return 'Unknown'
  return sec <= 60 ? 'Under 1 min' : sec <= 480 ? '1–8 min' : sec <= 900 ? '8–15 min' : sec <= 1800 ? '15–30 min' : '30 min +'
}

const firstLine = (c: string | null) => (c || '').split('\n')[0]

const hashtagsOf = (c: string | null) => [...new Set(((c || '').match(/#[\p{L}\p{N}_]+/gu) || []).map(h => h.toLowerCase()))]

function groupBy<T>(rows: T[], key: (r: T) => string) {
  const m = new Map<string, T[]>()
  for (const r of rows) {
    const k = key(r)
    m.set(k, [...(m.get(k) || []), r])
  }
  return m
}

function roundMoney(n: number) {
  if (n < 10_000) return Math.round(n / 500) * 500
  if (n < 100_000) return Math.round(n / 1000) * 1000
  return Math.round(n / 5000) * 5000
}

export function buildAudit(profile: AuditProfileRow, allPosts: AuditPostRow[], history: AuditHistoryRow[]) {
  const yt = profile.platform === 'YouTube'
  const followers = Math.max(1, profile.followers)
  const tier = tierOf(profile.followers, profile.platform)
  const now = Date.now()
  const unit = yt ? 'video' : 'post'

  // Analyse the last 120 days of posts we have; pinned posts are old showcase posts, so leave them out.
  // YouTube: very fresh videos are still collecting views, so skip uploads younger than 2 days.
  const posts = allPosts
    .filter(p => !p.is_pinned || allPosts.length <= 4)
    .filter(p => now - new Date(p.posted_at).getTime() <= 120 * 86400_000 || allPosts.length <= 6)
    .filter(p => !yt || now - new Date(p.posted_at).getTime() >= 2 * 86400_000 || allPosts.length <= 4)
    .map(p => ({
      ...p,
      // YouTube: per view (views are public). Instagram: per follower (views mostly hidden).
      er: p.likes == null ? null
        : yt ? (p.views ? (100 * (p.likes + p.comments)) / p.views : null)
          : (100 * (p.likes + p.comments)) / followers,
      hook: hookType(p.caption),
      length: yt ? durationBucket(p.duration_sec) : lengthBucket(p.caption),
      tags: hashtagsOf(p.caption),
      dow: new Date(new Date(p.posted_at).getTime() + 330 * 60_000).getUTCDay(),
      hourIst: new Date(new Date(p.posted_at).getTime() + 330 * 60_000).getUTCHours(),
    }))
  const rated = posts.filter(p => p.er != null) as (typeof posts[number] & { er: number })[]
  const ers = rated.map(p => p.er)
  const medianEr = r2(median(ers))
  const avgEr = r2(mean(ers))
  const likes = rated.map(p => p.likes as number)
  const comments = posts.map(p => p.comments)

  // Cadence
  const times = posts.map(p => new Date(p.posted_at).getTime()).sort((a, b) => b - a)
  const spanDays = times.length > 1 ? Math.max(1, (times[0] - times[times.length - 1]) / 86400_000) : 0
  const postsPerWeek = times.length > 1 ? r1((times.length - 1) / (spanDays / 7)) : 0
  const gaps = times.slice(1).map((t, i) => (times[i] - t) / 86400_000)
  const daysSinceLastPost = times.length ? Math.floor((now - times[0]) / 86400_000) : null
  const regularity = cv(gaps)

  // Quality signals
  const commentsPer100Likes = sum(likes) ? r2((100 * sum(rated.map(p => p.comments))) / sum(likes)) : null
  const erVolatility = r2(cv(ers))
  const hiddenLikesPct = posts.length ? Math.round((100 * posts.filter(p => p.likes == null).length) / posts.length) : 0
  const sponsored = rated.filter(p => p.is_sponsored)
  const organic = rated.filter(p => !p.is_sponsored)
  const sponsoredPct = posts.length ? Math.round((100 * posts.filter(p => p.is_sponsored).length) / posts.length) : 0
  const sponsoredEr = sponsored.length ? r2(median(sponsored.map(p => p.er))) : null
  const organicEr = organic.length ? r2(median(organic.map(p => p.er))) : null
  const viral = rated.filter(p => medianEr > 0 && p.er >= 3 * medianEr).length
  const ffRatio = profile.following ? r1(profile.followers / profile.following) : null

  // Reach (YouTube): median views per upload ÷ subscribers. Shorts and long-form are judged separately.
  const viewsOf = (rows: typeof posts) => rows.map(p => p.views).filter((v): v is number => v != null && v > 0)
  const longForm = posts.filter(p => p.post_type !== 'Short')
  const shorts = posts.filter(p => p.post_type === 'Short')
  const medianViews = Math.round(median(viewsOf(longForm.length ? longForm : posts)))
  const medianShortViews = shorts.length ? Math.round(median(viewsOf(shorts))) : null
  const viewRate = yt && profile.followers ? r1((100 * medianViews) / profile.followers) : null

  const breakdown = (key: (p: typeof rated[number]) => string, min = 1) =>
    [...groupBy(rated, key)].map(([k, rows]) => ({
      key: k,
      posts: rows.length,
      median_er: r2(median(rows.map(r => r.er))),
      median_views: Math.round(median(rows.map(r => r.views || 0))),
      avg_likes: Math.round(mean(rows.map(r => r.likes as number))),
      avg_comments: Math.round(mean(rows.map(r => r.comments))),
      lift: medianEr ? Math.round((median(rows.map(r => r.er)) / medianEr - 1) * 100) : 0,
    })).filter(x => x.posts >= min).sort((a, b) => b.median_er - a.median_er)

  const formats = breakdown(p => p.post_type)
  const hooks = breakdown(p => p.hook)
  const lengths = breakdown(p => p.length)
  const days = breakdown(p => DAYS[p.dow])
  const slots = breakdown(p => (p.hourIst < 6 ? 'Night (00–06)' : p.hourIst < 12 ? 'Morning (06–12)' : p.hourIst < 17 ? 'Afternoon (12–17)' : p.hourIst < 21 ? 'Evening (17–21)' : 'Late (21–24)'))

  // Hashtags and caption keywords: insta-ai's "lift vs the account average", min 2 posts
  const tagRows = new Map<string, number[]>()
  const wordRows = new Map<string, number[]>()
  for (const p of rated) {
    p.tags.forEach(t => tagRows.set(t, [...(tagRows.get(t) || []), p.er]))
    // YouTube descriptions are full of links and sponsor reads, so topics come from the title only
    const words = new Set((yt ? firstLine(p.caption) : p.caption || '').toLowerCase().replace(/#[\p{L}\p{N}_]+/gu, ' ').replace(/[^\p{L}\s]/gu, ' ').split(/\s+/)
      .filter(w => w.length >= 5 && !STOP.has(w)))
    words.forEach(w => wordRows.set(w, [...(wordRows.get(w) || []), p.er]))
  }
  const lifts = (m: Map<string, number[]>) => [...m]
    .filter(([, v]) => v.length >= 2)
    .map(([k, v]) => ({ key: k, posts: v.length, lift: medianEr ? Math.round((median(v) / medianEr - 1) * 100) : 0 }))
    .sort((a, b) => b.lift - a.lift)
  const hashtags = lifts(tagRows).slice(0, 10)
  const keywordLift = lifts(wordRows)
  const keywords = { winning: keywordLift.filter(k => k.lift >= 15).slice(0, 6), losing: keywordLift.filter(k => k.lift <= -15).slice(-5).reverse() }

  const byEr = [...rated].sort((a, b) => b.er - a.er)
  const card = (p: typeof rated[number]) => ({
    shortcode: p.shortcode, type: p.post_type, caption: (yt ? firstLine(p.caption) : p.caption || '').slice(0, 220), posted_at: p.posted_at,
    likes: p.likes, comments: p.comments, views: p.views, er: r2(p.er), hook: p.hook, sponsored: p.is_sponsored,
  })

  // Growth from repeat audits (tracked_profile_history, the weak entity)
  const hist = [...history].sort((a, b) => +new Date(a.recorded_at) - +new Date(b.recorded_at))
  let growth: { days: number; change: number; pct: number; per_month_pct: number } | null = null
  if (hist.length >= 2) {
    const first = hist[0]
    const last = hist[hist.length - 1]
    const d = (+new Date(last.recorded_at) - +new Date(first.recorded_at)) / 86400_000
    if (d >= 1 && first.followers > 0) {
      const pct = (100 * (last.followers - first.followers)) / first.followers
      growth = { days: Math.round(d), change: last.followers - first.followers, pct: r2(pct), per_month_pct: r2((pct / d) * 30) }
    }
  }

  // ── Red flags / strengths ─────────────────────────────────────────────
  const flags: { level: 'risk' | 'watch' | 'good'; text: string }[] = []
  const vsBench = tier.benchmark ? medianEr / tier.benchmark : 0
  const perWhat = yt ? 'per view' : ''
  if (profile.is_private) flags.push({ level: 'risk', text: 'Private account — posts cannot be audited.' })
  if (rated.length && vsBench < 0.35) flags.push({ level: 'risk', text: `Median engagement ${medianEr}% ${perWhat} is far below the ${tier.name} norm (${tier.benchmark}%). ${yt ? 'Viewers watch but rarely like or comment, typical of bought or recommended-only views.' : 'Typical of inactive or inflated followers.'}` })
  else if (rated.length && vsBench < 0.7) flags.push({ level: 'watch', text: `Engagement ${medianEr}% ${perWhat} is below the ${tier.name} norm of ${tier.benchmark}%.` })
  else if (rated.length && vsBench >= 1.5) flags.push({ level: 'good', text: `Engagement ${medianEr}% ${perWhat} is ${r1(vsBench)}× the ${tier.name} norm. The audience genuinely responds.` })
  if (yt && viewRate != null && longForm.length >= 3) {
    if (viewRate < 2 && profile.followers > 10_000) flags.push({ level: 'risk', text: `A typical video reaches only ${viewRate}% of subscribers (${medianViews.toLocaleString('en-IN')} views on ${profile.followers.toLocaleString('en-IN')} subs). Most subscribers are inactive or bought.` })
    else if (viewRate < 6 && profile.followers > 10_000) flags.push({ level: 'watch', text: `Videos reach ${viewRate}% of subscribers. The subscriber count overstates real reach; price on views, not subs.` })
    else if (viewRate >= 25) flags.push({ level: 'good', text: `A typical video gets views equal to ${viewRate}% of subscribers. Strong reach beyond the subscriber base.` })
  }
  if (yt && medianShortViews != null && shorts.length >= 2 && longForm.length >= 2 && medianShortViews > 3 * medianViews) {
    flags.push({ level: 'watch', text: `Shorts get ${Math.round(medianShortViews / Math.max(1, medianViews))}× the views of long videos. Reach comes from Shorts; long-form integrations will see far less.` })
  }
  if (commentsPer100Likes != null && commentsPer100Likes < 0.4 && profile.followers > 5000) flags.push({ level: 'watch', text: `Only ${commentsPer100Likes} comments per 100 likes. Likes without conversation can mean a passive or purchased audience.` })
  if (commentsPer100Likes != null && commentsPer100Likes > 15) flags.push({ level: 'watch', text: `${commentsPer100Likes} comments per 100 likes is unusually high. Check for giveaways or comment pods.` })
  if (ffRatio != null && profile.following > 1000 && ffRatio < 1.5) flags.push({ level: 'watch', text: `Follows ${profile.following.toLocaleString('en-IN')} accounts (ratio ${ffRatio}). A follow-for-follow pattern inflates follower counts.` })
  if (erVolatility > 1.1 && rated.length >= 6) flags.push({ level: 'watch', text: `Results swing a lot (volatility ${erVolatility}). A few viral posts carry the average; use the median when pricing.` })
  if (sponsoredPct >= 40) flags.push({ level: 'watch', text: `${sponsoredPct}% of recent ${unit}s look sponsored. Ad-heavy ${yt ? 'channels' : 'feeds'} tire audiences.` })
  if (sponsoredEr != null && organicEr != null && sponsored.length >= 2 && sponsoredEr < 0.6 * organicEr) flags.push({ level: 'watch', text: `Sponsored ${unit}s get ${sponsoredEr}% vs ${organicEr}% organic. Brand content underperforms here.` })
  if (sponsoredEr != null && organicEr != null && sponsored.length >= 2 && sponsoredEr >= 0.9 * organicEr) flags.push({ level: 'good', text: `Sponsored ${unit}s hold up (${sponsoredEr}% vs ${organicEr}% organic). The audience accepts brand content.` })
  if (daysSinceLastPost != null && daysSinceLastPost > 30) flags.push({ level: 'risk', text: `No ${unit} in ${daysSinceLastPost} days. The ${yt ? 'channel' : 'account'} looks dormant.` })
  if (hiddenLikesPct >= 50) flags.push({ level: 'watch', text: `Like counts are hidden on ${hiddenLikesPct}% of ${unit}s, so engagement is only partly measurable.` })
  const goodCadence = yt ? 1.5 : 3
  if (postsPerWeek >= goodCadence) flags.push({ level: 'good', text: `${yt ? 'Uploads' : 'Posts'} ${postsPerWeek}× a week. Consistent output keeps reach up.` })

  // ── Score ─────────────────────────────────────────────────────────────
  // YouTube splits the 35 engagement points: 20 for engagement per view, 15 for reach (views ÷ subs).
  const engagementPart = yt
    ? [
      { label: 'Engagement per view', max: 20, score: rated.length ? Math.round(20 * Math.min(1, vsBench / 1.5)) : 0, note: `${medianEr}% vs ${tier.benchmark}% ${tier.name} norm` },
      { label: 'Reach (views ÷ subs)', max: 15, score: viewRate == null ? 0 : Math.round(15 * Math.min(1, viewRate / 25)), note: viewRate == null ? 'no view data' : `median ${medianViews.toLocaleString('en-IN')} views = ${viewRate}% of subs` },
    ]
    : [{ label: 'Engagement vs tier', max: 35, score: rated.length ? Math.round(35 * Math.min(1, vsBench / 1.5)) : 0, note: `${medianEr}% vs ${tier.benchmark}% ${tier.name} norm` }]
  const parts = [
    ...engagementPart,
    { label: 'Posting consistency', max: 20, score: Math.round(12 * Math.min(1, postsPerWeek / goodCadence) + (gaps.length >= 3 ? 8 * Math.max(0, 1 - regularity / 1.5) : 4)), note: `${postsPerWeek} ${unit}s/week` },
    { label: 'Recency', max: 10, score: daysSinceLastPost == null ? 0 : daysSinceLastPost <= (yt ? 10 : 7) ? 10 : daysSinceLastPost <= (yt ? 21 : 14) ? 6 : daysSinceLastPost <= 30 ? 3 : 0, note: daysSinceLastPost == null ? `no ${unit}s` : `last ${unit} ${daysSinceLastPost}d ago` },
    { label: 'Audience quality', max: 20, score: Math.max(0, 20 - 6 * flags.filter(f => f.level === 'risk').length - 3 * flags.filter(f => f.level === 'watch' && !/sponsored|Like counts|Shorts get/i.test(f.text)).length), note: commentsPer100Likes != null ? `${commentsPer100Likes} comments / 100 likes` : 'not measurable' },
    { label: 'Growth', max: 15, score: growth ? Math.round(15 * Math.min(1, Math.max(0, (growth.per_month_pct + 1) / 6))) : 8, note: growth ? `${growth.per_month_pct >= 0 ? '+' : ''}${growth.per_month_pct}% / month (tracked ${growth.days}d)` : 'audit again later to measure' },
  ]
  const score = Math.min(100, sum(parts.map(p => p.score)))
  const grade = score >= 80 ? 'A' : score >= 65 ? 'B' : score >= 50 ? 'C' : score >= 35 ? 'D' : 'E'

  // ── Rate estimate (INR) ──
  // Instagram: expected engagements × cost-per-engagement band.
  // YouTube:   expected views × a ₹ CPM band (integration inside a video, dedicated video, Short),
  //            nudged up or down by how engaged those viewers are vs the tier norm.
  type RateItem = { label: string; range: [number, number] }
  let rate: { items: RateItem[]; basis: string; expected_engagements: number; expected_views: number | null } | null = null
  if (rated.length && yt) {
    const quality = Math.max(0.7, Math.min(1.3, vsBench || 1))
    const cpm = (views: number, lo: number, hi: number, floor: number): [number, number] =>
      [roundMoney(Math.max(floor, (views / 1000) * lo * quality)), roundMoney(Math.max(floor * 2, (views / 1000) * hi * quality))]
    const items: RateItem[] = [
      { label: 'Integration (60–90 s)', range: cpm(medianViews, 400, 1000, 5000) },
      { label: 'Dedicated video', range: cpm(medianViews, 1000, 2500, 15000) },
    ]
    if (medianShortViews) items.push({ label: 'Short', range: cpm(medianShortViews, 150, 400, 3000) })
    rate = {
      items,
      basis: `about ${medianViews.toLocaleString('en-IN')} expected views per video × a typical ₹ CPM band, adjusted for how engaged viewers are`,
      expected_engagements: Math.round((medianViews * medianEr) / 100),
      expected_views: medianViews,
    }
  } else if (rated.length) {
    const expectedEngagements = (followers * medianEr) / 100
    const est = (lo: number, hi: number, floor: number): [number, number] => [roundMoney(Math.max(floor, expectedEngagements * lo)), roundMoney(Math.max(floor * 2, expectedEngagements * hi))]
    const reelBoost = Math.max(0.8, Math.min(1.5, (formats.find(f => f.key === 'Reel')?.median_er || medianEr) / (medianEr || 1)))
    rate = {
      items: [
        { label: 'Reel', range: est(3 * reelBoost, 7 * reelBoost, 1500) },
        { label: 'Feed post', range: est(2, 5, 1000) },
        { label: 'Story', range: est(0.7, 1.8, 500) },
      ],
      basis: `about ${Math.round(expectedEngagements).toLocaleString('en-IN')} expected interactions per post × a typical ₹ cost-per-engagement band`,
      expected_engagements: Math.round(expectedEngagements),
      expected_views: null,
    }
  }

  // ── What to do next ──
  const best = (rows: { key: string; posts: number; lift: number }[], min = 2) => rows.filter(x => x.posts >= min)[0]
  const actions: string[] = []
  const bf = best(formats)
  // On YouTube, Shorts always earn more likes per view, so format advice comes from views (flags + length below)
  if (!yt && bf && formats.length > 1 && bf.lift > 10) actions.push(`${bf.key}s are the best format (+${bf.lift}% vs the median ${unit}). Shift the mix toward them.`)
  if (yt) {
    const byViews = [...lengths].filter(l => l.posts >= 2 && l.key !== 'Unknown').sort((a, b) => b.median_views - a.median_views)[0]
    if (byViews && lengths.length > 1) actions.push(`${byViews.key} videos pull the most views (median ${byViews.median_views.toLocaleString('en-IN')}). Plan the next uploads around that length.`)
  }
  const bh = best(hooks)
  if (bh && bh.lift > 10) actions.push(`"${bh.key}" ${yt ? 'titles' : 'openers'} lift engagement ${bh.lift}%. ${yt ? 'Write more titles' : 'Start more captions'} that way.`)
  const bd = best(days)
  if (bd && bd.lift > 10) actions.push(`${bd.key} ${unit}s do ${bd.lift}% better than the typical ${unit}. Put the strongest idea there.`)
  const bs = best(slots)
  if (bs && bs.lift > 10) actions.push(`${bs.key} IST is the strongest slot (+${bs.lift}%).`)
  if (keywords.winning[0]) actions.push(`Topics around "${keywords.winning.slice(0, 3).map(k => k.key).join('", "')}" outperform. Build a series on them.`)
  if (yt ? postsPerWeek < 0.7 : postsPerWeek < 2) actions.push(yt ? `Only ${postsPerWeek} uploads a week. One video a week plus Shorts keeps the channel in recommendations.` : `Only ${postsPerWeek} posts a week. Moving to 3+ is the cheapest growth lever.`)

  return {
    profile: { ...profile, platform: yt ? 'YouTube' : 'Instagram', tier: tier.name, benchmark_er: tier.benchmark },
    sample: { posts_analysed: posts.length, with_likes: rated.length, span_days: Math.round(spanDays) },
    metrics: {
      median_er: medianEr, avg_er: avgEr, vs_benchmark: r2(vsBench),
      avg_likes: Math.round(mean(likes)), avg_comments: Math.round(mean(comments)),
      comments_per_100_likes: commentsPer100Likes, er_volatility: erVolatility,
      posts_per_week: postsPerWeek, days_since_last_post: daysSinceLastPost,
      sponsored_pct: sponsoredPct, sponsored_er: sponsoredEr, organic_er: organicEr,
      hidden_likes_pct: hiddenLikesPct, viral_posts: viral, follower_following_ratio: ffRatio,
      median_views: medianViews || null, median_short_views: medianShortViews, view_rate: viewRate,
    },
    score, grade, parts, flags, actions,
    formats, hooks, lengths, days, slots, hashtags, keywords,
    top_posts: byEr.slice(0, 3).map(card),
    weak_posts: byEr.slice(-3).reverse().map(card),
    growth,
    history: hist.map(h => ({ at: h.recorded_at, followers: h.followers })),
    rate,
  }
}

export type Audit = ReturnType<typeof buildAudit>
