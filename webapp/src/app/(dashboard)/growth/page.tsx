'use client'

import { useEffect, useState } from 'react'
import GrowthChart from '@/components/GrowthChart'
import PlatformBadge from '@/components/PlatformBadge'
import StatCard from '@/components/StatCard'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function GrowthHistoryPage() {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState('1M')

  useEffect(() => {
    fetch('/api/growth')
      .then(r => r.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const chartData = data?.chartData || []
  const platforms = data?.platforms || ['Instagram', 'YouTube', 'TikTok']
  const breakdown = data?.breakdown || []

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E8E4DC] gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
            Follower Growth History
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Historical time-series tracking of audience progression across all channels
          </p>
        </div>
      </div>

      {/* Top 3 Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard label="Total Network Audience" value="162.4K" delta="+18.4% month" deltaType="up" />
        <StatCard label="Average Monthly Reach" value="74.9K" delta="+12.1% expansion" deltaType="up" />
        <StatCard label="Audience Engagement" value="11.2K" delta="+8.5% rate" deltaType="up" />
      </div>

      {/* Chart Card */}
      <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 gap-2 border-b border-[#F5F2EC]">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A]">Historical Trajectory Curve</h2>
            <p className="text-xs text-[#6B6560]">Visualizing channel growth velocity over recorded intervals</p>
          </div>
          <div className="flex gap-1 bg-[#F5F2EC] p-1 rounded-xl self-start sm:self-auto">
            {['1W', '1M', '3M', '1Y', 'All'].map(p => (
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
          <GrowthChart data={chartData} platforms={platforms} height={250} />
        </div>
      </div>

      {/* Breakdown per Platform & Snapshot Milestones */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Platforms list */}
        <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm space-y-3">
          <h2 className="text-sm font-bold text-[#1A1A1A]">Platform Breakdown</h2>
          <div className="space-y-2.5">
            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8E4DC] flex items-center justify-between">
              <PlatformBadge platform="Instagram" />
              <div className="text-right">
                <p className="font-black text-sm text-[#1C1A17] tabular-nums">162.4K</p>
                <p className="text-[10px] text-[#2EB8A0] font-bold">+18.4% this month</p>
              </div>
            </div>

            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8E4DC] flex items-center justify-between">
              <PlatformBadge platform="YouTube" />
              <div className="text-right">
                <p className="font-black text-sm text-[#1C1A17] tabular-nums">74.9K</p>
                <p className="text-[10px] text-[#2EB8A0] font-bold">+12.1% this month</p>
              </div>
            </div>

            <div className="p-3 bg-[#FAF8F5] rounded-2xl border border-[#E8E4DC] flex items-center justify-between">
              <PlatformBadge platform="TikTok" />
              <div className="text-right">
                <p className="font-black text-sm text-[#1C1A17] tabular-nums">11.3K</p>
                <p className="text-[10px] text-[#2EB8A0] font-bold">+24.5% this month</p>
              </div>
            </div>
          </div>
        </div>

        {/* Historical Milestones Table */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm overflow-hidden">
          <h2 className="text-sm font-bold text-[#1A1A1A] mb-3">Snapshot Milestones (SQL Table Data)</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-[#6B6560] border-b border-[#E8E4DC]">
                  <th className="text-left pb-2 font-bold uppercase tracking-wider">Recorded Date</th>
                  <th className="text-right pb-2 font-bold uppercase tracking-wider">Followers</th>
                  <th className="text-right pb-2 font-bold uppercase tracking-wider">Net Growth</th>
                  <th className="text-right pb-2 font-bold uppercase tracking-wider">Rate of Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F2EC]">
                {breakdown.map((row: any, i: number) => (
                  <tr key={i} className="hover:bg-[#FAF8F5]">
                    <td className="py-2.5 font-bold text-[#1A1A1A]">{row.date}</td>
                    <td className="py-2.5 text-right font-black tabular-nums">{formatNum(row.followers)}</td>
                    <td className="py-2.5 text-right font-bold text-[#2EB8A0]">{row.growth}</td>
                    <td className="py-2.5 text-right font-semibold text-[#6B6560]">{row.change}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
