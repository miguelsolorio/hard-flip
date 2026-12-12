import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { stat } from 'node:fs/promises'

const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 620 } })
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  await page.goto(process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href)
  await page.click('.play')
  await page.waitForSelector('#game:visible')
  await page.keyboard.press('c')
  await page.waitForSelector('#photo')
  const clock = await page.locator('#clock').textContent()
  await page.mouse.move(490, 321)
  await page.mouse.down()
  await page.mouse.move(399, 302)
  await page.mouse.up()
  await page.mouse.wheel(0, -200)
  const portrait = page.getByRole('button', { name: 'Portrait' })
  const zoom = page.locator('#photo input').first()
  const prior = await zoom.inputValue()
  await portrait.click()
  assert.equal(await portrait.getAttribute('aria-pressed'), 'true')
  assert.equal(await zoom.inputValue(), '76')
  if (process.env.SNAP) await page.screenshot({ path: '/tmp/hard-flip-portrait.jpg', quality: 94 })
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.click('#photo button:first-child'),
  ])
  assert.ok(download.suggestedFilename().endsWith('.png'))
  assert.ok((await stat(await download.path())).size > 100000)
  await portrait.click()
  assert.equal(await zoom.inputValue(), prior)
  assert.equal(await page.locator('#clock').textContent(), clock)
  await page.keyboard.press('Escape')
  await page.waitForSelector('#hud:visible')
  await page.click('[data-action=pause]')
  await page.click('[data-action=photo]')
  await page.click('#photo button:last-child')
  await page.keyboard.press('j')
  await page.waitForFunction(() => document.getElementById('score').textContent !== '0')
  assert.deepEqual(errors, [])
  console.log('Photo mode, PNG download, pause, resume and scoring passed')
} finally {
  await browser.close()
}
