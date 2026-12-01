'use client'

import Link from 'next/link'
import {
  ArrowRight, ArrowUpRight, TrendingUp, FileText, Search, Megaphone, Sparkles, DatabaseZap,
  Flame, Table2, Eye, Zap, Layers, ShieldCheck, Github,
} from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct } from '@/lib/format'
import CountUp from '@/components/CountUp'
import SqlCode from '@/components/SqlCode'
import SqlPeek from '@/components/SqlPeek'
import Avatar from '@/components/Avatar'
import LiveTicker from './_landing/LiveTicker'
import CreatorMarquee from './_landing/CreatorMarquee'
import RoleCards from './_landing/RoleCards'

const VIEW_SNIPPET = `-- newest metric snapshot per post — no double counting
CREATE VIEW view_latest_metrics AS
SELECT DISTINCT ON (em.content_id)
       em.content_id, em.views, em.likes, em.saves,
       fn_engagement_score(em.likes, em.comments,
                           em.shares, em.saves) AS engagement_score
  FROM engagement_metrics em
 ORDER BY em.content_id, em.recorded_at DESC;`

const FEATURES = [
  { icon: TrendingUp, bg: '#ABFF57', title: 'Growth tracking', text: 'Follower snapshots in a weak entity, month-over-month deltas with the LAG() window function.' },
  { icon: FileText, bg: '#E9FF52', title: 'Content analytics', text: 'Every post ranked by a weighted engagement score with DENSE_RANK() — globally and per creator.' },
  { icon: Search, bg: '#C9B6FF', title: 'Talent discovery', text: 'A&R scouts find unsigned creators sorted by 90-day growth from a stored function.' },
  { icon: Megaphone, bg: '#FF6B8A', title: 'Brand campaigns', text: 'Campaign status is derived from dates. A trigger blocks joining a campaign that has ended.' },
  { icon: Sparkles, bg: '#9ED8FF', title: 'AI insights', text: 'Recommendations generated from aggregate queries over your own posts and growth history.' },
  { icon: DatabaseZap, bg: '#2EB8A0', title: 'SQL transparency', text: 'Hit “SQL” on any page to see the exact queries that produced it — with real timings.' },
]

export default function HomePage() {
  const { data, error, queries } = useApi<any>('/api/public/stats')
  const schema = data?.schema
  const breakout = data?.breakout

  return (
    <div className="min-h-screen bg-cream text-ink overflow-x-hidden">
      {/* ── NAV ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur border-b-2 border-ink">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 group">
            <span className="font-display font-extrabold text-xl bg-pink text-white px-3.5 py-0.5 rounded-full border-2 border-ink shadow-brutal-sm group-hover:-rotate-3 transition-transform">Post.</span>
            <span className="hidden sm:inline font-display font-bold">Growth OS</span>
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-bold">
            <a href="#roles" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Demo roles</a>
            <a href="#sql" className="hover:underline decoration-4 decoration-yellow underline-offset-4">The database</a>
            <a href="#features" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Features</a>
            <Link href="/under-the-hood" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Under the hood</Link>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost btn-sm">Log in</Link>
            <a href="#roles" className="btn btn-primary btn-sm">Try the demo <ArrowRight size={14} /></a>
          </div>
        </div>
      </header>

      {/* ── HERO ────────────────────────────────────────── */}
      <section className="relative bg-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-[1.15fr_1fr] gap-12 items-center">
          <div className="relative animate-fade-up">
            <span className="sticker bg-yellow mb-6 -rotate-2">
              <span className="w-2 h-2 rounded-full bg-ink animate-pulse" /> DBMS Mini Project · 2026
            </span>
            <h1 className="h-display text-[3.2rem] leading-[0.95] sm:text-7xl lg:text-[5.6rem]">
              Every platform.
              <br />
              One <span className="highlight">database.</span>
            </h1>
            <p className="mt-6 text-lg sm:text-xl font-medium text-ink-muted max-w-xl leading-relaxed">
              Instagram, YouTube and TikTok analytics for creators, managers, talent scouts and brands —
              built on a <b className="text-ink">BCNF-normalized PostgreSQL</b> schema with views, triggers and window functions doing the real work.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a href="#roles" className="btn btn-primary text-base px-6 py-3.5">Pick a role &amp; explore <ArrowRight size={18} /></a>
              <Link href="/under-the-hood" className="btn btn-yellow text-base px-6 py-3.5"><DatabaseZap size={18} /> See the SQL</Link>
            </div>
            <div className="mt-8 flex flex-wrap gap-2">
              <span className="chip bg-paper"><Table2 size={12} /> {schema?.tables ?? '—'} tables</span>
              <span className="chip bg-paper"><Eye size={12} /> {schema?.views ?? '—'} views</span>
              <span className="chip bg-paper"><Zap size={12} /> {schema?.triggers ?? '—'} triggers</span>
              <span className="chip bg-paper"><Layers size={12} /> {schema?.functions ?? '—'} functions</span>
              <span className="chip bg-lime"><ShieldCheck size={12} /> BCNF</span>
            </div>
          </div>

          <div className="relative">
            <span className="hidden sm:inline-flex sticker bg-lime absolute -top-5 -left-6 z-10 animate-float [--r:-8deg]">real data</span>
            <span className="hidden sm:inline-flex sticker bg-pink text-white absolute -bottom-5 -right-3 z-10 animate-float [--r:6deg] [animation-delay:1.5s]">no fake numbers</span>
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-2xl bg-yellow border-2 border-ink" aria-hidden />
            <div className="relative"><LiveTicker stats={data} error={error} /></div>
          </div>
        </div>
      </section>

      {/* ── MARQUEE ─────────────────────────────────────── */}
      <CreatorMarquee creators={data?.creators || []} />

      {/* ── ROLES ───────────────────────────────────────── */}
      <section id="roles" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 scroll-mt-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <p className="eyebrow mb-2">One click · no signup</p>
            <h2 className="h-display text-4xl sm:text-5xl leading-tight">
              Pick a role, see a <span className="highlight">different app.</span>
            </h2>
          </div>
          <p className="text-sm font-semibold text-ink-muted max-w-sm">
            Five roles share one schema. Each login runs a JOIN across <code className="font-mono text-ink">users ⋈ roles ⋈ creators / managers / a_r_professionals</code> to decide what you can see.
          </p>
        </div>
        <RoleCards />
        <p className="mt-12 text-center text-sm font-semibold text-ink-muted">
          Want more accounts? <Link href="/login" className="underline decoration-2 text-ink">All demo logins</Link> · password <code className="font-mono bg-yellow px-1.5 rounded border border-ink">password123</code>
        </p>
      </section>

      {/* ── BREAKOUT ────────────────────────────────────── */}
      {breakout && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
          <div className="card bg-ink text-white p-6 sm:p-10 grid md:grid-cols-[auto_1fr_auto] gap-6 md:gap-10 items-center relative overflow-hidden">
            <div className="absolute -right-10 -top-10 w-56 h-56 rounded-full bg-pink/30 blur-3xl" aria-hidden />
            <div className="relative">
              <Avatar name={breakout.creator_name} id={breakout.creator_id} size={96} />
              <span className="sticker bg-pink text-white absolute -bottom-3 -right-6 -rotate-6"><Flame size={12} />Breakout</span>
            </div>
            <div className="relative">
              <p className="eyebrow text-white/60">Detected by fn_creator_growth_pct()</p>
              <h3 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">
                {breakout.creator_name} is the fastest-growing creator on Post.
              </h3>
              <p className="text-white/70 font-medium mt-2">
                {breakout.category} · {breakout.is_managed ? 'signed to a manager' : <b className="text-yellow">still unsigned</b>} · {formatPct(breakout.engagement_rate, false)} engagement rate.
                {' '}From {formatNum(breakout.first_snapshot)} to {formatNum(breakout.followers)} followers.
              </p>
            </div>
            <div className="relative grid grid-cols-2 md:grid-cols-1 gap-3">
              <div className="rounded-xl border-2 border-white/20 px-4 py-3">
                <p className="font-display font-extrabold text-4xl text-lime"><CountUp value={breakout.growth_90d_pct} format={n => `+${Math.round(n)}%`} /></p>
                <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">90-day growth</p>
              </div>
              <div className="rounded-xl border-2 border-white/20 px-4 py-3">
                <p className="font-display font-extrabold text-4xl text-yellow"><CountUp value={breakout.growth_30d_pct} format={n => `+${Math.round(n)}%`} /></p>
                <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">last 30 days</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ── SQL ─────────────────────────────────────────── */}
      <section id="sql" className="bg-yellow border-y-2 border-ink scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <p className="eyebrow text-ink mb-2">Built on real SQL</p>
            <h2 className="h-display text-4xl sm:text-5xl leading-tight">The database is the product.</h2>
            <p className="mt-4 font-medium text-lg leading-relaxed">
              13 ER entities and 3 many-to-many bridges become 16 tables in BCNF. Analytics run inside PostgreSQL as views,
              stored functions and triggers — the app just asks questions.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-8 stagger">
              {[
                ['Tables', schema?.tables, Table2],
                ['Views', schema?.views, Eye],
                ['Triggers', schema?.triggers, Zap],
                ['Functions', schema?.functions, Layers],
              ].map(([label, v, Icon]: any) => (
                <div key={label} className="card p-4">
                  <Icon size={18} />
                  <p className="font-display font-extrabold text-4xl mt-2 leading-none">{v ?? '—'}</p>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink-muted mt-1">{label}</p>
                </div>
              ))}
            </div>
            <div className="flex flex-wrap gap-3 mt-8">
              <Link href="/under-the-hood" className="btn btn-primary">Open the live DB console <ArrowUpRight size={16} /></Link>
              <SqlPeek queries={queries} label="SQL for this page" />
            </div>
          </div>
          <div className="relative">
            <span className="sticker bg-pink text-white absolute -top-4 right-6 z-10 rotate-3">view_latest_metrics</span>
            <div className="border-2 border-ink rounded-2xl shadow-brutal-lg overflow-hidden">
              <div className="bg-ink flex items-center gap-1.5 px-4 py-2.5 border-b border-white/10">
                <span className="w-3 h-3 rounded-full bg-pink" /><span className="w-3 h-3 rounded-full bg-yellow" /><span className="w-3 h-3 rounded-full bg-lime" />
                <span className="ml-3 text-[11px] font-mono text-white/50">schema.sql</span>
              </div>
              <SqlCode sql={VIEW_SNIPPET} className="rounded-none text-[13px] p-5" />
            </div>
          </div>
        </div>
      </section>

      {/* ── FEATURES ────────────────────────────────────── */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 scroll-mt-20">
        <p className="eyebrow mb-2">What it does</p>
        <h2 className="h-display text-4xl sm:text-5xl mb-10">Six features, <span className="highlight">one schema.</span></h2>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5 stagger">
          {FEATURES.map(f => (
            <div key={f.title} className="card card-hover p-6">
              <span className="w-12 h-12 rounded-xl border-2 border-ink flex items-center justify-center shadow-brutal-sm" style={{ background: f.bg }}>
                <f.icon size={22} strokeWidth={2.5} />
              </span>
              <h3 className="font-display font-extrabold text-xl mt-4">{f.title}</h3>
              <p className="text-sm font-medium text-ink-muted mt-2 leading-relaxed">{f.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-20">
        <div className="card bg-pink p-8 sm:p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-dots opacity-10" aria-hidden />
          <h2 className="relative h-display text-4xl sm:text-6xl text-white [text-shadow:3px_3px_0_#1C1A17]">Go on. Poke the database.</h2>
          <p className="relative text-white font-semibold mt-3 text-lg">Every click is a real query against PostgreSQL.</p>
          <div className="relative mt-8 flex flex-col sm:flex-row gap-3 justify-center">
            <a href="#roles" className="btn btn-yellow text-base px-6 py-3.5">Try a demo role <ArrowRight size={18} /></a>
            <Link href="/signup" className="btn btn-ghost text-base px-6 py-3.5">Create an account</Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ──────────────────────────────────────── */}
      <footer className="bg-ink text-white border-t-2 border-ink">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid md:grid-cols-[1fr_auto] gap-8 items-end">
          <div>
            <span className="font-display font-extrabold text-2xl bg-pink text-white px-4 py-1 rounded-full border-2 border-white/20">Post.</span>
            <p className="mt-4 font-display font-bold text-lg">Social Media Intelligence &amp; Growth Analytics Platform</p>
            <p className="text-white/60 text-sm font-medium mt-1">DBMS Mini Project 2026 · PostgreSQL · Next.js · Supabase</p>
          </div>
          <div>
            <p className="eyebrow text-white/50 mb-3">Built by</p>
            <ul className="space-y-2">
              {[
                ['Johniton Mascarenhas', '24B-CO-027'],
                ['Naik Harsh', '24B-CO-038'],
                ['Shreya Upadhayay', '24B-CO-060'],
              ].map(([n, roll]) => (
                <li key={roll} className="flex items-center gap-3">
                  <Avatar name={n} size={30} />
                  <span className="font-bold text-sm">{n}</span>
                  <span className="font-mono text-xs text-yellow">{roll}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-xs text-white/40 font-semibold flex items-center justify-center gap-2">
          <Github size={12} /> 16 tables · {data?.totals ? `${formatNum(data.totals.metric_snapshots + data.totals.growth_snapshots)} time-series rows` : 'live data'} · made for the project expo
        </div>
      </footer>
    </div>
  )
}
