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
    const pool = new Pool({
      connectionString,
      ssl: local ? false : { rejectUnauthorized: false },
      max: Number(process.env.DB_POOL_MAX) || 5,
      idleTimeoutMillis: 10_000,
      connectionTimeoutMillis: 10_000,
      keepAlive: true,
    })
    // Supabase's pooler closes idle connections. Without this listener node-postgres re-emits that as an
    // unhandled 'error' event and the whole server process crashes ("Connection terminated unexpectedly").
    pool.on('error', err => console.warn('[db] idle connection dropped:', err.message))
    globalForPg.pgPool = pool
  }
  return globalForPg.pgPool
}

// Errors where the query never ran (connection dropped / pooler hiccup), so a single retry is safe.
const TRANSIENT = /Connection terminated|ECONNRESET|ETIMEDOUT|EPIPE|socket hang up|timeout exceeded when trying to connect|Client has encountered a connection error|server closed the connection|too many clients|MaxClientsInSessionMode/i

async function poolQuery(text: string, params: any[]) {
  try {
    return await getPool().query(text, params)
  } catch (err: any) {
    if (!TRANSIENT.test(String(err?.message || '') + ' ' + String(err?.code || ''))) throw err
    await new Promise(r => setTimeout(r, 300))
    return getPool().query(text, params)
  }
}

async function connect(): Promise<PoolClient> {
  let client: PoolClient
  try {
    client = await getPool().connect()
  } catch (err: any) {
    if (!TRANSIENT.test(String(err?.message || '') + ' ' + String(err?.code || ''))) throw err
    await new Promise(r => setTimeout(r, 300))
    client = await getPool().connect()
  }
  // A checked-out client that loses its socket emits 'error' on itself; guard it once per client.
  const c = client as PoolClient & { __guarded?: boolean }
  if (!c.__guarded) {
    c.__guarded = true
    c.on('error', err => console.warn('[db] connection dropped during a query:', err.message))
  }
  return client
}

function tidy(sql: string) {
  const lines = sql.replace(/^\n+|\s+$/g, '').split('\n')
  const indent = Math.min(...lines.filter(l => l.trim()).map(l => l.match(/^ */)![0].length))
  return lines.map(l => l.slice(indent)).join('\n')
}

export async function query<T = any>(text: string, params: any[] = []): Promise<T[]> {
  const res = await poolQuery(text, params)
  return res.rows as T[]
}

/** Runs a query and records its SQL, timing and row count so the UI can show "the SQL behind this card". */
export async function run<T = any>(log: QueryLog, label: string, text: string, params: any[] = []): Promise<T[]> {
  const start = performance.now()
  const res = await poolQuery(text, params)
  log.push({ label, sql: tidy(text), ms: Math.round(performance.now() - start), rows: res.rowCount ?? res.rows.length })
  return res.rows as T[]
}

export async function transaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await connect()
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
  const client = await connect()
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
  if (err?.code === '28P01' || /password authentication failed/i.test(err?.message || '')) {
    return 'Database login failed: check the password in DATABASE_URL (webapp/.env.local)'
  }
  if (err?.code === '42P01' || err?.code === '42883') {
    return `Database schema is out of date (${err.message}). Run "npm run db:migrate" in webapp/`
  }
  if (TRANSIENT.test(err?.message || '')) return 'Lost the database connection for a moment. Try again.'
  return err?.message || 'Database error'
}
