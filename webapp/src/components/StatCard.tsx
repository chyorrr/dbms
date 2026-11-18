interface StatCardProps {
  label: string
  value: string | number
  delta?: string
  deltaType?: 'up' | 'down' | 'neutral'
  variant?: 'mobile' | 'desktop'
  className?: string
}

export default function StatCard({
  label, value, delta, deltaType = 'neutral', variant = 'desktop', className = ''
}: StatCardProps) {
  if (variant === 'mobile') {
    return (
      <div className={`bg-white rounded-3xl p-4 ${className}`}>
        <p className="text-xs font-medium text-[#6B6560] uppercase tracking-wider">{label}</p>
        <p className="text-5xl font-black text-[#1C1A17] mt-1 tabular-nums leading-none">{value}</p>
        {delta && (
          <span className={`inline-block mt-2 text-xs font-semibold px-2 py-0.5 rounded-full ${
            deltaType === 'up' ? 'bg-[#ABFF57] text-[#1C1A17]' :
            deltaType === 'down' ? 'bg-[#FFE0E8] text-[#FF6B8A]' :
            'bg-[#EDE7D6] text-[#6B6560]'
          }`}>
            {delta}
          </span>
        )}
      </div>
    )
  }

  return (
    <div className={`bg-white rounded-xl border border-[#E8E4DC] p-5 ${className}`}>
      <p className="text-xs font-medium text-[#6B6560] uppercase tracking-wider mb-1">{label}</p>
      <p className="text-2xl font-bold text-[#1A1A1A] tabular-nums leading-none">{value}</p>
      {delta && (
        <span className={`inline-block mt-2 text-xs font-semibold px-2 py-0.5 rounded-full ${
          deltaType === 'up' ? 'bg-[#ABFF57]/30 text-[#1C1A17]' :
          deltaType === 'down' ? 'bg-[#E85546]/10 text-[#E85546]' :
          'bg-[#F5F2EC] text-[#6B6560]'
        }`}>
          {delta}
        </span>
      )}
    </div>
  )
}

