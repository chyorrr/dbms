'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { Bell, Megaphone, Sparkles, Users, TrendingUp, FileText, Flame, UserPlus } from 'lucide-react'
import { timeAgo } from '@/lib/format'

interface Event { kind: string; at: string; text: string; href: string }

const ICON: Record<string, any> = {
  invite: Megaphone, insight: Sparkles, manager: Users, growth: TrendingUp,
  post: FileText, campaign: Megaphone, breakout: Flame, signup: UserPlus,
}
const SEEN_KEY = 'post-activity-seen'

export default function ActivityBell({ dark = false, align = 'left' }: { dark?: boolean; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState<Event[]>([])
  const [seen, setSeen] = useState(0)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    try { setSeen(Number(localStorage.getItem(SEEN_KEY)) || 0) } catch {}
    fetch('/api/activity').then(r => r.json()).then(j => setEvents(j.events || [])).catch(() => {})
  }, [])

  useEffect(() => {
    if (!open) return
    const onClick = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    document.addEventListener('mousedown', onClick)
    return () => document.removeEventListener('mousedown', onClick)
  }, [open])

  const unread = events.filter(e => new Date(e.at).getTime() > seen).length

  function toggle() {
    setOpen(o => !o)
    const now = Date.now()
    try { localStorage.setItem(SEEN_KEY, String(now)) } catch {}
    setTimeout(() => setSeen(now), 1500)
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={toggle}
        aria-label="Activity"
        className={`relative w-9 h-9 rounded-xl border-2 flex items-center justify-center transition-colors ${
          dark ? 'border-white/15 text-white/80 hover:border-yellow hover:text-yellow' : 'border-ink bg-paper'
        }`}
      >
        <Bell size={16} />
        {unread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-pink text-white text-[10px] font-extrabold border-2 border-ink flex items-center justify-center">
            {unread > 9 ? '9+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className={`absolute z-[80] mt-2 w-[320px] max-w-[calc(100vw-2rem)] card overflow-hidden text-ink ${align === 'right' ? 'right-0' : 'left-0'}`}>
          <div className="px-4 py-3 border-b-2 border-ink bg-yellow flex items-center justify-between">
            <p className="font-display font-extrabold">Activity</p>
            <span className="font-mono text-[10px] font-bold">derived · UNION ALL</span>
          </div>
          <ul className="max-h-[380px] overflow-y-auto divide-y divide-line">
            {events.length === 0 && <li className="px-4 py-6 text-sm text-ink-muted font-semibold text-center">Nothing yet</li>}
            {events.map((e, i) => {
              const Icon = ICON[e.kind] || Bell
              const fresh = new Date(e.at).getTime() > seen
              return (
                <li key={i}>
                  <Link href={e.href} onClick={() => setOpen(false)} className={`flex gap-3 px-4 py-3 hover:bg-yellow/30 ${fresh ? 'bg-lime/20' : ''}`}>
                    <span className="w-7 h-7 rounded-lg border-2 border-ink bg-paper flex items-center justify-center shrink-0"><Icon size={13} /></span>
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold leading-snug">{e.text}</span>
                      <span className="block text-[11px] font-semibold text-ink-muted mt-0.5">{timeAgo(e.at)}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </div>
      )}
    </div>
  )
}
