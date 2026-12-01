'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Search, CornerDownLeft, UserRound, FileText, Megaphone, ArrowRight } from 'lucide-react'
import { navFor } from '@/lib/nav'
import { creatorSlug } from '@/lib/format'

interface Hit { kind: 'creator' | 'post' | 'campaign'; id: number; creator_id: number | null; title: string; subtitle: string }
interface Item { key: string; group: string; title: string; subtitle?: string; href: string; icon: any }

export function openSearch() {
  window.dispatchEvent(new Event('post-search-open'))
}

export function SearchButton({ dark = false }: { dark?: boolean }) {
  return (
    <button
      onClick={openSearch}
      className={`w-full flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-xs font-semibold transition-colors ${
        dark ? 'border-white/15 text-white/60 hover:text-white hover:border-yellow' : 'border-ink bg-paper text-ink-muted'
      }`}
    >
      <Search size={14} />
      <span className="flex-1 text-left">Search…</span>
      <kbd className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${dark ? 'bg-white/10' : 'bg-cream'}`}>Ctrl K</kbd>
    </button>
  )
}

export default function CommandPalette({ role }: { role: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [loading, setLoading] = useState(false)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen(o => !o) }
      if (e.key === 'Escape') setOpen(false)
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('post-search-open', onOpen)
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('post-search-open', onOpen) }
  }, [])

  useEffect(() => {
    if (open) { setQ(''); setHits([]); setActive(0) }
  }, [open])

  useEffect(() => {
    if (q.trim().length < 2) { setHits([]); return }
    setLoading(true)
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const r = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`, { signal: ctrl.signal })
        const j = await r.json()
        setHits(j.results || [])
        setActive(0)
      } catch {} finally { setLoading(false) }
    }, 180)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [q])

  const items: Item[] = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const pages = navFor(role)
      .filter(n => !needle || n.label.toLowerCase().includes(needle))
      .map(n => ({ key: 'nav' + n.href, group: 'Go to', title: n.label, href: n.href, icon: n.icon }))
    const hrefFor = (h: Hit) => {
      if (h.kind === 'campaign') return `/campaigns/${h.id}`
      if (h.kind === 'post') return role === 'Creator' ? `/content/${h.id}` : `/discover/${h.creator_id}`
      return role === 'Creator' ? `/c/${creatorSlug(h.id, h.title)}` : `/discover/${h.id}`
    }
    const icon = { creator: UserRound, post: FileText, campaign: Megaphone }
    const group = { creator: 'Creators', post: 'Posts', campaign: 'Campaigns' }
    return [
      ...hits.map(h => ({ key: h.kind + h.id, group: group[h.kind], title: h.title, subtitle: h.subtitle, href: hrefFor(h), icon: icon[h.kind] })),
      ...pages.slice(0, needle ? 4 : 8),
    ]
  }, [hits, q, role])

  function go(item: Item | undefined) {
    if (!item) return
    setOpen(false)
    router.push(item.href)
  }

  if (!open) return null
  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-[95] flex items-start justify-center px-4 pt-[12vh]" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
      <div className="relative w-full max-w-xl card overflow-hidden animate-fade-up">
        <div className="flex items-center gap-3 px-4 py-3 border-b-2 border-ink bg-yellow">
          <Search size={18} />
          <input
            ref={inputRef}
            autoFocus
            value={q}
            onChange={e => setQ(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive(a => Math.min(items.length - 1, a + 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive(a => Math.max(0, a - 1)) }
              if (e.key === 'Enter') { e.preventDefault(); go(items[active]) }
            }}
            placeholder="Search creators, posts, campaigns, pages…"
            className="flex-1 bg-transparent outline-none font-semibold placeholder:text-ink/50"
          />
          {loading && <span className="w-4 h-4 border-2 border-ink border-t-transparent rounded-full animate-spin" />}
        </div>
        <ul className="max-h-[55vh] overflow-y-auto p-2">
          {items.length === 0 && (
            <li className="px-3 py-8 text-center text-sm font-semibold text-ink-muted">
              {q.trim().length < 2 ? 'Type at least 2 characters' : 'No matches'}
            </li>
          )}
          {items.map((it, i) => {
            const header = it.group !== lastGroup ? it.group : null
            lastGroup = it.group
            const Icon = it.icon
            return (
              <li key={it.key}>
                {header && <p className="eyebrow px-3 pt-3 pb-1.5">{header}</p>}
                <button
                  onMouseEnter={() => setActive(i)}
                  onClick={() => go(it)}
                  className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left border-2 ${i === active ? 'bg-yellow/60 border-ink' : 'border-transparent'}`}
                >
                  <span className="w-8 h-8 rounded-lg border-2 border-ink bg-paper flex items-center justify-center shrink-0"><Icon size={15} /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-bold truncate">{it.title}</span>
                    {it.subtitle && <span className="block text-[11px] font-semibold text-ink-muted truncate">{it.subtitle}</span>}
                  </span>
                  {i === active ? <CornerDownLeft size={14} /> : <ArrowRight size={14} className="opacity-30" />}
                </button>
              </li>
            )
          })}
        </ul>
        <div className="px-4 py-2 border-t-2 border-ink bg-cream text-[11px] font-semibold text-ink-muted flex items-center gap-3">
          <span>↑↓ navigate</span><span>↵ open</span><span>esc close</span>
          <span className="ml-auto font-mono">UNION ALL · ROW_NUMBER()</span>
        </div>
      </div>
    </div>
  )
}

export function SearchIconButton() {
  return (
    <button onClick={openSearch} aria-label="Search" className="w-9 h-9 rounded-xl border-2 border-ink bg-paper flex items-center justify-center">
      <Search size={16} />
    </button>
  )
}
