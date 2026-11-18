'use client'

import { useEffect, useState } from 'react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function ComparePage() {
  const [creators, setCreators] = useState<any[]>([])
  const [c1Id, setC1Id] = useState<number>(1)
  const [c2Id, setC2Id] = useState<number>(2)

  useEffect(() => {
    fetch('/api/creators')
      .then(r => r.json())
      .then(d => setCreators(d))
      .catch(() => {})
  }, [])

  const c1 = creators.find(c => c.creator_id === c1Id) || creators[0]
  const c2 = creators.find(c => c.creator_id === c2Id) || creators[1]

  const metrics = [
    { label: 'Total Followers', v1: c1?.total_followers || 248600, v2: c2?.total_followers || 400000, isNum: true },
    { label: 'Avg Views per Post', v1: c1?.avg_views || 1240000, v2: c2?.avg_views || 290000, isNum: true },
    { label: 'Avg Likes', v1: c1?.avg_likes || 48200, v2: c2?.avg_likes || 24500, isNum: true },
    { label: 'Growth Momentum', v1: '128%', v2: '94%', winner: 1 },
    { label: 'Active Channels', v1: c1?.platforms_count || 3, v2: c2?.platforms_count || 3, isNum: true },
  ]

  return (
    <div className="p-6 pb-24 max-w-4xl mx-auto">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-black text-[#1C1A17] tracking-tight">
          Head-to-Head <span className="bg-[#E9FF52] rounded-lg px-2 inline-block">Comparison</span>
        </h1>
        <p className="text-sm text-[#6B6560] mt-1">Side-by-side metric evaluation for scouting decisions</p>
      </div>

      {/* Selectors with VS Badge */}
      <div className="grid grid-cols-1 sm:grid-cols-5 items-center gap-4 mb-8">
        <div className="sm:col-span-2 bg-white rounded-3xl p-5 border border-[#E0D9C8] text-center">
          <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">Creator A</label>
          <select
            value={c1Id}
            onChange={e => setC1Id(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E0D9C8] p-2.5 text-sm font-bold text-[#1C1A17] bg-white text-center"
          >
            {creators.map(c => (
              <option key={c.creator_id} value={c.creator_id}>{c.name}</option>
            ))}
          </select>
          <p className="text-xs text-[#2EB8A0] font-semibold mt-2">{c1?.category}</p>
        </div>

        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-full bg-[#1C1A17] text-[#EDE7D6] font-black text-sm flex items-center justify-center shadow-md">
            VS
          </div>
        </div>

        <div className="sm:col-span-2 bg-white rounded-3xl p-5 border border-[#E0D9C8] text-center">
          <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">Creator B</label>
          <select
            value={c2Id}
            onChange={e => setC2Id(Number(e.target.value))}
            className="w-full rounded-xl border border-[#E0D9C8] p-2.5 text-sm font-bold text-[#1C1A17] bg-white text-center"
          >
            {creators.map(c => (
              <option key={c.creator_id} value={c.creator_id}>{c.name}</option>
            ))}
          </select>
          <p className="text-xs text-[#2EB8A0] font-semibold mt-2">{c2?.category}</p>
        </div>
      </div>

      {/* Matrix Table */}
      <div className="bg-white rounded-3xl border border-[#E0D9C8] overflow-hidden shadow-sm">
        <div className="grid grid-cols-3 p-4 bg-[#F5F2EC] text-xs font-bold text-[#6B6560] uppercase tracking-wider border-b border-[#E8E4DC]">
          <span className="text-left">Metric</span>
          <span className="text-center">{c1?.name || 'Creator A'}</span>
          <span className="text-center">{c2?.name || 'Creator B'}</span>
        </div>

        {metrics.map((m, i) => {
          let win1 = false
          let win2 = false
          if (m.isNum) {
            win1 = Number(m.v1) > Number(m.v2)
            win2 = Number(m.v2) > Number(m.v1)
          } else if (m.winner) {
            win1 = m.winner === 1
            win2 = m.winner === 2
          }

          return (
            <div key={i} className="grid grid-cols-3 p-4 border-b border-[#F5F2EC] text-sm items-center">
              <span className="font-semibold text-[#6B6560]">{m.label}</span>
              <div className="text-center">
                <span className={`inline-block px-3 py-1 rounded-full font-bold tabular-nums ${win1 ? 'bg-[#ABFF57] text-[#1C1A17]' : 'text-[#1C1A17]'}`}>
                  {m.isNum ? formatNum(Number(m.v1)) : m.v1}
                </span>
              </div>
              <div className="text-center">
                <span className={`inline-block px-3 py-1 rounded-full font-bold tabular-nums ${win2 ? 'bg-[#ABFF57] text-[#1C1A17]' : 'text-[#1C1A17]'}`}>
                  {m.isNum ? formatNum(Number(m.v2)) : m.v2}
                </span>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

