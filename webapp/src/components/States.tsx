import { AlertTriangle, Inbox, RefreshCw } from 'lucide-react'
import type { ReactNode } from 'react'

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="card bg-pink-soft p-6 flex flex-col sm:flex-row sm:items-center gap-4">
      <span className="w-12 h-12 rounded-xl bg-pink border-2 border-ink flex items-center justify-center shrink-0">
        <AlertTriangle className="text-white" size={22} />
      </span>
      <div className="flex-1">
        <p className="font-display font-extrabold text-lg">Couldn&apos;t load this</p>
        <p className="text-sm text-ink-muted font-medium">{message}</p>
      </div>
      {onRetry && <button onClick={onRetry} className="btn btn-ghost btn-sm"><RefreshCw size={14} />Retry</button>}
    </div>
  )
}

export function EmptyState({ title, message, action }: { title: string; message?: string; action?: ReactNode }) {
  return (
    <div className="card-flat border-dashed p-8 sm:p-10 text-center flex flex-col items-center gap-3 bg-paper/60">
      <span className="w-14 h-14 rounded-2xl bg-yellow border-2 border-ink flex items-center justify-center shadow-brutal-sm rotate-3">
        <Inbox size={24} />
      </span>
      <p className="font-display font-extrabold text-xl">{title}</p>
      {message && <p className="text-sm text-ink-muted font-medium max-w-sm">{message}</p>}
      {action}
    </div>
  )
}

export function SkeletonRows({ rows = 4, className = 'h-12' }: { rows?: number; className?: string }) {
  return (
    <div className="space-y-2.5">
      {Array.from({ length: rows }).map((_, i) => <div key={i} className={`skeleton ${className}`} />)}
    </div>
  )
}
