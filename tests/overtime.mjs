import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 500 } })
  page.setDefaultTimeout(10000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  // Emulate a standard gamepad and advance only the browser's frame timestamp.
  await page.addInitScript(() => {
    window.buttons = Array.from({ length: 16 }, () => ({ pressed: false }))
    Object.defineProperty(navigator, 'getGamepads', { value: () => [{ axes: [0, 0], buttons: window.buttons }] })
    const frame = window.requestAnimationFrame
    window.offset = 0
    window.requestAnimationFrame = (fn) => frame((t) => fn(t + window.offset))
  })
  const press = async (i) =>
    page.evaluate(async (i) => {
      window.buttons[i].pressed = true
      await new Promise(requestAnimationFrame)
      window.buttons[i].pressed = false
      await new Promise(requestAnimationFrame)
    }, i)
  await page.goto(process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href)
  await page.waitForSelector('.pick')
  await press(0)
  // Allow for cold WebGL shader compilation in the software renderer.
  await page.waitForSelector('#game:visible', { timeout: 30000 })
  assert.match(await page.locator('#coach').textContent(), /LB/)
  await press(6)
  assert.equal(await page.locator('#coach').isVisible(), false)
  await press(9)
  await page.waitForSelector('dialog[open]')
  assert.equal(await page.locator('[data-action="retry"]').count(), 0)
  await press(0)
  await page.waitForSelector('dialog:not([open])', { state: 'attached' })
  await press(2)
  await page.waitForSelector('#combo:visible')
  await page.evaluate(() => {
    window.offset = 120000
  })
  await page.waitForFunction(() => document.getElementById('clock').textContent === 'Last combo')
  await page.waitForSelector('[data-action="home"]')
  assert.equal(await page.locator('#score').textContent(), '220')
  assert.deepEqual(errors, [])
  console.log('Gamepad input and final combo passed')
} finally {
  await browser.close()
}
