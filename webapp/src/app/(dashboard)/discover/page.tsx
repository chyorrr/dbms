'use client'

import { useEffect, useState } from 'react'
import CreatorCard from '@/components/CreatorCard'

export default function DiscoverPage() {
  const [creators, setCreators] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('All')
  const [showFilters, setShowFilters] = useState(false)

  useEffect(() => {
    fetch('/api/creators')
      .then(r => r.json())
      .then(d => {
        setCreators(d)
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [])

  const filtered = creators.filter(c => {
    const matchCat = selectedCategory === 'All' || c.category.toLowerCase().includes(selectedCategory.toLowerCase())
    const matchSearch = !search || c.name.toLowerCase().includes(search.toLowerCase()) || c.category.toLowerCase().includes(search.toLowerCase())
    return matchCat && matchSearch
  })

  return (
    <div className="p-6 pb-24">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-black text-[#1C1A17] tracking-tight">
            Find the next <span className="bg-[#E9FF52] rounded-lg px-2 inline-block">big thing</span> 🌟
          </h1>
          <p className="text-sm text-[#6B6560] mt-1">
            Talent discovery portal for A&amp;R scouts, talent managers, and brand marketers.
          </p>
        </div>

        <button
          onClick={() => setShowFilters(!showFilters)}
          className="mt-3 md:mt-0 self-start md:self-auto bg-white border border-[#E0D9C8] text-[#1C1A17] text-xs font-bold px-4 py-2 rounded-full"
        >
          {showFilters ? 'Hide filters ✕' : 'Filter criteria ⚙'}
        </button>
      </div>

      {/* Filter panel */}
      {showFilters && (
        <div className="bg-white rounded-3xl p-5 border border-[#E0D9C8] mb-6 animate-fadeIn">
          <p className="text-xs uppercase tracking-wider font-bold text-[#6B6560] mb-3">Filter by Niche</p>
          <div className="flex flex-wrap gap-2">
            {['All', 'Music', 'Tech', 'Design', 'Gaming', 'Fitness'].map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#1C1A17] text-[#EDE7D6]'
                    : 'bg-[#F5F2EC] text-[#6B6560] hover:text-[#1A1A1A]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Search Input */}
      <div className="mb-6">
        <input
          type="text"
          placeholder="Search by creator name, genre, or keyword..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full rounded-2xl border border-[#E0D9C8] bg-white px-4 py-3.5 text-sm text-[#1C1A17] placeholder:text-[#6B6560] focus:outline-none focus:ring-2 focus:ring-[#1C1A17]"
        />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((creator, i) => (
          <CreatorCard key={creator.creator_id} creator={creator} index={i} />
        ))}
      </div>
    </div>
  )
}

