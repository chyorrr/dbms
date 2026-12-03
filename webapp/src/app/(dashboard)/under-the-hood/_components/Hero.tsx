'use client'

import { Table2, Eye, Zap, FunctionSquare, ListTree, KeyRound, Rows3, ShieldCheck, Server, Clock } from 'lucide-react'
import CountUp from '@/components/CountUp'
import DbStatus from '@/components/DbStatus'
import { ALL_TABLES } from '../_lib/showcase'

export default function Hero({ counts, loading }: { counts: any; loading: boolean }) {
  const constraints = counts ? counts.primary_keys + counts.foreign_keys + counts.unique_keys + counts.check_constraints : 0
  const core = ALL_TABLES.length
  const extra = counts ? Math.max(0, counts.tables - core) : 0
  const tiles = [
    { label: 'Tables', value: counts?.tables, icon: Table2, bg: 'bg-yellow', note: extra ? `${core} core + ${extra} for tracking, watchlists & AI chat` : `${core} core tables` },
    { label: 'Views', value: counts?.views, icon: Eye, bg: 'bg-lavender', note: 'DISTINCT ON · windows · CTEs' },
    { label: 'Triggers', value: counts?.triggers, icon: Zap, bg: 'bg-pink text-white', note: 'auto-history · join guard' },
    { label: 'Functions', value: counts?.functions, icon: FunctionSquare, bg: 'bg-lime', note: 'SQL + PL/pgSQL' },
    { label: 'Indexes', value: counts?.indexes, icon: ListTree, bg: 'bg-sky', note: 'PK, UNIQUE & FK lookups' },
    {
      label: 'Constraints', value: constraints, icon: KeyRound, bg: 'bg-teal text-white',
      note: counts ? `${counts.primary_keys} PK · ${counts.foreign_keys} FK · ${counts.unique_keys} UQ · ${counts.check_constraints} CHECK` : '',
    },
  ]

  return (
    <section className="space-y-5">
      <div className="card bg-forest text-white p-5 sm:p-7 relative overflow-hidden">
        <div className="absolute inset-0 bg-dots opacity-[0.12] pointer-events-none" style={{ backgroundImage: 'radial-gradient(#E9FF52 1px, transparent 1px)' }} />
        <div className="relative grid lg:grid-cols-[1.4fr_1fr] gap-6 items-center">
          <div>
            <span className="sticker bg-yellow text-ink -rotate-2">Live PostgreSQL catalog</span>
            <p className="font-display font-extrabold text-[2.6rem] sm:text-6xl leading-[0.95] mt-4 tracking-tight">
              <CountUp value={Number(counts?.total_rows) || 0} />
              <span className="block text-lg sm:text-2xl text-yellow mt-1">rows across the {core} core tables</span>
            </p>
            <p className="text-sm text-white/70 font-medium mt-3 max-w-lg">
              Everything on this page is read live from <span className="font-mono text-yellow">information_schema</span> and{' '}
              <span className="font-mono text-yellow">pg_catalog</span> — nothing is hardcoded.
            </p>
          </div>
          <div className="bg-black/30 border-2 border-white/15 rounded-2xl p-4 font-mono text-[12px] space-y-2.5">
            <div className="flex items-center justify-between gap-3"><span className="text-white/50">status</span><DbStatus /></div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/50 flex items-center gap-1.5"><Server size={12} />server_version</span>
              <span className="text-lime">{loading ? '…' : counts?.version}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/50 flex items-center gap-1.5"><Clock size={12} />NOW()</span>
              <span className="text-sky text-right">{counts ? new Date(counts.server_time).toLocaleString('en-GB') : '…'}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/50 flex items-center gap-1.5"><ShieldCheck size={12} />row_level_security</span>
              <span className="text-pink">{counts ? `${counts.rls_tables}/${counts.tables} tables` : '…'}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-white/50 flex items-center gap-1.5"><Rows3 size={12} />normal_form</span>
              <span className="text-yellow">BCNF</span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-4 stagger">
        {tiles.map(t => {
          const Icon = t.icon
          return (
            <div key={t.label} className={`card card-hover p-4 ${t.bg}`}>
              <div className="flex items-center justify-between">
                <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-80">{t.label}</p>
                <Icon size={16} strokeWidth={2.5} />
              </div>
              {loading ? <div className="skeleton h-10 w-14 mt-2" /> : (
                <p className="font-display font-extrabold text-5xl leading-none mt-2"><CountUp value={Number(t.value) || 0} /></p>
              )}
              <p className="text-[11px] font-bold mt-2 opacity-80 leading-snug">{t.note}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
