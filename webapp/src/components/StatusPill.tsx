const STATUS: Record<string, string> = {
  Active: 'bg-lime',
  Accepted: 'bg-teal text-white',
  Invited: 'bg-yellow',
  Completed: 'bg-ink text-yellow',
  Declined: 'bg-pink text-white',
  Upcoming: 'bg-sky',
  Signed: 'bg-teal text-white',
  Unsigned: 'bg-pink-soft',
}

export default function StatusPill({ status }: { status: string }) {
  return (
    <span className={`chip ${STATUS[status] || 'bg-paper'}`}>
      {status === 'Active' && <span className="w-1.5 h-1.5 rounded-full bg-ink animate-pulse" />}
      {status}
    </span>
  )
}
