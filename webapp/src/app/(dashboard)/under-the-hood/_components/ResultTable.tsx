'use client'

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/

export function Cell({ value }: { value: any }) {
  if (value === null || value === undefined) return <span className="text-ink-muted/60 italic font-mono text-[11px]">NULL</span>
  if (typeof value === 'boolean') return <span className={`chip ${value ? 'bg-lime' : 'bg-paper'}`}>{String(value)}</span>
  if (Array.isArray(value)) return <span className="font-mono text-[11px]">{`{${value.join(', ')}}`}</span>
  const s = String(value)
  if (ISO.test(s)) {
    const d = new Date(s)
    const dateOnly = d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0
    return (
      <span className="font-mono text-[11px] whitespace-nowrap" title={s}>
        {d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: '2-digit' })}
        {!dateOnly && ` ${d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`}
      </span>
    )
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return <span className="tabular-nums font-semibold">{Number(s).toLocaleString('en-IN', { maximumFractionDigits: 2 })}</span>
  return <span className="block max-w-[280px] truncate" title={s}>{s}</span>
}

export default function ResultTable({ columns, rows, highlightFirst = false }: { columns: string[]; rows: Record<string, any>[]; highlightFirst?: boolean }) {
  if (!rows.length) {
    return <p className="text-sm font-semibold text-ink-muted p-4 border-2 border-dashed border-ink/30 rounded-xl text-center">0 rows — the query ran, nothing matched.</p>
  }
  return (
    <div className="overflow-x-auto border-2 border-ink rounded-xl bg-paper">
      <table className="table-brutal text-[13px]">
        <thead>
          <tr className="bg-cream">
            {columns.map(c => <th key={c} className="pt-2.5 font-mono !normal-case !tracking-normal">{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={highlightFirst && i === 0 ? 'bg-lime/40' : ''}>
              {columns.map(c => <td key={c} className="!py-2"><Cell value={r[c]} /></td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
