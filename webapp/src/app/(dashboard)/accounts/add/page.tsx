'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, AtSign, CheckCircle2, Link2, Zap } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import { PLATFORM } from '@/components/PlatformBadge'
import { toast } from '@/components/Toaster'
import { send } from '@/lib/useApi'
import { formatDate, formatFull } from '@/lib/format'
import type { QueryLog } from '@/lib/db'

const PLATFORMS = [
  { name: 'Instagram', blurb: 'Reels, carousels & posts' },
  { name: 'YouTube', blurb: 'Videos & Shorts' },
  { name: 'TikTok', blurb: 'Short-form video' },
]

export default function AddAccountPage() {
  const [platform, setPlatform] = useState('Instagram')
  const [username, setUsername] = useState('')
  const [followers, setFollowers] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<{ account: any; snapshot: any; _queries: QueryLog } | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      const res = await send('/api/accounts', 'POST', { platform, username, followers: Number(followers) || 0 })
      setResult(res)
      toast(`@${res.account.username} linked`, {
        kind: 'sql',
        detail: `INSERT INTO social_accounts → account_id ${res.account.account_id} · trigger wrote the first history row`,
      })
      setUsername('')
      setFollowers('')
    } catch (err: any) {
      setError(err.message)
      toast(err.message, { kind: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="max-w-4xl">
      <Link href="/profile" className="btn btn-ghost btn-sm mb-6"><ArrowLeft size={14} />Profile</Link>
      <PageHeader
        eyebrow="INSERT INTO social_accounts"
        title="Link a new"
        highlight="account."
        subtitle="Platforms are limited by a CHECK constraint, and each platform + username pair must be UNIQUE."
        actions={result && <SqlPeek queries={result._queries} />}
      />

      <form onSubmit={submit} className="card p-5 sm:p-7 space-y-6">
        <div>
          <p className="label">Platform</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PLATFORMS.map(p => {
              const cfg = PLATFORM[p.name]
              const Icon = cfg.icon
              const on = platform === p.name
              return (
                <button
                  type="button"
                  key={p.name}
                  onClick={() => setPlatform(p.name)}
                  className={`text-left p-4 rounded-2xl border-2 border-ink transition-all ${on ? 'shadow-brutal -translate-x-0.5 -translate-y-0.5' : 'hover:bg-cream'}`}
                  style={{ background: on ? cfg.bg : '#FFFDF8' }}
                >
                  <span className="w-10 h-10 rounded-xl border-2 border-ink flex items-center justify-center mb-3" style={{ background: cfg.bg, color: cfg.text }}>
                    <Icon size={20} strokeWidth={2.5} />
                  </span>
                  <p className="font-display font-extrabold text-lg flex items-center gap-1.5">
                    {p.name}{on && <CheckCircle2 size={16} />}
                  </p>
                  <p className="text-xs font-semibold text-ink-muted">{p.blurb}</p>
                </button>
              )
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="label" htmlFor="username">Username</label>
            <div className="relative">
              <AtSign size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-muted" />
              <input
                id="username"
                className="input !pl-9"
                placeholder="your_handle"
                value={username}
                onChange={e => setUsername(e.target.value.replace(/^@+/, ''))}
                required
                minLength={2}
                maxLength={100}
                pattern="[A-Za-z0-9_.]+"
                title="Letters, numbers, dots and underscores"
              />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="followers">Current followers</label>
            <input
              id="followers"
              type="number"
              min={0}
              className="input"
              placeholder="0"
              value={followers}
              onChange={e => setFollowers(e.target.value)}
            />
            <p className="text-[11px] font-semibold text-ink-muted mt-1">CHECK (followers &gt;= 0)</p>
          </div>
        </div>

        {error && <p className="text-sm font-bold text-coral bg-pink-soft border-2 border-ink rounded-xl px-3 py-2">{error}</p>}

        <button type="submit" disabled={busy || username.length < 2} className="btn btn-primary w-full sm:w-auto">
          <Link2 size={15} />{busy ? 'Inserting…' : `Link ${platform} account`}
        </button>
      </form>

      {result && (
        <section className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-4 stagger">
          <div className="card p-5 bg-lime">
            <p className="eyebrow !text-ink">1 · Your INSERT</p>
            <p className="font-display font-extrabold text-xl mt-1">@{result.account.username}</p>
            <p className="text-sm font-semibold mt-1">
              account_id <b>#{result.account.account_id}</b> · {result.account.platform} · {formatFull(result.account.followers)} followers
            </p>
          </div>
          <div className="card p-5 bg-pink text-white">
            <p className="eyebrow !text-white/80 flex items-center gap-1"><Zap size={12} />2 · Written by trg_log_follower_snapshot</p>
            {result.snapshot ? (
              <>
                <p className="font-display font-extrabold text-xl mt-1">First growth snapshot</p>
                <p className="text-sm font-semibold mt-1 font-mono">
                  ({result.snapshot.account_id}, {formatDate(result.snapshot.recorded_at, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, {formatFull(result.snapshot.follower_count)})
                </p>
              </>
            ) : (
              <p className="text-sm mt-1">No snapshot was found.</p>
            )}
          </div>
          <div className="md:col-span-2 flex flex-wrap gap-2">
            <Link href="/import" className="btn btn-yellow btn-sm">Sync it now</Link>
            <Link href="/content" className="btn btn-ghost btn-sm">Post from it</Link>
            <Link href="/profile" className="btn btn-ghost btn-sm">Back to profile</Link>
          </div>
        </section>
      )}
    </div>
  )
}
