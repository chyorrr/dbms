// Applies every migrations/*.sql file (in name order) to DATABASE_URL without touching existing data.
// Every migration is idempotent, so running this twice is harmless.
// Usage (from webapp/):  npm run db:migrate
const path = require('path')
const fs = require('fs')
const { Pool } = require(require.resolve('pg', { paths: [path.join(__dirname, '../webapp')] }))

let url = process.env.DATABASE_URL
const envFile = path.join(__dirname, '../webapp/.env.local')
if (!url && fs.existsSync(envFile)) url = (fs.readFileSync(envFile, 'utf8').match(/^DATABASE_URL="?([^"\n]+)"?/m) || [])[1]
if (!url) { console.error('Set DATABASE_URL or create webapp/.env.local'); process.exit(1) }

const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url)
const pool = new Pool({ connectionString: url, ssl: local ? false : { rejectUnauthorized: false } })
const dir = path.join(__dirname, '../migrations')

;(async () => {
  const client = await pool.connect()
  try {
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
      await client.query('BEGIN')
      await client.query(fs.readFileSync(path.join(dir, file), 'utf8'))
      await client.query('COMMIT')
      console.log(`✓ ${file}`)
    }
    const [{ days }] = (await client.query('SELECT fn_refresh_demo_data() AS days')).rows
    console.log(`Migrations applied on ${url.split('@')[1]?.split('/')[0]} — demo data ${days ? `moved forward ${days} days` : 'already fresh'}`)
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {})
    console.error('Migration failed:', e.message)
    process.exitCode = 1
  } finally {
    client.release()
    await pool.end()
  }
})()
