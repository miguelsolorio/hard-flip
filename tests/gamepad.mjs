import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const base = process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href
  const page = await browser.newPage({ viewport: { width: 960, height: 620 }, offline: base.startsWith('file:') })
  page.setDefaultTimeout(30000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (msg) => {
    if (/Shader Error|VALIDATE_STATUS|Could not load skater mesh|GL_INVALID_OPERATION/.test(msg.text()))
      errors.push(msg.text().slice(0, 650))
  })
  await page.addInitScript(() => {
    const xbox = (index) => ({
      index, id: 'Xbox Wireless Controller', mapping: 'standard', connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
    })
    // An idle first pad must not prevent using a second one, even after reconnecting.
    const pads = [xbox(0), null, null, null]
    Object.defineProperty(navigator, 'getGamepads', { value: () => pads.slice() })
    window.connectPad = async (connected) => {
      const gamepad = connected ? xbox(1) : pads[1]
      gamepad.connected = connected
      pads[1] = connected ? gamepad : null
      const type = connected ? 'gamepadconnected' : 'gamepaddisconnected'
      dispatchEvent(Object.assign(new Event(type), { gamepad }))
      await new Promise(requestAnimationFrame)
    }
    window.input = async (buttons, x = 0, y = 0, frames = 1) => {
      const pad = pads[1]
      const down = Array.isArray(buttons) ? buttons : [buttons]
      pad.axes = [x, y, 0, 0]
      pad.buttons.forEach((b, i) => {
        b.pressed = down.includes(i)
        b.value = Number(b.pressed)
      })
      for (let i = 0; i < frames; i++) await new Promise(requestAnimationFrame)
    }
  })
  const A = 0, B = 1, X = 2, LB = 4, RB = 5, view = 8, menu = 9, R3 = 11, right = 15
  const hold = (...args) => page.evaluate((args) => window.input(...args), args)
  const tap = async (...args) => {
    await hold(...args)
    await hold()
  }
  const meter = page.locator('#meter')
  const paused = page.locator('dialog[open] [data-action="resume"]')
  // A hidden charge meter alone cannot distinguish cancellation from an
  // accidental jump. A grounded rider can immediately enter a manual.
  const resumeToManual = async (holdingA) => {
    const result = await page.evaluate(async ({ A, B, LB, holdingA }) => {
      await window.input(holdingA ? [A, B] : B)
      await window.input(LB, 0, 0, 3)
      const meter = document.querySelector('#meter')
      return [document.querySelector('dialog').open, meter.hidden, meter.querySelector('span').textContent]
    }, { A, B, LB, holdingA })
    assert.deepEqual(result, [false, false, 'Balance'], 'Resume must cancel the charge without jumping')
    await hold()
  }
  await page.goto(base)
  await page.waitForSelector('.pick')
  await page.evaluate(() => window.connectPad(true))
  assert.equal(await page.locator('#controllerStatus').textContent(), 'Xbox connected')
  await tap(X)
  assert.equal(await page.locator('dialog[open] .tabs .active').textContent(), 'Gamepad')
  await tap(B)
  assert.equal(await page.locator('dialog[open]').count(), 0)
  await hold(A)
  await page.waitForSelector('#game:visible')
  await hold(A, 0, 0, 4)
  assert.equal(await meter.isVisible(), false, 'Starting a run must consume A until release')
  await hold()
  await hold(A, 0, 0, 3)
  assert.equal(await meter.isVisible(), true)
  assert.equal(await meter.locator('span').textContent(), 'Ollie')
  await hold()
  assert.equal(await meter.isVisible(), false, 'Release A to pop')
  await tap(X, 0, -1)
  assert.match(await page.locator('#combo').textContent(), /Heelflip/, 'Left stick up + X')

  await tap(view)
  await tap(menu)
  assert.equal(await paused.isVisible(), true)
  await hold(B, 0, 0, 4)
  assert.equal(await paused.isVisible(), false)
  assert.equal(await page.locator('#combo').isVisible(), false, 'Backing out must not trigger a grab')
  await hold()
  await tap(R3)
  await page.waitForSelector('#parkMap')
  await tap(null, 0, -1)
  await tap(right)
  assert.equal(await page.locator('.mapSpot.selected').getAttribute('data-idx'), '8')
  await tap(RB)
  assert.equal(await page.locator('.mapGrid').getAttribute('data-layer'), 'Stars')
  const destination = await page.locator('#mapName').textContent()
  await hold(A, 0, 0, 4)
  assert.equal(await page.locator('#miniMap span').textContent(), destination)
  assert.equal(await meter.isVisible(), false, 'Fast travel must consume A until release')
  await hold()

  await tap(view)
  await hold(LB, 0, 0, 2)
  assert.equal(await meter.isVisible(), true, 'Manual should engage before disconnect')
  await page.evaluate(() => window.connectPad(false))
  assert.equal(await paused.isVisible(), true, 'Losing the active controller should pause the run')
  await page.keyboard.press('Escape')
  await paused.waitFor({ state: 'hidden' })
  await meter.waitFor({ state: 'hidden' })
  await page.evaluate(() => window.connectPad(true))
  await tap(menu)
  assert.equal(await paused.isVisible(), true, 'Reconnected pad should control the run')
  await tap(B)

  await tap(view)
  await hold(A, 0, 0, 2)
  assert.equal(await page.locator('#meter.charging').isVisible(), true)
  await hold([A, menu])
  assert.equal(await paused.isVisible(), true)
  await resumeToManual(true)

  await tap(view)
  await hold(A, 0, 0, 2)
  await page.keyboard.down('w')
  assert.equal(await page.locator('#meter.charging').isVisible(), true)
  await page.evaluate(() => window.connectPad(false))
  await page.keyboard.up('w')
  assert.equal(await paused.isVisible(), true, 'Keyboard input must not mask losing a held controller button')
  await page.evaluate(() => window.connectPad(true))
  await resumeToManual(false)
  assert.deepEqual(errors, [])
  console.log('Xbox hot-plug, held buttons, tricks, map, pause and keyboard fallback passed')
} finally {
  await browser.close()
}
