import { colorFor, initials } from '@/lib/format'

export default function Avatar({ name, id, size = 40 }: { name: string; id?: number | string; size?: number }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-full border-2 border-ink font-display font-extrabold shrink-0 text-ink"
      style={{ width: size, height: size, background: colorFor(id ?? name), fontSize: Math.max(10, size * 0.36) }}
    >
      {initials(name)}
    </span>
  )
}
