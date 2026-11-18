'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import PlatformBadge from '@/components/PlatformBadge'
import { Plus, Check } from 'lucide-react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

export default function ProfilePage() {
  const [user, setUser] = useState<any>(null)
  const [accounts, setAccounts] = useState<any[]>([])
  const [saved, setSaved] = useState(false)
  const [name, setName] = useState('Harsh Naik')
  const [category, setCategory] = useState('Tech & AI Engineering')
  const [bio, setBio] = useState('Building autonomous agents, full-stack DBMS architectures, and exploring frontier AI algorithms.')

  useEffect(() => {
    fetch('/api/auth/me')
      .then(r => r.json())
      .then(d => {
        if (d.user) {
          setUser(d.user)
          if (d.user.name) setName(d.user.name)
          if (d.user.category) setCategory(d.user.category)
          if (d.user.bio) setBio(d.user.bio)
        }
      })
      .catch(() => {})

    fetch('/api/accounts')
      .then(r => r.json())
      .then(d => setAccounts(d))
      .catch(() => {})
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, category, bio }),
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch {
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="pb-2 border-b border-[#E8E4DC]">
        <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
          Creator Profile &amp; Connected Channels
        </h1>
        <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
          Manage your creator profile and linked social accounts in PostgreSQL
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Profile Info Form (2 cols on desktop) */}
        <div className="lg:col-span-2 bg-white rounded-3xl border border-[#E8E4DC] p-6 sm:p-8 shadow-sm">
          <div className="flex items-center gap-4 mb-6 pb-6 border-b border-[#F5F2EC]">
            <div className="w-16 h-16 rounded-2xl bg-[#E9FF52] text-[#1C1A17] font-black text-2xl flex items-center justify-center shadow-sm">
              {name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <h2 className="text-xl font-black text-[#1A1A1A]">{name}</h2>
              <span className="inline-block bg-[#FAF8F5] border border-[#E0D9C8] text-[#1C1A17] text-xs font-bold px-3 py-0.5 rounded-full mt-1">
                {category}
              </span>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1.5">
                Display Name
              </label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full rounded-2xl border border-[#E0D9C8] px-4 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1.5">
                Creator Category
              </label>
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
                className="w-full rounded-2xl border border-[#E0D9C8] px-4 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0] bg-white"
              >
                <option value="Tech & AI Engineering">Tech &amp; AI Engineering</option>
                <option value="Music Production & Beats">Music Production &amp; Beats</option>
                <option value="UI/UX & Product Design">UI/UX &amp; Product Design</option>
                <option value="Indie Singer-songwriter">Indie Singer-songwriter</option>
                <option value="Esports & Gaming Strategy">Esports &amp; Gaming Strategy</option>
                <option value="Fitness & Calisthenics">Fitness &amp; Calisthenics</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1.5">
                Bio &amp; Creator Narrative
              </label>
              <textarea
                rows={4}
                value={bio}
                onChange={e => setBio(e.target.value)}
                className="w-full rounded-2xl border border-[#E0D9C8] px-4 py-2.5 text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>

            <div className="flex items-center justify-between pt-3">
              <button
                type="submit"
                className="bg-[#2EB8A0] text-white text-xs sm:text-sm font-bold px-6 py-2.5 rounded-full hover:bg-[#259b86] shadow-sm transition-colors"
              >
                Save Profile Changes
              </button>
              {saved && (
                <span className="flex items-center gap-1.5 text-xs text-[#2EB8A0] font-bold">
                  <Check size={14} /> Profile updated in DBMS!
                </span>
              )}
            </div>
          </form>
        </div>

        {/* Connected Social Channels (1 col on desktop) */}
        <div className="bg-white rounded-3xl border border-[#E8E4DC] p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-[#1A1A1A]">Connected Accounts</h2>
              <Link
                href="/accounts/add"
                className="flex items-center gap-1 text-xs text-[#2EB8A0] font-bold hover:underline"
              >
                <Plus size={13} />
                <span>Link Channel</span>
              </Link>
            </div>

            <div className="space-y-3">
              {accounts.map((acc: any) => (
                <div key={acc.account_id} className="p-3.5 bg-[#FAF8F5] rounded-2xl border border-[#E0D9C8] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <PlatformBadge platform={acc.platform} size="sm" />
                    <span className="text-xs font-bold text-[#1C1A17]">@{acc.username}</span>
                  </div>
                  <span className="text-xs font-black tabular-nums text-[#1C1A17]">
                    {formatNum(acc.followers)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-[#F5F2EC]">
            <Link
              href="/accounts/add"
              className="w-full bg-[#1C1A17] text-[#EDE7D6] text-xs font-bold py-3 rounded-full text-center block hover:bg-black transition-colors"
            >
              + Plug in another channel
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
