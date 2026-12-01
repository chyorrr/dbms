import { Instagram, Youtube, Music2, Globe } from 'lucide-react'

export const PLATFORM: Record<string, { color: string; bg: string; text: string; icon: any }> = {
  Instagram: { color: '#FF6B8A', bg: '#FFE0E8', text: '#C2264B', icon: Instagram },
  YouTube: { color: '#E85546', bg: '#FDE3DF', text: '#B3261A', icon: Youtube },
  TikTok: { color: '#1C1A17', bg: '#1C1A17', text: '#E9FF52', icon: Music2 },
}

export default function PlatformBadge({ platform, size = 'sm', iconOnly = false }: { platform: string; size?: 'sm' | 'md'; iconOnly?: boolean }) {
  const cfg = PLATFORM[platform] || { color: '#6B6560', bg: '#EDE7D6', text: '#1C1A17', icon: Globe }
  const Icon = cfg.icon
  if (iconOnly) {
    return (
      <span className="inline-flex w-7 h-7 rounded-lg border-2 border-ink items-center justify-center shrink-0" style={{ background: cfg.bg, color: cfg.text }} title={platform}>
        <Icon size={14} strokeWidth={2.5} />
      </span>
    )
  }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border-2 border-ink font-bold whitespace-nowrap ${size === 'sm' ? 'text-[11px] px-2 py-0.5' : 'text-xs px-3 py-1'}`}
      style={{ background: cfg.bg, color: cfg.text }}
    >
      <Icon size={size === 'sm' ? 11 : 13} strokeWidth={2.5} />
      {platform}
    </span>
  )
}
