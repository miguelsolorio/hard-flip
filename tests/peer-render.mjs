// Crowded GPU/render check on the built game. Use a local fixture for repeatable
// guest positions at the opening halfpipe. tests/multiplayer.mjs checks the real Worker.
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { chromium } from 'playwright'
import { serve, prefix } from '../scripts/serve.mjs'
import { parsePose } from '../relay/src/protocol.js'

const server = serve(0)
await once(server, 'listening')
const reduced = Boolean(process.env.SOFTWARE)
const mobile = reduced || Boolean(process.env.TOUCH)
const device = reduced ? 'software-' : mobile ? 'touch-' : ''
const browser = await chromium.launch(!reduced && process.platform === 'darwin'
  ? { channel: 'chromium', args: ['--use-angle=metal', '--ignore-gpu-blocklist'] }
  : { args: ['--enable-unsafe-swiftshader'] })
const url = 'http://127.0.0.1:' + server.address().port + prefix
const errors = []
try {
  const requested = process.argv.slice(2).map(Number)
  const defaults = reduced ? [2] : mobile ? [1, 2, 3, 4, 5] : [0, 1, 2]
  for (const park of requested.length ? requested : defaults) {
    const page = await browser.newPage({ hasTouch: mobile, isMobile: mobile, viewport: mobile ? {width:390,height:600} : { width: 1152, height: 720 } })
    page.setDefaultTimeout(45000)
    const loaded = new Set()
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
      if (r.url().endsWith('.glb')) loaded.add(r.url())
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' || /Shader Error|VALIDATE_STATUS|Could not load skater mesh|GL_INVALID_OPERATION/.test(m.text()))
        errors.push(m.text().slice(0, 600))
    })
    await page.addInitScript((index) => {
      localStorage.setItem('hf:setup', JSON.stringify([0, index, 1]))
      localStorage.setItem('hf:comboLearned', 'true')
    }, park)
    let join, count = 1, seq = 0, course = '', overlap = false
    const modes = new Set()
    await page.routeWebSocket('**/v1/parks/**', (socket) => {
      const queue = []
      const send = (frame) => socket.send(JSON.stringify(frame))
      join = (size) => {
        count = size
        const players = Array.from({ length: size }, (_, i) => ({ id: i + 1, rider: i % 3 }))
        send({ type: 'roster', players })
      }
      socket.onMessage((message) => {
        if (message === 'ping') return socket.send('pong')
        const frame = parsePose(message)
        if (!frame) return errors.push('Outgoing pose rejected ' + message)
        modes.add(frame.pose.p.mode)
        if (frame.pose.p.trick) modes.add(frame.pose.p.trick)
        if (frame.pose.p.push) modes.add('push')
        if (frame.pose.p.spinning) modes.add('spin')
        // On a narrow rail or loop, follow the real path a few packets behind.
        if (course === 'table') {
          // Compare a 50-50 on the opposite side of the same picnic table.
          const pose = { ...frame.pose, x: 2 * 97 - frame.pose.x }
          send({ type: 'pose', seq: ++seq, id: 2, pose })
          return
        }
        if (course === 'loop') {
          queue.push(frame.pose)
          if (queue.length >= 4) send({ type: 'pose', seq: ++seq, id: 2, pose: queue.shift() })
          return
        }
        // Seven simultaneous, visible avatars using all three skater meshes.
        const offsets = [[-1.7, 1.1], [1.7, 1.3], [-3.9, 3.6], [3.9, 3.8], [0, 6], [-2.6, 9], [2.6, 9]]
        for (let i = 0; i < count - 1; i++) {
          const [x, depth] = offsets[mobile && i < 2 ? 1 - i : i]
          const pose = overlap ? frame.pose : { ...frame.pose, x: frame.pose.x + x, z: frame.pose.z - depth }
          send({ type: 'pose', seq: ++seq, id: i + 2, pose })
        }
      })
      setTimeout(() => {
        send({ type: 'welcome', id: 1 })
        join(count)
      }, 50)
    })
    await page.goto(url)
    await page.click('[data-action=start]')
    await page.waitForSelector('#world:visible')
    await page.keyboard.down('s')
    await page.waitForSelector('#parkStatus[data-count="1"]')
    for (const size of [1, 2, 8]) {
      if (size > 1) join(size)
      if (size > 1) await page.waitForSelector('#guestLabels [data-guest]:visible')
      await page.waitForTimeout(1600)
      const sample = () => page.evaluate(async (frames) => {
        const samples = []
        let previous
        for (let i = 0; i <= frames; i++) {
          const t = await new Promise(requestAnimationFrame)
          if (previous) samples.push(t - previous)
          previous = t
        }
        samples.sort((a, b) => a - b)
        const gl = document.getElementById('world').getContext('webgl2')
        return { median: samples[Math.floor(frames / 2)].toFixed(1), p95: samples[Math.ceil(frames * 0.95) - 1].toFixed(1),
          size: [gl.drawingBufferWidth, gl.drawingBufferHeight],
          labels: document.querySelectorAll('#guestLabels [data-guest]:not([hidden])').length }
      }, reduced ? 25 : 60)
      const stats = await sample()
      console.log('Park', park, 'riders', size, stats)
      if (size === 8) {
        assert.equal(loaded.size, 3)
        assert.ok(stats.labels >= (mobile ? 1 : 4))
      }
      if (process.env.SNAP) await page.screenshot({
        path: 'review/multiplayer/' + device + 'fixture-park' + park + '-chase-' + size + '.jpg', quality: 94,
      })
      if (mobile && size===8 && !reduced) {
        await page.keyboard.up('s')
        await page.keyboard.down('w')
        for (let i=0;i<5;i++) {
          await page.waitForTimeout(160)
          if (process.env.SNAP) await page.screenshot({path:'review/multiplayer/touch-park'+park+'-push-'+i+'.jpg', quality:90})
        }
      }
      if (!park) {
        await page.keyboard.press('r')
        await page.keyboard.up('s')
        await page.keyboard.down('w')
        console.log('Pacific push, riders', size, await sample())
        await page.keyboard.up('w')
        await page.keyboard.down('s')
        await page.keyboard.press('r')
      }
    }
    if (!park) {
      join(2)
      const capture = async (name, ms) => {
        const start = performance.now()
        do {
          const time = String(Math.round(performance.now() - start)).padStart(4, '0')
          if (process.env.SNAP) await page.screenshot({
            path: 'review/multiplayer/sequence/' + name + '-' + time + '.jpg', quality: 87,
          })
          await page.waitForTimeout(55)
        } while (performance.now() - start < ms)
      }
      overlap = true
      await page.waitForTimeout(400)
      await capture('overlap', 100)
      overlap = false
      await page.keyboard.up('s')
      await page.keyboard.down('w')
      await capture('push', 560)
      await page.keyboard.up('w')
      await page.keyboard.press('j')
      await page.waitForTimeout(90)
      await page.keyboard.down('d')
      await capture('flip-spin', 320)
      await page.keyboard.up('d')
      await capture('landing', 880)
      await page.keyboard.press('r')
      await page.keyboard.down('k')
      await capture('grab', 900)
      await page.keyboard.up('k')
      await page.keyboard.down('i')
      await page.keyboard.down('d')
      await capture('manual-fall', 1000)
      await page.keyboard.up('d')
      await page.keyboard.up('i')
      await capture('recovery', 1400)
      for (const [spot, name] of [[9, 'table'], [7, 'loop']]) {
        course = name
        await page.keyboard.press('m')
        await page.click('.mapSpot[data-idx="' + spot + '"]')
        await page.click('[data-action=travel]')
        if (name === 'table') await page.keyboard.down('l')
        await page.waitForTimeout(name === 'table' ? 550 : 2000)
        await capture(name, name === 'table' ? 2400 : 2600)
        if (name === 'table') await page.keyboard.up('l')
      }
      console.log('Peer motion samples:', [...modes])
      for (const name of ['push', 'Kickflip', 'spin', 'Indy', 'bail', 'loop', 'grind']) assert.ok(modes.has(name), name)
    }
    await page.close()
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  server.close()
}
