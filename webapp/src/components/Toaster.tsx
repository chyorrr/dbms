'use client'

import { useEffect, useState } from 'react'
import { CheckCircle2, AlertTriangle, Database } from 'lucide-react'

type Kind = 'success' | 'error' | 'sql'
interface Toast { id: number; kind: Kind; title: string; detail?: string }

export function toast(title: string, opts: { kind?: Kind; detail?: string } = {}) {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent('post-toast', { detail: { title, kind: opts.kind || 'success', detail: opts.detail } }))
}

const STYLE: Record<Kind, { bg: string; icon: any }> = {
  success: { bg: 'bg-lime', icon: CheckCircle2 },
  error: { bg: 'bg-pink text-white', icon: AlertTriangle },
  sql: { bg: 'bg-yellow', icon: Database },
}

export default function Toaster() {
  const [toasts, setToasts] = useState<Toast[]>([])

  useEffect(() => {
    const onToast = (e: Event) => {
      const t = { id: Date.now() + Math.random(), ...(e as CustomEvent).detail }
      setToasts(prev => [...prev.slice(-3), t])
      setTimeout(() => setToasts(prev => prev.filter(x => x.id !== t.id)), 4500)
    }
    window.addEventListener('post-toast', onToast)
    return () => window.removeEventListener('post-toast', onToast)
  }, [])

  return (
    <div className="fixed z-[100] bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto flex flex-col gap-2 items-end pointer-events-none">
      {toasts.map(t => {
        const { bg, icon: Icon } = STYLE[t.kind]
        return (
          <div key={t.id} className={`pointer-events-auto animate-slide-in w-full sm:w-96 ${bg} border-2 border-ink rounded-xl shadow-brutal px-4 py-3 flex gap-3`}>
            <Icon size={18} className="shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="font-bold text-sm">{t.title}</p>
              {t.detail && <p className="text-xs mt-0.5 opacity-80 font-mono break-words">{t.detail}</p>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
