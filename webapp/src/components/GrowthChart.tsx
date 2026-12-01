'use client'

import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts'
import { PLATFORM } from './PlatformBadge'
import { formatNum } from '@/lib/format'

const FALLBACK_COLORS = ['#2EB8A0', '#FF6B8A', '#C9B6FF', '#E85546', '#1C1A17']

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  return (
    <div className="bg-paper border-2 border-ink rounded-xl shadow-brutal-sm px-3 py-2 text-xs">
      <p className="font-extrabold mb-1">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full border border-ink" style={{ background: p.color }} />
          <span className="text-ink-muted font-semibold">{p.dataKey}</span>
          <span className="font-bold ml-auto tabular-nums">{formatNum(p.value)}</span>
        </div>
      ))}
    </div>
  )
}

interface GrowthChartProps {
  /** rows like { label: 'Jun', Instagram: 1200, YouTube: 3400 } */
  data: Record<string, any>[]
  series: string[]
  xKey?: string
  height?: number
  stacked?: boolean
}

export function seriesColor(name: string, i: number) {
  return PLATFORM[name]?.color === '#1C1A17' ? '#1C1A17' : PLATFORM[name]?.color || FALLBACK_COLORS[i % FALLBACK_COLORS.length]
}

export default function GrowthChart({ data, series, xKey = 'label', height = 260, stacked = false }: GrowthChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s} id={`g-${s.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesColor(s, i)} stopOpacity={0.35} />
              <stop offset="100%" stopColor={seriesColor(s, i)} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#1C1A17" strokeOpacity={0.08} strokeDasharray="4 4" vertical={false} />
        <XAxis dataKey={xKey} tickLine={false} axisLine={{ stroke: '#1C1A17', strokeWidth: 2 }} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 700 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 600 }} tickFormatter={v => formatNum(v, 0)} width={48} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#1C1A17', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
        {series.map((s, i) => (
          <Area
            key={s}
            type="monotone"
            dataKey={s}
            stackId={stacked ? '1' : undefined}
            stroke={seriesColor(s, i)}
            strokeWidth={3}
            fill={`url(#g-${s.replace(/\W/g, '')})`}
            dot={{ r: 3, strokeWidth: 2, stroke: '#1C1A17', fill: '#FFFDF8' }}
            activeDot={{ r: 6, strokeWidth: 2, stroke: '#1C1A17', fill: seriesColor(s, i) }}
            animationDuration={900}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}

export function ChartLegend({ series }: { series: string[] }) {
  return (
    <div className="flex flex-wrap gap-2">
      {series.map((s, i) => (
        <span key={s} className="chip bg-paper">
          <span className="w-2.5 h-2.5 rounded-full border border-ink" style={{ background: seriesColor(s, i) }} />
          {s}
        </span>
      ))}
    </div>
  )
}
