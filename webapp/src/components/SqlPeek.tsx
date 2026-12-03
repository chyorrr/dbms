'use client'

import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Code2, X, Timer, Rows3, Copy, Check } from 'lucide-react'
import SqlCode from './SqlCode'
import type { QueryLog } from '@/lib/db'

/** "Show me the SQL" — opens a drawer with the exact queries the API just executed, with timings. */
export default function SqlPeek({ queries }: { queries: QueryLog | undefined; label?: string }) {
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState<number | null>(null)
  const list = queries || []
  const total = list.reduce((s, q) => s + q.ms, 0)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        disabled={!list.length}
        className="btn btn-sm bg-ink text-yellow !px-2.5"
        title="See the queries behind this page"
        aria-label="See the queries behind this page"
      >
        <Code2 size={16} />
      </button>

      {open && typeof document !== 'undefined' && createPortal(
        <div className="fixed inset-0 z-[90] flex justify-end" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={() => setOpen(false)} />
          <aside className="relative w-full max-w-2xl h-full bg-cream border-l-2 border-ink animate-slide-in flex flex-col">
            <header className="flex items-center justify-between gap-3 p-5 border-b-2 border-ink bg-yellow">
              <div>
                <p className="eyebrow text-ink">Under the hood</p>
                <h2 className="h-display text-2xl">{list.length} live {list.length === 1 ? 'query' : 'queries'} · {total} ms</h2>
              </div>
              <button onClick={() => setOpen(false)} className="btn btn-sm btn-ghost" aria-label="Close"><X size={16} /></button>
            </header>
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {list.map((q, i) => (
                <section key={i} className="card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="font-display font-extrabold text-base">{q.label}</h3>
                    <div className="flex items-center gap-1.5">
                      <span className="chip bg-lime"><Timer size={11} />{q.ms} ms</span>
                      <span className="chip bg-paper"><Rows3 size={11} />{q.rows} {q.rows === 1 ? 'row' : 'rows'}</span>
                      <button
                        onClick={() => { navigator.clipboard?.writeText(q.sql); setCopied(i); setTimeout(() => setCopied(null), 1200) }}
                        className="chip bg-paper hover:bg-yellow" aria-label="Copy SQL"
                      >
                        {copied === i ? <Check size={11} /> : <Copy size={11} />}
                      </button>
                    </div>
                  </div>
                  <SqlCode sql={q.sql} />
                </section>
              ))}
            </div>
          </aside>
        </div>,
        document.body,
      )}
    </>
  )
}
