import { chromium } from 'playwright'
import { checkTouch } from './touch.mjs'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
const base = process.env.BASE_URL || new URL('../Hard-Flip.html', import.meta.url).href
async function run(mobile) {
  const page = await browser.newPage({
    offline: base.startsWith('file:'),
    viewport: mobile ? { width: 393, height: 852 } : { width: 1152, height: 720 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  if (base.startsWith('file:')) {
    page.on('websocket', (ws) => errors.push('Unexpected WebSocket ' + ws.url()))
    page.on('request', (r) => {
      if (/^https?:/.test(r.url())) errors.push('Unexpected request ' + r.url())
    })
  }
  page.setDefaultTimeout(30000)
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (/Shader Error|VALIDATE_STATUS|Could not load skater mesh|GL_INVALID_OPERATION/.test(msg.text()))
      errors.push(msg.text().slice(0, 650))
  })
  const click = (selector) => (mobile ? page.tap(selector) : page.click(selector))
  const action = (name) => click('[data-action="' + name + '"]:visible')
  const snap = async (name) => {
    if (process.env.SNAP)
      await page.screenshot({ path: '/tmp/' + (mobile ? 'm' : 'd') + name + '.jpg', quality: 87 })
  }
  const score = () => page.locator('#score').textContent()
  await page.goto(base)
  await action('guide')
  await click('[data-action="tab"][data-idx="1"]')
  await snap('guide')
  await action('close')
  await action('sound')
  await action('music')
  await action('sfx')
  await action('close')
  for (const index of mobile ? [2] : [0, 1, 2]) {
    for (const i of [0, 1, 2]) {
      await click('.pick[data-idx="' + i + '"]')
      const selected = i === 2 ? 1 : index
      await page.waitForTimeout(220)
      if (index === 1) await snap('cards' + i)
      await click('[data-action="set"][data-value="' + selected + '"]')
    }
    await action('start')
    await page.waitForSelector('#world:visible')
    // Keep the rider at spot 13 while checking the tip and taking screenshots.
    // On slow renderers several frames can elapse during a single touch action.
    await page.keyboard.down('s')
    await page.waitForTimeout(600)
    await snap('park' + index)
    assert.equal(await page.locator('#clock').textContent(), 'Free skate')
    if (mobile || index === 0) {
      await page.waitForSelector('#coach:visible')
      if (mobile) await action('dismiss')
      else await page.keyboard.press('h')
      assert.equal(await page.locator('#coach').isVisible(), false)
    }
    if (!mobile) await page.mouse.move(1, 1)
    if (mobile) await action('map')
    else await page.keyboard.press('m')
    await page.waitForSelector('#parkMap')
    await page.keyboard.up('s')
    assert.equal(await page.locator('.mapSpot').count(), 25)
    const labels = await page.locator('.mapSpot span').allTextContents()
    assert.equal(new Set(labels).size, 20)
    assert.ok(labels.includes('Halfpipe') && labels.includes('360° loop'))
    await page.waitForTimeout(220)
    const visibleLabels = page.locator('.mapSpot span:visible')
    assert.equal(await visibleLabels.count(), 0)
    await snap('map' + index)
    // The same spot type can occur more than once, even within one park.
    // Check the actual photo cell, layer switching and selected destination.
    await page.locator('#mapPreview').evaluate((img) => img.decode())
    const checkPreview = async (i) => {
      const result = await page.locator('#mapPreview').evaluate((img) => {
        const frame = img.parentElement.getBoundingClientRect()
        const sheet = img.getBoundingClientRect()
        return [
          Math.round((frame.x - sheet.x) / frame.width),
          Math.round((frame.y - sheet.y) / frame.height),
          img.naturalWidth, img.naturalHeight,
        ]
      })
      assert.deepEqual(result, [i % 5, Math.floor(i / 5), 2800, 1400])
      assert.equal(await page.locator('#mapTerrain').textContent(), labels[i])
      assert.equal(await page.locator('[data-action=travel]').getAttribute('data-idx'), String(i))
    }
    await checkPreview(12)
    for (const [i, name] of [[1, 'Stars'], [2, 'Aerial'], [0, 'Spots']]) {
      if (mobile) await click('.mapLayers button[data-idx="' + i + '"]')
      else await page.keyboard.press('e')
      assert.equal(await page.locator('.mapGrid').getAttribute('data-layer'), name)
      assert.equal(await visibleLabels.count(), 0)
      assert.equal(await page.locator('.mapLayers [aria-pressed=true]').textContent(), name)
      assert.equal(await page.locator('.mapSpot:focus').getAttribute('data-idx'), '12')
      await snap(name + index)
      if (!mobile) {
        for (const spot of [23, 8]) {
          await page.locator('.mapSpot').nth(spot).hover()
          assert.deepEqual(await visibleLabels.allTextContents(), i === 0 ? [labels[spot]] : [])
        }
        await checkPreview(12)
        await page.mouse.move(1, 1)
        assert.equal(await visibleLabels.count(), 0)
      }
    }
    if (mobile) await click('.mapSpot[data-idx="0"]')
    else {
      await page.keyboard.press('ArrowUp')
      await page.keyboard.press('ArrowRight')
      assert.equal(await page.locator('.mapSpot.selected').getAttribute('data-idx'), '8')
    }
    assert.equal(await visibleLabels.count(), 0)
    await checkPreview(mobile ? 0 : 8)
    const target = await page.locator('#mapName').textContent()
    if (mobile) await action('travel')
    else await page.keyboard.press('Enter')
    await page.waitForSelector('dialog:not([open])', { state: 'attached' })
    assert.equal(await page.locator('#miniMap span').textContent(), target)
    await snap('travel' + index)
    await action('pause')
    await action('reset')
    if (mobile) await click('[data-code="KeyJ"]')
    else await page.keyboard.press('j')
    await page.waitForSelector('#combo:not([hidden])')
    await page.waitForTimeout(180)
    await snap('trick' + index)
    await page.waitForFunction(() => document.getElementById('score').textContent !== '0')
    console.log({ index, mobile, score: await score() })
    if (index === 0) {
      // Success must be remembered even after dismissing the tip with H.
      await page.keyboard.press('r')
      await page.keyboard.press('j')
      await page.keyboard.down('i')
      await page.waitForSelector('#meter:visible')
      await page.keyboard.press('k')
      await page.keyboard.up('i')
      await page.waitForSelector('#miniMap small.cleared')
      assert.equal(await page.evaluate(() => localStorage.getItem('hf:comboLearned')), 'true')
    }
    // Central reset doesn't erase the last map destination or banked points.
    // Simulate a controller for Skyline to exercise both the advertised
    // L3 shortcut in Pause and the keyboard/touch alternatives elsewhere.
    const pressPad = (button) => page.evaluate(async (button) => {
      const buttons = Array.from({ length: 16 }, () => ({ pressed: false }))
      Object.defineProperty(navigator, 'getGamepads', {
        configurable: true,
        value: () => [{ axes: [0, 0], buttons }],
      })
      buttons[button].pressed = true
      await new Promise(requestAnimationFrame)
      buttons[button].pressed = false
      await new Promise(requestAnimationFrame)
      // Leave the idle controller connected. Unplugging it now pauses the run.
    }, button)
    if (index === 1) await pressPad(9)
    else await action('pause')
    const savedScore = await score()
    if (mobile) await action('retry')
    else if (index === 1) {
      assert.equal(await page.locator('[data-action=retry] small').textContent(), 'L3')
      await pressPad(10)
    } else await page.keyboard.press('t')
    assert.equal(await page.locator('dialog[open]').count(), 0)
    assert.equal(await page.locator('#miniMap span').textContent(), target)
    assert.equal(await score(), savedScore)
    assert.equal(await page.locator('#combo').isVisible(), false)
    // The opening halfpipe is clear for carving. Test grinding at the picnic plaza.
    await action('map')
    await click('.mapSpot[data-idx="' + labels.indexOf('Picnic tables') + '"]')
    await action('travel')
    await page.keyboard.down('l')
    await page.waitForFunction(() => document.getElementById('combo').innerText.includes('50-50'))
    const rect = await page.locator('#combo').boundingBox()
    assert.ok(mobile ? rect.y + rect.height < 852 * 0.45 : rect.x > 1152 * 0.58, 'Keep the deck clear')
    await snap('grind' + index)
    await page.keyboard.up('l')
    await page.keyboard.press('Escape')
    await page.waitForSelector('dialog[open]')
    await action('start')
    await page.waitForSelector('dialog:not([open])', { state: 'attached' })
    assert.equal(await score(), '0')
    if (mobile) await checkTouch(page, snap)
    else assert.equal(await page.locator('#touch').isVisible(), false)
    await action('pauseGuide')
    await action('close')
    assert.equal(await page.locator('[data-action="retry"]').count(), 0)
    await action('end')
    await action('home')
  }
  await action('records')
  await snap('records')
  await page.close()
}
try {
  await run(false)
  await run(true)
  assert.deepEqual(errors, [])
} finally {
  console.log(errors)
  await browser.close()
}
