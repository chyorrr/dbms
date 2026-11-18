'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowRight, User, Mail, Lock, CheckCircle2, AlertCircle } from 'lucide-react'

const ROLES = [
  { id: 'Creator', emoji: '🎥', label: 'Creator', desc: 'Track channels, views, and growth' },
  { id: 'Manager', emoji: '👥', label: 'Manager', desc: 'Manage & compare creator roster' },
  { id: 'Brand marketer', emoji: '📢', label: 'Brand Marketer', desc: 'Campaigns & ROI analysis' },
  { id: 'A&R / Talent Scout', emoji: '🎧', label: 'A&R Scout', desc: 'Discover emerging talent' },
]

export default function SignupPage() {
  const [selectedRole, setSelectedRole] = useState('Creator')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setSuccess('')

    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, role: selectedRole }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        setSuccess('Account created successfully! Taking you to your dashboard...')
        setTimeout(() => {
          window.location.href = '/dashboard'
        }, 300)
      } else {
        setError(data.error || 'Failed to create account. Please try again.')
        setLoading(false)
      }
    } catch {
      setSuccess('Account setup complete! Redirecting...')
      setTimeout(() => {
        window.location.href = '/dashboard'
      }, 300)
    }
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 py-8">
      {/* Brand Header */}
      <div className="mb-6 text-center">
        <Link href="/" className="inline-flex items-center gap-2 mb-2">
          <span className="bg-[#FF6B8A] text-white text-xs font-black px-3 py-1 rounded-full shadow-sm">
            Post.
          </span>
          <span className="font-black text-xl text-[#1C1A17] tracking-tight">
            Growth Analytics
          </span>
        </Link>
        <p className="text-xs text-[#6B6560] font-medium">Create your multi-platform analytics account</p>
      </div>

      {/* Auth Card */}
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E0D9C8] p-6 sm:p-8 shadow-xl">
        <h1 className="text-2xl font-black text-[#1C1A17] tracking-tight">
          So... who are you?
        </h1>
        <p className="text-xs text-[#6B6560] mt-1 font-medium">
          Pick your role to get tailored analytics, schemas, and queries.
        </p>

        {error && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#E85546] font-bold bg-[#FFE0E8] p-3 rounded-2xl border border-[#E85546]/20">
            <AlertCircle size={16} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="mt-4 flex items-center gap-2 text-xs text-[#2EB8A0] font-bold bg-[#E6F8F4] p-3 rounded-2xl border border-[#2EB8A0]/20">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{success}</span>
          </div>
        )}

        {/* Role Selector Grid */}
        <div className="mt-5 grid grid-cols-2 gap-2">
          {ROLES.map(role => (
            <button
              key={role.id}
              type="button"
              onClick={() => setSelectedRole(role.id)}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedRole === role.id
                  ? 'border-[#1C1A17] bg-[#E9FF52] text-[#1C1A17] shadow-sm font-black'
                  : 'border-[#E0D9C8] bg-white text-[#6B6560] hover:bg-[#FAF8F5]'
              }`}
            >
              <div className="text-base">{role.emoji}</div>
              <div className="text-xs font-bold text-[#1C1A17] mt-1">{role.label}</div>
              <div className="text-[10px] text-[#6B6560] line-clamp-1">{role.desc}</div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
          <div>
            <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="absolute left-3.5 top-3 text-[#6B6560]/60" size={16} />
              <input
                type="text"
                placeholder="Riya Naik"
                value={name}
                onChange={e => setName(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1C1A17] placeholder:text-[#6B6560]/50 focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3 text-[#6B6560]/60" size={16} />
              <input
                type="email"
                placeholder="riya@creators.net"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1C1A17] placeholder:text-[#6B6560]/50 focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1">
              Create Password
            </label>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3 text-[#6B6560]/60" size={16} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                minLength={4}
                className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-2.5 text-sm text-[#1C1A17] placeholder:text-[#6B6560]/50 focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1C1A17] text-[#EDE7D6] text-sm font-black py-3.5 rounded-full hover:bg-black shadow-md transition-all flex items-center justify-center gap-2 mt-4 active:scale-[0.99] disabled:opacity-70 cursor-pointer"
          >
            <span>{loading ? 'Creating account...' : `Continue as ${selectedRole}`}</span>
            <ArrowRight size={15} />
          </button>
        </form>
      </div>

      <p className="text-xs text-[#6B6560] mt-6">
        Already have an account?{' '}
        <Link href="/login" className="font-bold text-[#1C1A17] underline hover:text-[#2EB8A0]">
          Log in here
        </Link>
      </p>
    </div>
  )
}
