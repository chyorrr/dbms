// Renders promo.html to MP4 in headless Edge (WebCodecs H.264 + mp4-muxer), no ffmpeg needed.
//   node --experimental-websocket promo/render.mjs          → promo/socAil_promo.mp4
//   node --experimental-websocket promo/render.mjs stills   → promo/stills/*.jpg (for review)
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { launch, openPage } from './cdp.mjs'

const DIR = path.dirname(fileURLToPath(import.meta.url))
const TYPES = { '.html': 'text/html', '.png': 'image/png', '.json': 'application/json', '.js': 'text/javascript' }
const server = http.createServer((req, res) => {
  const file = path.join(DIR, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (!file.startsWith(DIR) || !fs.existsSync(file)) { res.writeHead(404); return res.end() }
  res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' })
  fs.createReadStream(file).pipe(res)
}).listen(4580, '127.0.0.1')

const mode = process.argv[2] || 'video'
const browser = await launch(9334)
try {
  const page = await openPage(browser.port)
  await page.send('Emulation.setDeviceMetricsOverride', { width: 1000, height: 600, deviceScaleFactor: 1, mobile: false })
  await page.goto('http://127.0.0.1:4580/promo.html', 500)
  await page.evaluate('window.ready')
  if (mode === 'stills') {
    const out = path.join(DIR, 'stills'); fs.mkdirSync(out, { recursive: true })
    const times = (process.argv[3] || '1.6,3.6,5.5,9.5,11,14.5,15.8,17.2,18.4,19.6,21,22.6').split(',').map(Number)
    for (const t of times) {
      const b64 = await page.evaluate(`window.still(${t})`)
      fs.writeFileSync(path.join(out, `t${String(t).replace('.', '_')}.jpg`), Buffer.from(b64, 'base64'))
    }
    console.log('stills', times.join(' '))
  } else {
    const t0 = Date.now()
    const info = await page.evaluate('window.renderVideo()')
    const parts = []
    for (let off = 0; off < info.bytes; off += 2_000_000) parts.push(Buffer.from(await page.evaluate(`window.chunk(${off}, 2000000)`), 'base64'))
    const file = path.join(DIR, 'socAil_promo.mp4')
    fs.writeFileSync(file, Buffer.concat(parts))
    console.log('video', file, info, `${((Date.now() - t0) / 1000).toFixed(1)}s`)
  }
  page.close()
} finally {
  browser.close(); server.close()
}
