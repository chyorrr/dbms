import Avatar from '@/components/Avatar'
import { formatNum, formatPct } from '@/lib/format'

export default function CreatorMarquee({ creators }: { creators: any[] }) {
  if (!creators.length) return <div className="h-[76px]" />
  const loop = [...creators, ...creators]
  return (
    <div className="relative overflow-hidden border-y-2 border-ink bg-ink py-4" aria-label="Creators on socAil">
      <div className="flex w-max animate-marquee gap-4 hover:[animation-play-state:paused]">
        {loop.map((c, i) => (
          <div key={i} className="flex items-center gap-3 bg-paper border-2 border-ink rounded-full pl-1.5 pr-4 py-1.5 shrink-0">
            <Avatar name={c.creator_name} id={c.creator_id} size={34} />
            <div className="leading-tight">
              <p className="text-sm font-extrabold whitespace-nowrap">{c.creator_name}</p>
              <p className="text-[11px] font-semibold text-ink-muted whitespace-nowrap">{c.category}</p>
            </div>
            <span className="font-display font-extrabold text-sm ml-1">{formatNum(c.followers)}</span>
            <span className={`chip ${c.growth_90d_pct >= 100 ? 'bg-pink text-white' : 'bg-lime'}`}>▲ {formatPct(c.growth_90d_pct, false)}</span>
            {!c.is_managed && <span className="chip bg-yellow">unsigned</span>}
          </div>
        ))}
      </div>
    </div>
  )
}
