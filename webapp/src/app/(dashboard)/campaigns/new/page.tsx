'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

export default function NewCampaignPage() {
  const router = useRouter()
  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('2026-11-01')
  const [endDate, setEndDate] = useState('2026-12-31')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    await fetch('/api/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name,
        start_date: startDate,
        end_date: endDate,
      }),
    })

    router.push('/campaigns')
  }

  return (
    <div className="min-h-screen bg-[#EDE7D6] flex flex-col px-6 pb-12 max-w-lg mx-auto">
      <div className="pt-10">
        <Link href="/campaigns" className="text-2xl font-black text-[#1C1A17]">←</Link>
      </div>

      <div className="mt-8">
        <h1 className="text-4xl font-black text-[#1C1A17] tracking-tight leading-[1.1]">
          Start a<br />
          <span className="bg-[#E9FF52] rounded-lg px-2 inline-block">campaign</span> 🚀
        </h1>
        <p className="text-sm text-[#6B6560] mt-2">
          Organize sponsorships, assign creators, and track cross-platform ROI.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <div>
          <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">
            Campaign Name
          </label>
          <input
            type="text"
            placeholder="e.g. Diwali Gift Festivus 2026"
            value={name}
            onChange={e => setName(e.target.value)}
            required
            className="w-full rounded-2xl border border-[#E0D9C8] bg-white px-4 py-3.5 text-base text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#1C1A17]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">
              Start Date
            </label>
            <input
              type="date"
              value={startDate}
              onChange={e => setStartDate(e.target.value)}
              required
              className="w-full rounded-2xl border border-[#E0D9C8] bg-white px-3 py-3 text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#1C1A17]"
            />
          </div>
          <div>
            <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">
              End Date
            </label>
            <input
              type="date"
              value={endDate}
              onChange={e => setEndDate(e.target.value)}
              required
              className="w-full rounded-2xl border border-[#E0D9C8] bg-white px-3 py-3 text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#1C1A17]"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading || !name}
          className="w-full bg-[#1C1A17] text-[#EDE7D6] text-base font-bold py-4 rounded-full mt-6 disabled:opacity-40"
        >
          {loading ? 'Creating campaign...' : 'Create & recruit creators'}
        </button>
      </form>
    </div>
  )
}

