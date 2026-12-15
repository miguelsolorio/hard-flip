// node scripts/field-tour.mjs <build label> [park ids...]  •  matched gameplay and photo captures
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import assert from 'node:assert/strict'

const [label = 'final', ...ids] = process.argv.slice(2)
const dir = 'review/fieldwork/' + label
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch(process.env.METAL
  ? {channel: 'chromium', args: ['--enable-gpu','--use-angle=metal']}
  : { args: ['--enable-unsafe-swiftshader'] })
const errors = []
const metrics = []
try {
  for (const park of ids.length ? ids.map(Number) : [0, 1, 2, 3, 4, 5, 11, 12, 13]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    page.on('request', r => {
      if (/^https?:/.test(r.url()) && new URL(r.url()).hostname !== '127.0.0.1') errors.push(r.url())
    })
    page.on('console', m => {
      if (['error', 'warning'].includes(m.type()) && !m.text().includes('ReadPixels')) errors.push(m.text().slice(0,700))
    })
    page.on('pageerror', e => errors.push(e.message))
    await page.addInitScript(() => localStorage.setItem("hf:online", "off"))
    await page.goto(server.resolvedUrls.local[0])
    const { pictures, ...data } = await page.evaluate(async id => {
      const { createSession } = await import('/src/session.js')
      await document.fonts.ready
      const canvas = document.querySelector('#world')
      const player = 0
      const start = performance.now()
      const session = await createSession(canvas, [player, id], () => {})
      const pictures = {}, samples = [], positions = []
      const snap = name => { pictures[name] = canvas.toDataURL('image/jpeg', .95).split(',')[1] }
      const keys = new Set(id === 11 ? ['KeyW', 'KeyL'] : ['KeyW'])
      snap('drop')
      const load = Math.round(performance.now() - start)
      const width = canvas.width, height = canvas.height
      const gl = canvas.getContext('webgl2')
      const gpu = gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
      const s = session.state
      for (let i = 1; i <= 50; i++) {
        const t = performance.now()
        session.update(1 / 12, keys)
        if (i <= 12) {
          canvas.toDataURL('image/jpeg', .5)
          samples.push(Math.round(performance.now() - t))
        }
        if (i % 5 === 0) {
          snap('chase-' + i)
          positions.push([i, s.mode, s.x, s.y, s.z, s.speed])
        }
        if (i === 20) {
          session.photo(1.05, .19, -22, 56)
          snap('side')
          session.endPhoto()
        }
      }
      if (id >= 11) {
        const seen = new Set()
        for (const spot of session.park.spots) {
          if (!['rayrail','vent','hull','thermal','tether','silk','jackpot','flipper','orbit'].includes(spot.type) || seen.has(spot.type)) continue
          seen.add(spot.type)
          session.resetPosition(spot.spawn)
          snap(spot.type)
          session.photo(-.66, .53, -91, 76)
          snap(spot.type + '-wide')
        }
      }
      session.dispose()
      return { pictures, gpu, player, id, load, width, height, samples, positions }
    }, park)
    for (const [name, jpeg] of Object.entries(pictures))
      await writeFile(dir + '/' + park + '-' + name + '.jpg', Buffer.from(jpeg, 'base64'))
    metrics.push(data)
    console.log(park, data.load, data.width, data.samples, errors)
    await writeFile(dir + '/tour.json', JSON.stringify({ label, metrics, errors }, null, 2))
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
