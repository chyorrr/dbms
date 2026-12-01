const KEYWORDS = new Set(`SELECT FROM WHERE JOIN LEFT RIGHT INNER OUTER FULL CROSS LATERAL ON AS AND OR NOT IN IS NULL GROUP BY ORDER HAVING LIMIT OFFSET
DISTINCT WITH INSERT INTO VALUES UPDATE SET DELETE RETURNING CASE WHEN THEN ELSE END OVER PARTITION WINDOW ASC DESC NULLS LAST FIRST
EXISTS BETWEEN LIKE ILIKE UNION ALL INTERVAL CONFLICT DO NOTHING BEGIN COMMIT ROLLBACK CREATE VIEW TABLE TRIGGER FUNCTION EXECUTE
REFERENCES PRIMARY KEY FOREIGN CHECK UNIQUE DEFAULT CASCADE FILTER TRUE FALSE ANY`.split(/\s+/))
const FUNCS = /^(COUNT|SUM|AVG|MIN|MAX|COALESCE|ROUND|NULLIF|NOW|DENSE_RANK|RANK|ROW_NUMBER|LAG|LEAD|STRING_AGG|TO_CHAR|DATE_TRUNC|LOWER|UPPER|LEFT|ARRAY_AGG|JSON_AGG|GREATEST|LEAST|EXTRACT|CURRENT_DATE|MAKE_INTERVAL|fn_\w+)$/i

export function highlightSql(sql: string) {
  const parts: { t: string; c?: string }[] = []
  const re = /(--[^\n]*)|('(?:[^']|'')*')|(\$\d+)|(\b\d+(?:\.\d+)?\b)|(\b[A-Za-z_][\w]*\b)|(\s+)|(.)/g
  let m: RegExpExecArray | null
  while ((m = re.exec(sql))) {
    if (m[1]) parts.push({ t: m[1], c: 'text-white/40 italic' })
    else if (m[2]) parts.push({ t: m[2], c: 'text-lime' })
    else if (m[3]) parts.push({ t: m[3], c: 'text-pink font-semibold' })
    else if (m[4]) parts.push({ t: m[4], c: 'text-sky' })
    else if (m[5]) {
      const w = m[5]
      if (KEYWORDS.has(w.toUpperCase())) parts.push({ t: w, c: 'text-yellow font-semibold' })
      else if (FUNCS.test(w)) parts.push({ t: w, c: 'text-lavender' })
      else if (/^(view_|trg_)/.test(w)) parts.push({ t: w, c: 'text-teal font-semibold' })
      else parts.push({ t: w })
    } else parts.push({ t: m[0] })
  }
  return parts
}

export default function SqlCode({ sql, className = '' }: { sql: string; className?: string }) {
  return (
    <pre className={`font-mono text-[12px] leading-relaxed text-white/90 bg-ink rounded-xl p-4 overflow-x-auto ${className}`}>
      <code>
        {highlightSql(sql).map((p, i) => (p.c ? <span key={i} className={p.c}>{p.t}</span> : p.t))}
      </code>
    </pre>
  )
}
