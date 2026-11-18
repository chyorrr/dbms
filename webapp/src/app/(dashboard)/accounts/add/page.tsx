'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

const PLATFORMS = [
  { id: 'Instagram', name: 'Instagram', emoji: '📸', desc: 'Connect your Instagram creator profile' },
  { id: 'YouTube', name: 'YouTube', emoji: '▶️', desc: 'Connect your YouTube channel analytics' },
  { id: 'TikTok', name: 'TikTok', emoji: '♪', desc: 'Connect your TikTok viral video account' },
]

export default function AddAccountPage() {
  const router = useRouter()
  const [selectedPlatform, setSelectedPlatform] = useState('Instagram')
  const [username, setUsername] = useState('')
  const [loading, setLoading] = useState(false)
  const [success, setSuccess] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    await fetch('/api/accounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: selectedPlatform,
        username,
      }),
    })

    setSuccess(true)
    setTimeout(() => {
      router.push('/profile')
    }, 1500)
  }

  return (
    <div className="min-h-screen bg-[#EDE7D6] flex flex-col px-6 pb-12 max-w-lg mx-auto">
      <div className="pt-10">
        <Link href="/profile" className="text-2xl font-black text-[#1C1A17]">←</Link>
      </div>

      <div className="mt-8">
        <h1 className="text-4xl font-black text-[#1C1A17] tracking-tight leading-[1.1]">
          Plug in<br />another{' '}
          <span className="bg-[#E9FF52] rounded-lg px-2 inline-block">account</span>
        </h1>
        <p className="text-sm text-[#6B6560] mt-2">
          Bring all your follower and video stats into your centralized DBMS.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          {PLATFORMS.map(p => (
            <button
              type="button"
              key={p.id}
              onClick={() => setSelectedPlatform(p.id)}
              className={`p-4 rounded-3xl bg-white border-2 text-left flex items-center gap-4 transition-all ${
                selectedPlatform === p.id
                  ? 'border-[#1C1A17] shadow-md'
                  : 'border-[#E0D9C8]'
              }`}
            >
              <span className="text-3xl">{p.emoji}</span>
              <div>
                <p className="font-black text-[#1C1A17] text-sm">{p.name}</p>
                <p className="text-xs text-[#6B6560]">{p.desc}</p>
              </div>
            </button>
          ))}
        </div>

        <div className="mt-4">
          <label className="block text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-2">
            Social Handle / Username
          </label>
          <div className="relative">
            <span className="absolute left-4 top-3.5 text-base font-bold text-[#6B6560]">@</span>
            <input
              type="text"
              placeholder="your_handle"
              value={username}
              onChange={e => setUsername(e.target.value)}
              required
              className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-9 pr-4 py-3.5 text-base text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#1C1A17]"
            />
          </div>
        </div>

        {success ? (
          <div className="p-4 bg-[#ABFF57] rounded-2xl text-center font-bold text-[#1C1A17] mt-3">
            ✓ Account successfully linked! Redirecting...
          </div>
        ) : (
          <button
            type="submit"
            disabled={loading || !username}
            className="w-full bg-[#1C1A17] text-[#EDE7D6] text-base font-bold py-4 rounded-full mt-4 disabled:opacity-40"
          >
            {loading ? 'Linking channel...' : 'Add account'}
          </button>
        )}
      </form>
    </div>
  )
}

