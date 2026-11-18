import Link from 'next/link'
import PlatformBadge from './PlatformBadge'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

function getInitials(name: string) {
  return name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

const BG_COLORS = ['#E9FF52', '#2EB8A0', '#FF6B8A', '#ABFF57', '#EDE7D6']

interface CreatorCardProps {
  creator: {
    creator_id: number
    name: string
    category: string
    total_followers: number
    platforms: string
    avg_views?: number
    avg_likes?: number
  }
  index?: number
}

export default function CreatorCard({ creator, index = 0 }: CreatorCardProps) {
  const initials = getInitials(creator.name)
  const bgColor = BG_COLORS[index % BG_COLORS.length]
  const platforms = creator.platforms ? creator.platforms.split(',') : []

  return (
    <div className="bg-white rounded-3xl p-4 border border-[#E8E4DC] hover:shadow-md transition-shadow cursor-pointer">
      <div className="flex items-start gap-3">
        <div
          className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-black flex-shrink-0"
          style={{ background: bgColor, color: '#1C1A17' }}
        >
          {initials}
        </div>
        <div className="flex-1 min-w-0">
          <p className="font-black text-[#1C1A17] text-sm truncate">{creator.name}</p>
          <span className="inline-block bg-[#E9FF52] text-[#1C1A17] rounded-full text-xs px-2 py-0.5 font-semibold mt-0.5">
            {creator.category}
          </span>
        </div>
      </div>

      <div className="mt-4">
        <p className="text-3xl font-black text-[#1C1A17]">
          {formatNum(creator.total_followers)}
        </p>
        <p className="text-xs text-[#6B6560] mt-0.5">total followers</p>
      </div>

      {platforms.length > 0 && (
        <div className="flex gap-1 flex-wrap mt-3">
          {platforms.map(p => (
            <PlatformBadge key={p} platform={p.trim()} />
          ))}
        </div>
      )}

      <Link
        href={`/discover/${creator.creator_id}`}
        className="inline-block mt-3 text-xs text-[#2EB8A0] font-semibold"
      >
        View profile →
      </Link>
    </div>
  )
}

