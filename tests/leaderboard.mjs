import { chromium } from 'playwright'
import { once } from 'node:events'
import { readFile } from 'node:fs/promises'
import assert from 'node:assert/strict'
import { serve, prefix } from '../scripts/serve.mjs'

// Exercise the production origin guard without connecting to any live service.
const host = 'https://hardflip.miguelsolorio.com'
const scores = 'https://api.miguelsolorio.com/hardflip/scores'
// Optional real integration. Accept a loopback port only for a disposable, empty test database.
const port = process.env.SIGNAL_DISPOSABLE_API_PORT
if (port) assert.match(port, /^\d{4,5}$/)
const api = port ? 'http://127.0.0.1:' + port + '/hardflip/scores' : null
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const server = serve(0)
try {
  await once(server, 'listening')
  const local = 'http://127.0.0.1:' + server.address().port + prefix
  const page = await browser.newPage({ viewport: { width: 800, height: 500 }, serviceWorkers: 'block' })
  const calls = [], errors = []
  let response = { scores: [] }
  if (api) {
    // Playwright routing can synthesize a browser preflight. Exercise the real preflight as well.
    const preflight = await page.request.fetch(api, {
      method: 'OPTIONS', maxRedirects: 0, headers: {
        Origin: host, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'Content-Type',
      },
    })
    assert.equal(preflight.status(), 204)
    assert.equal(preflight.headers()['access-control-allow-origin'], host)
    assert.match(preflight.headers()['access-control-allow-methods'], /POST/)
    assert.match(preflight.headers()['access-control-allow-headers'], /Content-Type/i)
    console.log('Local Signal preflight passed (204) with Origin', host)
  }
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(() => {
    localStorage.setItem('hf:online', 'off')
    localStorage.setItem('hf:music', 'false')
    localStorage.setItem('hf:sound', 'false')
    const frame = window.requestAnimationFrame
    window.offset = 0
    window.requestAnimationFrame = fn => frame(t => fn(t + window.offset))
  })
  await page.route('**/*', async route => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin === host || url.origin === 'https://preview.example') {
      const asset = await route.fetch({ url: local + url.pathname.slice(1) })
      return route.fulfill({ response: asset })
    }
    if (req.url() === scores) {
      if (req.method() !== 'OPTIONS') {
        calls.push({ method: req.method(), body: req.postDataJSON(), headers: await req.allHeaders() })
      }
      if (api && response?.ok) {
        const live = await route.fetch({ url: api, maxRedirects: 0 })
        assert.equal(live.headers()['access-control-allow-origin'], host)
        assert.equal(live.status(), { POST: 201, GET: 200, OPTIONS: 204 }[req.method()])
        console.log('Local Signal', req.method(), live.status(), 'with Origin', req.headers().origin)
        return route.fulfill({ response: live })
      }
      return route.fulfill({
        headers: { 'Access-Control-Allow-Origin': host, 'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' },
        status: response ? (req.method() === 'POST' ? 201 : 200) : 503,
        json: response ?? { error: 'Unavailable' },
      })
    }
    return route.abort()
  })
  const action = name => page.locator('dialog[open] [data-action="' + name + '"]')
  const highScores = () => page.locator('#home [data-action=records]').click()
  const note = text => page.locator('dialog .scoreNote').filter({ hasText: text }).waitFor()
  const key = name => page.keyboard.press(name)
  assert.equal((await readFile('Hard-Flip.html', 'utf8')).includes('api.miguelsolorio.com'), false)
  await page.goto('https://preview.example')
  await highScores()
  assert.equal(await action('global').count(), 0)
  await page.goto(host)
  await highScores()
  assert.equal(await page.locator('.leaderboard .stat').count(), 14)
  assert.deepEqual(calls, [])
  await key('ArrowRight')
  await key('Enter')
  await note('No scores yet')
  response = { scores: [{ player: '<img src=x>', score: 123 }] }
  await action('global').click()
  await note('unavailable')
  assert.equal(await page.locator('dialog img').count(), 0)
  response = null
  await action('global').click()
  await note('unavailable')
  await action('records').click()
  assert.equal(await page.locator('.leaderboard .stat').count(), 14)
  response = { scores: Array.from({ length: 25 }, (_, i) => ({ player: 'RapidFox' + i, score: 50000 - i })) }
  await action('global').click()
  await note('Top 25')
  assert.equal(await page.locator('.globalScores li').count(), 25)
  assert.equal(await page.locator('.globalScores b').first().textContent(), '50,000')
  await key('ArrowDown')
  assert.ok(await page.locator('dialog .panel').evaluate(panel => panel.scrollTop > 0))
  await key('Escape')
  assert.deepEqual(calls.map(c => c.method), ['GET', 'GET', 'GET', 'GET'])

  // As in overtime.mjs, advance the clock after starting one real combo.
  const completeRun = async () => {
    await page.locator('[data-action=start]:visible').click()
    await page.waitForSelector('#game:visible', { timeout: 60000 })
    await page.waitForFunction(() => document.querySelector('#clock').textContent.includes('1:5'))
    await key('j')
    await page.waitForSelector('#combo:visible')
    await page.evaluate(() => { window.offset += 120000 })
    await action('shareScore').waitFor()
  }
  await completeRun()
  await page.setViewportSize({ width: 375, height: 667 })
  await action('shareScore').click()
  await note('365 days')
  assert.equal(await page.locator('dialog :focus').textContent(), 'Keep local')
  await key('Enter')
  await action('shareScore').click()
  await key('Escape')
  await action('shareScore').click()
  const alias = action('shuffleAlias').locator('span')
  const first = await alias.textContent()
  await action('shuffleAlias').click()
  const player = await alias.textContent()
  assert.notEqual(first, player)
  assert.match(player, /^[a-zA-Z]+[0-9]{2}$/)
  assert.equal(calls.length, 4, 'Review and cancellation must send nothing')
  response = { ok: true }
  await action('publishScore').click()
  await note('Published as ' + player)
  assert.equal(await action('publishScore').count(), 0)
  assert.equal(await action('shareScore').count(), 0)
  assert.equal(calls[4].method, 'POST')
  assert.deepEqual(calls[4].body, { player, score: 220, combo: 220, landed: 1 })

  if (api) {
    await action('home').click()
    await highScores()
    await action('global').click()
    await note('self-reported')
    const entry = page.locator('.globalScores li').filter({ hasText: player }).first()
    assert.equal(await entry.locator('b').textContent(), '220')
    console.log('Matched submitted alias and score on global board')
    await key('Escape')
  }

  // No retry or lockout on server failure. Local play and records still work.
  await page.setViewportSize({ width: 800, height: 500 })
  await completeRun()
  await action('shareScore').click()
  response = null
  await action('publishScore').click()
  await note('local records are safe')
  await action('home').click()
  assert.equal(await page.locator('#recordScore').textContent(), '220')
  // A free skate can earn points but must not be offered for publication.
  await page.locator('[data-idx="2"][data-step="1"]').click()
  await page.locator('[data-action=start]:visible').click()
  await page.waitForSelector('#game:visible', { timeout: 60000 })
  await page.waitForFunction(() => document.querySelector('#clock').textContent === 'Free skate')
  await key('j')
  await page.waitForFunction(() => document.querySelector('#score').textContent !== '0')
  await key('Escape')
  await action('end').click()
  await action('home').waitFor()
  assert.equal(await action('shareScore').count(), 0)
  assert.equal(calls.length, api ? 7 : 6)
  for (const { headers } of calls) {
    assert.equal(headers.origin, host)
    assert.equal(headers.cookie, undefined)
    assert.equal(headers.referer, undefined)
  }
  assert.deepEqual(errors, [])
  console.log('Leaderboard consent, local records, API failures, privacy and offline packaging passed')
} finally {
  await browser.close()
  server.close()
}
