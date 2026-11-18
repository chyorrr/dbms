'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PlatformBadge from '@/components/PlatformBadge'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function ContentDetailPage({ params }: { params: { id: string } }) {
  const [data, setData] = useState<any>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch(`/api/content/${params.id}`)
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
        <div className="animate-pulse bg-[#E0D9C8] rounded-xl h-96 w-full" />
      </div>
    )
  }

  const { content, metrics = [], keywords = [] } = data || {}
  const latestMetric = metrics[0] || {}

  // ── DESKTOP ─────────────────────────────────────────────────────────────
  const Desktop = () => (
    <div className="p-6">
      <div className="mb-4">
        <Link href="/content" className="text-xs text-[#2EB8A0] font-semibold hover:underline">
          ← Back to Content Library
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Left card */}
        <div className="bg-white rounded-xl border border-[#E8E4DC] p-6">
          <div className="h-60 rounded-xl bg-gradient-to-tr from-[#FF6B8A] to-[#FF8DA4] flex flex-col items-center justify-center text-white p-6 shadow-inner text-center">
            <span className="text-4xl mb-2">📸</span>
            <p className="font-black text-xl">{content?.content_type || 'Reel'}</p>
            <p className="text-xs opacity-90 mt-1">@{content?.username || 'creator'}</p>
          </div>

          <h2 className="text-lg font-bold text-[#1A1A1A] mt-4">{content?.caption}</h2>
          <div className="flex items-center gap-3 mt-2">
            <PlatformBadge platform={content?.platform || 'Instagram'} size="sm" />
            <span className="text-xs text-[#6B6560]">
              Posted {new Date(content?.posted_at || Date.now()).toLocaleDateString()}
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2 mt-5 p-4 bg-[#F5F2EC] rounded-xl text-center">
            <div>
              <p className="text-xs text-[#6B6560]">Views</p>
              <p className="font-bold text-sm text-[#1A1A1A]">{formatNum(latestMetric.views || 184200)}</p>
            </div>
            <div>
              <p className="text-xs text-[#6B6560]">Likes</p>
              <p className="font-bold text-sm text-[#1A1A1A]">{formatNum(latestMetric.likes || 9820)}</p>
            </div>
            <div>
              <p className="text-xs text-[#6B6560]">Comments</p>
              <p className="font-bold text-sm text-[#1A1A1A]">{formatNum(latestMetric.comments || 412)}</p>
            </div>
            <div>
              <p className="text-xs text-[#6B6560]">Shares</p>
              <p className="font-bold text-sm text-[#1A1A1A]">{formatNum(latestMetric.shares || 1060)}</p>
            </div>
          </div>
        </div>

        {/* Right card */}
        <div className="flex flex-col gap-6">
          {/* Keywords */}
          <div className="bg-white rounded-xl border border-[#E8E4DC] p-5">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-3">Tagged Keywords</h3>
            <div className="flex flex-wrap gap-2">
              {keywords.map((k: any) => (
                <span key={k.keyword_id} className="bg-[#EDE7D6] text-[#1C1A17] text-xs font-semibold px-3 py-1 rounded-full">
                  {k.keyword}
                </span>
              ))}
            </div>
          </div>

          {/* Engagement Measurements History */}
          <div className="bg-white rounded-xl border border-[#E8E4DC] p-5 flex-1">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560]">Engagement Measurements</h3>
              <button className="text-xs text-[#2EB8A0] border border-[#2EB8A0] rounded-lg px-2.5 py-1 font-semibold hover:bg-[#2EB8A0] hover:text-white">
                + Add measurement
              </button>
            </div>

            <table className="w-full text-xs">
              <thead className="border-b border-[#E8E4DC] text-[#6B6560]">
                <tr>
                  <th className="text-left py-2">Date Recorded</th>
                  <th className="text-right py-2">Likes</th>
                  <th className="text-right py-2">Comments</th>
                  <th className="text-right py-2">Shares</th>
                  <th className="text-right py-2">Views</th>
                  <th className="text-right py-2">Saves</th>
                </tr>
              </thead>
              <tbody>
                {metrics.map((m: any, i: number) => (
                  <tr key={m.metric_id} className={`border-b border-[#F5F2EC] ${i === 0 ? 'bg-[#F0FDF9] font-medium' : ''}`}>
                    <td className="py-2.5">{new Date(m.recorded_at).toLocaleDateString()}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatNum(m.likes)}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatNum(m.comments)}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatNum(m.shares)}</td>
                    <td className="py-2.5 text-right tabular-nums font-bold text-[#1A1A1A]">{formatNum(m.views)}</td>
                    <td className="py-2.5 text-right tabular-nums">{formatNum(m.saves)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )

  // ── MOBILE M08 (Post detail) ─────────────────────────────────────────────
  const Mobile = () => (
    <div className="pb-24 px-6 pt-10">
      <Link href="/content" className="text-2xl font-black text-[#1C1A17] block mb-4">←</Link>

      {/* Pink frame matching M08 wireframe */}
      <div className="w-full h-56 rounded-3xl bg-[#FF6B8A] p-4 flex flex-col justify-end shadow-md relative overflow-hidden">
        <span className="absolute top-4 right-4 bg-white/90 text-[#1C1A17] text-xs font-bold px-3 py-1 rounded-full">
          {content?.content_type || 'Reel'}
        </span>
        <p className="text-white font-black text-xl leading-tight">
          {content?.caption || 'Studio session reel'}
        </p>
        <p className="text-white/80 text-xs mt-1">@{content?.username || 'riya.live'}</p>
      </div>

      {/* Big stat */}
      <div className="mt-6">
        <p className="text-5xl font-black text-[#1C1A17] tabular-nums">
          {formatNum(latestMetric.views || 184200)}
        </p>
        <p className="text-xs text-[#6B6560] uppercase tracking-wider font-semibold mt-1">total views</p>
      </div>

      {/* Metrics breakdown pills */}
      <div className="grid grid-cols-3 gap-2.5 mt-5">
        <div className="bg-white rounded-2xl p-3 border border-[#E0D9C8] text-center">
          <p className="font-black text-base text-[#1C1A17] tabular-nums">{formatNum(latestMetric.likes || 9820)}</p>
          <p className="text-[10px] text-[#6B6560]">likes</p>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-[#E0D9C8] text-center">
          <p className="font-black text-base text-[#1C1A17] tabular-nums">{formatNum(latestMetric.comments || 412)}</p>
          <p className="text-[10px] text-[#6B6560]">comments</p>
        </div>
        <div className="bg-white rounded-2xl p-3 border border-[#E0D9C8] text-center">
          <p className="font-black text-base text-[#1C1A17] tabular-nums">{formatNum(latestMetric.shares || 1060)}</p>
          <p className="text-[10px] text-[#6B6560]">shares</p>
        </div>
      </div>

      {/* Keywords */}
      <div className="mt-6">
        <p className="text-xs text-[#6B6560] uppercase tracking-wider font-semibold mb-2">Tagged with</p>
        <div className="flex flex-wrap gap-2">
          {keywords.map((k: any) => (
            <span key={k.keyword_id} className="bg-white border border-[#E0D9C8] text-[#1C1A17] text-xs font-bold px-3 py-1 rounded-full">
              {k.keyword}
            </span>
          ))}
        </div>
      </div>
    </div>
  )

  return (
    <>
      <div className="hidden lg:block"><Desktop /></div>
      <div className="lg:hidden"><Mobile /></div>
    </>
  )
}

