import { chromium } from 'playwright'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage({ viewport: { width: 780, height: 480 } })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  await page.goto(process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href)
  await page.waitForSelector('.pick')
  await page.keyboard.press('Enter')
  await page.waitForSelector('#game:visible')
  for (let i = 0; i < 35; i++) {
    await page.keyboard.press(i % 2 ? 'j' : 'k')
    await page.waitForTimeout(500)
    if (i % 4 === 0) await page.keyboard.press('k')
    if (i % 3 === 0) await page.keyboard.down('a')
    if (i % 3 === 1) await page.keyboard.down('d')
    if (i % 5 === 0) await page.keyboard.down('l')
    await page.waitForTimeout(390)
    await page.keyboard.up('a')
    await page.keyboard.up('d')
    await page.keyboard.up('l')
    await page.waitForTimeout(1550)
    if (i % 6 === 0) {
      console.log(await page.locator('#clock').textContent(), await page.locator('#score').textContent(), errors)
      await page.keyboard.press('u')
    }
  }
  await page.waitForSelector('[data-action="home"]', { timeout: 55000 })
  console.log(await page.locator('dialog').innerText())
  const score = await page.locator('#score').textContent()
  assert.notEqual(score, '0')
  await page.click('[data-action="home"]')
  await page.reload()
  await page.waitForSelector('.pick')
  assert.equal(await page.locator('#recordScore').textContent(), score)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
