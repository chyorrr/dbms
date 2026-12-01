'use client'

import { useEffect, useState } from 'react'
import { Hash, Sparkles, Plus } from 'lucide-react'

interface Suggestion {
  keyword: string
  posts: number
  avg_rate: number
  fit_score: number
  used_before: boolean
  in_my_niche: boolean
  matches_caption: boolean
}

/** Live hashtag ideas ranked by real engagement of posts that used them (content_keywords ⋈ view_latest_metrics). */
export default function HashtagSuggestions({ caption, accountId, onPick }: {
  caption: string
  accountId: number | null
  onPick: (tag: string) => void
}) {
  const [items, setItems] = useState<Suggestion[] | null>(null)
  const [platform, setPlatform] = useState<string | null>(null)

  useEffect(() => {
    const ctrl = new AbortController()
    const t = setTimeout(async () => {
      try {
        const qs = new URLSearchParams({ caption })
        if (accountId) qs.set('accountId', String(accountId))
        const res = await fetch(`/api/content/hashtags?${qs}`, { signal: ctrl.signal, cache: 'no-store' })
        const json = await res.json()
        if (res.ok) { setItems(json.suggestions || []); setPlatform(json.platform) }
      } catch {}
    }, 450)
    return () => { clearTimeout(t); ctrl.abort() }
  }, [caption, accountId])

  if (!items?.length) return null
  return (
    <div className="mt-3 rounded-xl border-2 border-dashed border-ink/40 bg-cream/60 p-2.5">
      <p className="text-[10px] font-extrabold uppercase tracking-wider text-ink-muted flex items-center gap-1 mb-2">
        <Sparkles size={11} />Suggested hashtags · ranked by real engagement{platform ? ` on ${platform}` : ''}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {items.map(s => (
          <button
            key={s.keyword}
            type="button"
            onClick={() => onPick(s.keyword)}
            title={`${s.posts} post${s.posts === 1 ? '' : 's'} · avg engagement ${s.avg_rate.toFixed(1)}%${s.matches_caption ? ' · matches your caption' : ''}${s.used_before ? ' · you used it before' : s.in_my_niche ? ' · in your niche' : ''}`}
            className={`chip transition-all hover:-translate-y-px ${s.matches_caption ? 'bg-yellow' : 'bg-paper hover:bg-lime'}`}
          >
            <Plus size={10} strokeWidth={3} />
            <Hash size={10} />{s.keyword.slice(1)}
            <span className="font-mono text-[10px] opacity-70">{s.avg_rate.toFixed(1)}%</span>
          </button>
        ))}
      </div>
    </div>
  )
}
