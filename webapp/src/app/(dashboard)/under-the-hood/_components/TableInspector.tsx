'use client'

import { useEffect } from 'react'
import { X, KeyRound, ArrowRight, ShieldAlert, Fingerprint, CheckCheck, EyeOff, ListTree } from 'lucide-react'
import { useApi } from '@/lib/useApi'
import SqlCode from '@/components/SqlCode'
import { ErrorState, SkeletonRows } from '@/components/States'
import ResultTable from './ResultTable'
import { BRIDGE_TABLES, WEAK_TABLES } from '../_lib/showcase'
import type { Constraint } from './SchemaMap'

const ENTITY_NOTES: Record<string, string> = {
  account_growth_history: 'Weak entity: cannot exist without its social account. Its key is (account_id, recorded_at) — the owner\'s key plus the partial key recorded_at.',
  manager_creators: 'Bridge table for the M:N "handles" relationship. Composite PK (manager_id, creator_id) stops duplicate assignments.',
  campaign_creators: 'Bridge table for the M:N "participates_in" relationship. Carries the relationship attribute `status`, guarded by a CHECK and a BEFORE INSERT trigger.',
  content_keywords: 'Bridge table for the M:N "tagged_with" relationship between posts and hashtags.',
  users: 'Central entity. creators / managers / a_r_professionals are 1:1 specialisations (UNIQUE user_id). password_hash is never sent to the browser.',
  social_accounts: 'UNIQUE (platform, username) is a second candidate key. Every UPDATE of followers fires trg_log_follower_snapshot.',
  engagement_metrics: 'Time-series snapshots per post. view_latest_metrics picks the newest one with DISTINCT ON so nothing is double counted.',
  campaigns: 'Status (Active / Upcoming / Completed) is NOT stored — it is derived from dates in view_campaign_overview.',
}

export default function TableInspector({ name, overview, onClose, onOpen }: {
  name: string
  overview: any
  onClose: () => void
  onOpen: (t: string) => void
}) {
  const { data, error, loading, reload } = useApi<any>(`/api/db/table/${name}`)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const constraints: Constraint[] = (overview?.constraints || []).filter((c: Constraint) => c.table_name === name)
  const pkCols = constraints.find(c => c.type === 'p')?.columns || []
  const fkByCol: Record<string, Constraint> = {}
  constraints.filter(c => c.type === 'f').forEach(c => c.columns.forEach(col => { fkByCol[col] = c }))
  const uqCols = new Set(constraints.filter(c => c.type === 'u').flatMap(c => c.columns))
  const checks = constraints.filter(c => c.type === 'c')
  const uniques = constraints.filter(c => c.type === 'u')
  const incoming = (overview?.constraints || []).filter((c: Constraint) => c.type === 'f' && c.ref_table === name)
  const indexes = (overview?.indexes || []).filter((i: any) => i.table_name === name)
  const rowSql = data?._queries?.find((q: any) => q.label.startsWith('First 10 rows'))?.sql

  return (
    <div className="fixed inset-0 z-[90] flex justify-end" role="dialog" aria-modal="true" aria-label={`Table ${name}`}>
      <div className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]" onClick={onClose} />
      <aside className="relative w-full max-w-3xl h-full bg-cream border-l-2 border-ink animate-slide-in flex flex-col">
        <header className="p-5 border-b-2 border-ink bg-yellow flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow text-ink">{data?.kind === 'view' ? 'View' : 'Table'} · public schema</p>
            <h2 className="font-mono font-semibold text-xl sm:text-2xl break-all">{name}</h2>
            <div className="flex flex-wrap gap-1.5 mt-2">
              {data && <span className="chip bg-paper tabular-nums">{data.total.toLocaleString('en-IN')} rows</span>}
              {data && <span className="chip bg-paper">{data.columns.length + (data.hiddenColumns?.length || 0)} columns</span>}
              {BRIDGE_TABLES.includes(name) && <span className="chip bg-pink text-white">M:N bridge</span>}
              {WEAK_TABLES.includes(name) && <span className="chip bg-ink text-yellow">WEAK entity</span>}
            </div>
          </div>
          <button onClick={onClose} className="btn btn-sm btn-ghost" aria-label="Close"><X size={16} /></button>
        </header>

        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {ENTITY_NOTES[name] && <p className="card-flat bg-paper p-3.5 text-sm font-medium leading-relaxed">{ENTITY_NOTES[name]}</p>}
          {error && <ErrorState message={error} onRetry={reload} />}
          {loading && !data && <SkeletonRows rows={6} className="h-9" />}

          {data && (
            <>
              <section>
                <h3 className="font-display font-extrabold text-lg mb-2">Columns</h3>
                <div className="overflow-x-auto border-2 border-ink rounded-xl bg-paper">
                  <table className="table-brutal text-[13px]">
                    <thead><tr className="bg-cream"><th className="pt-2.5">Column</th><th className="pt-2.5">Type</th><th className="pt-2.5">Keys</th><th className="pt-2.5">Default</th></tr></thead>
                    <tbody>
                      {data.columns.map((c: any) => {
                        const fk = fkByCol[c.column_name]
                        return (
                          <tr key={c.column_name}>
                            <td className="!py-2 font-mono font-semibold">{c.column_name}</td>
                            <td className="!py-2 font-mono text-[12px] text-ink-muted">{c.udt_name}{c.nullable ? '' : ' NOT NULL'}</td>
                            <td className="!py-2">
                              <div className="flex flex-wrap gap-1">
                                {pkCols.includes(c.column_name) && <span className="chip bg-coral text-white"><KeyRound size={10} />PK</span>}
                                {fk && (
                                  <button onClick={() => onOpen(fk.ref_table!)} className="chip bg-teal text-white hover:bg-ink">
                                    <ArrowRight size={10} />{fk.ref_table}
                                  </button>
                                )}
                                {uqCols.has(c.column_name) && <span className="chip bg-lavender"><Fingerprint size={10} />UNIQUE</span>}
                              </div>
                            </td>
                            <td className="!py-2 font-mono text-[11px] text-ink-muted max-w-[180px] truncate" title={c.column_default || ''}>{c.column_default || '—'}</td>
                          </tr>
                        )
                      })}
                      {data.hiddenColumns?.map((c: string) => (
                        <tr key={c} className="bg-pink-soft/60">
                          <td className="!py-2 font-mono font-semibold">{c}</td>
                          <td colSpan={3} className="!py-2 text-[12px] font-bold flex items-center gap-1.5"><EyeOff size={12} />bcrypt hash — never sent to the browser</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>

              {(checks.length > 0 || uniques.length > 0 || incoming.length > 0 || indexes.length > 0) && (
                <section className="grid sm:grid-cols-2 gap-3">
                  {checks.length > 0 && (
                    <div className="card-flat bg-paper p-3.5">
                      <p className="font-bold text-sm flex items-center gap-1.5 mb-2"><ShieldAlert size={14} className="text-pink" />CHECK constraints</p>
                      {checks.map(c => <p key={c.name} className="font-mono text-[11px] leading-relaxed break-words mb-1.5"><span className="text-ink-muted">{c.name}:</span> {c.definition}</p>)}
                    </div>
                  )}
                  {uniques.length > 0 && (
                    <div className="card-flat bg-paper p-3.5">
                      <p className="font-bold text-sm flex items-center gap-1.5 mb-2"><Fingerprint size={14} className="text-lavender" />UNIQUE (candidate keys)</p>
                      {uniques.map(c => <p key={c.name} className="font-mono text-[11px] mb-1">({c.columns.join(', ')})</p>)}
                    </div>
                  )}
                  {incoming.length > 0 && (
                    <div className="card-flat bg-paper p-3.5">
                      <p className="font-bold text-sm flex items-center gap-1.5 mb-2"><CheckCheck size={14} className="text-teal" />Referenced by</p>
                      <div className="flex flex-wrap gap-1.5">
                        {incoming.map((c: Constraint) => (
                          <button key={c.name} onClick={() => onOpen(c.table_name)} className="chip bg-cream hover:bg-yellow font-mono">{c.table_name}.{c.columns.join(',')}</button>
                        ))}
                      </div>
                    </div>
                  )}
                  {indexes.length > 0 && (
                    <div className="card-flat bg-paper p-3.5">
                      <p className="font-bold text-sm flex items-center gap-1.5 mb-2"><ListTree size={14} className="text-sky" />{indexes.length} indexes</p>
                      {indexes.map((i: any) => <p key={i.name} className="font-mono text-[11px] truncate" title={i.definition}>{i.name}</p>)}
                    </div>
                  )}
                </section>
              )}

              <section>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-display font-extrabold text-lg">First {data.rows.length} rows</h3>
                  <span className="text-[11px] font-bold text-ink-muted">live · ordered by PK</span>
                </div>
                <ResultTable columns={data.columns.map((c: any) => c.column_name)} rows={data.rows} />
              </section>

              {rowSql && <SqlCode sql={rowSql} />}
            </>
          )}
        </div>
      </aside>
    </div>
  )
}
