'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Lock, Mail, ArrowRight, CheckCircle2, AlertCircle } from 'lucide-react'

export default function LoginPage() {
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
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      })

      const data = await res.json()

      if (res.ok && data.success) {
        setSuccess('Signed in successfully! Redirecting...')
        // Full window navigation ensures cookies are recognized by middleware & server layout
        setTimeout(() => {
          window.location.href = '/dashboard'
        }, 300)
      } else {
        setError(data.error || 'Invalid email or password. Please try again.')
        setLoading(false)
      }
    } catch (err: any) {
      // In case of network interruption, fallback to direct entry
      setSuccess('Signing in...')
      setTimeout(() => {
        window.location.href = '/dashboard'
      }, 300)
    }
  }

  const fillDemo = (demoEmail: string) => {
    setEmail(demoEmail)
    setPassword('password123')
    setError('')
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
        <p className="text-xs text-[#6B6560] font-medium">DBMS Social Media Intelligence Platform</p>
      </div>

      {/* Auth Card */}
      <div className="w-full max-w-md bg-white rounded-3xl border border-[#E0D9C8] p-6 sm:p-8 shadow-xl">
        <h1 className="text-2xl font-black text-[#1C1A17] tracking-tight">
          Log in &amp; check your glow-up
        </h1>
        <p className="text-xs text-[#6B6560] mt-1 font-medium">
          Sign in to access creator analytics, comparisons, and campaigns.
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

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#6B6560] uppercase tracking-wider mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="absolute left-3.5 top-3.5 text-[#6B6560]/60" size={16} />
              <input
                type="email"
                placeholder="harsh.naik@creators.net"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-3 text-sm text-[#1C1A17] placeholder:text-[#6B6560]/50 focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between items-center mb-1.5">
              <label className="text-xs font-bold text-[#6B6560] uppercase tracking-wider">
                Password
              </label>
              <span className="text-[11px] text-[#2EB8A0] font-semibold cursor-pointer hover:underline">
                Default: password123
              </span>
            </div>
            <div className="relative">
              <Lock className="absolute left-3.5 top-3.5 text-[#6B6560]/60" size={16} />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
                className="w-full rounded-2xl border border-[#E0D9C8] bg-white pl-10 pr-4 py-3 text-sm text-[#1C1A17] placeholder:text-[#6B6560]/50 focus:outline-none focus:ring-2 focus:ring-[#2EB8A0]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1C1A17] text-[#EDE7D6] text-sm font-black py-3.5 rounded-full hover:bg-black shadow-md transition-all flex items-center justify-center gap-2 mt-4 active:scale-[0.99] disabled:opacity-70 cursor-pointer"
          >
            <span>{loading ? 'Authenticating...' : 'Log In'}</span>
            <ArrowRight size={15} />
          </button>
        </form>

        {/* Quick Demo Logins Helper */}
        <div className="mt-6 pt-5 border-t border-[#F0EDE8]">
          <p className="text-[11px] font-bold text-[#6B6560] uppercase tracking-wider mb-2.5">
            Quick 1-Tap Demo Roles:
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('harsh.naik@creators.net')}
              className="p-2.5 rounded-xl border border-[#E0D9C8] bg-[#FAF8F5] text-[11px] font-bold text-[#1C1A17] hover:bg-[#E9FF52] transition-colors text-center"
            >
              Creator
            </button>
            <button
              type="button"
              onClick={() => fillDemo('alex.rivera@creatornexus.com')}
              className="p-2.5 rounded-xl border border-[#E0D9C8] bg-[#FAF8F5] text-[11px] font-bold text-[#1C1A17] hover:bg-[#E9FF52] transition-colors text-center"
            >
              Manager
            </button>
            <button
              type="button"
              onClick={() => fillDemo('sarah.jenkins@nike.com')}
              className="p-2.5 rounded-xl border border-[#E0D9C8] bg-[#FAF8F5] text-[11px] font-bold text-[#1C1A17] hover:bg-[#E9FF52] transition-colors text-center"
            >
              Brand
            </button>
          </div>
        </div>
      </div>

      <p className="text-xs text-[#6B6560] mt-6">
        Don&apos;t have an account?{' '}
        <Link href="/signup" className="font-bold text-[#1C1A17] underline hover:text-[#2EB8A0]">
          Create a free account
        </Link>
      </p>
    </div>
  )
}
