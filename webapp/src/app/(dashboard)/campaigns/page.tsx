'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/campaigns')
      .then(r => r.json())
      .then(d => {
        setCampaigns(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return (
    <div className="p-6 pb-24">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black text-[#1C1A17] tracking-tight">Campaigns</h1>
          <p className="text-sm text-[#6B6560] mt-1">Marketing initiatives and creator partnership rosters</p>
        </div>
        <Link
          href="/campaigns/new"
          className="bg-[#E9FF52] text-[#1C1A17] text-xs font-bold px-4 py-2.5 rounded-full border border-[#1C1A17] hover:shadow-md transition-shadow"
        >
          + Start a campaign
        </Link>
      </div>

      {/* Campaigns Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {campaigns.map((cmp: any) => (
          <Link
            key={cmp.campaign_id}
            href={`/campaigns/${cmp.campaign_id}`}
            className="bg-white rounded-3xl p-5 border border-[#E0D9C8] hover:shadow-md transition-shadow flex flex-col justify-between"
          >
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-[#6B6560]">{cmp.brand_name}</span>
                <span className="bg-[#E8FFD4] text-[#4B7B1E] text-xs font-bold px-2.5 py-0.5 rounded-full">
                  {cmp.status || 'Active'}
                </span>
              </div>
              <h2 className="text-xl font-black text-[#1C1A17] tracking-tight">{cmp.name}</h2>
              <p className="text-xs text-[#6B6560] mt-1">
                {cmp.start_date} → {cmp.end_date}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-[#F5F2EC] flex items-center justify-between">
              <div>
                <p className="text-2xl font-black text-[#1C1A17]">{cmp.total_reach || '2.6M'}</p>
                <p className="text-[10px] text-[#6B6560] uppercase tracking-wider font-semibold">Total Reach</p>
              </div>
              <span className="bg-[#EDE7D6] text-[#1C1A17] text-xs font-bold px-3 py-1 rounded-full">
                {cmp.creator_count || 4} creators
              </span>
            </div>
          </Link>
        ))}
      </div>
    </div>
  )
}

