import Avatar from '@/components/Avatar'

export default function RosterStack({ roster, max = 5 }: { roster: { creator_id: number; name: string; status: string }[]; max?: number }) {
  if (!roster.length) return <span className="text-xs font-semibold text-ink-muted">No creators yet</span>
  return (
    <div className="flex items-center">
      {roster.slice(0, max).map((r, i) => (
        <span key={r.creator_id} className={`${i ? '-ml-1.5' : ''} ${r.status === 'Declined' ? 'opacity-40 grayscale' : ''}`} title={`${r.name} · ${r.status}`}>
          <Avatar name={r.name} id={r.creator_id} size={30} />
        </span>
      ))}
      {roster.length > max && (
        <span className="-ml-1.5 w-[30px] h-[30px] rounded-full bg-ink text-yellow border-2 border-ink text-[10px] font-extrabold flex items-center justify-center">
          +{roster.length - max}
        </span>
      )}
    </div>
  )
}
