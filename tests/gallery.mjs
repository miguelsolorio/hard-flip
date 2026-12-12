import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const base = process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href
try {
  const page = await browser.newPage({ viewport: { width: 1366, height: 900 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(base + '#features')
  await page.waitForSelector('.featureGrid')
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('.featureCard img')).every((img) => img.naturalWidth > 0),
  )
  assert.equal(await page.locator('.featureCard').count(), 29)
  assert.equal(new Set(await page.locator('.featureCard strong').allTextContents()).size, 29)
  assert.deepEqual(await page.locator('.featureCrop').count(), 9)
  assert.deepEqual(await page.locator('.featureCard:has(.featureCrop) strong').allTextContents(),
    ['Bleachers','Conveyor','Subway','Hurdles','I-beams','Curbs','Ball court','Pallets','Roadworks'])
  for (const [width, height] of [
    [1366, 900],
    [390, 844],
    [844, 390],
    [720, 880],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(230)
    assert.equal(await page.locator('.panel').evaluate((el) => el.scrollWidth <= el.clientWidth), true)
    if (process.env.SNAP) await page.screenshot({ path: '/tmp/feat-gallery-' + width + '.jpg', quality: 91 })
  }
  await page.keyboard.press('Escape')
  await page.click('[data-action=features]')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#game:visible')
  assert.equal(await page.locator('#miniMap b').textContent(), '360° loop')
  assert.equal(await page.locator('#clock').textContent(), 'Free skate')
  await page.keyboard.press('m')
  assert.equal(await page.locator('#mapName').textContent(), 'Voltage')
  await page.keyboard.press('Escape')
  await page.click('[data-action=pause]')
  await page.click('[data-action=end]')
  await page.click('[data-action=home]')
  assert.match(await page.locator('.pick[data-idx="1"]').innerText(), /Pacific Park/i)
  assert.deepEqual(errors, [])
  console.log('Feature picker, map, deep link and setup restoration passed')
} finally {
  await browser.close()
}
