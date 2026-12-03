import { Fragment, type ReactNode } from 'react'

/** Minimal, safe markdown for AI answers: ### headings, - / 1. lists, **bold**, *italic*, `code`. No HTML. */
function inline(text: string, key: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\s][^*]*\*)/g)
  return parts.map((p, i) => {
    if (/^\*\*[^*]+\*\*$/.test(p)) return <b key={key + i}>{p.slice(2, -2)}</b>
    if (/^`[^`]+`$/.test(p)) return <code key={key + i} className="font-mono text-[0.85em] bg-cream-dark px-1 rounded">{p.slice(1, -1)}</code>
    if (/^\*[^*]+\*$/.test(p)) return <i key={key + i}>{p.slice(1, -1)}</i>
    return <Fragment key={key + i}>{p}</Fragment>
  })
}

export default function Markdown({ text }: { text: string }) {
  const lines = text.replace(/\r/g, '').split('\n')
  const out: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const L = list
    out.push(L.ordered
      ? <ol key={out.length} className="list-decimal pl-5 space-y-1 my-2">{L.items.map((t, i) => <li key={i}>{inline(t, `o${i}`)}</li>)}</ol>
      : <ul key={out.length} className="list-disc pl-5 space-y-1 my-2">{L.items.map((t, i) => <li key={i}>{inline(t, `u${i}`)}</li>)}</ul>)
    list = null
  }
  for (const raw of lines) {
    const line = raw.trimEnd()
    const bullet = line.match(/^\s*[-*•]\s+(.*)$/)
    const num = line.match(/^\s*\d+[.)]\s+(.*)$/)
    const head = line.match(/^#{1,4}\s+(.*)$/)
    if (bullet || num) {
      const ordered = !!num && !bullet
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
      list.items.push((bullet || num)![1])
      continue
    }
    flush()
    if (head) out.push(<p key={out.length} className="font-display font-extrabold text-base mt-3 mb-1">{inline(head[1].replace(/\*\*/g, ''), 'h')}</p>)
    else if (line.trim()) out.push(<p key={out.length} className="my-1.5">{inline(line, `p${out.length}`)}</p>)
  }
  flush()
  return <div className="text-sm leading-relaxed font-medium">{out}</div>
}
