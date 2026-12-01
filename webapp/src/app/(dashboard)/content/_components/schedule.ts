/** <input type="datetime-local"> value in the browser's timezone. */
export function toLocalInput(d: Date | string) {
  const x = new Date(d)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}`
}

export function fromLocalInput(v: string) {
  return new Date(v).toISOString()
}

/** Default schedule slot: tomorrow at 18:00 local. */
export function defaultSlot() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  d.setHours(18, 0, 0, 0)
  return toLocalInput(d)
}

export function appendTag(caption: string, tag: string) {
  if (caption.toLowerCase().includes(tag.toLowerCase())) return caption
  return `${caption.replace(/\s+$/, '')}${caption.trim() ? ' ' : ''}${tag}`
}
