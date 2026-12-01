'use client'

import GrowthChart, { ChartLegend } from '@/components/GrowthChart'

export default function GrowthPanel({ data, series }: { data: Record<string, any>[]; series: string[] }) {
  return (
    <>
      <GrowthChart data={data} series={series} height={260} stacked />
      <div className="mt-3"><ChartLegend series={series} /></div>
    </>
  )
}
