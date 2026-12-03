'use client'

import Link from 'next/link'
import {
  ArrowRight, ArrowUpRight, TrendingUp, Search, Megaphone, Sparkles, DatabaseZap,
  Flame, Table2, Eye, Zap, Layers, ShieldCheck, Github, ScanSearch, Bot, Users,
  Shuffle, HelpCircle, ClipboardList, Link2, LayoutDashboard, BarChart3, Check, Instagram, Youtube,
} from 'lucide-react'
import { useApi } from '@/lib/useApi'
import { formatNum, formatPct } from '@/lib/format'
import CountUp from '@/components/CountUp'
import SqlPeek from '@/components/SqlPeek'
import Avatar from '@/components/Avatar'
import DeviceShowcase from './_landing/DeviceShowcase'
import CreatorMarquee from './_landing/CreatorMarquee'
import RoleCards from './_landing/RoleCards'
import Logo from '@/components/Logo'

const PROBLEMS = [
  { icon: Shuffle, bg: '#FF6B8A', title: 'Activity is scattered', before: 'Instagram Insights in one app, YouTube Studio in another, deals in WhatsApp and results in spreadsheets.', after: 'Every account, post, campaign and creator in one dashboard — on your laptop and your phone.' },
  { icon: HelpCircle, bg: '#E9FF52', title: 'Numbers without answers', before: 'Likes and views pile up, but nobody can say what is actually working or what to do next.', after: 'Growth trends, best formats, best times to post and AI tips that tell you the next move.' },
  { icon: ClipboardList, bg: '#C9B6FF', title: 'Managing by hand', before: 'Rosters, deliverables and campaign results are tracked manually and checked too late.', after: 'Rosters ranked by growth, campaigns tracked live and alerts the moment something changes.' },
]

const STEPS = [
  { icon: Link2, bg: '#E9FF52', title: 'Bring your accounts', text: 'Add any Instagram profile or YouTube channel. socAil pulls in the profile and posts in seconds.' },
  { icon: LayoutDashboard, bg: '#ABFF57', title: 'See it all in one place', text: 'Followers, views, engagement and growth for every account, side by side on one dashboard.' },
  { icon: BarChart3, bg: '#9ED8FF', title: 'Understand what works', text: 'Top posts, best formats, best times, hashtags that work and audience quality checks.' },
  { icon: TrendingUp, bg: '#FF6B8A', title: 'Manage and grow', text: 'Plan posts, run campaigns, manage your roster and track every result as it happens.' },
]

const FEATURES = [
  { icon: LayoutDashboard, bg: '#E9FF52', title: 'One dashboard', text: 'All your Instagram and YouTube activity together — followers, views, engagement and growth.' },
  { icon: BarChart3, bg: '#2EB8A0', title: 'Growth analytics', text: 'See what grows you: top posts, best formats, best times to post and hashtags that work.' },
  { icon: Users, bg: '#C9B6FF', title: 'Roster management', text: 'Managers see every creator ranked by growth, with alerts when someone spikes or slips.' },
  { icon: Megaphone, bg: '#FF6B8A', title: 'Campaign tracking', text: 'Budgets, deliverables and live results for every creator in a campaign.' },
  { icon: Bot, bg: '#ABFF57', title: 'AI Strategist', text: 'Ask in plain English — what to post, who to sign, what worked. Answers come from your own data.' },
  { icon: ScanSearch, bg: '#9ED8FF', title: 'Profile checks & discovery', text: 'Check any creator in seconds and find fast-growing talent before everyone else.' },
]

export default function HomePage() {
  const { data, queries } = useApi<any>('/api/public/stats')
  const schema = data?.schema
  const breakout = data?.breakout

  return (
    <div className="min-h-screen bg-cream text-ink overflow-x-hidden">
      {/* ── NAV ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-cream/90 backdrop-blur border-b-2 border-ink">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <Link href="/" className="flex items-center gap-2 group" aria-label="socAil home">
            <Logo size="lg" />
          </Link>
          <nav className="hidden md:flex items-center gap-7 text-sm font-bold">
            <a href="#problem" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Why socAil</a>
            <a href="#how" className="hover:underline decoration-4 decoration-yellow underline-offset-4">How it works</a>
            <a href="#features" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Features</a>
            <a href="#roles" className="hover:underline decoration-4 decoration-yellow underline-offset-4">Demo</a>
          </nav>
          <div className="flex items-center gap-2">
            <Link href="/login" className="btn btn-ghost btn-sm">Log in</Link>
            <a href="#roles" className="btn btn-primary btn-sm">Try the demo <ArrowRight size={14} /></a>
          </div>
        </div>
      </header>

      {/* ── HERO ────────────────────────────────────────── */}
      <section className="relative bg-grid">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-20 lg:pt-16 lg:pb-28 grid lg:grid-cols-[1fr_1.1fr] gap-12 lg:gap-10 items-center">
          <div className="relative animate-fade-up">
            <span className="sticker bg-yellow mb-6 -rotate-2">
              <span className="w-2 h-2 rounded-full bg-ink animate-pulse" /> AI-powered growth tracking
            </span>
            <h1 className="h-display text-[3rem] leading-[0.95] sm:text-6xl lg:text-[3.3rem] xl:text-[3.7rem]">
              Track everything.
              <br />
              Know what works.
              <br />
              <span className="highlight">Grow.</span>
            </h1>
            <p className="mt-6 text-lg sm:text-xl font-medium text-ink-muted max-w-xl leading-relaxed">
              socAil tracks every account, post, campaign and creator in one place — and its AI shows you
              what&apos;s working, what isn&apos;t, when to post and what to do next.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a href="#roles" className="btn btn-primary text-base px-6 py-3.5">Try the live demo <ArrowRight size={18} /></a>
              <a href="#how" className="btn btn-yellow text-base px-6 py-3.5">See how it works</a>
            </div>
            <ul className="mt-8 grid sm:grid-cols-2 gap-x-6 gap-y-3 text-sm font-bold">
              {[
                ['Creators', '#ABFF57', 'what to post, and when'],
                ['Managers', '#C9B6FF', "who's growing, who's slipping"],
                ['Brands', '#FF6B8A', 'which creators and campaigns deliver'],
                ['Scouts', '#9ED8FF', "who's breaking out next"],
              ].map(([role, bg, t]) => (
                <li key={role} className="flex items-start gap-2 leading-snug">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide border-2 border-ink rounded-md px-1.5 py-0.5 shrink-0" style={{ background: bg }}>{role}</span>
                  <span className="pt-0.5">{t}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs font-bold text-ink-muted">
              <Instagram size={15} /> Instagram <span className="opacity-40">·</span> <Youtube size={15} /> YouTube <span className="opacity-40">·</span> on laptop and phone
            </div>
          </div>

          <div className="relative pb-10 lg:pb-0">
            <DeviceShowcase />
          </div>
        </div>
      </section>

      {/* ── MARQUEE ─────────────────────────────────────── */}
      <CreatorMarquee creators={data?.creators || []} />

      {/* ── PROBLEM ─────────────────────────────────────── */}
      <section id="problem" className="max-w-7xl mx-auto px-4 sm:px-6 py-20 scroll-mt-20">
        <p className="eyebrow mb-2">The problem</p>
        <h2 className="h-display text-4xl sm:text-5xl leading-tight max-w-3xl">Growth is hard when your data is <span className="highlight">everywhere.</span></h2>
        <p className="mt-4 text-lg font-medium text-ink-muted max-w-2xl">
          Creators, managers, brands and scouts each juggle a pile of apps and spreadsheets. Nobody sees the whole picture — so growth is left to guesswork.
        </p>
        <div className="grid md:grid-cols-3 gap-5 mt-10 stagger">
          {PROBLEMS.map(p => (
            <div key={p.title} className="card p-6 flex flex-col">
              <span className="w-12 h-12 rounded-xl border-2 border-ink flex items-center justify-center shadow-brutal-sm" style={{ background: p.bg }}>
                <p.icon size={22} strokeWidth={2.5} />
              </span>
              <h3 className="font-display font-extrabold text-xl mt-4">{p.title}</h3>
              <p className="text-sm font-medium text-ink-muted mt-2 leading-relaxed">{p.before}</p>
              <div className="mt-auto pt-4">
                <div className="rounded-xl border-2 border-ink bg-lime/60 p-3 text-sm font-semibold leading-snug">
                  <span className="text-[10px] font-extrabold uppercase tracking-wide block mb-1">With socAil</span>{p.after}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ── HOW IT WORKS ────────────────────────────────── */}
      <section id="how" className="bg-ink text-white border-y-2 border-ink scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
          <p className="eyebrow text-white/60 mb-2">How it works</p>
          <h2 className="h-display !text-white text-4xl sm:text-5xl leading-tight">From scattered apps to <span className="highlight !text-ink">one clear view.</span></h2>
          <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-10 stagger">
            {STEPS.map((st, i) => (
              <li key={st.title} className="relative rounded-2xl border-2 border-white/20 p-6 bg-white/[0.04]">
                <span className="absolute top-5 right-5 font-mono font-extrabold text-white/30 text-sm">0{i + 1}</span>
                <span className="w-12 h-12 rounded-xl border-2 border-ink flex items-center justify-center text-ink" style={{ background: st.bg }}>
                  <st.icon size={22} strokeWidth={2.5} />
                </span>
                <h3 className="font-display font-extrabold text-xl mt-4">{st.title}</h3>
                <p className="text-sm font-medium text-white/70 mt-2 leading-relaxed">{st.text}</p>
              </li>
            ))}
          </ol>
          <p className="mt-10 flex items-start gap-3 text-sm font-semibold text-white/75 max-w-3xl">
            <Sparkles size={18} className="text-yellow shrink-0 mt-0.5" />
            Then ask the AI Strategist anything — "who should I sign?", "what should I post next month?" — and get answers built from your own numbers.
          </p>
        </div>
      </section>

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
            Brands, managers, scouts, creators and admins each get a workspace built for their job — all on the same live data.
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
              <p className="eyebrow text-white/60">Spotted by talent discovery</p>
              <h3 className="font-display font-extrabold text-3xl sm:text-4xl mt-1">
                {breakout.creator_name} is the fastest-growing creator on socAil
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

      {/* ── FEATURES ────────────────────────────────────── */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 pb-20 scroll-mt-20">
        <p className="eyebrow mb-2">What you get</p>
        <h2 className="h-display text-4xl sm:text-5xl mb-10">Everything you need to grow, <span className="highlight">in one spot.</span></h2>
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

      {/* ── UNDER THE HOOD (short) ──────────────────────── */}
      <section className="bg-yellow border-y-2 border-ink">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid lg:grid-cols-[1fr_auto] gap-8 items-center">
          <div>
            <p className="eyebrow text-ink mb-2">Under the hood</p>
            <h2 className="h-display text-3xl sm:text-4xl leading-tight">Built on a real relational database.</h2>
            <p className="mt-3 font-medium max-w-2xl">
              Every number on every screen comes from one PostgreSQL database, designed to BCNF, with views, triggers and
              stored functions doing the analytics. Curious? Every page has a{' '}
              <span className="font-mono font-extrabold bg-ink text-yellow px-1.5 rounded">&lt;/&gt;</span> button that shows the exact queries.
            </p>
            <div className="flex flex-wrap gap-2 mt-5">
              <span className="chip bg-paper"><Table2 size={12} /> {schema?.tables ?? '—'} tables</span>
              <span className="chip bg-paper"><Eye size={12} /> {schema?.views ?? '—'} views</span>
              <span className="chip bg-paper"><Zap size={12} /> {schema?.triggers ?? '—'} triggers</span>
              <span className="chip bg-paper"><Layers size={12} /> {schema?.functions ?? '—'} functions</span>
              <span className="chip bg-lime"><ShieldCheck size={12} /> BCNF</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/under-the-hood" className="btn btn-primary"><DatabaseZap size={16} /> Open the database console <ArrowUpRight size={16} /></Link>
            <SqlPeek queries={queries} />
          </div>
        </div>
      </section>

      {/* ── CTA ─────────────────────────────────────────── */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20">
        <div className="card bg-pink p-8 sm:p-12 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-dots opacity-10" aria-hidden />
          <h2 className="relative h-display text-4xl sm:text-6xl text-white [text-shadow:3px_3px_0_#1C1A17]">Stop switching apps. Start growing.</h2>
          <p className="relative text-white font-semibold mt-3 text-lg">Pick a role and try socAil with real-feel Indian creator data — no signup needed.</p>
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
            <Logo dark size="xl" />
            <p className="mt-4 font-display font-bold text-lg">Track everything. Know what works. Grow.</p>
            <p className="text-white/60 text-sm font-medium mt-1">© 2026 socAil · Built on PostgreSQL, Next.js and Supabase</p>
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
          <Github size={12} /> {data?.totals ? `${data.totals.creators} creators · ${formatNum(data.totals.posts)} posts · ${data.totals.campaigns} campaigns` : 'live data'} · made for the project expo
        </div>
      </footer>
    </div>
  )
}
