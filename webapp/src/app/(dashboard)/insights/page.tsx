'use client'

import { useEffect, useState } from 'react'
import InsightCard from '@/components/InsightCard'
import { Sparkles, RefreshCw } from 'lucide-react'

export default function InsightsPage() {
  const [insights, setInsights] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [activeTab, setActiveTab] = useState('All')
  const [generating, setGenerating] = useState(false)

  const fetchInsights = () => {
    fetch('/api/insights')
      .then(r => r.json())
      .then(d => {
        setInsights(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }

  useEffect(() => {
    fetchInsights()
  }, [])

  const handleGenerate = async () => {
    setGenerating(true)
    await fetch('/api/insights', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'Recommendations' }),
    }).catch(() => {})
    fetchInsights()
    setGenerating(false)
  }

  const filtered = activeTab === 'All'
    ? insights
    : insights.filter(i => i.insight_type.toLowerCase().includes(activeTab.toLowerCase()))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E8E4DC] gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
            AI Growth Insights &amp; Recommendations
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Algorithmic patterns derived from your PostgreSQL engagement &amp; follower records
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={generating}
          className="flex items-center gap-1.5 bg-[#2EB8A0] text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-[#259b86] shadow-sm transition-colors disabled:opacity-50 self-start sm:self-auto"
        >
          <Sparkles size={14} />
          <span>{generating ? 'Analyzing data...' : 'Generate AI Insight'}</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {['All', 'Content trends', 'Engagement analysis', 'Reach', 'Recommendations'].map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-full text-xs font-bold transition-all whitespace-nowrap ${
              activeTab === tab
                ? 'bg-[#1C1A17] text-[#EDE7D6] shadow-sm'
                : 'bg-white text-[#6B6560] border border-[#E0D9C8] hover:border-[#1C1A17]/30'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Grid of Insights */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map(i => (
          <div key={i.insight_id} className="bg-white rounded-3xl p-5 border border-[#E0D9C8] shadow-sm hover:shadow-md transition-shadow">
            <InsightCard
              type={i.insight_type}
              text={i.insight_text}
              date={i.generated_at}
            />
          </div>
        ))}
      </div>
    </div>
  )
}
