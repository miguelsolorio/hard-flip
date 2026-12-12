import assert from 'node:assert/strict'

// Use native touch contacts so capture, multi-touch and cancellation run in Chromium.
export async function checkTouch(page, snap = async () => {}) {
  const client = await page.context().newCDPSession(page)
  const send = (type, ...touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
  const stick = page.locator('#joystick')
  const thumb = page.locator('.thumbstick')
  const [base, neutral, ...actions] = await page.locator('#joystick, .thumbstick, #touch button').evaluateAll(
    (els) => els.map((el) => el.getBoundingClientRect().toJSON()),
  )
  const center = (box, id) => ({ id, x: box.x + box.width / 2, y: box.y + box.height / 2 })
  const start = center(base, 1)
  assert.ok(start.x < page.viewportSize().width / 3 && start.y > page.viewportSize().height * 0.65)
  assert.equal(actions.length, 6)
  for (const box of actions) {
    assert.ok(box.x > page.viewportSize().width / 2 && box.width >= 44 && box.height >= 44)
  }

  // Start inside, steer beyond the rim, then switch direction without lifting.
  const flip = center(await page.locator('[data-code="KeyJ"]').boundingBox(), 2)
  await page.keyboard.press('r')
  await send('touchStart', start)
  const diagonal = { ...start, x: start.x + base.width, y: start.y - base.height }
  await send('touchMove', diagonal)
  const moved = await thumb.boundingBox()
  assert.ok(moved.x > neutral.x && moved.y < neutral.y)
  assert.ok(Math.hypot(moved.x - neutral.x, moved.y - neutral.y) < base.width / 2)
  assert.deepEqual(await stick.evaluate(el => el.getBoundingClientRect().toJSON()), base)
  await snap('steer')
  const up = { ...start, y: start.y - base.height * 0.36 }
  await send('touchMove', up)
  // A slow renderer can take the rider all the way to a ramp during layout checks.
  await page.keyboard.press('r')
  await send('touchStart', up, flip)
  await page.waitForFunction(() => document.querySelector('#combo').textContent.includes('Heelflip'))
  assert.equal(await page.locator('#touch .held').count(), 2)
  await snap('heelflip')
  await send('touchEnd', flip)
  assert.equal(await page.locator('#joystick.held').count(), 1)
  assert.equal(await page.locator('#touch button.held').count(), 0)
  await send('touchEnd')
  assert.deepEqual(await thumb.evaluate(el => el.getBoundingClientRect().toJSON()), neutral)
  await snap('release')

  const down = { ...start, y: start.y + base.height * 0.34 }
  await send('touchStart', down)
  assert.ok((await thumb.boundingBox()).y > neutral.y)
  await send('touchCancel')
  assert.deepEqual(await thumb.evaluate(el => el.getBoundingClientRect().toJSON()), neutral)
  assert.equal(await page.locator('#touch .held').count(), 0)
  await client.detach()
}
