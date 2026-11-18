'use client'

import { useEffect } from 'react'
import Link from 'next/link'

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('App error caught:', error)
  }, [error])

  return (
    <div className="min-h-screen bg-[#FAF8F5] flex flex-col justify-center items-center px-4 text-center">
      <div className="bg-[#E85546] text-white text-xs font-black px-3 py-1 rounded-full mb-3 shadow-sm">
        Notice
      </div>
      <h1 className="text-2xl font-black text-[#1C1A17] tracking-tight mb-2">
        Something went wrong
      </h1>
      <p className="text-xs text-[#6B6560] max-w-sm mb-6">
        {error?.message || 'An unexpected error occurred while loading this view.'}
      </p>
      <div className="flex gap-3">
        <button
          onClick={() => reset()}
          className="bg-[#1C1A17] text-[#EDE7D6] text-xs font-black px-5 py-2.5 rounded-full hover:bg-black transition-all"
        >
          Try Again
        </button>
        <Link
          href="/dashboard"
          className="bg-white border border-[#E0D9C8] text-[#1C1A17] text-xs font-bold px-5 py-2.5 rounded-full hover:bg-[#FAF8F5] transition-all"
        >
          Go to Dashboard
        </Link>
      </div>
    </div>
  )
}

