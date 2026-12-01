// Rebuilds the whole database (schema + fresh seed) on DATABASE_URL.
// Usage (from webapp/):  npm run db:reset
const path = require('path')
const fs = require('fs')
const { Pool } = require(require.resolve('pg', { paths: [path.join(__dirname, '../webapp')] }))

require('./gen_seed.js')

let url = process.env.DATABASE_URL
const envFile = path.join(__dirname, '../webapp/.env.local')
if (!url && fs.existsSync(envFile)) url = (fs.readFileSync(envFile, 'utf8').match(/^DATABASE_URL="?([^"\n]+)"?/m) || [])[1]
if (!url) { console.error('Set DATABASE_URL or create webapp/.env.local'); process.exit(1) }

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const pool = new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })

;(async () => {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(fs.readFileSync(path.join(__dirname, '../supabase_setup.sql'), 'utf8'))
    await client.query('COMMIT')
    const [{ n }] = (await client.query('SELECT COUNT(*)::int AS n FROM content')).rows
    console.log(`Database reset ✓  (${n} posts loaded on ${url.split('@')[1]?.split('/')[0]})`)
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Reset failed:', e.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
})()
