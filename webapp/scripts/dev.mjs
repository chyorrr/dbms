// `npm run dev` launcher.
//  1. Checks webapp/.env.local exists and has DATABASE_URL.
//  2. If port 3000 is busy:
//       • and it's this app already running (another terminal) → says so and exits cleanly
//       • something else → starts on the next free port instead of crashing with EADDRINUSE
//  3. Starts `next dev`.
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const envFile = path.join(root, '.env.local')

if (!fs.existsSync(envFile) || !/^DATABASE_URL=/m.test(fs.readFileSync(envFile, 'utf8'))) {
  console.error('\n  ✗ webapp/.env.local is missing DATABASE_URL.')
  console.error('    Copy webapp/.env.example to webapp/.env.local and paste your Supabase Session pooler URL.\n')
  process.exit(1)
}

const portFree = port => new Promise(resolve => {
  const srv = net.createServer()
  srv.once('error', () => resolve(false))
  srv.once('listening', () => srv.close(() => resolve(true)))
  srv.listen(port) // same wildcard address next dev binds to
})

async function isThisApp(port) {
  try {
    const r = await fetch(`http://localhost:${port}/api/health`, { signal: AbortSignal.timeout(4000) })
    const j = await r.json()
    return typeof j?.ok === 'boolean'
  } catch {
    return false
  }
}

const wanted = Number(process.env.PORT) || 3000
let port = wanted
if (!(await portFree(port))) {
  if (await isThisApp(port)) {
    console.log(`\n  ✓ socAil is already running at http://localhost:${port} (started in another terminal).`)
    console.log('    Open that link, or stop the other one (Ctrl+C in its terminal) and run npm run dev again.\n')
    process.exit(0)
  }
  while (!(await portFree(++port)) && port < wanted + 20) { /* find the next free port */ }
  console.log(`\n  ! Port ${wanted} is used by another program, so starting on http://localhost:${port}\n`)
}

const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next')
const child = spawn(process.execPath, [nextBin, 'dev', '-p', String(port)], { cwd: root, stdio: 'inherit' })
const stop = () => child.kill('SIGINT')
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
child.on('exit', code => process.exit(code ?? 0))
