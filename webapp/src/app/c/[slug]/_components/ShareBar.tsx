'use client'

import { useState } from 'react'
import { Check, Link2, Printer } from 'lucide-react'
import SqlPeek from '@/components/SqlPeek'
import { toast } from '@/components/Toaster'
import type { QueryLog } from '@/lib/db'

export default function ShareBar({ queries }: { queries: QueryLog }) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast('Media kit link copied', { detail: url })
      setTimeout(() => setCopied(false), 1600)
    } catch {
      toast('Could not copy — select the address bar instead', { kind: 'error' })
    }
  }

  return (
    <div className="flex items-center gap-1.5 sm:gap-2 no-print">
      <SqlPeek queries={queries} label="SQL" />
      <button onClick={() => window.print()} className="btn btn-sm btn-ghost"><Printer size={14} /><span className="hidden sm:inline">PDF</span></button>
      <button onClick={copy} className="btn btn-sm btn-yellow">
        {copied ? <Check size={14} /> : <Link2 size={14} />}<span className="hidden sm:inline">{copied ? 'Copied!' : 'Copy link'}</span><span className="sm:hidden">{copied ? 'Copied' : 'Copy'}</span>
      </button>
    </div>
  )
}
