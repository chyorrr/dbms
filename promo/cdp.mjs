// Tiny Chrome DevTools Protocol driver for headless Edge (no npm packages).
// Node 20 needs:  node --experimental-websocket <script>
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const EDGE = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
const sleep = ms => new Promise(r => setTimeout(r, ms))

export async function launch(port = 9333) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'socail-promo-'))
  const proc = spawn(EDGE, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`,
    '--hide-scrollbars', '--mute-audio', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })
  let ver
  for (let i = 0; i < 60 && !ver; i++) {
    await sleep(250)
    ver = await fetch(`http://127.0.0.1:${port}/json/version`).then(r => r.json()).catch(() => null)
  }
  if (!ver) throw new Error('Edge did not start')
  const close = () => { try { proc.kill() } catch {} ; try { fs.rmSync(profile, { recursive: true, force: true }) } catch {} }
  return { port, close }
}

export async function openPage(port) {
  const t = await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' }).then(r => r.json())
  const ws = new WebSocket(t.webSocketDebuggerUrl)
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej })
  let id = 0
  const pending = new Map()
  const listeners = []
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data)
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id)
      pending.delete(msg.id)
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result)
    } else if (msg.method) listeners.forEach(l => l(msg))
  }
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const mid = ++id
    pending.set(mid, { resolve, reject })
    ws.send(JSON.stringify({ id: mid, method, params }))
  })
  const waitFor = (method, timeout = 60000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout waiting for ' + method)), timeout)
    listeners.push(function l(msg) { if (msg.method === method) { clearTimeout(timer); listeners.splice(listeners.indexOf(l), 1); resolve(msg.params) } })
  })
  async function evaluate(expression) {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
    return r.result.value
  }
  async function goto(url, settle = 5000) {
    const loaded = waitFor('Page.loadEventFired', 120000)
    await send('Page.navigate', { url })
    await loaded
    await sleep(settle)
  }
  await send('Page.enable')
  await send('Runtime.enable')
  await send('Network.enable')
  return { send, evaluate, goto, waitFor, close: () => ws.close() }
}
