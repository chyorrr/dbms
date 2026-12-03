import clsx from 'clsx'

// socAil brand.
//  • Mark: a chat bubble (social) holding a rising bar chart (growth). The tallest bar is capped with a
//    four-point spark (AI). Drawn with thick ink outlines and a hard offset shadow, like the rest of the UI.
//  • Wordmark: "soc" + "AI" + "l". The AI inside the word sits on a tilted pink chip, so the name shows
//    what the product is: social, with AI in the middle of it.

export function LogoMark({ size = 32, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      {/* hard shadow */}
      <path d="M8 6h30a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H20l-9 8v-8H8a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" transform="translate(3 3)" fill="#1C1A17" />
      {/* bubble */}
      <path d="M8 6h30a6 6 0 0 1 6 6v18a6 6 0 0 1-6 6H20l-9 8v-8H8a6 6 0 0 1-6-6V12a6 6 0 0 1 6-6z" fill="#E9FF52" stroke="#1C1A17" strokeWidth="3" strokeLinejoin="round" />
      {/* growth bars */}
      <rect x="10" y="22" width="6" height="8" rx="1.5" fill="#1C1A17" />
      <rect x="19" y="17" width="6" height="13" rx="1.5" fill="#1C1A17" />
      <rect x="28" y="20" width="6" height="10" rx="1.5" fill="#2EB8A0" stroke="#1C1A17" strokeWidth="2" />
      {/* AI spark on the tallest bar */}
      <path d="M22 3.5l1.9 5.6 5.6 1.9-5.6 1.9L22 18.5l-1.9-5.6-5.6-1.9 5.6-1.9z" fill="#FF6B8A" stroke="#1C1A17" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  )
}

export function Wordmark({ dark = false, className }: { dark?: boolean; className?: string }) {
  return (
    <span className={clsx('font-display font-extrabold tracking-tight inline-flex items-baseline leading-none', dark ? 'text-white' : 'text-ink', className)}>
      soc
      <span className={clsx('mx-[1px] px-[0.18em] py-[0.06em] rounded-md bg-pink text-white border-2 -rotate-6 inline-block', dark ? 'border-white/80' : 'border-ink')}>AI</span>
      l
    </span>
  )
}

export default function Logo({ dark = false, size = 'md', mark = true, className }: { dark?: boolean; size?: 'sm' | 'md' | 'lg' | 'xl'; mark?: boolean; className?: string }) {
  const s = { sm: [24, 'text-base'], md: [30, 'text-xl'], lg: [36, 'text-2xl'], xl: [44, 'text-3xl'] }[size] as [number, string]
  return (
    <span className={clsx('inline-flex items-center gap-2 group', className)}>
      {mark && <LogoMark size={s[0]} className="shrink-0 transition-transform group-hover:-rotate-6" />}
      <Wordmark dark={dark} className={s[1]} />
    </span>
  )
}
