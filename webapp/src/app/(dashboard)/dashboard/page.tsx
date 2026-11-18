'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import GrowthChart from '@/components/GrowthChart'
import InsightCard from '@/components/InsightCard'
import StatCard from '@/components/StatCard'
import PlatformBadge from '@/components/PlatformBadge'
import { Sparkles, ArrowUpRight, TrendingUp, RefreshCw } from 'lucide-react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(2) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(Math.round(n))
}

export default function DashboardPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState('1M')

  useEffect(() => {
    fetch('/api/dashboard')
      .then(r => r.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const chartData = data?.growth || []
  const platforms = Array.from(new Set<string>(chartData.map((d: any) => d.platform)))

  const chartFormatted = (() => {
    const byDate: Record<string, Record<string, number>> = {}
    chartData.forEach((d: any) => {
      if (!byDate[d.date]) byDate[d.date] = {}
      byDate[d.date][d.platform] = d.follower_count
    })
    return Object.entries(byDate).map(([date, vals]) => ({ date, ...vals }))
  })()

  const engagementByType = data?.engagementByType || []
  const maxViews = Math.max(...engagementByType.map((e: any) => Number(e.views) || 0), 1)

  const topContent = data?.topContent || []
  const latestInsights = data?.insights || []
  const accounts = data?.accounts || []

  return (
    <div className="space-y-6">
      {/* ── TOP HEADER / WELCOME ROW ───────────────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E8E4DC]">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
            Creator Intelligence Studio
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Aggregated cross-platform analytics for Harsha Naik (24B-CO-038)
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="text-xs bg-white border border-[#E8E4DC] px-3 py-1.5 rounded-full font-bold text-[#1C1A17] shadow-sm">
            Q3 Performance
          </span>
          <button
            onClick={() => window.location.reload()}
            className="flex items-center gap-1.5 bg-[#2EB8A0] text-white text-xs font-bold px-3.5 py-1.5 rounded-full hover:bg-[#259b86] shadow-sm transition-colors"
          >
            <RefreshCw size={12} />
            <span>Sync DBMS</span>
          </button>
        </div>
      </div>

      {/* ── STATS ROW (4 Columns on Desktop, 2 on Tablet, 1 on Mobile) ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          label="Total Reach"
          value={loading ? '248.6K' : formatNum(data?.totalFollowers || 248600)}
          delta="+18.4% month"
          deltaType="up"
        />
        <StatCard
          label="Average Likes"
          value={loading ? '48.2K' : formatNum(data?.avgLikes || 48200)}
          delta="+8.2% rate"
          deltaType="up"
        />
        <StatCard
          label="Total Impressions"
          value={loading ? '1.24M' : formatNum(data?.totalViews || 1240000)}
          delta="+34.1K weekly"
          deltaType="up"
        />
        <StatCard
          label="Published Content"
          value={loading ? '28' : data?.contentCount || 28}
          delta="Across 3 channels"
        />
      </div>

      {/* ── MIDDLE ROW: GROWTH CHART + ENGAGEMENT BARS ───────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Growth Line Chart (3 cols on desktop) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 gap-2 border-b border-[#F5F2EC]">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A]">
                Follower Trajectory Over Time
              </h2>
              <p className="text-xs text-[#6B6560]">Historical multi-platform snapshot progression</p>
            </div>
            <div className="flex gap-1 bg-[#F5F2EC] p-1 rounded-xl self-start sm:self-auto">
              {['1W', '1M', '3M', 'All'].map(p => (
                <button
                  key={p}
                  onClick={() => setPeriod(p)}
                  className={`text-xs px-2.5 py-1 rounded-lg font-bold transition-all ${
                    period === p ? 'bg-[#1C1A17] text-[#EDE7D6] shadow-sm' : 'text-[#6B6560] hover:text-[#1A1A1A]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-4">
            <GrowthChart
              data={chartFormatted}
              platforms={platforms.length > 0 ? platforms : ['YouTube', 'Instagram', 'TikTok']}
              height={230}
            />
          </div>
        </div>

        {/* Content Type Breakdown (2 cols on desktop) */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm flex flex-col justify-between">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A]">
              Engagement by Format
            </h2>
            <p className="text-xs text-[#6B6560]">Views distribution across content categories</p>

            <div className="mt-5 space-y-4">
              {engagementByType.map((item: any) => {
                const pct = Math.round((Number(item.views) / maxViews) * 100)
                const colors: Record<string, string> = {
                  Reel: '#FF6B8A',
                  Video: '#2EB8A0',
                  Short: '#ABFF57',
                  Post: '#E9FF52',
                }
                return (
                  <div key={item.content_type}>
                    <div className="flex justify-between text-xs font-bold mb-1.5">
                      <span className="text-[#1A1A1A]">{item.content_type}s</span>
                      <span className="text-[#6B6560] tabular-nums font-semibold">
                        {formatNum(Number(item.views))} views
                      </span>
                    </div>
                    <div className="h-2.5 bg-[#F5F2EC] rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: colors[item.content_type] || '#2EB8A0',
                        }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>

          {/* Quick Sponsor Pill */}
          <div className="mt-6 p-4 bg-[#E9FF52] rounded-2xl border border-[#1C1A17]/15">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-black text-[#1C1A17]">Spotify Radar Sponsor Match</p>
                <p className="text-[11px] text-[#1C1A17]/80">Status: Active Campaign • 2.6M Target</p>
              </div>
              <Link href="/campaigns/1" className="text-xs font-black underline text-[#1C1A17]">
                View →
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── BOTTOM ROW: TOP POSTS TABLE + CONNECTED ACCOUNTS & AI ─────── */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Top Content (3 cols) */}
        <div className="lg:col-span-3 bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#F5F2EC]">
            <div>
              <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A]">Top Performing Content</h2>
              <p className="text-xs text-[#6B6560]">Ranked by SQL engagement score</p>
            </div>
            <Link href="/content" className="text-xs text-[#2EB8A0] font-bold hover:underline flex items-center gap-1">
              <span>All posts</span>
              <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[#6B6560] border-b border-[#E8E4DC]">
                  <th className="text-left pb-2 font-bold uppercase tracking-wider">Post / Caption</th>
                  <th className="text-left pb-2 font-bold uppercase tracking-wider">Platform</th>
                  <th className="text-right pb-2 font-bold uppercase tracking-wider">Views</th>
                  <th className="text-right pb-2 font-bold uppercase tracking-wider">Likes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F2EC]">
                {topContent.slice(0, 4).map((post: any) => (
                  <tr key={post.content_id} className="hover:bg-[#FAF8F5] transition-colors">
                    <td className="py-3 pr-3">
                      <Link href={`/content/${post.content_id}`} className="font-bold text-[#1A1A1A] hover:text-[#2EB8A0] block truncate max-w-[220px]">
                        {post.caption || 'Untitled post'}
                      </Link>
                      <span className="text-[10px] text-[#6B6560]">{post.content_type}</span>
                    </td>
                    <td className="py-3">
                      <PlatformBadge platform={post.platform} size="sm" />
                    </td>
                    <td className="py-3 text-right font-bold tabular-nums text-[#1A1A1A]">
                      {formatNum(post.views || 0)}
                    </td>
                    <td className="py-3 text-right font-semibold tabular-nums text-[#2EB8A0]">
                      {formatNum(post.likes || 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* AI Insights & Social Accounts (2 cols) */}
        <div className="lg:col-span-2 space-y-4">
          {/* Social Channels */}
          <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 shadow-sm">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs uppercase tracking-wider font-bold text-[#6B6560]">Active Channels</h2>
              <Link href="/accounts/add" className="text-xs text-[#2EB8A0] font-bold hover:underline">
                + Add channel
              </Link>
            </div>

            <div className="space-y-2">
              {accounts.map((acc: any) => (
                <div key={acc.account_id} className="flex items-center justify-between p-2.5 bg-[#FAF8F5] rounded-2xl border border-[#E8E4DC]">
                  <div className="flex items-center gap-2.5">
                    <PlatformBadge platform={acc.platform} size="sm" />
                    <span className="text-xs font-bold text-[#1A1A1A]">@{acc.username}</span>
                  </div>
                  <span className="text-xs font-black tabular-nums text-[#1A1A1A]">
                    {formatNum(acc.followers)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Latest AI Insight */}
          {latestInsights[0] && (
            <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs uppercase tracking-wider font-bold text-[#6B6560] flex items-center gap-1.5">
                  <Sparkles size={13} className="text-[#2EB8A0]" />
                  AI Recommendation
                </span>
                <Link href="/insights" className="text-[11px] text-[#2EB8A0] font-bold hover:underline">
                  View all →
                </Link>
              </div>
              <InsightCard
                type={latestInsights[0].insight_type}
                text={latestInsights[0].insight_text}
                date={latestInsights[0].generated_at}
                compact
              />
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
