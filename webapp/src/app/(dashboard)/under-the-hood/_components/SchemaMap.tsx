'use client'

import { useState } from 'react'
import { KeyRound, ArrowRight, Link2 } from 'lucide-react'
import { TABLE_GROUPS, BRIDGE_TABLES, WEAK_TABLES } from '../_lib/showcase'
import TableInspector from './TableInspector'

export interface Constraint {
  table_name: string
  name: string
  type: 'p' | 'f' | 'u' | 'c'
  definition: string
  columns: string[]
  ref_table: string | null
  ref_columns: string[]
}

export default function SchemaMap({ overview, loading }: { overview: any; loading: boolean }) {
  const [open, setOpen] = useState<string | null>(null)
  const rowCounts: Record<string, number> = Object.fromEntries((overview?.rowCounts || []).map((r: any) => [r.table_name, Number(r.row_count)]))
  const constraints: Constraint[] = overview?.constraints || []
  const byTable = (t: string, type: Constraint['type']) => constraints.filter(c => c.table_name === t && c.type === type)
  const referencedBy = (t: string) => constraints.filter(c => c.type === 'f' && c.ref_table === t)
  const colCount = (t: string) => (overview?.columns || []).filter((c: any) => c.table_name === t).length

  return (
    <>
      <div className="grid md:grid-cols-2 xl:grid-cols-4 gap-4">
        {TABLE_GROUPS.map(group => (
          <div key={group.area} className="rounded-2xl border-2 border-ink p-3 sm:p-4 bg-paper/50 bg-grid">
            <div className="flex items-center justify-between mb-3">
              <span className="sticker" style={{ background: group.color }}>{group.area}</span>
              <span className="text-[11px] font-bold text-ink-muted">{group.tables.length} tables</span>
            </div>
            <div className="space-y-3">
              {group.tables.map(t => {
                const pk = byTable(t, 'p')[0]
                const fks = byTable(t, 'f')
                const bridge = BRIDGE_TABLES.includes(t)
                const weak = WEAK_TABLES.includes(t)
                return (
                  <button
                    key={t}
                    onClick={() => setOpen(t)}
                    className={`card card-hover w-full text-left p-3 group ${weak ? 'border-[3px] border-double' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-mono font-semibold text-[13px] break-all group-hover:underline decoration-2 decoration-pink underline-offset-2">{t}</p>
                      {loading ? <span className="skeleton h-5 w-10" /> : (
                        <span className="chip bg-yellow tabular-nums shrink-0">{(rowCounts[t] ?? 0).toLocaleString('en-IN')} rows</span>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {bridge && <span className="chip bg-pink text-white">M:N bridge</span>}
                      {weak && <span className="chip bg-ink text-yellow">WEAK entity</span>}
                      {!loading && <span className="chip bg-paper">{colCount(t)} cols</span>}
                    </div>
                    {pk && (
                      <p className="mt-2 text-[11px] font-mono flex items-center gap-1.5">
                        <KeyRound size={11} className="text-coral shrink-0" />
                        <span className="font-semibold">PK</span>
                        <span className="text-ink-muted truncate">({pk.columns.join(', ')})</span>
                      </p>
                    )}
                    {fks.map(fk => (
                      <p key={fk.name} className="text-[11px] font-mono flex items-center gap-1.5 mt-0.5">
                        <ArrowRight size={11} className="text-teal shrink-0" />
                        <span className="truncate">
                          {fk.columns.join(', ')} <span className="text-ink-muted">→</span>{' '}
                          <span className="text-teal font-semibold">{fk.ref_table}.{fk.ref_columns.join(', ')}</span>
                        </span>
                      </p>
                    ))}
                    {referencedBy(t).length > 0 && (
                      <p className="text-[10px] font-bold text-ink-muted mt-1.5 flex items-center gap-1">
                        <Link2 size={10} /> referenced by {referencedBy(t).length}
                      </p>
                    )}
                  </button>
                )
              })}
            </div>
          </div>
        ))}
      </div>
      <p className="text-xs font-semibold text-ink-muted mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="flex items-center gap-1"><KeyRound size={12} className="text-coral" /> primary key</span>
        <span className="flex items-center gap-1"><ArrowRight size={12} className="text-teal" /> foreign key → referenced column</span>
        <span>Double border = weak entity (borrows its owner&apos;s key)</span>
        <span>Click any table to inspect columns, constraints and live rows.</span>
      </p>

      {open && <TableInspector name={open} overview={overview} onClose={() => setOpen(null)} onOpen={setOpen} />}
    </>
  )
}
