const PLATFORM_CONFIG: Record<string, { emoji: string; bg: string; text: string }> = {
  Instagram: { emoji: '📸', bg: '#FFE0E8', text: '#FF6B8A' },
  YouTube: { emoji: '▶️', bg: '#FDECEA', text: '#E85546' },
  TikTok: { emoji: '♪', bg: '#1C1A17', text: '#ffffff' },
}

interface PlatformBadgeProps {
  platform: string
  size?: 'sm' | 'md'
}

export default function PlatformBadge({ platform, size = 'sm' }: PlatformBadgeProps) {
  const config = PLATFORM_CONFIG[platform] || { emoji: '🌐', bg: '#EDE7D6', text: '#1C1A17' }
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${
        size === 'sm' ? 'text-xs px-2 py-0.5' : 'text-sm px-3 py-1'
      }`}
      style={{ background: config.bg, color: config.text }}
    >
      <span style={{ fontSize: size === 'sm' ? 10 : 12 }}>{config.emoji}</span>
      {platform}
    </span>
  )
}

