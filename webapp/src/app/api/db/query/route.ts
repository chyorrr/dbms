import { NextRequest, NextResponse } from 'next/server'
import { sandbox, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { SHOWCASE_BY_KEY } from '@/app/(dashboard)/under-the-hood/_lib/showcase'

export const dynamic = 'force-dynamic'

/** Runs one of the whitelisted showcase queries, by key, in a READ ONLY transaction that is rolled back. */
export async function POST(request: NextRequest) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session

  const { key } = await request.json().catch(() => ({}))
  const showcase = SHOWCASE_BY_KEY[String(key)]
  if (!showcase) return NextResponse.json({ error: 'Unknown query' }, { status: 404 })

  const log: QueryLog = []
  try {
    const result = await sandbox(async client => {
      await client.query('SET TRANSACTION READ ONLY')
      const start = performance.now()
      const res = await client.query(showcase.sql)
      const ms = Math.round((performance.now() - start) * 10) / 10
      log.push({ label: showcase.title, sql: showcase.sql.trim(), ms: Math.round(ms), rows: res.rowCount ?? res.rows.length })
      return { columns: res.fields.map(f => f.name), rows: res.rows, ms, rowCount: res.rowCount ?? res.rows.length }
    })
    return NextResponse.json({ key: showcase.key, ...result, _queries: log })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
