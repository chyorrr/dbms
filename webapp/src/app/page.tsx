'use client'

import Link from 'next/link'
import {
  TrendingUp,
  Sparkles,
  Layers,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Users,
  BarChart3,
  Search,
} from 'lucide-react'

export default function HomePage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1C1A17] flex flex-col">
      {/* ── REAL SAAS NAVBAR ─────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E8E4DC]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="bg-[#FF6B8A] text-white text-[11px] sm:text-xs font-black px-2.5 sm:px-3 py-0.5 sm:py-1 rounded-full shadow-sm">
              Post.
            </span>
            <span className="font-black text-sm sm:text-lg tracking-tight text-[#1C1A17]">
              Growth Analytics
            </span>
            <span className="hidden sm:inline-block text-[11px] font-bold bg-[#E9FF52] text-[#1C1A17] px-2 py-0.5 rounded-full border border-[#1C1A17]/10">
              DBMS 2026
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-semibold text-[#6B6560]">
            <Link href="#features" className="hover:text-[#1C1A17] transition-colors">
              Features
            </Link>
            <Link href="/dashboard" className="hover:text-[#1C1A17] transition-colors">
              Creator Studio
            </Link>
            <Link href="/discover" className="hover:text-[#1C1A17] transition-colors">
              Talent Scout
            </Link>
            <Link href="/campaigns" className="hover:text-[#1C1A17] transition-colors">
              Campaigns
            </Link>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-bold text-[#1C1A17] px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full hover:bg-[#EAE4D4] transition-colors"
            >
              Log in
            </Link>
            <Link
              href="/signup"
              className="bg-[#1C1A17] text-[#EDE7D6] text-xs sm:text-sm font-black px-3 sm:px-5 py-1.5 sm:py-2.5 rounded-full hover:bg-black shadow-sm transition-all"
            >
              Sign Up
            </Link>
          </div>
        </div>
      </header>

      {/* ── HERO SECTION ─────────────────────────────────────────────── */}
      <section className="relative overflow-hidden pt-12 pb-16 md:pt-20 md:pb-24 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
        <div className="text-center max-w-3xl mx-auto">
          <div className="inline-flex items-center gap-2 bg-white border border-[#E0D9C8] rounded-full px-4 py-1.5 text-xs font-bold text-[#1C1A17] shadow-sm mb-6">
            <Sparkles size={14} className="text-[#2EB8A0]" />
            <span>Centralized Multi-Platform Social Media Intelligence</span>
          </div>

          <h1 className="text-4xl sm:text-5xl md:text-6xl font-black text-[#1C1A17] leading-[1.1] tracking-tight">
            All your socials. <br />
            One happy little{' '}
            <span className="bg-[#E9FF52] rounded-2xl px-3 py-0.5 inline-block border border-[#1C1A17]/10 shadow-sm">
              place.
            </span>
          </h1>

          <p className="mt-6 text-base sm:text-lg text-[#6B6560] leading-relaxed max-w-2xl mx-auto font-medium">
            Stop checking 4 different analytics apps. Bring your YouTube, Instagram, and TikTok data into a single high-performance PostgreSQL database with automated growth tracking and AI intelligence.
          </p>

          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/signup"
              className="w-full sm:w-auto bg-[#1C1A17] text-[#EDE7D6] font-black text-sm px-8 py-4 rounded-full shadow-md hover:bg-black hover:shadow-lg transition-all flex items-center justify-center gap-2"
            >
              <span>Get Started Free</span>
              <ArrowRight size={16} />
            </Link>
            <Link
              href="/dashboard"
              className="w-full sm:w-auto bg-white border-2 border-[#1C1A17] text-[#1C1A17] font-black text-sm px-8 py-3.5 rounded-full hover:bg-[#FAF8F5] transition-all text-center"
            >
              Live Demo Dashboard
            </Link>
          </div>

          <div className="mt-6 flex items-center justify-center gap-6 text-xs text-[#6B6560] font-semibold">
            <span className="flex items-center gap-1.5">
              <CheckCircle2 size={14} className="text-[#2EB8A0]" /> No credit card needed
            </span>
            <span className="flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-[#2EB8A0]" /> 3NF &amp; BCNF Normalized
            </span>
            <span className="flex items-center gap-1.5">
              <Users size={14} className="text-[#2EB8A0]" /> 5 Role RBAC
            </span>
          </div>
        </div>

        {/* ── LIVE INTERACTIVE DASHBOARD PREVIEW CARD ───────────────── */}
        <div className="mt-14 max-w-4xl mx-auto bg-white rounded-3xl border border-[#E0D9C8] shadow-2xl p-6 sm:p-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#F0EDE8] gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#6B6560]">
                Live Platform Snapshot
              </span>
              <div className="flex items-baseline gap-3 mt-1">
                <p className="text-4xl sm:text-5xl font-black text-[#1C1A17] tracking-tight">
                  248,600
                </p>
                <span className="bg-[#ABFF57] text-[#1C1A17] text-xs font-black px-2.5 py-1 rounded-full">
                  ↑ 18.4% this month
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <span className="bg-[#FFE0E8] text-[#FF6B8A] text-xs font-bold px-3 py-1.5 rounded-full">
                📸 Instagram (162.4K)
              </span>
              <span className="bg-[#FDECEA] text-[#E85546] text-xs font-bold px-3 py-1.5 rounded-full">
                ▶️ YouTube (74.9K)
              </span>
              <span className="bg-[#1C1A17] text-white text-xs font-bold px-3 py-1.5 rounded-full">
                ♪ TikTok (11.3K)
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 text-center">
            <div className="bg-[#FAF8F5] rounded-2xl p-4 border border-[#E8E4DC]">
              <p className="text-xs text-[#6B6560] font-semibold uppercase">Total Views</p>
              <p className="text-2xl font-black text-[#1C1A17] mt-1">1,240,000</p>
              <p className="text-[11px] text-[#2EB8A0] font-bold mt-1">↑ +34.1K weekly</p>
            </div>
            <div className="bg-[#FAF8F5] rounded-2xl p-4 border border-[#E8E4DC]">
              <p className="text-xs text-[#6B6560] font-semibold uppercase">Average Likes</p>
              <p className="text-2xl font-black text-[#1C1A17] mt-1">48,200</p>
              <p className="text-[11px] text-[#2EB8A0] font-bold mt-1">↑ 4.8% engagement</p>
            </div>
            <div className="bg-[#FAF8F5] rounded-2xl p-4 border border-[#E8E4DC]">
              <p className="text-xs text-[#6B6560] font-semibold uppercase">Active Brand Deals</p>
              <p className="text-2xl font-black text-[#1C1A17] mt-1">2.6M Reach</p>
              <p className="text-[11px] text-[#FF6B8A] font-bold mt-1">Spotify &amp; Nike</p>
            </div>
          </div>

          {/* AI Insight Highlight Banner */}
          <div className="mt-6 bg-[#E9FF52] rounded-2xl p-4 border border-[#1C1A17]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-3">
              <span className="text-2xl">💡</span>
              <div>
                <p className="text-xs font-black text-[#1C1A17]">AI Content Recommendation</p>
                <p className="text-xs text-[#1C1A17]/80 mt-0.5">
                  Reels posted Thursdays at 18:00 GMT drive 34% higher share velocity. Pitching to Spotify Radar recommended.
                </p>
              </div>
            </div>
            <Link
              href="/insights"
              className="text-xs font-black text-[#1C1A17] underline hover:opacity-75 whitespace-nowrap"
            >
              View all insights →
            </Link>
          </div>
        </div>
      </section>

      {/* ── FEATURES SECTION ─────────────────────────────────────────── */}
      <section id="features" className="py-16 bg-[#EDE7D6] border-y border-[#E0D9C8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-3xl font-black text-[#1C1A17] tracking-tight">
              Built for Creators, Managers &amp; Brands
            </h2>
            <p className="text-sm text-[#6B6560] mt-2 font-medium">
              A comprehensive relational DBMS architecture engineered according to academic specifications.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#FFE0E8] flex items-center justify-center text-xl mb-4">
                <Layers className="text-[#FF6B8A]" size={24} />
              </div>
              <h3 className="font-black text-lg text-[#1C1A17]">Multi-Channel Feed</h3>
              <p className="text-xs text-[#6B6560] leading-relaxed mt-2">
                Unify YouTube videos, Instagram reels, and TikTok posts with normalized engagement metrics in one relational schema.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#E8FFD4] flex items-center justify-center text-xl mb-4">
                <TrendingUp className="text-[#4B7B1E]" size={24} />
              </div>
              <h3 className="font-black text-lg text-[#1C1A17]">Growth Trajectories</h3>
              <p className="text-xs text-[#6B6560] leading-relaxed mt-2">
                Keep historical follower snapshots over time with SQL window functions calculating exact delta velocity.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#E0F7F3] flex items-center justify-center text-xl mb-4">
                <Search className="text-[#2EB8A0]" size={24} />
              </div>
              <h3 className="font-black text-lg text-[#1C1A17]">Head-to-Head Compare</h3>
              <p className="text-xs text-[#6B6560] leading-relaxed mt-2">
                Scout creators across genres and compare engagement, reach, and active channels in a side-by-side matrix.
              </p>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-[#FFF9C4] flex items-center justify-center text-xl mb-4">
                <Sparkles className="text-[#B5991A]" size={24} />
              </div>
              <h3 className="font-black text-lg text-[#1C1A17]">AI Insights Engine</h3>
              <p className="text-xs text-[#6B6560] leading-relaxed mt-2">
                Transform complex database aggregations into clear recommendations on posting times, hashtags, and sponsorships.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────── */}
      <footer className="mt-auto bg-[#1C1A17] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs text-white/60">
          <div>
            <p className="text-white font-bold text-sm">Social Media Intelligence &amp; Growth Analytics Platform</p>
            <p className="mt-1">DBMS Mini Project 2026 • Normalized in BCNF / 3NF</p>
          </div>
          <div className="text-center md:text-right">
            <p className="text-white/80 font-medium">Team Members:</p>
            <p className="mt-0.5">Naik Harsh (24B-CO-038) • Johniton Mascarenhas (24B-CO-027) • Shreya Upadhayay (24B-CO-060)</p>
          </div>
        </div>
      </footer>
    </div>
  )
}
