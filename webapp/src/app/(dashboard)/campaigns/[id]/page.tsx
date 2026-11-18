'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function CampaignDetailPage({ params }: { params: { id: string } }) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/campaigns/${params.id}`)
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

  const { campaign, creators = [], total_reach = '2.6M' } = data || {}

  return (
    <div className="p-6 pb-24 max-w-4xl mx-auto">
      <Link href="/campaigns" className="text-sm font-bold text-[#6B6560] block mb-4">
        ← Back to Campaigns
      </Link>

      {/* Campaign Hero banner matching wireframe Monsoon Refresh (2.6M reach) */}
      <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8]">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#6B6560]">{campaign?.brand_name}</span>
          <span className="bg-[#E8FFD4] text-[#4B7B1E] text-xs font-bold px-3 py-1 rounded-full">Active</span>
        </div>
        <h1 className="text-3xl font-black text-[#1C1A17]">{campaign?.name}</h1>
        <p className="text-xs text-[#6B6560] mt-1">Timeline: {campaign?.start_date} to {campaign?.end_date}</p>

        <div className="mt-6 p-6 bg-[#EDE7D6] rounded-2xl flex items-center justify-between border border-[#E0D9C8]">
          <div>
            <p className="text-5xl font-black text-[#1C1A17] tabular-nums">{total_reach}</p>
            <p className="text-xs text-[#6B6560] uppercase tracking-wider font-bold mt-1">Aggregated Campaign Reach</p>
          </div>
          <div className="text-right">
            <span className="bg-[#E9FF52] text-[#1C1A17] font-bold text-xs px-3 py-1 rounded-full">
              4.7% avg engagement
            </span>
          </div>
        </div>
      </div>

      {/* Participating Creators */}
      <div className="bg-white rounded-3xl p-6 border border-[#E0D9C8] mt-5">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-sm uppercase tracking-wider font-bold text-[#6B6560]">Creator Roster &amp; Status</h2>
          <span className="text-xs text-[#2EB8A0] font-bold">{creators.length} creators participating</span>
        </div>

        <div className="flex flex-col gap-3">
          {creators.map((c: any, i: number) => (
            <div key={i} className="p-3.5 bg-[#F5F2EC] rounded-2xl flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#E9FF52] flex items-center justify-center font-black text-xs text-[#1C1A17]">
                  {c.creator_name?.slice(0, 2).toUpperCase() || 'CR'}
                </div>
                <div>
                  <p className="font-bold text-sm text-[#1C1A17]">{c.creator_name}</p>
                  <p className="text-xs text-[#6B6560]">{c.category}</p>
                </div>
              </div>

              <span className={`text-xs font-bold px-3 py-1 rounded-full ${
                c.status === 'Active' ? 'bg-[#E8FFD4] text-[#4B7B1E]' :
                c.status === 'Accepted' ? 'bg-[#E0F7F3] text-[#2EB8A0]' :
                'bg-[#EDE7D6] text-[#6B6560]'
              }`}>
                {c.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

