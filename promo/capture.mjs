// Captures real socAil screens (desktop 1440 wide, phone 390 wide @2x) from the running dev server.
//   node --experimental-websocket promo/capture.mjs        (app must be running on http://localhost:3000)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, openPage } from './cdp.mjs'

const APP = process.env.APP_URL || 'http://localhost:3000'
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shots')
fs.mkdirSync(OUT, { recursive: true })

const ACCOUNTS = {
  creator: 'harsh.naik@creators.net',
  manager: 'alex.rivera@creatornexus.com',
  anr: 'maya.chen@sonymusic.com',
  brand: 'sarah.jenkins@nike.com',
}
const SHOTS = [
  // name, role, path, device, max height (CSS px)
  ['landing', null, '/', 'desktop', 2600],
  ['analyze-ig', 'brand', '/analyze?u=beerbiceps', 'desktop', 3000],
  ['campaign', 'brand', '/campaigns/1', 'desktop', 2600],
  ['crew', 'manager', '/crew', 'desktop', 2200],
  ['discover', 'anr', '/discover', 'desktop', 2200],
  ['dashboard', 'creator', '/dashboard', 'desktop', 2400],
  ['m-analyze-yt', 'brand', '/analyze?u=mkbhd&p=youtube', 'phone', 3600],
  ['m-dashboard', 'creator', '/dashboard', 'phone', 3200],
  ['m-strategist', 'creator', '/strategist', 'phone', 2400],
  ['m-watchlist', 'brand', '/watchlist', 'phone', 2400],
  ['m-campaign', 'brand', '/campaigns/1', 'phone', 3200],
]

async function token(email) {
  const r = await fetch(`${APP}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: 'password123' }) })
  if (!r.ok) throw new Error(`login ${email}: ${r.status}`)
  const m = (r.headers.get('set-cookie') || '').match(/auth-token=([^;]+)/)
  if (!m) throw new Error('no auth cookie')
  return m[1]
}

const only = process.argv.slice(2)
const metaFile = path.join(OUT, 'meta.json')
const meta = fs.existsSync(metaFile) ? JSON.parse(fs.readFileSync(metaFile, 'utf8')) : {}
const browser = await launch()
try {
  const page = await openPage(browser.port)
  for (const [name, role, url, device, maxH] of SHOTS) {
    if (only.length && !only.includes(name)) continue
    await page.send('Network.clearBrowserCookies')
    if (role) await page.send('Network.setCookie', { name: 'auth-token', value: await token(ACCOUNTS[role]), url: APP, httpOnly: true })
    const phone = device === 'phone'
    const width = phone ? 390 : 1440
    const height = phone ? 844 : 900
    await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: phone ? 2 : 1.333, mobile: phone })
    await page.send('Emulation.setUserAgentOverride', {
      userAgent: phone
        ? 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
        : 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 Edg/126.0',
    })
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: phone })
    await page.goto(APP + url, url.startsWith('/analyze') ? 9000 : 6000)
    // a fresh (uncached) lookup takes 10–40 s: wait until the report replaces the "Analyzing…" state
    // every page: wait until loading states and skeleton blocks are gone
    for (let i = 0; i < 45 && await page.evaluate(`/Analyzing|Scoring|Fetching|Pulling|Querying|Loading/.test(document.body.innerText) || !!document.querySelector('.skeleton')`); i++)
      await new Promise(r => setTimeout(r, 2000))
    await new Promise(r => setTimeout(r, url.startsWith('/analyze') ? 3000 : 1500))
    if (name === 'm-strategist') {
      // show a real conversation: reuse the newest thread, or ask one question through the app's API
      const opened = await page.evaluate(`(async () => {
        let list = await fetch('/api/assistant').then(r => r.json())
        if (!list.threads?.length) {
          await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ scope: 'me', message: 'What should I post more of next month?' }) })
          return 'asked'
        }
        return 'has'
      })()`)
      if (opened === 'asked') await page.goto(APP + url, 6000)
      await page.evaluate(`(async () => {
        const list = await fetch('/api/assistant').then(r => r.json())
        const t = list.threads?.[0]; if (!t) return false
        const el = [...document.querySelectorAll('button, a, li, div')].reverse().find(e => e.children.length < 6 && e.textContent.includes(t.title))
        el?.click(); return !!el
      })()`)
      await new Promise(r => setTimeout(r, 5000))
    }
    // let entrance animations finish, hide the Next dev badge
    await page.evaluate(`document.querySelectorAll('nextjs-portal').forEach(n => n.remove()); window.scrollTo(0,0); true`)
    // 1) the viewport as the user sees it: supplies the pinned bars (sidebar, sticky header, bottom nav)
    const view = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })
    fs.writeFileSync(path.join(OUT, name + '-view.png'), Buffer.from(view.data, 'base64'))
    // 2) hide fixed / sticky bars and capture the whole page for scrolling
    const pins = await page.evaluate(`(() => {
      const out = []
      for (const el of document.querySelectorAll('body *')) {
        const pos = getComputedStyle(el).position
        if (pos !== 'fixed' && pos !== 'sticky') continue
        if (el.parentElement && el.parentElement.closest('[data-pinned]')) continue
        const r = el.getBoundingClientRect()
        const shown = getComputedStyle(el).visibility !== 'hidden' && getComputedStyle(el).display !== 'none'
        el.setAttribute('data-pinned', '1')
        // only real bars are redrawn on top; small floating buttons are simply left out
        if (shown && r.width >= 200 && r.height >= 40) out.push({ x: r.x, y: r.y, w: r.width, h: r.height })
      }
      const st = document.createElement('style')
      st.textContent = '[data-pinned], [data-pinned] * { visibility: hidden !important; }'
      document.head.appendChild(st)
      return out
    })()`)
    const full = await page.evaluate('Math.max(document.documentElement.scrollHeight, document.body.scrollHeight)')
    const h = Math.min(full, maxH)
    const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: h, scale: 1 } })
    fs.writeFileSync(path.join(OUT, name + '.png'), Buffer.from(shot.data, 'base64'))
    meta[name] = { width, height: h, view: height, pins }
    fs.writeFileSync(path.join(OUT, 'meta.json'), JSON.stringify(meta, null, 1))
    console.log('captured', name, `${width}x${h}`, pins.length, 'pinned')
  }
  page.close()
} finally {
  browser.close()
}
