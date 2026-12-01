import { Pool, PoolClient } from 'pg'

export interface QueryLogEntry {
  label: string
  sql: string
  ms: number
  rows: number
}
export type QueryLog = QueryLogEntry[]

const globalForPg = globalThis as unknown as { pgPool?: Pool }

function getPool(): Pool {
  if (!globalForPg.pgPool) {
    const connectionString = process.env.DATABASE_URL
    if (!connectionString) throw new Error('DATABASE_URL is not set')
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString)
    globalForPg.pgPool = new Pool({
      connectionString,
      ssl: local ? false : { rejectUnauthorized: false },
      max: Number(process.env.DB_POOL_MAX) || 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 8_000,
    })
  }
  return globalForPg.pgPool
}

function tidy(sql: string) {
  const lines = sql.replace(/^\n+|\s+$/g, '').split('\n')
  const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)![0].length))
  return lines.map(l => l.slice(indent)).join('\n')
}

export async function query<T = any>(text: string, params: any[] = []): Promise<T[]> {
  const res = await getPool().query(text, params)
  return res.rows as T[]
}

/** Runs a query and records its SQL, timing and row count so the UI can show "the SQL behind this card". */
export async function run<T = any>(log: QueryLog, label: string, text: string, params: any[] = []): Promise<T[]> {
  const start = performance.now()
  const res = await getPool().query(text, params)
  log.push({ label, sql: tidy(text), ms: Math.round(performance.now() - start), rows: res.rowCount ?? res.rows.length })
  return res.rows as T[]
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    throw err
  } finally {
    client.release()
  }
}

/** Like transaction() but always rolls back — used for "try it live" demos that must not change data. */
export async function sandbox<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect()
  try {
    await client.query('BEGIN')
    return await fn(client)
  } finally {
    await client.query('ROLLBACK').catch(() => {})
    client.release()
  }
}

export function dbErrorMessage(err: any): string {
  if (err?.code === 'ENOTFOUND' || err?.code === 'ECONNREFUSED' || err?.code === 'ETIMEDOUT') {
    return 'Database is unreachable (is the Supabase project paused?)'
  }
  return err?.message || 'Database error'
}
