import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import tracks from '../src/radio/tracks.json' with { type: 'json' }
import cues from '../src/radio/cues.json' with { type: 'json' }

const base = process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 1152, height: 720 }, offline: base.startsWith('file:') })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' || /CORS|MediaElementAudioSource|Could not load skater mesh|Could not decode skate sounds/i.test(msg.text()))
      errors.push(msg.text().slice(0, 300))
  })
  // Listen to the real output. A media element can advance silently if decoding
  // or the Web Audio connection fails, especially on a standalone file URL.
  await page.addInitScript(() => {
    const players = []
    const sources = new Set()
    const samplesPlayed = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer?.numberOfChannels === 2) {
        const [, offset, duration] = args
        const rate = this.buffer.sampleRate
        const data = this.buffer.getChannelData(0).subarray(offset * rate, (offset + duration) * rate)
        if (data.some((v) => Math.abs(v) > .05)) samplesPlayed.push(offset)
      }
      return start.apply(this, args)
    }
    const createSource = AudioContext.prototype.createMediaElementSource
    AudioContext.prototype.createMediaElementSource = function (player) {
      players.push(player)
      player.addEventListener('playing', () => sources.add(player.currentSrc))
      player.addEventListener('error', () => console.error(player.error.message))
      return createSource.call(this, player)
    }
    const connect = AudioNode.prototype.connect
    const meters = []
    AudioNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser()
        meters.push(meter)
        connect.call(this, meter)
      }
      return connect.call(this, target, ...args)
    }
    const samples = new Float32Array(2048)
    window.radio = {
      players, sources, samplesPlayed,
      audible() {
        return meters.some((meter) => {
          meter.getFloatTimeDomainData(samples)
          return samples.some((s) => Math.abs(s) > 0.001)
        })
      },
    }
  })
  const action = (name) => page.click(`[data-action="${name}"]:visible`)
  const station = (i) => page.locator(`dialog [data-action="station"][data-idx="${i}"]`)
  const playing = (expected = 1) =>
    page.waitForFunction((count) => {
      const active = window.radio.players.filter((p) => !p.paused)
      return window.radio.sources.size >= count && active.length === 1 &&
        active[0].currentTime > 0.25 && window.radio.audible()
    }, expected)
  const quiet = () =>
    page.waitForFunction(() => window.radio.players.every((p) => p.paused) && !window.radio.audible())
  await page.goto(base)
  await action('sound')
  const titles = new Set()
  for (const i of [0, 1]) {
    if (i) await station(i).click()
    assert.equal(await station(i).getAttribute('aria-pressed'), 'true')
    const playlist = Object.keys(tracks).filter((id) => id.startsWith(i ? 'hip' : 'punk'))
    assert.ok(playlist.length >= (i ? 10 : 3), 'station lost tracks')
    for (const [index, id] of playlist.entries()) {
      await playing(titles.size + 1)
      const title = await page.locator('#trackTitle').textContent()
      const info = tracks[id]
      assert.equal(title, info.title)
      const duration = await page.evaluate(() => window.radio.players.find((p) => !p.paused).duration)
      assert.ok(Math.abs(duration - (info.end - info.start) / info.speed) < 0.15, `${title} duration: ${duration}`)
      assert.equal(await page.locator('#trackArtist').textContent(), info.artist)
      assert.equal(await page.locator('#trackSource').getAttribute('href'), info.source)
      assert.ok(title.trim() && !titles.has(title), title)
      titles.add(title)
      if (index === 0) await action('skip')
      else {
        // Let the browser fire a genuine ended event, including at wraparound.
        await page.evaluate(() => {
          const player = window.radio.players.find((p) => !p.paused)
          player.currentTime = player.duration - 0.35
        })
        await page.waitForFunction((old) => document.querySelector('#trackTitle').textContent !== old, title)
      }
    }
    await playing(titles.size)
    assert.equal(await page.locator('#trackTitle').textContent(), tracks[playlist[0]].title)
  }
  assert.equal(await page.evaluate(() => window.radio.sources.size), Object.keys(tracks).length)
  await action('sfx')
  await playing()
  await action('music')
  await quiet()
  await page.reload()
  await action('sound')
  assert.equal(await station(1).getAttribute('aria-pressed'), 'true')
  for (const key of ['sfx', 'music'])
    assert.equal(await page.locator(`dialog [data-action="${key}"] small`).textContent(), 'Off')
  await quiet()
  await action('music')
  await playing()
  await page.evaluate(() => { location.hash = 'features' })
  await page.waitForSelector('.featureGrid')
  await quiet()
  await action('close')
  await quiet()
  await action('sound')
  await playing()
  await action('close')
  await quiet()
  await action('start')
  await page.waitForSelector('#world:visible')
  await playing()
  await action('pause')
  await quiet()
  await action('sound')
  await playing()
  await station(0).click()
  await playing()
  assert.equal(await page.evaluate(() => localStorage.getItem('hf:station')), '0')
  await page.keyboard.press('Escape')
  await quiet()
  await action('resume')
  await playing()
  await action('pause')
  await quiet()
  assert.deepEqual(await page.evaluate(() => window.radio.samplesPlayed), [])
  await action('sound')
  await action('music')
  await action('sfx')
  await action('close')
  await action('reset')
  await page.keyboard.press('j')
  await page.waitForFunction((offset) => window.radio.samplesPlayed.includes(offset), cues.snap[0])
  const hits = await page.evaluate(() => window.radio.samplesPlayed)
  for (const name of ['pop', 'link', 'land', 'snap']) assert.ok(hits.includes(cues[name][0]), name)
  await page.keyboard.press('r')
  await page.keyboard.press('j')
  await page.keyboard.down('i')
  await page.waitForSelector('#meter:visible')
  await page.keyboard.press('k')
  await page.keyboard.up('i')
  await page.waitForSelector('#miniMap small.cleared')
  const goal = await page.evaluate(() => window.radio.samplesPlayed)
  for (const name of ['flash', 'crew']) assert.ok(goal.includes(cues[name][0]), name)
  assert.equal(goal.filter((x) => x === cues.snap[0]).length, 2, 'one accent per bank')
  assert.deepEqual(errors, [])
  console.log('Radio preview, rotation, persistence and gameplay playback passed', [...titles])
} finally {
  await browser.close()
}
