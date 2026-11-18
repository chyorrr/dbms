'use client'

import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  Tooltip, CartesianGrid, Legend
} from 'recharts'

const PLATFORM_COLORS: Record<string, string> = {
  Instagram: '#2EB8A0',
  YouTube: '#E85546',
  TikTok: '#C5D832',
}

function formatK(val: number) {
  if (val >= 1000000) return (val / 1000000).toFixed(1) + 'M'
  if (val >= 1000) return (val / 1000).toFixed(1) + 'K'
  return String(val)
}

function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-white rounded-xl shadow-lg p-3 border border-[#E8E4DC] text-sm">
      <p className="font-semibold text-[#1A1A1A] mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <div className="w-2 h-2 rounded-full" style={{ background: p.color }} />
          <span className="text-[#6B6560]">{p.dataKey}:</span>
          <span className="font-semibold text-[#1A1A1A]">{formatK(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

interface GrowthChartProps {
  data: any[]
  platforms: string[]
  height?: number
}

export default function GrowthChart({ data, platforms, height = 220 }: GrowthChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid stroke="#F0EDE8" strokeDasharray="3 3" vertical={false} />
        <XAxis
          dataKey="date"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: '#6B6560' }}
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: '#6B6560' }}
          tickFormatter={formatK}
          width={40}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, color: '#6B6560' }}
        />
        {platforms.map(platform => (
          <Line
            key={platform}
            type="monotone"
            dataKey={platform}
            stroke={PLATFORM_COLORS[platform] || '#2EB8A0'}
            strokeWidth={2.5}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

