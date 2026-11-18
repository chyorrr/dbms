const TYPE_COLORS: Record<string, string> = {
  'Content trends': '#E9FF52',
  'Engagement analysis': '#2EB8A0',
  'Reach': '#FF6B8A',
  'Recommendations': '#ABFF57',
  'Trend Analysis': '#E9FF52',
  'Content Optimization': '#2EB8A0',
  'Growth Forecast': '#ABFF57',
  'Campaign Readiness': '#FF6B8A',
  'Posting Schedule': '#E9FF52',
  default: '#2EB8A0',
}

interface InsightCardProps {
  type: string
  text: string
  date: string
  compact?: boolean
}

export default function InsightCard({ type, text, date, compact = false }: InsightCardProps) {
  const color = TYPE_COLORS[type] || TYPE_COLORS.default
  const textColor = color === '#E9FF52' || color === '#ABFF57' ? '#1C1A17' : '#ffffff'

  return (
    <div className={`bg-white rounded-2xl ${compact ? 'p-3' : 'p-4'} border-l-4`} style={{ borderLeftColor: color }}>
      <span
        className="inline-block text-xs font-semibold px-2 py-0.5 rounded-full"
        style={{ background: color + '30', color: '#1C1A17' }}
      >
        {type}
      </span>
      <p className={`${compact ? 'text-xs' : 'text-sm'} text-[#1C1A17] leading-relaxed mt-2 ${compact ? 'line-clamp-2' : 'line-clamp-4'}`}>
        {text}
      </p>
      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-[#6B6560]">
          {new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
        </span>
        <button className="text-xs text-[#2EB8A0] font-semibold">See more →</button>
      </div>
    </div>
  )
}

