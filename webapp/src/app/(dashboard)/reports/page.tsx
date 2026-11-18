'use client'

import { useEffect, useState } from 'react'
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend
} from 'recharts'
import { Download, FileSpreadsheet } from 'lucide-react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function ReportsPage() {
  const [data, setData] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/reports')
      .then(r => r.json())
      .then(d => {
        setData(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E8E4DC] gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
            Performance Reports &amp; Aggregates
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Cross-format engagement benchmarks and aggregate SQL analytical views
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => alert('Exporting SQL report as CSV...')}
            className="flex items-center gap-1.5 bg-white border border-[#E0D9C8] text-xs font-bold text-[#1C1A17] px-3.5 py-2 rounded-full hover:bg-[#FAF8F5] shadow-sm"
          >
            <FileSpreadsheet size={13} className="text-[#2EB8A0]" />
            <span>Export CSV</span>
          </button>
          <button
            onClick={() => alert('Generating PDF Summary...')}
            className="flex items-center gap-1.5 bg-[#1C1A17] text-[#EDE7D6] text-xs font-bold px-3.5 py-2 rounded-full hover:bg-black shadow-sm"
          >
            <Download size={13} />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Main Bar Chart Card */}
      <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm">
        <div className="mb-4">
          <h2 className="text-sm sm:text-base font-bold text-[#1A1A1A]">Average Engagement by Content Format</h2>
          <p className="text-xs text-[#6B6560]">Comparing Likes, Comments, and Shares across Reels, Shorts, and Videos</p>
        </div>

        <div className="h-64 sm:h-72 w-full pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 10, right: 10, left: -15, bottom: 5 }}>
              <CartesianGrid stroke="#F0EDE8" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="content_type" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 'bold' }} />
              <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B6560' }} tickFormatter={formatNum} />
              <Tooltip />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 11, paddingTop: 10 }} />
              <Bar dataKey="avg_likes" fill="#2EB8A0" name="Avg Likes" radius={[6, 6, 0, 0]} />
              <Bar dataKey="avg_comments" fill="#E85546" name="Avg Comments" radius={[6, 6, 0, 0]} />
              <Bar dataKey="avg_shares" fill="#C5D832" name="Avg Shares" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Aggregate Report Table */}
      <div className="bg-white rounded-3xl border border-[#E8E4DC] p-5 sm:p-6 shadow-sm overflow-hidden">
        <h2 className="text-sm font-bold text-[#1A1A1A] mb-3">Format Aggregate Summary (SQL Database Results)</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="text-[#6B6560] border-b border-[#E8E4DC]">
                <th className="text-left pb-2.5 font-bold uppercase tracking-wider">Format</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Posts Sampled</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Avg Views</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Avg Likes</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Avg Comments</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Avg Shares</th>
                <th className="text-right pb-2.5 font-bold uppercase tracking-wider">Avg Saves</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5F2EC]">
              {data.map((row, i) => (
                <tr key={i} className="hover:bg-[#FAF8F5]">
                  <td className="py-3 font-bold text-[#1A1A1A]">{row.content_type}</td>
                  <td className="py-3 text-right tabular-nums font-semibold">{row.post_count}</td>
                  <td className="py-3 text-right tabular-nums font-black text-[#1A1A1A]">{formatNum(row.avg_views)}</td>
                  <td className="py-3 text-right tabular-nums font-bold text-[#2EB8A0]">{formatNum(row.avg_likes)}</td>
                  <td className="py-3 text-right tabular-nums text-[#6B6560] font-semibold">{formatNum(row.avg_comments)}</td>
                  <td className="py-3 text-right tabular-nums text-[#6B6560] font-semibold">{formatNum(row.avg_shares)}</td>
                  <td className="py-3 text-right tabular-nums text-[#6B6560] font-semibold">{formatNum(row.avg_saves)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
