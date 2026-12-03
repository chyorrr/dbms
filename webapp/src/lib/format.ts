export function formatNum(n: number | string | null | undefined, digits = 1): string {
  const v = Number(n) || 0
  const abs = Math.abs(v)
  if (abs >= 1_000_000) return (v / 1_000_000).toFixed(digits).replace(/\.0+$/, '') + 'M'
  if (abs >= 1_000) return (v / 1_000).toFixed(digits).replace(/\.0+$/, '') + 'K'
  return Math.round(v).toLocaleString('en-IN')
}

export function formatFull(n: number | string | null | undefined): string {
  return Math.round(Number(n) || 0).toLocaleString('en-IN')
}

export function formatPct(n: number | string | null | undefined, signed = true, digits = 1): string {
  const v = Number(n) || 0
  return `${signed && v > 0 ? '+' : ''}${v.toFixed(digits).replace(/\.0+$/, '')}%`
}

export function formatDate(d: string | Date | null | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('en-GB', opts)
}

export function timeAgo(d: string | Date | null | undefined): string {
  if (!d) return '—'
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000)
  if (s < 0) {
    const days = Math.ceil(-s / 86400)
    return days <= 1 ? 'tomorrow' : `in ${days} days`
  }
  if (s < 60) return 'just now'
  if (s < 3600) return `${Math.floor(s / 60)}m ago`
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`
  const days = Math.floor(s / 86400)
  if (days < 30) return `${days}d ago`
  return formatDate(d, { day: 'numeric', month: 'short' })
}

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase()
}

const AVATAR_COLORS = ['#E9FF52', '#FF6B8A', '#ABFF57', '#2EB8A0', '#C9B6FF', '#9ED8FF', '#FFB86B']
export function colorFor(key: string | number) {
  const s = String(key)
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return AVATAR_COLORS[h % AVATAR_COLORS.length]
}

/** Public media-kit URL slug, e.g. "1-naik-harsh". */
export function creatorSlug(creatorId: number, name: string) {
  return `${creatorId}-${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
}

/** Indian Rupees with lakh / crore short forms: ₹85K, ₹2.5L, ₹1.2Cr. */
export function formatMoney(n: number | string | null | undefined, full = false): string {
  if (n == null || n === '') return '—'
  const v = Number(n) || 0
  if (full) return '₹' + Math.round(v).toLocaleString('en-IN')
  const a = Math.abs(v)
  const trim = (s: string) => s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '')
  if (a >= 1e7) return '₹' + trim((v / 1e7).toFixed(2)) + 'Cr'
  if (a >= 1e5) return '₹' + trim((v / 1e5).toFixed(2)) + 'L'
  if (a >= 1e3) return '₹' + trim((v / 1e3).toFixed(1)) + 'K'
  return '₹' + Math.round(v).toLocaleString('en-IN')
}
