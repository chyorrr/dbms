'use client'

import { ResponsiveContainer, ComposedChart, Area, Line, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine, ReferenceArea } from 'recharts'
import { seriesColor } from '@/components/GrowthChart'
import { formatNum } from '@/lib/format'

function ChartTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null
  const seen = new Set<string>()
  const items = payload.filter((p: any) => {
    const name = String(p.dataKey).replace(/__f$/, '')
    if (p.value == null || seen.has(name)) return false
    seen.add(name)
    return true
  })
  const future = String(label).includes('→')
  return (
    <div className="bg-paper border-2 border-ink rounded-xl shadow-brutal-sm px-3 py-2 text-xs">
      <p className="font-extrabold mb-1">{label} {future && <span className="chip bg-lavender !text-[10px] ml-1">forecast</span>}</p>
      {items.map((p: any) => {
        const name = String(p.dataKey).replace(/__f$/, '')
        return (
          <div key={name} className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full border border-ink" style={{ background: p.stroke }} />
            <span className="text-ink-muted font-semibold">{name}</span>
            <span className="font-bold ml-auto tabular-nums">{formatNum(p.value)}</span>
          </div>
        )
      })}
    </div>
  )
}

interface Props {
  /** rows keyed by `label`; actual values under the platform name, forecast under `${platform}__f` */
  data: Record<string, any>[]
  series: string[]
  todayLabel: string | null
  height?: number
}

export default function ForecastChart({ data, series, todayLabel, height = 320 }: Props) {
  const firstFuture = data.find(r => String(r.label).includes('→'))?.label
  const lastLabel = data[data.length - 1]?.label
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 12, right: 8, left: -8, bottom: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s} id={`fg-${s.replace(/\W/g, '')}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={seriesColor(s, i)} stopOpacity={0.3} />
              <stop offset="100%" stopColor={seriesColor(s, i)} stopOpacity={0.02} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="#1C1A17" strokeOpacity={0.08} strokeDasharray="4 4" vertical={false} />
        {firstFuture && lastLabel && (
          <ReferenceArea x1={todayLabel || firstFuture} x2={lastLabel} fill="#C9B6FF" fillOpacity={0.18} ifOverflow="extendDomain" />
        )}
        {todayLabel && (
          <ReferenceLine x={todayLabel} stroke="#1C1A17" strokeWidth={2} strokeDasharray="3 3"
            label={{ value: 'today', position: 'insideTopRight', fill: '#1C1A17', fontSize: 11, fontWeight: 800 }} />
        )}
        <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: '#1C1A17', strokeWidth: 2 }} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 700 }} />
        <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: '#6B6560', fontWeight: 600 }} tickFormatter={v => formatNum(v, 0)} width={48} />
        <Tooltip content={<ChartTooltip />} cursor={{ stroke: '#1C1A17', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
        {series.map((s, i) => (
          <Area key={s} type="monotone" dataKey={s} stroke={seriesColor(s, i)} strokeWidth={3}
            fill={`url(#fg-${s.replace(/\W/g, '')})`} connectNulls={false}
            dot={{ r: 3, strokeWidth: 2, stroke: '#1C1A17', fill: '#FFFDF8' }}
            activeDot={{ r: 6, strokeWidth: 2, stroke: '#1C1A17', fill: seriesColor(s, i) }} animationDuration={900} />
        ))}
        {series.map((s, i) => (
          <Line key={`${s}__f`} type="linear" dataKey={`${s}__f`} stroke={seriesColor(s, i)} strokeWidth={3}
            strokeDasharray="7 6" dot={{ r: 3, strokeWidth: 2, stroke: seriesColor(s, i), fill: '#FFFDF8' }}
            activeDot={false} connectNulls animationDuration={1200} legendType="none" />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
