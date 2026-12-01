import { NextResponse } from 'next/server'
import { run, dbErrorMessage, type QueryLog } from '@/lib/db'
import { requireSession } from '@/lib/session'
import { ALL_TABLES, ALL_VIEWS } from '@/app/(dashboard)/under-the-hood/_lib/showcase'

export const dynamic = 'force-dynamic'

const HIDDEN_COLUMNS = new Set(['password_hash'])

export async function GET(_req: Request, { params }: { params: { name: string } }) {
  const session = await requireSession()
  if (session instanceof NextResponse) return session

  const name = String(params.name)
  const isTable = ALL_TABLES.includes(name)
  if (!isTable && !ALL_VIEWS.includes(name)) {
    return NextResponse.json({ error: 'Unknown table' }, { status: 404 })
  }
  const log: QueryLog = []

  try {
    const columns = await run(log, `Columns of ${name}`, `
      SELECT column_name, data_type, udt_name, is_nullable = 'YES' AS nullable, column_default
        FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = $1
       ORDER BY ordinal_position`, [name])

    const visible = columns.map((c: any) => c.column_name as string).filter(c => !HIDDEN_COLUMNS.has(c))
    const pk = isTable
      ? await run(log, `Primary key of ${name}`, `
          SELECT a.attname::text AS column_name
            FROM pg_constraint con
            JOIN pg_attribute a ON a.attrelid = con.conrelid AND a.attnum = ANY(con.conkey)
           WHERE con.contype = 'p' AND con.conrelid = format('public.%I', $1::text)::regclass`, [name])
      : []

    // Identifiers come from the catalog for a whitelisted relation and are double-quoted.
    const q = (id: string) => `"${id.replace(/"/g, '""')}"`
    const orderBy = pk.length ? ` ORDER BY ${pk.map((p: any) => q(p.column_name)).join(', ')}` : ''
    const [rows, [{ total }]] = await Promise.all([
      run(log, `First 10 rows of ${name}`, `SELECT ${visible.map(q).join(', ')}\n  FROM ${q(name)}${orderBy}\n LIMIT 10`),
      run(log, `Row count of ${name}`, `SELECT COUNT(*)::int AS total FROM ${q(name)}`),
    ])

    return NextResponse.json({
      name,
      kind: isTable ? 'table' : 'view',
      columns: columns.filter((c: any) => !HIDDEN_COLUMNS.has(c.column_name)),
      hiddenColumns: columns.filter((c: any) => HIDDEN_COLUMNS.has(c.column_name)).map((c: any) => c.column_name),
      primaryKey: pk.map((p: any) => p.column_name),
      rows,
      total,
      _queries: log,
    })
  } catch (err) {
    return NextResponse.json({ error: dbErrorMessage(err) }, { status: 503 })
  }
}
