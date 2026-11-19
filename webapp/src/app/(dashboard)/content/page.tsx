'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import PlatformBadge from '@/components/PlatformBadge'
import { Search, Plus, X, RefreshCw } from 'lucide-react'

function formatNum(n: number) {
  if (n >= 1000000) return (n / 1000000).toFixed(1) + 'M'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'K'
  return String(n)
}

const TYPE_COLORS: Record<string, { bg: string; text: string }> = {
  Reel: { bg: '#FFE0E8', text: '#FF6B8A' },
  Video: { bg: '#E0F7F3', text: '#2EB8A0' },
  Post: { bg: '#FFF9C4', text: '#8A6A1A' },
  Short: { bg: '#E8FFD4', text: '#4B7B1E' },
}

export default function ContentPage() {
  const [items, setItems] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [platform, setPlatform] = useState('All')
  const [type, setType] = useState('All')
  const [search, setSearch] = useState('')
  const pathname = usePathname()

  // New Post Modal State
  const [showModal, setShowModal] = useState(false)
  const [newCaption, setNewCaption] = useState('')
  const [newType, setNewType] = useState('Reel')
  const [newPlatform, setNewPlatform] = useState('Instagram')
  const [submitting, setSubmitting] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saved' | 'error'>('idle')

  const loadContent = useCallback(async () => {
    setLoading(true)
    try {
      // cache: 'no-store' ensures we always get fresh data from Supabase
      const res = await fetch('/api/content', { cache: 'no-store' })
      const d = await res.json()
      setItems(Array.isArray(d) ? d : [])
    } catch {
      // keep whatever we had
    } finally {
      setLoading(false)
    }
  }, [])

  // Load on mount AND whenever we navigate back to this page
  useEffect(() => {
    loadContent()
  }, [pathname, loadContent])

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCaption) return
    setSubmitting(true)
    setSaveStatus('idle')

    try {
      const res = await fetch('/api/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          caption: newCaption,
          content_type: newType,
          platform: newPlatform,
        }),
      })
      const data = await res.json()

      if (data.post) {
        // Optimistically prepend to list
        setItems(prev => [data.post, ...prev])
        setSaveStatus('saved')
        // Then refresh from DB to confirm it really persisted
        setTimeout(() => loadContent(), 1200)
      } else {
        setSaveStatus('error')
      }

      setTimeout(() => {
        setShowModal(false)
        setNewCaption('')
        setSaveStatus('idle')
      }, 900)
    } catch {
      setSaveStatus('error')
    } finally {
      setSubmitting(false)
    }
  }

  const filtered = items.filter(item => {
    const matchPlatform = platform === 'All' || item.platform?.toLowerCase() === platform.toLowerCase()
    const matchType = type === 'All' || item.content_type?.toLowerCase() === type.toLowerCase()
    const matchSearch = !search || (item.caption && item.caption.toLowerCase().includes(search.toLowerCase()))
    return matchPlatform && matchType && matchSearch
  })

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-[#E8E4DC] gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A1A1A] tracking-tight">
            Content Library &amp; Measurements
          </h1>
          <p className="text-xs sm:text-sm text-[#6B6560] font-medium mt-0.5">
            Individual posts, reels, and video records stored in your relational DBMS
          </p>
        </div>

        <div className="flex gap-2 self-start sm:self-auto">
          <button
            onClick={loadContent}
            title="Refresh from database"
            className="flex items-center gap-1.5 bg-white border border-[#E0D9C8] text-[#6B6560] text-xs font-bold px-3 py-2 rounded-full hover:bg-[#FAF8F5] shadow-sm active:scale-95 transition-transform cursor-pointer"
          >
            <RefreshCw size={13} />
          </button>
          <button
            onClick={() => setShowModal(true)}
            className="flex items-center gap-1.5 bg-[#2EB8A0] text-white text-xs font-bold px-4 py-2 rounded-full hover:bg-[#259b86] shadow-sm active:scale-95 transition-transform cursor-pointer"
          >
            <Plus size={14} />
            <span>New Post</span>
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-3 text-[#6B6560]/60" size={16} />
          <input
            type="text"
            placeholder="Search by post caption or hashtag..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-2.5 text-xs sm:text-sm text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0] shadow-sm"
          />
        </div>

        <div className="flex gap-2">
          <select
            value={platform}
            onChange={e => setPlatform(e.target.value)}
            className="rounded-2xl border border-[#E0D9C8] bg-white px-3 py-2 text-xs font-bold text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0] shadow-sm"
          >
            <option value="All">All Platforms</option>
            <option value="Instagram">Instagram</option>
            <option value="YouTube">YouTube</option>
            <option value="TikTok">TikTok</option>
          </select>

          <select
            value={type}
            onChange={e => setType(e.target.value)}
            className="rounded-2xl border border-[#E0D9C8] bg-white px-3 py-2 text-xs font-bold text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0] shadow-sm"
          >
            <option value="All">All Content Types</option>
            <option value="Reel">Reels</option>
            <option value="Video">Videos</option>
            <option value="Short">Shorts</option>
            <option value="Post">Posts</option>
          </select>
        </div>
      </div>

      {/* Content Table / Card Grid */}
      {loading ? (
        <div className="bg-white rounded-3xl border border-[#E8E4DC] p-12 text-center text-xs text-[#6B6560]">
          Loading content from DBMS...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-3xl border border-[#E8E4DC] p-12 text-center">
          <p className="text-sm font-bold text-[#1C1A17]">No content records found</p>
          <p className="text-xs text-[#6B6560] mt-1">Try resetting your platform or type filters above.</p>
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#E8E4DC] overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#F0EDE8] bg-[#FAF8F5] text-[#6B6560] uppercase tracking-wider text-[10px] font-bold">
                  <th className="py-3.5 px-4 sm:px-6">Content</th>
                  <th className="py-3.5 px-3">Type</th>
                  <th className="py-3.5 px-3">Platform</th>
                  <th className="py-3.5 px-3 text-right">Views</th>
                  <th className="py-3.5 px-3 text-right">Likes</th>
                  <th className="py-3.5 px-3 text-right hidden md:table-cell">Comments</th>
                  <th className="py-3.5 px-4 sm:px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F5F2EC]">
                {filtered.map(item => {
                  const badge = TYPE_COLORS[item.content_type] || TYPE_COLORS.Post
                  return (
                    <tr key={item.content_id} className="hover:bg-[#FAF8F5]/80 transition-colors">
                      <td className="py-3.5 px-4 sm:px-6 font-bold text-[#1C1A17] max-w-[220px] sm:max-w-xs truncate">
                        <Link href={`/content/${item.content_id}`} className="hover:text-[#2EB8A0]">
                          {item.caption}
                        </Link>
                      </td>
                      <td className="py-3.5 px-3">
                        <span
                          className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold inline-block"
                          style={{ backgroundColor: badge.bg, color: badge.text }}
                        >
                          {item.content_type}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <PlatformBadge platform={item.platform} />
                      </td>
                      <td className="py-3.5 px-3 text-right font-black text-[#1C1A17]">
                        {formatNum(item.views || 0)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-[#6B6560]">
                        {formatNum(item.likes || 0)}
                      </td>
                      <td className="py-3.5 px-3 text-right font-semibold text-[#6B6560] hidden md:table-cell">
                        {formatNum(item.comments || 0)}
                      </td>
                      <td className="py-3.5 px-4 sm:px-6 text-right">
                        <Link
                          href={`/content/${item.content_id}`}
                          className="inline-block bg-[#FAF8F5] border border-[#E0D9C8] hover:bg-[#E9FF52] text-[#1C1A17] font-bold text-[11px] px-3 py-1 rounded-full transition-colors"
                        >
                          Details
                        </Link>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ── NEW POST MODAL ────────────────────────────────────────── */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E0D9C8] p-6 max-w-md w-full shadow-2xl relative">
            <button
              onClick={() => { setShowModal(false); setNewCaption(''); setSaveStatus('idle') }}
              className="absolute top-4 right-4 text-[#6B6560] hover:text-[#1C1A17] p-1 rounded-full hover:bg-[#FAF8F5]"
            >
              <X size={18} />
            </button>

            <h2 className="text-xl font-black text-[#1C1A17] mb-1">Add New Content Record</h2>
            <p className="text-xs text-[#6B6560] mb-4">
              Inserts a new post into the <code className="text-[#1C1A17] font-bold">content</code> table in your DBMS.
            </p>

            <form onSubmit={handleCreatePost} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
                  Caption / Title
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="e.g. Behind the scenes producing beats with Ableton Live..."
                  value={newCaption}
                  onChange={e => setNewCaption(e.target.value)}
                  className="w-full rounded-2xl border border-[#E0D9C8] bg-white p-3 text-xs text-[#1C1A17] focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
                    Content Type
                  </label>
                  <select
                    value={newType}
                    onChange={e => setNewType(e.target.value)}
                    className="w-full rounded-2xl border border-[#E0D9C8] bg-white p-2.5 text-xs font-bold text-[#1C1A17]"
                  >
                    <option value="Reel">Reel</option>
                    <option value="Video">Video</option>
                    <option value="Short">Short</option>
                    <option value="Post">Post</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
                    Platform
                  </label>
                  <select
                    value={newPlatform}
                    onChange={e => setNewPlatform(e.target.value)}
                    className="w-full rounded-2xl border border-[#E0D9C8] bg-white p-2.5 text-xs font-bold text-[#1C1A17]"
                  >
                    <option value="Instagram">Instagram</option>
                    <option value="YouTube">YouTube</option>
                    <option value="TikTok">TikTok</option>
                  </select>
                </div>
              </div>

              {saveStatus === 'saved' && (
                <p className="text-xs text-[#2EB8A0] font-bold text-center">✓ Saved to database!</p>
              )}
              {saveStatus === 'error' && (
                <p className="text-xs text-red-500 font-bold text-center">⚠ Save failed — check your connection.</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-[#1C1A17] text-white text-xs font-black py-3 rounded-full hover:bg-black transition-all shadow-md mt-2 cursor-pointer disabled:opacity-60"
              >
                {submitting ? 'Writing to Database...' : 'Save to Database'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
