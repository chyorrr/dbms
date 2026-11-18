'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PlatformBadge from '@/components/PlatformBadge'
import { Users, Search, ArrowUpRight } from 'lucide-react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function CrewPage() {
  const [creators, setCreators] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/creators')
      .then(r => r.json())
      .then(d => {
        setCreators(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E8E4DC] gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
              Your Managed Creator Crew
            </h1>
            <span className="bg-[#E9FF52] text-[#1C1A17] text-xs font-black px-3 py-0.5 rounded-full border border-[#1C1A17]/10">
              {creators.length} Creators
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Manager RBAC access view (FR9: Manager-Creator assignments in PostgreSQL)
          </p>
        </div>

        <Link
          href="/discover"
          className="flex items-center gap-1.5 bg-[#2EB8A0] text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-[#259b86] shadow-sm self-start sm:self-auto"
        >
          <Search size={14} />
          <span>Scout Talent</span>
        </Link>
      </div>

      {/* Creators Table / Cards */}
      <div className="bg-white rounded-3xl border border-[#E8E4DC] overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[#F5F2EC] border-b border-[#E8E4DC] text-[#6B6560]">
              <tr>
                <th className="text-left py-3.5 px-4 font-bold uppercase tracking-wider">Creator</th>
                <th className="text-left py-3.5 px-4 font-bold uppercase tracking-wider">Genre / Niche</th>
                <th className="text-left py-3.5 px-4 font-bold uppercase tracking-wider">Channels</th>
                <th className="text-right py-3.5 px-4 font-bold uppercase tracking-wider">Total Followers</th>
                <th className="text-right py-3.5 px-4 font-bold uppercase tracking-wider">Avg Post Views</th>
                <th className="text-right py-3.5 px-4 font-bold uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F2EC]">
              {creators.map((c: any) => (
                <tr key={c.creator_id} className="hover:bg-[#FAF8F5] transition-colors">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-2xl bg-[#E9FF52] text-[#1C1A17] font-black text-xs flex items-center justify-center flex-shrink-0 shadow-sm">
                        {c.name.slice(0, 2).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-bold text-sm text-[#1A1A1A]">{c.name}</p>
                        <p className="text-[10px] text-[#6B6560]">{c.email}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-xs text-[#1A1A1A]">{c.category}</span>
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold text-[#6B6560]">
                    {c.platforms || 'Instagram, YouTube'}
                  </td>
                  <td className="py-3 px-4 text-right font-black tabular-nums text-sm text-[#1A1A1A]">
                    {formatNum(c.total_followers)}
                  </td>
                  <td className="py-3 px-4 text-right font-bold tabular-nums text-xs text-[#2EB8A0]">
                    {formatNum(c.avg_views)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <Link
                      href={`/discover/${c.creator_id}`}
                      className="inline-flex items-center gap-1 text-xs font-bold text-[#2EB8A0] hover:underline"
                    >
                      <span>Analytics</span>
                      <ArrowUpRight size={13} />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
