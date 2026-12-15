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
  assert.equal(await page.locator('.featureCard').count(), 54)
  assert.equal(await page.locator('.featureCard img').count(), 54)
  assert.equal(new Set(await page.locator('.featureCard strong').allTextContents()).size, 54)
  assert.equal(await page.locator('.featureCrop').count(), 34)
  const crops = await page.locator('.featureCard:has(.featureCrop)').evaluateAll(cards =>
    cards.map(card => [Number(card.querySelector('img').dataset.sheet), card.querySelector('strong').textContent]))
  assert.deepEqual(crops.filter(([park]) => park < 6).map(([, name]) => name),
    ['Bleachers','Conveyor','Subway','Hurdles','I-beams','Curbs','Ball court','Pallets','Roadworks'])
  assert.deepEqual(crops.filter(([park]) => park >= 6), [
    [11,'Ray rail'], [12,'Sun ring'], [13,'Rollover'],
    [6,'Ferris wheel'], [7,'Train transfer'], [8,'Turntable'], [9,'Cover jump'],
    [10,'Pulse pad'], [10,'Sky lift'], [10,'Mag rail'], [10,'Roof boost'],
    [11,'Blowhole'], [12,'Mooring line'], [11,'Sub deck'], [12,'Silk waves'],
    [13,'Wireform'], [13,'Flippers'],
    [6,'Surf gap'], [7,'Boxcar'], [8,'Speaker'], [9,'Paper folds'],
    [6,'Arcade'], [8,'Crossfader'], [9,'Staples'], [8,'Patch cable'],
  ])
  assert.equal(await page.locator('.featureCard:has-text("Turntable") img').evaluate(img => img.style.translate),
    '-40% -40%', 'Turntable should show Side A')
  assert.deepEqual(await page.locator('.featureCard.gated strong').allTextContents(),
    ['Cover jump','Paper folds','Staples'])
  assert.deepEqual(await page.locator('.featureLock').allTextContents(), Array(3).fill('Print issues 01–06'))
  assert.deepEqual(await page.locator('.featureCard:has(small b) strong').allTextContents(),
    ['Ray rail','Sun ring','Rollover'])
  // Column five ends one row early in the desktop gallery.
  await page.locator('.featureCard').nth(4).focus()
  await page.keyboard.press('ArrowUp')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.idx), '49')
  await page.keyboard.press('ArrowDown')
  assert.equal(await page.evaluate(() => document.activeElement.dataset.idx), '4')
  for (const [width, height] of [
    [1366, 900],
    [390, 844],
    [320, 568],
    [844, 390],
    [720, 880],
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForTimeout(230)
    assert.equal(await page.locator('.panel').evaluate((el) => el.scrollWidth <= el.clientWidth), true)
    if (process.env.SNAP) await page.screenshot({ path: '/tmp/feat-gallery-' + width + '.jpg', quality: 91 })
  }
  await page.locator('.featureCard.gated').first().click()
  assert.equal(await page.locator('dialog h2').textContent(), 'Final cut')
  assert.equal(await page.locator('[data-action=assignment]').count(), 0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.featureGrid')
  await page.keyboard.press('Escape')
  await page.click('[data-action=features]')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.idx),'0')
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
