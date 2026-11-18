'use client'

import { useState, useEffect } from 'react'
import PlatformBadge from '@/components/PlatformBadge'

export default function ImportDataPage() {
  const [history, setHistory] = useState<any[]>([])
  const [platform, setPlatform] = useState('Instagram')
  const [numItems, setNumItems] = useState(22)
  const [step, setStep] = useState<1 | 2 | 3>(1)
  const [analyzing, setAnalyzing] = useState(false)
  const [result, setResult] = useState<any>(null)

  useEffect(() => {
    fetch('/api/import')
      .then(r => r.json())
      .then(d => setHistory(d))
      .catch(() => {})
  }, [])

  const handleAnalyze = () => {
    setAnalyzing(true)
    setTimeout(() => {
      setResult({
        found: numItems,
        newCount: Math.max(1, numItems - 4),
        duplicates: 4,
      })
      setAnalyzing(false)
      setStep(2)
    }, 1200)
  }

  const handleImport = async () => {
    setStep(3)
  }

  // ── DESKTOP ─────────────────────────────────────────────────────────────
  const Desktop = () => (
    <div className="p-6">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#1A1A1A]">Import Social Media Data</h1>
          <p className="text-sm text-[#6B6560] mt-0.5">Automated connector layer for Apify &amp; public social platform endpoints</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6">
        {/* Step 1 & 2 */}
        <div className="bg-white rounded-xl border border-[#E8E4DC] p-6">
          <h2 className="text-sm font-semibold text-[#1A1A1A] mb-4">1. Choose Platform &amp; Scope</h2>
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#6B6560] uppercase tracking-wider mb-1">Target Platform</label>
              <select
                value={platform}
                onChange={e => setPlatform(e.target.value)}
                className="w-full rounded-lg border border-[#E8E4DC] px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              >
                <option value="Instagram">Instagram (@riya.live)</option>
                <option value="YouTube">YouTube (Harsh AI Dev)</option>
                <option value="TikTok">TikTok (Johniton Music)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#6B6560] uppercase tracking-wider mb-1">Items to Fetch</label>
              <input
                type="number"
                value={numItems}
                onChange={e => setNumItems(Number(e.target.value))}
                className="w-full rounded-lg border border-[#E8E4DC] px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>

            <div className="flex flex-col gap-2 p-3 bg-[#F5F2EC] rounded-xl text-xs text-[#1A1A1A]">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="accent-[#2EB8A0]" />
                Fetch posts and reels published in the last 30 days
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="accent-[#2EB8A0]" />
                Calculate snapshot engagement metrics (likes, views, saves)
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" defaultChecked className="accent-[#2EB8A0]" />
                Deduplicate posts using source_post_id
              </label>
            </div>

            <button
              onClick={handleAnalyze}
              disabled={analyzing}
              className="w-full bg-[#2EB8A0] text-white text-sm font-semibold rounded-lg py-2.5 hover:bg-[#259b86] transition-colors disabled:opacity-50"
            >
              {analyzing ? 'Inspecting platform records...' : 'Analyze incoming data'}
            </button>
          </div>

          {step >= 2 && (
            <div className="mt-6 pt-5 border-t border-[#E8E4DC] animate-fadeIn">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-[#6B6560] mb-3">2. Validation Result</h3>
              <div className="grid grid-cols-3 gap-2 text-center mb-4">
                <div className="p-2.5 bg-[#E0F7F3] rounded-lg">
                  <p className="font-bold text-sm text-[#2EB8A0]">{result?.found || 22}</p>
                  <p className="text-[10px] text-[#6B6560]">found</p>
                </div>
                <div className="p-2.5 bg-[#E8FFD4] rounded-lg">
                  <p className="font-bold text-sm text-[#4B7B1E]">{result?.newCount || 18}</p>
                  <p className="text-[10px] text-[#6B6560]">new items</p>
                </div>
                <div className="p-2.5 bg-[#F5F2EC] rounded-lg">
                  <p className="font-bold text-sm text-[#6B6560]">{result?.duplicates || 4}</p>
                  <p className="text-[10px] text-[#6B6560]">duplicates</p>
                </div>
              </div>
              <button
                onClick={handleImport}
                className="w-full bg-[#1C1A17] text-[#EDE7D6] text-sm font-bold rounded-lg py-2.5 hover:bg-black transition-colors"
              >
                {step === 3 ? '✓ Records successfully imported!' : 'Confirm & store into database'}
              </button>
            </div>
          )}
        </div>

        {/* History Table */}
        <div className="bg-white rounded-xl border border-[#E8E4DC] p-6">
          <h2 className="text-sm font-semibold text-[#1A1A1A] mb-4">Import History</h2>
          <table className="w-full text-xs">
            <thead className="border-b border-[#E8E4DC] text-[#6B6560]">
              <tr>
                <th className="text-left py-2">Timestamp</th>
                <th className="text-left py-2">Platform</th>
                <th className="text-right py-2">Fetched</th>
                <th className="text-right py-2">New</th>
                <th className="text-right py-2">Status</th>
              </tr>
            </thead>
            <tbody>
              {history.map((h: any) => (
                <tr key={h.id} className="border-b border-[#F5F2EC]">
                  <td className="py-2.5 text-[#6B6560]">{h.date}</td>
                  <td className="py-2.5">
                    <PlatformBadge platform={h.platform} size="sm" />
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{h.found}</td>
                  <td className="py-2.5 text-right tabular-nums font-semibold text-[#2EB8A0]">{h.newCount}</td>
                  <td className="py-2.5 text-right font-bold text-[#4B7B1E]">✓ {h.status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )

  // ── MOBILE M09 (Fresh numbers, all done!) ────────────────────────────────
  const Mobile = () => (
    <div className="pb-24 px-6 pt-10">
      {step === 3 ? (
        <div className="text-center mt-8">
          <div className="w-20 h-20 rounded-full bg-[#ABFF57] text-[#1C1A17] text-4xl flex items-center justify-center mx-auto shadow-md">
            ✓
          </div>
          <h1 className="text-3xl font-black text-[#1C1A17] mt-6 tracking-tight">
            Fresh numbers,<br />all done!
          </h1>
          <p className="text-sm text-[#6B6560] mt-2">New metrics and growth records stored in PostgreSQL.</p>

          <div className="flex justify-center gap-3 mt-6">
            <span className="bg-[#E9FF52] text-[#1C1A17] text-xs font-bold px-3 py-1.5 rounded-full">
              4 platforms
            </span>
            <span className="bg-[#E9FF52] text-[#1C1A17] text-xs font-bold px-3 py-1.5 rounded-full">
              22 new posts
            </span>
          </div>

          <div className="mt-8">
            <button
              onClick={() => setStep(1)}
              className="w-full bg-[#1C1A17] text-[#EDE7D6] text-sm font-bold py-4 rounded-full"
            >
              Run another sync
            </button>
          </div>
        </div>
      ) : (
        <div>
          <h1 className="text-4xl font-black text-[#1C1A17] tracking-tight">Import data</h1>
          <p className="text-sm text-[#6B6560] mt-1">Sync latest numbers from your channels</p>

          <div className="bg-white rounded-3xl p-5 mt-6 border border-[#E0D9C8]">
            <p className="text-xs uppercase tracking-wider text-[#6B6560] font-semibold mb-2">Select Channel</p>
            <select
              value={platform}
              onChange={e => setPlatform(e.target.value)}
              className="w-full rounded-2xl border border-[#E0D9C8] p-3 text-sm bg-white mb-4"
            >
              <option value="Instagram">Instagram (@riya.live)</option>
              <option value="YouTube">YouTube (Harsh AI Dev)</option>
              <option value="TikTok">TikTok (Johniton Music)</option>
            </select>

            <button
              onClick={handleAnalyze}
              className="w-full bg-[#1C1A17] text-[#EDE7D6] font-bold py-3.5 rounded-full text-sm"
            >
              {analyzing ? 'Checking...' : 'Fetch & Sync Data'}
            </button>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <>
      <div className="hidden lg:block"><Desktop /></div>
      <div className="lg:hidden"><Mobile /></div>
    </>
  )
}

