'use client'

import { useState } from 'react'
import { Play, Loader2, Timer, Rows3, HelpCircle } from 'lucide-react'
import SqlCode from '@/components/SqlCode'
import { toast } from '@/components/Toaster'
import { send } from '@/lib/useApi'
import { SHOWCASE } from '../_lib/showcase'
import ResultTable from './ResultTable'

interface Result { columns: string[]; rows: any[]; ms: number; rowCount: number }

const CONCEPT_COLOR = (c: string) =>
  c.startsWith('Window') ? 'bg-lavender' :
  c.includes('JOIN') || c.includes('M:N') ? 'bg-sky' :
  c.includes('EXISTS') || c.includes('subquery') ? 'bg-pink-soft' :
  c.includes('View') ? 'bg-teal-soft' :
  c.includes('function') ? 'bg-lime' :
  c.includes('Set operation') ? 'bg-coral text-white' :
  'bg-yellow'

export default function QueryLab() {
  const [selected, setSelected] = useState(SHOWCASE[0].key)
  const [results, setResults] = useState<Record<string, Result>>({})
  const [running, setRunning] = useState<string | null>(null)
  const q = SHOWCASE.find(s => s.key === selected)!
  const result = results[selected]

  async function runQuery(key: string) {
    setRunning(key)
    try {
      const r = await send<Result>('/api/db/query', 'POST', { key })
      setResults(prev => ({ ...prev, [key]: r }))
    } catch (e: any) {
      toast('Query failed', { kind: 'error', detail: e.message })
    } finally {
      setRunning(null)
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
      <nav className="min-w-0 flex lg:flex-col gap-2 overflow-x-auto no-scrollbar pb-1 lg:pb-0 lg:max-h-[720px] lg:overflow-y-auto lg:pr-1" aria-label="Showcase queries">
        {SHOWCASE.map((s, i) => {
          const active = s.key === selected
          return (
            <button
              key={s.key}
              onClick={() => setSelected(s.key)}
              className={`shrink-0 w-64 lg:w-full text-left rounded-xl border-2 border-ink px-3 py-2.5 transition-all ${
                active ? 'bg-ink text-yellow shadow-brutal-pink' : 'bg-paper hover:bg-yellow/40'
              }`}
            >
              <div className="flex items-center gap-2">
                <span className={`font-mono text-[10px] font-semibold px-1.5 rounded ${active ? 'bg-yellow text-ink' : 'bg-ink text-yellow'}`}>Q{String(i + 1).padStart(2, '0')}</span>
                <span className="font-bold text-[13px] truncate">{s.title}</span>
                {results[s.key] && <span className={`ml-auto w-2 h-2 rounded-full shrink-0 ${active ? 'bg-lime' : 'bg-teal'}`} title="ran" />}
              </div>
              <p className={`text-[11px] mt-1 truncate ${active ? 'text-white/60' : 'text-ink-muted'}`}>{s.concepts.join(' · ')}</p>
            </button>
          )
        })}
      </nav>

      <div className="card p-4 sm:p-6 min-w-0">
        <div className="flex flex-wrap gap-1.5 mb-3">
          {q.concepts.map(c => <span key={c} className={`chip ${CONCEPT_COLOR(c)}`}>{c}</span>)}
        </div>
        <h3 className="h-display text-2xl">{q.title}</h3>
        <p className="mt-2 text-[15px] font-medium text-ink flex gap-2">
          <HelpCircle size={18} className="shrink-0 mt-0.5 text-pink" />
          {q.question}
        </p>

        <SqlCode sql={q.sql.trim()} className="mt-4" />

        <div className="flex flex-wrap items-center gap-3 mt-4">
          <button onClick={() => runQuery(q.key)} disabled={running === q.key} className="btn btn-yellow">
            {running === q.key ? <Loader2 size={16} className="animate-spin" /> : <Play size={16} fill="currentColor" />}
            {result ? 'Run again' : 'Run query'}
          </button>
          {result && (
            <>
              <span className="chip bg-lime"><Timer size={11} />{result.ms} ms</span>
              <span className="chip bg-paper"><Rows3 size={11} />{result.rowCount} {result.rowCount === 1 ? 'row' : 'rows'}</span>
              <span className="text-[11px] font-semibold text-ink-muted">READ ONLY transaction · executed on the live database</span>
            </>
          )}
        </div>

        {result && (
          <div className="mt-4 animate-fade-up" key={`${q.key}-${result.ms}`}>
            <ResultTable columns={result.columns} rows={result.rows} highlightFirst />
          </div>
        )}
      </div>
    </div>
  )
}
