import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import {
  BadgeCheck, Users, Eye, Zap, FileText, Flame, TrendingUp, Heart, MessageCircle,
  Briefcase, ArrowUpRight, Trophy, Sparkles, Clock,
} from 'lucide-react'
import Avatar from '@/components/Avatar'
import PlatformBadge, { PLATFORM } from '@/components/PlatformBadge'
import StatusPill from '@/components/StatusPill'
import { formatDate, formatFull, formatNum, formatPct, timeAgo } from '@/lib/format'
import { idFromSlug, loadMediaKit } from './_lib/load'
import ShareBar from './_components/ShareBar'
import GrowthPanel from './_components/GrowthPanel'

export const dynamic = 'force-dynamic'

type Props = { params: { slug: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = idFromSlug(params.slug)
  try {
    const kit = id ? await loadMediaKit(id) : null
    if (!kit) return { title: 'Creator not found · Post.' }
    const p = kit.profile
    const description = `${p.category || 'Creator'} · ${formatNum(p.total_followers)} followers across ${kit.accounts.length} platform${kit.accounts.length === 1 ? '' : 's'} · ${p.avg_engagement_rate}% engagement · ${formatPct(p.growth_90d)} in 90 days. Live media kit on Post.`
    return {
      title: `${p.name} — Media Kit · Post.`,
      description,
      openGraph: { title: `${p.name} — Media Kit`, description, type: 'profile' },
      twitter: { card: 'summary', title: `${p.name} — Media Kit`, description },
    }
  } catch {
    return { title: 'Media Kit · Post.' }
  }
}

const PRINT_CSS = `
@media print {
  .no-print { display: none !important; }
  html, body { background: #fff !important; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  .card { box-shadow: none !important; transform: none !important; }
  .mk-avoid { break-inside: avoid; page-break-inside: avoid; }
  .mk-header { position: static !important; backdrop-filter: none !important; }
  @page { size: A4; margin: 10mm; }
}`

function Tile({ icon: Icon, label, value, sub, accent }: { icon: any; label: string; value: string; sub: React.ReactNode; accent: string }) {
  return (
    <div className="card p-4 sm:p-5 mk-avoid">
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow">{label}</p>
        <span className="w-8 h-8 rounded-lg border-2 border-ink flex items-center justify-center shrink-0" style={{ background: accent }}>
          <Icon size={15} strokeWidth={2.5} />
        </span>
      </div>
      <p className="font-display font-extrabold text-3xl sm:text-[2.2rem] leading-none mt-2 tracking-tight tabular-nums">{value}</p>
      <div className="text-[11px] font-semibold text-ink-muted mt-3 leading-snug">{sub}</div>
    </div>
  )
}

function GrowthChip({ value, label }: { value: number | null | undefined; label: string }) {
  if (value == null) return null
  return (
    <span className={`chip ${value >= 0 ? 'bg-lime text-ink' : 'bg-pink text-white'}`}>
      {value >= 0 ? '▲' : '▼'} {formatPct(Math.abs(value), false)} <span className="font-semibold opacity-70">{label}</span>
    </span>
  )
}

export default async function MediaKitPage({ params }: Props) {
  const id = idFromSlug(params.slug)
  if (!id) notFound()
  const kit = await loadMediaKit(id)
  if (!kit) notFound()
  if (params.slug !== kit.slug) redirect(`/c/${kit.slug}`)

  const p = kit.profile
  const engRatio = p.platform_avg_engagement ? p.avg_engagement_rate / p.platform_avg_engagement : null
  const best = kit.formats[0]
  const maxFormatRate = Math.max(1, ...kit.formats.map(f => f.avg_engagement_rate))
  const breakout = p.growth_90d >= 100
  const topEngager = engRatio !== null && engRatio >= 1.15
  const totalMs = kit._queries.reduce((s, q) => s + q.ms, 0)

  return (
    <div className="min-h-screen bg-cream">
      <style dangerouslySetInnerHTML={{ __html: PRINT_CSS }} />

      {/* ── Top bar ─────────────────────────────────────────── */}
      <header className="mk-header sticky top-0 z-40 bg-cream/90 backdrop-blur border-b-2 border-ink">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 min-h-14 py-2 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 shrink-0">
            <span className="font-display font-extrabold bg-pink text-white px-3 py-0.5 rounded-full border-2 border-ink shadow-[2px_2px_0_0_#1C1A17]">Post.</span>
            <span className="hidden sm:inline font-display font-bold text-sm">Media kit</span>
          </Link>
          <ShareBar queries={kit._queries} />
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-7 sm:py-10 space-y-5 sm:space-y-6">
        {/* ── Hero ─────────────────────────────────────────── */}
        <section className="card overflow-hidden mk-avoid animate-fade-up">
          <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px]">
            <div className="relative p-6 sm:p-8 lg:p-10 bg-paper bg-grid">
              {breakout && (
                <span className="no-print absolute top-5 right-5 sticker bg-pink text-white rotate-6 animate-wiggle hidden sm:inline-flex">
                  <Flame size={12} strokeWidth={3} />Breakout
                </span>
              )}
              <div className="flex items-center gap-4">
                <span className="rounded-full shadow-brutal">
                  <Avatar name={p.name} id={p.creator_id} size={88} />
                </span>
                <div className="min-w-0">
                  <p className="eyebrow">Creator media kit · {new Date().getFullYear()}</p>
                  <span className="sticker bg-lime mt-2"><BadgeCheck size={12} strokeWidth={3} />Verified by Post.</span>
                </div>
              </div>
              <h1 className="h-display text-[2.6rem] leading-[0.95] sm:text-6xl lg:text-7xl mt-5 break-words">{p.name}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-4">
                {p.category && <span className="sticker bg-lavender">{p.category}</span>}
                {topEngager && <span className="sticker bg-yellow"><Trophy size={12} strokeWidth={3} />Top engagement</span>}
              </div>
              {p.bio && <p className="text-base sm:text-lg font-medium text-ink/80 mt-4 max-w-2xl leading-relaxed">{p.bio}</p>}
              <div className="flex flex-wrap gap-2 mt-5">
                {kit.accounts.map(a => (
                  <span key={a.account_id} className="inline-flex items-center gap-2 rounded-full border-2 border-ink bg-paper pl-1 pr-3 py-1">
                    <PlatformBadge platform={a.platform} iconOnly />
                    <span className="text-xs font-bold">@{a.username}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="bg-ink text-white p-6 sm:p-8 flex flex-col justify-between gap-6 border-t-2 lg:border-t-0 lg:border-l-2 border-ink relative overflow-hidden">
              <div className="absolute -right-10 -top-10 w-40 h-40 rounded-full bg-yellow/10" />
              <div className="relative">
                <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/60">Total audience</p>
                <p className="font-display font-extrabold text-6xl sm:text-7xl leading-none text-yellow mt-2 tabular-nums">{formatNum(p.total_followers)}</p>
                <p className="text-sm font-semibold text-white/70 mt-2">{formatFull(p.total_followers)} followers across {kit.accounts.length} platform{kit.accounts.length === 1 ? '' : 's'}</p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <GrowthChip value={p.growth_30d} label="30d" />
                  <GrowthChip value={p.growth_90d} label="90d" />
                </div>
              </div>
              <div className="relative rounded-xl border-2 border-white/20 bg-white/5 px-3.5 py-3 text-xs font-semibold text-white/75 flex items-center gap-2">
                <Clock size={14} className="text-lime shrink-0" />
                <span>Live data · refreshed {timeAgo(p.refreshed_at)}{p.refreshed_at ? ` (${formatDate(p.refreshed_at)})` : ''}</span>
              </div>
            </div>
          </div>
        </section>

        {/* ── Key numbers ─────────────────────────────────────── */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 stagger">
          <Tile icon={Users} label="Followers" value={formatNum(p.total_followers)} accent="#E9FF52"
            sub={<><GrowthChip value={p.growth_30d} label="last 30 days" /></>} />
          <Tile icon={Eye} label="Avg views / post" value={formatNum(p.avg_views)} accent="#9ED8FF"
            sub={<>{formatNum(p.total_views)} total views on tracked posts</>} />
          <Tile icon={Zap} label="Engagement rate" value={`${p.avg_engagement_rate}%`} accent="#FF6B8A"
            sub={engRatio !== null && (
              <span className={`chip text-ink ${engRatio >= 1 ? 'bg-lime' : 'bg-cream'}`}>
                {formatPct((engRatio - 1) * 100, true, 0)} vs platform avg ({p.platform_avg_engagement}%)
              </span>
            )} />
          <Tile icon={FileText} label="Posts tracked" value={String(p.total_posts)} accent="#ABFF57"
            sub={best ? <>Best format: <b className="text-ink">{best.content_type}</b> ({best.avg_engagement_rate}% eng.)</> : 'No posts yet'} />
        </section>

        {/* ── Audience + formats ──────────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-5 sm:gap-6">
          <div className="card p-5 sm:p-6 lg:col-span-3 mk-avoid">
            <p className="eyebrow">Where the audience is</p>
            <h2 className="h-display text-2xl mt-1 mb-5">Audience by platform</h2>
            <div className="space-y-4">
              {kit.accounts.map(a => {
                const color = PLATFORM[a.platform]?.color || '#2EB8A0'
                return (
                  <div key={a.account_id}>
                    <div className="flex items-center gap-3">
                      <PlatformBadge platform={a.platform} iconOnly />
                      <div className="min-w-0 flex-1">
                        <p className="font-bold text-sm truncate">@{a.username}</p>
                        <p className="text-[11px] font-semibold text-ink-muted">{a.platform} · {a.audience_share}% of audience</p>
                      </div>
                      {a.growth_30d != null && (
                        <span className={`chip ${a.growth_30d >= 0 ? 'bg-lime' : 'bg-pink text-white'}`}>{formatPct(a.growth_30d)}</span>
                      )}
                      <p className="font-display font-extrabold text-xl tabular-nums w-20 text-right">{formatNum(a.followers)}</p>
                    </div>
                    <div className="mt-2 h-3 rounded-full border-2 border-ink bg-cream overflow-hidden">
                      <div className="h-full border-r-2 border-ink" style={{ width: `${Math.max(3, a.audience_share)}%`, background: color }} />
                    </div>
                  </div>
                )
              })}
              {kit.accounts.length === 0 && <p className="text-sm text-ink-muted">No linked accounts yet.</p>}
            </div>
          </div>

          <div className="card p-5 sm:p-6 lg:col-span-2 mk-avoid">
            <p className="eyebrow">What lands</p>
            <h2 className="h-display text-2xl mt-1 mb-5">Engagement by format</h2>
            <div className="space-y-3.5">
              {kit.formats.map((f, i) => (
                <div key={f.content_type}>
                  <div className="flex items-center justify-between gap-2 text-sm">
                    <span className="font-bold flex items-center gap-1.5">
                      {f.content_type}
                      {i === 0 && <span className="chip bg-yellow !text-[10px]"><Sparkles size={10} />best</span>}
                    </span>
                    <span className="text-xs font-bold tabular-nums">{f.avg_engagement_rate}% · {formatNum(f.avg_views)} avg views</span>
                  </div>
                  <div className="mt-1.5 h-2.5 rounded-full border-2 border-ink bg-cream overflow-hidden">
                    <div className="h-full" style={{ width: `${(f.avg_engagement_rate / maxFormatRate) * 100}%`, background: i === 0 ? '#E9FF52' : '#C9B6FF' }} />
                  </div>
                  <p className="text-[11px] font-semibold text-ink-muted mt-1">{f.posts} post{f.posts === 1 ? '' : 's'}</p>
                </div>
              ))}
              {kit.formats.length === 0 && <p className="text-sm text-ink-muted">No published posts yet.</p>}
            </div>
          </div>
        </section>

        {/* ── Growth ─────────────────────────────────────────── */}
        {kit.growth.length > 1 && (
          <section className="card p-5 sm:p-6 mk-avoid">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-4">
              <div>
                <p className="eyebrow">Momentum</p>
                <h2 className="h-display text-2xl mt-1">Audience growth · last 6 months</h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <GrowthChip value={p.growth_30d} label="30d" />
                <GrowthChip value={p.growth_90d} label="90d" />
              </div>
            </div>
            <GrowthPanel data={kit.growth} series={kit.platforms} />
          </section>
        )}

        {/* ── Top posts ──────────────────────────────────────── */}
        <section>
          <div className="flex items-end justify-between gap-3 mb-4">
            <div>
              <p className="eyebrow">Proof of work</p>
              <h2 className="h-display text-2xl sm:text-3xl mt-1">Top-performing posts</h2>
            </div>
            <span className="chip bg-paper hidden sm:inline-flex"><TrendingUp size={11} />ranked by engagement score</span>
          </div>
          {kit.topPosts.length === 0 ? (
            <div className="card-flat border-dashed p-8 text-center text-sm font-semibold text-ink-muted bg-paper/60">No published posts yet.</div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 stagger">
              {kit.topPosts.map((post, i) => (
                <article key={post.content_id} className="card card-hover p-5 flex flex-col gap-3 mk-avoid">
                  <div className="flex items-center justify-between gap-2">
                    <span className={`sticker ${i === 0 ? 'bg-yellow' : i === 1 ? 'bg-lavender' : i === 2 ? 'bg-sky' : 'bg-paper'}`}>#{i + 1}</span>
                    <div className="flex items-center gap-1.5">
                      <span className="chip bg-cream">{post.content_type}</span>
                      <PlatformBadge platform={post.platform} />
                    </div>
                  </div>
                  <p className="font-bold leading-snug line-clamp-3">{post.caption || 'Untitled post'}</p>
                  <div className="mt-auto pt-3 border-t-2 border-dashed border-line flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-bold tabular-nums">
                    <span className="flex items-center gap-1"><Eye size={13} />{formatNum(post.views)}</span>
                    <span className="flex items-center gap-1"><Heart size={13} />{formatNum(post.likes)}</span>
                    <span className="flex items-center gap-1"><MessageCircle size={13} />{formatNum(post.comments)}</span>
                    <span className="chip bg-lime ml-auto">{post.engagement_rate}%</span>
                  </div>
                  <p className="text-[11px] font-semibold text-ink-muted -mt-1">@{post.username} · {timeAgo(post.posted_at)}</p>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* ── Collaborations + CTA ───────────────────────────── */}
        <section className="grid grid-cols-1 lg:grid-cols-5 gap-5 sm:gap-6">
          <div className="card p-5 sm:p-6 lg:col-span-3 mk-avoid">
            <p className="eyebrow">Trusted by</p>
            <h2 className="h-display text-2xl mt-1 mb-5">Brand collaborations</h2>
            {kit.collabs.length === 0 ? (
              <div className="rounded-xl border-2 border-dashed border-ink/40 p-6 text-center">
                <Briefcase size={22} className="mx-auto mb-2" />
                <p className="font-display font-extrabold text-lg">Open to a first brand deal</p>
                <p className="text-sm text-ink-muted font-medium mt-1">No completed or live campaigns yet — be the first.</p>
              </div>
            ) : (
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {kit.collabs.map(c => (
                  <li key={c.campaign_id} className="rounded-xl border-2 border-ink bg-paper p-4 shadow-brutal-sm">
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-display font-extrabold text-xl leading-tight">{c.brand_name}</p>
                      <StatusPill status={c.campaign_status === 'Active' ? 'Active' : c.campaign_status} />
                    </div>
                    <p className="text-sm font-bold mt-1.5 leading-snug">{c.campaign_name}</p>
                    <p className="text-[11px] font-semibold text-ink-muted mt-1">
                      {c.industry ? `${c.industry} · ` : ''}{formatDate(c.start_date, { month: 'short', year: 'numeric' })} – {formatDate(c.end_date, { month: 'short', year: 'numeric' })}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="card p-6 sm:p-7 lg:col-span-2 bg-pink text-white flex flex-col justify-between gap-6 relative overflow-hidden mk-avoid">
            <div className="absolute inset-0 bg-dots opacity-10" />
            <div className="relative">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-white/80">Work with me</p>
              <h2 className="font-display font-extrabold text-3xl sm:text-4xl leading-[1.05] mt-2">
                Let&apos;s build your next campaign with {p.name.split(' ')[0]}.
              </h2>
              <p className="text-sm font-medium text-white/85 mt-3">
                Brands on Post. can invite {p.name} to a campaign and track reach live.
              </p>
            </div>
            <div className="relative flex flex-wrap gap-2 no-print">
              <Link href="/login" className="btn btn-yellow">Contact via Post.<ArrowUpRight size={15} /></Link>
              <Link href="/" className="btn btn-ghost">What is Post.?</Link>
            </div>
          </div>
        </section>
      </main>

      {/* ── Footer ─────────────────────────────────────────── */}
      <footer className="border-t-2 border-ink bg-paper mt-6">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs font-semibold text-ink-muted">
          <Link href="/" className="flex items-center gap-2 text-ink">
            Powered by
            <span className="font-display font-extrabold bg-pink text-white px-2.5 py-0.5 rounded-full border-2 border-ink">Post.</span>
          </Link>
          <p className="text-center">
            Every number here is a live PostgreSQL query · {kit._queries.length} queries in {totalMs} ms
          </p>
        </div>
      </footer>
    </div>
  )
}
