'use client'

import { useState } from 'react'
import { ChevronDown, Eye, FunctionSquare, ListTree } from 'lucide-react'
import SqlCode from '@/components/SqlCode'

const VIEW_NOTES: Record<string, string> = {
  view_latest_metrics: 'Newest engagement snapshot per post using DISTINCT ON — the base of every analytic view.',
  view_top_content_by_engagement: 'Every post with metrics, ranked globally and per creator with DENSE_RANK().',
  view_creator_content_summary: 'One row per creator. Followers and posts are aggregated in separate CTEs to avoid fan-out.',
  view_platform_comparison: 'Instagram vs YouTube vs TikTok — audience, views and engagement rate.',
  view_campaign_overview: 'Campaigns with status derived from dates (CASE) and combined reach of the roster.',
  view_creator_discovery: 'Talent discovery: summary + 30/90-day growth from fn_creator_growth_pct + signed/unsigned.',
  view_account_growth: 'Month-over-month follower delta per account with the LAG() window function.',
}
const FN_NOTES: Record<string, string> = {
  fn_engagement_score: 'IMMUTABLE SQL function: likes + 2·comments + 3·shares + 2·saves.',
  fn_creator_growth_pct: 'STABLE SQL function: % follower growth over N days, reading the weak entity history.',
  fn_log_follower_snapshot: 'PL/pgSQL trigger function behind trg_log_follower_snapshot.',
  fn_guard_campaign_join: 'PL/pgSQL trigger function behind trg_guard_campaign_join.',
}

function Expandable({ title, note, badge, sql, icon: Icon, color }: { title: string; note?: string; badge?: string; sql: string; icon: any; color: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="card-flat bg-paper overflow-hidden">
      <button onClick={() => setOpen(o => !o)} className="w-full text-left p-3.5 flex items-start gap-3 hover:bg-yellow/30 transition-colors" aria-expanded={open}>
        <span className="w-8 h-8 rounded-lg border-2 border-ink flex items-center justify-center shrink-0" style={{ background: color }}><Icon size={15} /></span>
        <span className="min-w-0 flex-1">
          <span className="font-mono font-semibold text-[13px] break-all">{title}</span>
          {badge && <span className="chip bg-cream ml-2 align-middle">{badge}</span>}
          {note && <span className="block text-[12px] text-ink-muted font-medium mt-0.5">{note}</span>}
        </span>
        <ChevronDown size={18} className={`shrink-0 mt-1 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="px-3.5 pb-3.5"><SqlCode sql={sql.trim()} className="max-h-[380px]" /></div>}
    </div>
  )
}

export default function ObjectsSection({ overview }: { overview: any }) {
  const [showIdx, setShowIdx] = useState(false)
  const views: any[] = overview?.views || []
  const fns: any[] = (overview?.routines || []).filter((r: any) => !r.returns.includes('trigger'))
  const indexes: any[] = overview?.indexes || []
  const custom = indexes.filter(i => i.name.startsWith('idx_'))

  return (
    <div className="grid xl:grid-cols-2 gap-4">
      <div className="space-y-2.5">
        <h3 className="font-display font-extrabold text-lg flex items-center gap-2"><Eye size={18} />{views.length} views</h3>
        {views.map(v => (
          <Expandable key={v.name} title={v.name} note={VIEW_NOTES[v.name]} sql={`CREATE VIEW ${v.name} AS\n${v.definition}`} icon={Eye} color="#C9B6FF" />
        ))}
      </div>
      <div className="space-y-2.5">
        <h3 className="font-display font-extrabold text-lg flex items-center gap-2"><FunctionSquare size={18} />{fns.length} stored functions</h3>
        {fns.map(f => (
          <Expandable key={f.name} title={`${f.name}(${f.args})`} badge={`${f.language} → ${f.returns}`} note={FN_NOTES[f.name]} sql={f.source} icon={FunctionSquare} color="#ABFF57" />
        ))}

        <h3 className="font-display font-extrabold text-lg flex items-center gap-2 pt-3"><ListTree size={18} />{indexes.length} indexes</h3>
        <div className="card-flat bg-paper p-3.5">
          <p className="text-[13px] font-medium">
            <b>{indexes.length - custom.length}</b> created automatically for PRIMARY KEY / UNIQUE constraints, plus <b>{custom.length}</b> hand-made B-tree
            indexes on foreign keys and time-series columns (e.g. <span className="font-mono">engagement_metrics(content_id, recorded_at DESC)</span> makes the DISTINCT ON in view_latest_metrics fast).
          </p>
          <button onClick={() => setShowIdx(s => !s)} className="btn btn-sm btn-ghost mt-3">{showIdx ? 'Hide' : 'Show'} custom indexes</button>
          {showIdx && (
            <div className="mt-3 space-y-1.5">
              {custom.map(i => <p key={i.name} className="font-mono text-[11px] break-words bg-cream rounded-lg px-2.5 py-1.5">{i.definition.replace(' ON public.', ' ON ').replace(' USING btree', '')}</p>)}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
