'use client'

import { useState } from 'react'
import { Clock, Star } from 'lucide-react'

export interface HeatCell { dow: number; block: number; posts: number; avg_rate: number; avg_views: number }

const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const DAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const BLOCKS = [0, 1, 2, 3, 4, 5]
const blockShort = (b: number) => `${String(b * 4).padStart(2, '0')}`
export const blockRange = (b: number) => `${String(b * 4).padStart(2, '0')}:00–${String((b * 4 + 4) % 24).padStart(2, '0')}:00`

function mix(a: string, b: string, t: number) {
  const pa = a.match(/\w\w/g)!.map(h => parseInt(h, 16))
  const pb = b.match(/\w\w/g)!.map(h => parseInt(h, 16))
  return `#${pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('')}`
}
/** cream → yellow → lime */
function heat(t: number) {
  return t < 0.5 ? mix('FFFDF8', 'E9FF52', t * 2) : mix('E9FF52', 'ABFF57', (t - 0.5) * 2)
}

export function bestOf(cells: HeatCell[], minPosts = 1) {
  return cells.filter(c => c.posts >= minPosts).sort((a, b) => b.avg_rate - a.avg_rate || b.posts - a.posts)[0] || null
}

export default function BestTimeHeatmap({ mine, everyone, compact = false }: { mine: HeatCell[]; everyone: HeatCell[]; compact?: boolean }) {
  const [scope, setScope] = useState<'me' | 'all'>(mine.length >= 4 ? 'me' : 'all')
  const cells = scope === 'me' ? mine : everyone
  const lookup = new Map(cells.map(c => [`${c.dow}-${c.block}`, c]))
  const rates = cells.map(c => c.avg_rate)
  const lo = Math.min(...rates, 0)
  const hi = Math.max(...rates, 1)
  const best = bestOf(cells, scope === 'all' ? 2 : 1) || bestOf(cells)

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="inline-flex rounded-xl border-2 border-ink overflow-hidden text-xs font-extrabold">
          {(['me', 'all'] as const).map(s => (
            <button key={s} onClick={() => setScope(s)}
              className={`px-3 py-1.5 transition-colors ${scope === s ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}>
              {s === 'me' ? `Me · ${mine.reduce((n, c) => n + c.posts, 0)} posts` : `Everyone · ${everyone.reduce((n, c) => n + c.posts, 0)}`}
            </button>
          ))}
        </div>
        {best && (
          <span className="sticker bg-lime -rotate-1">
            <Star size={11} strokeWidth={3} />{DAY_LONG[best.dow]} {blockRange(best.block)}
          </span>
        )}
      </div>

      <div className="grid gap-1" style={{ gridTemplateColumns: `${compact ? 30 : 38}px repeat(6, minmax(0, 1fr))` }}>
        <span />
        {BLOCKS.map(b => (
          <span key={b} className="text-[10px] font-extrabold text-ink-muted text-center tabular-nums">{blockShort(b)}h</span>
        ))}
        {DAY_ORDER.map(d => (
          <div key={d} className="contents">
            <span className="text-[10px] sm:text-[11px] font-extrabold text-ink-muted self-center">{DAY[d]}</span>
            {BLOCKS.map(b => {
              const c = lookup.get(`${d}-${b}`)
              const isBest = best && c && best.dow === d && best.block === b
              const t = c ? (c.avg_rate - lo) / Math.max(0.01, hi - lo) : 0
              return (
                <div
                  key={b}
                  title={c ? `${DAY_LONG[d]} ${blockRange(b)} IST · ${c.avg_rate}% avg engagement · ${c.posts} post${c.posts === 1 ? '' : 's'} · ${Math.round(c.avg_views).toLocaleString('en-IN')} avg views` : `${DAY_LONG[d]} ${blockRange(b)} — no posts yet`}
                  className={`relative rounded-md border-ink flex flex-col items-center justify-center tabular-nums transition-transform hover:scale-105 hover:z-10 ${
                    compact ? 'h-8' : 'h-10 sm:h-12'
                  } ${c ? 'border-2' : 'border border-dashed border-ink/25 bg-cream/60'} ${isBest ? 'shadow-brutal-sm ring-2 ring-pink ring-offset-1' : ''}`}
                  style={c ? { background: heat(t) } : undefined}
                >
                  {c && (
                    <>
                      <span className={`font-extrabold leading-none ${compact ? 'text-[9px] sm:text-[10px]' : 'text-[10px] sm:text-xs'}`}>{c.avg_rate.toFixed(0)}%</span>
                      {!compact && <span className="text-[9px] font-bold text-ink-muted leading-none mt-0.5">{c.posts}×</span>}
                    </>
                  )}
                  {isBest && <Star size={10} className="absolute -top-1.5 -right-1.5 fill-pink text-ink" />}
                </div>
              )
            })}
          </div>
        ))}
      </div>

      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted mt-3">
        <Clock size={11} />Avg engagement rate by weekday × 4-hour block (IST) · <span className="font-mono">EXTRACT(DOW/HOUR FROM posted_at)</span>
      </p>
    </div>
  )
}
