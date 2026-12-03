'use client'

import { useState } from 'react'
import { Sparkles, Wand2, Loader2, Brain, CalendarClock } from 'lucide-react'
import { useApi, send } from '@/lib/useApi'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import InsightCard, { INSIGHT_STYLE } from '@/components/InsightCard'
import { toast } from '@/components/Toaster'
import { ErrorState, EmptyState, SkeletonRows } from '@/components/States'
import BestTimeHeatmap from '../dashboard/_components/BestTimeHeatmap'
import AiPanel from './_components/AiPanel'

export default function InsightsPage() {
  const [type, setType] = useState('All')
  const url = `/api/insights${type !== 'All' ? `?type=${encodeURIComponent(type)}` : ''}`
  const { data, error, loading, reload, queries } = useApi<any>(url)
  const [generating, setGenerating] = useState(false)
  const [freshIds, setFreshIds] = useState<number[]>([])
  const [lastRun, setLastRun] = useState<any[]>([])

  const total = (data?.types || []).reduce((s: number, t: any) => s + t.count, 0)

  async function generate() {
    setGenerating(true)
    try {
      const res = await send('/api/insights', 'POST')
      setFreshIds([res.insight.insight_id])
      setLastRun(res._queries || [])
      toast(`New ${res.insight.insight_type} insight`, {
        kind: 'success',
      })
      if (type !== 'All' && type !== res.insight.insight_type) setType('All')
      else await reload()
    } catch (e: any) {
      toast(e.message, { kind: 'error' })
    } finally {
      setGenerating(false)
    }
  }

  async function aiSaved(ids: number[]) {
    setFreshIds(ids)
    if (type !== 'All') setType('All')
    else await reload()
  }

  if (error) return <ErrorState message={error} onRetry={reload} />

  return (
    <div>
      <PageHeader
        eyebrow="AI insights"
        title="What to do"
        highlight="next"
        subtitle="Personal recommendations based on your posts, growth and audience."
        actions={
          <>
            {lastRun.length > 0 && <SqlPeek queries={lastRun} label="Last generation" />}
            <SqlPeek queries={queries} />
          </>
        }
      />

      <AiPanel onSaved={aiSaved} />

      <section className="card bg-ink text-white p-6 sm:p-8 mt-6 relative overflow-hidden animate-fade-up">
        <div className="absolute inset-0 bg-dots opacity-[0.07] invert pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center gap-6">
          <span className="w-16 h-16 rounded-2xl bg-yellow border-2 border-white/80 flex items-center justify-center text-ink rotate-6 shadow-[4px_4px_0_0_#FF6B8A] shrink-0">
            <Brain size={30} />
          </span>
          <div className="flex-1">
            <h2 className="h-display !text-white text-2xl sm:text-3xl">Quick insights</h2>
            <p className="text-white/70 text-sm sm:text-base font-medium mt-1 max-w-2xl">
              An instant tip straight from your numbers: your best-performing format, your fastest-growing account,
              the best day and time to post, and when you&apos;ll hit your next follower milestone.
            </p>
          </div>
          <button onClick={generate} disabled={generating} className="btn btn-yellow !text-base !px-6 !py-3.5 self-start lg:self-auto">
            {generating ? <Loader2 size={18} className="animate-spin" /> : <Wand2 size={18} />}
            {generating ? 'Crunching…' : 'Get a quick insight'}
          </button>
        </div>
      </section>

      <section className="card p-5 sm:p-6 mt-6 animate-fade-up">
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div>
            <h2 className="h-display text-xl flex items-center gap-2"><CalendarClock size={20} />When should you post?</h2>
            <p className="text-xs text-ink-muted font-semibold mt-0.5 max-w-xl">
              The darker the square, the better your posts do at that day and time (IST). Not many posts yet?
              Switch to <b>Everyone</b> to see what works across all creators.
            </p>
          </div>
        </div>
        {loading && !data ? <div className="skeleton h-[380px]" /> : (
          <BestTimeHeatmap mine={data?.heatmap?.mine || []} everyone={data?.heatmap?.everyone || []} />
        )}
      </section>

      <div className="flex flex-wrap gap-2 mt-6 mb-5">
        <button onClick={() => setType('All')}
          className={`chip !py-1.5 !px-3.5 text-xs ${type === 'All' ? 'bg-ink text-yellow' : 'bg-paper hover:bg-yellow'}`}>
          All <span className="opacity-70">{total}</span>
        </button>
        {(data?.types || []).map((t: any) => (
          <button key={t.insight_type} onClick={() => setType(t.insight_type)}
            className={`chip !py-1.5 !px-3.5 text-xs ${type === t.insight_type ? 'bg-ink text-yellow' : 'hover:-translate-y-0.5 transition-transform'}`}
            style={type === t.insight_type ? undefined : { background: INSIGHT_STYLE[t.insight_type]?.bg || '#FFFDF8' }}>
            {t.insight_type} <span className="opacity-70">{t.count}</span>
          </button>
        ))}
      </div>

      {loading && !data ? <SkeletonRows rows={3} className="h-40" /> : !data?.insights?.length ? (
        <EmptyState title="No insights yet" message="Hit “Generate insights” or “Get a quick insight” to create your first one." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 stagger">
          {data.insights.map((i: any) => (
            <div key={i.insight_id} className={freshIds.includes(i.insight_id) ? 'relative' : undefined}>
              {freshIds.includes(i.insight_id) && (
                <span className="sticker bg-pink text-white absolute -top-3 -right-2 z-10 rotate-6"><Sparkles size={11} />Just now</span>
              )}
              <InsightCard type={i.insight_type} text={i.insight_text} date={i.generated_at} />
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
