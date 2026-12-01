'use client'

import Link from 'next/link'
import { AlertTriangle, RefreshCw, Home } from 'lucide-react'

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-12">
      <div className="card bg-paper max-w-lg w-full p-6 sm:p-8">
        <span className="sticker bg-pink text-white -rotate-2"><AlertTriangle size={12} /> ROLLBACK;</span>
        <h1 className="h-display text-4xl mt-4 leading-tight">Something broke.</h1>
        <p className="text-sm font-medium text-ink-muted mt-2">
          The page threw an error. Like a failed transaction, nothing was half-saved — try again.
        </p>
        <pre className="mt-5 bg-ink text-pink font-mono text-xs rounded-xl p-4 overflow-x-auto whitespace-pre-wrap">
          ERROR: {error.message || 'Unknown error'}{error.digest ? `\n-- digest ${error.digest}` : ''}
        </pre>
        <div className="flex flex-col sm:flex-row gap-3 mt-6">
          <button onClick={reset} className="btn btn-primary"><RefreshCw size={16} /> Try again</button>
          <Link href="/" className="btn btn-ghost"><Home size={16} /> Home</Link>
        </div>
      </div>
    </div>
  )
}
