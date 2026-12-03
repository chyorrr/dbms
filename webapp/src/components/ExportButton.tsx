import { Download } from 'lucide-react'

/** Downloads a CSV from /api/export (server-side, scoped to the logged-in user). */
export default function ExportButton({ dataset, params = {}, label = 'CSV' }: {
  dataset: 'content' | 'growth' | 'creators' | 'campaigns' | 'leaderboard' | 'users' | 'watchlist'
  params?: Record<string, string | number | undefined>
  label?: string
}) {
  const qs = new URLSearchParams({ dataset })
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v))
  return (
    <a href={`/api/export?${qs}`} download className="btn btn-sm btn-ghost" title="Download as CSV (opens in Excel / Sheets)">
      <Download size={14} />{label}
    </a>
  )
}
