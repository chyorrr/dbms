'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PlatformBadge from '@/components/PlatformBadge'
import InsightCard from '@/components/InsightCard'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function CreatorDetailPage({ params }: { params: { id: string } }) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/creators/${params.id}`)
      .then(r => r.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [params.id])

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse bg-[#E0D9C8] rounded-3xl h-96 w-full" />
      </div>
    )
  }

  const { creator, accounts = [], insights = [], stats = {} } = data || {}

  return (
    <div className="p-6 pb-24 max-w-4xl mx-auto">
      <Link href="/discover" className="text-sm font-bold text-[#6B6560] block mb-4">
        ← Back to Discover
      </Link>

      {/* Creator Hero Header */}
      <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] flex flex-col sm:flex-row items-center gap-6">
        <div className="w-20 h-20 rounded-full bg-[#E9FF52] text-[#1C1A17] font-black text-3xl flex items-center justify-center flex-shrink-0">
          {creator?.name?.slice(0, 2).toUpperCase() || 'CR'}
        </div>
        <div className="flex-1 text-center sm:text-left">
          <h1 className="text-3xl font-black text-[#1C1A17]">{creator?.name}</h1>
          <span className="inline-block bg-[#F5F2EC] text-[#1C1A17] text-xs font-bold px-3 py-1 rounded-full mt-1">
            {creator?.category}
          </span>
          <p className="text-sm text-[#6B6560] mt-2 leading-relaxed">{creator?.bio}</p>
        </div>
      </div>

      {/* Big 128% growth banner matching M17 wireframe */}
      <div className="bg-[#ABFF57] rounded-3xl p-6 mt-4 border border-[#1C1A17] flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-[#1C1A17]/80">Viral Acceleration</p>
          <p className="text-6xl font-black text-[#1C1A17] tracking-tight mt-1">↑ 128%</p>
          <p className="text-xs text-[#1C1A17] font-semibold mt-1">Audience growth rate past 30 days</p>
        </div>
        <div className="text-right">
          <p className="text-3xl font-black text-[#1C1A17] tabular-nums">
            {formatNum(stats?.total_followers || 248600)}
          </p>
          <p className="text-xs text-[#1C1A17]/80">total reach</p>
        </div>
      </div>

      {/* Accounts & Actions */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <div className="bg-white rounded-3xl p-5 border border-[#E0D9C8]">
          <p className="text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-3">Linked Accounts</p>
          <div className="flex flex-col gap-2.5">
            {accounts.map((acc: any, i: number) => (
              <div key={i} className="flex items-center justify-between p-3 bg-[#F5F2EC] rounded-2xl">
                <div className="flex items-center gap-2">
                  <PlatformBadge platform={acc.platform} />
                  <span className="text-xs font-bold text-[#1A1A1A]">@{acc.username}</span>
                </div>
                <span className="text-xs font-black tabular-nums text-[#1A1A1A]">{formatNum(acc.followers)}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-3xl p-5 border border-[#E0D9C8] flex flex-col justify-between">
          <div>
            <p className="text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-3">A&amp;R Recommendations</p>
            {insights[0] ? (
              <InsightCard
                type={insights[0].insight_type}
                text={insights[0].insight_text}
                date={insights[0].generated_at}
              />
            ) : (
              <p className="text-xs text-[#6B6560]">High-affinity creator for music streaming brand deals.</p>
            )}
          </div>

          <div className="mt-4 flex gap-2">
            <Link
              href="/compare"
              className="flex-1 border-2 border-[#1C1A17] text-[#1C1A17] font-bold text-xs py-3 rounded-full text-center"
            >
              Compare VS
            </Link>
            <Link
              href="/campaigns"
              className="flex-1 bg-[#1C1A17] text-[#EDE7D6] font-bold text-xs py-3 rounded-full text-center"
            >
              Add to Campaign
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}

