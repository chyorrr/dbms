import clsx from 'clsx'

// socAil brand.
//  • Mark ("Pulse"): a chat bubble (social) with a growth line inside (analytics) that ends in a
//    four-point spark (AI). Ink bubble on light backgrounds, yellow bubble on dark ones.
//  • Wordmark ("Code tile" style): lowercase "socail" in heavy JetBrains Mono, with the "ai" lit up on a
//    yellow highlight, a nod to the SQL engine underneath.

const BUBBLE = 'M10 5h28a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H19l-9 7v-7a6 6 0 0 1-6-6V11a6 6 0 0 1 6-6z'
const SPARK = 'M0-1Q0 0 1 0Q0 0 0 1Q0 0-1 0Q0 0 0-1Z'

export function LogoMark({ size = 32, dark = false, className }: { size?: number; dark?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d={BUBBLE} fill={dark ? '#E9FF52' : '#1C1A17'} />
      <polyline points="11,29 18,22 24,26 33,16" fill="none" stroke={dark ? '#1C1A17' : '#E9FF52'} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={SPARK} transform="translate(35.5 13.5) scale(5)" fill="#FF6B8A" />
    </svg>
  )
}

export function Wordmark({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <span className={clsx('font-mono font-extrabold tracking-[-0.06em] inline-flex items-baseline leading-none', dark ? 'text-white' : 'text-ink', className)}>
      soc
      <span className="bg-yellow text-ink rounded-[0.18em] px-[0.08em] mx-[0.02em]">ai</span>
      l
    </span>
  )
}

export default function Logo({ dark = false, size = 'md', mark = true, className }: { dark?: boolean; size?: 'sm' | 'md' | 'lg' | 'xl'; mark?: boolean; className?: string }) {
  const s = { sm: [26, 'text-lg'], md: [30, 'text-xl'], lg: [38, 'text-2xl'], xl: [46, 'text-3xl'] }[size] as [number, string]
  return (
    <span className={clsx('inline-flex items-center gap-2 group', className)}>
      {mark && <LogoMark size={s[0]} dark={dark} className="shrink-0 transition-transform group-hover:-rotate-6" />}
      <Wordmark dark={dark} className={s[1]} />
    </span>
  )
}
