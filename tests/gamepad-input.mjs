import assert from 'node:assert/strict'
import { createGamepadReader } from '../src/gamepad.js'

const poll = createGamepadReader()
const pad = { mapping: 'standard', id: 'Xbox', connected: true, axes: [0, 0], buttons: [] }
const browser = { getGamepads: () => [null, pad] }
const read = (playing = true, focused = true) => poll(browser, playing, focused)
assert.equal(read().status, 'Xbox connected')
for (const [i, code] of [
  'Space', 'KeyK', 'KeyJ', 'KeyL', 'KeyI', 'KeyU', 'KeyH', 'KeyQ',
  'KeyR', 'Escape', 'KeyT', 'KeyM', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
].entries()) {
  pad.buttons[i] = { pressed: true }
  assert.deepEqual(read().pressed, code ? [code] : [])
  const next = read()
  assert.deepEqual(next.pressed, [])
  assert.deepEqual([...next.held], code ? [code] : [])
  pad.buttons[i].pressed = false
  assert.equal(read().held.size, 0)
}
pad.axes = [0.2, -0.12]
assert.equal(read().held.size, 0)
pad.axes = [-0.8, -0.6]
assert.deepEqual(read().held, new Set(['ArrowLeft', 'ArrowUp']))
pad.axes = [-0.4, -0.35]
assert.equal(read().held.size, 2)
pad.axes = [0, 0]
pad.buttons[0].pressed = true
assert.equal(read(false).pressed[0], 'Space')
assert.equal(read().held.size, 0)
pad.buttons[1].pressed = true
assert.equal(read(true, false).pressed.length, 0)
assert.equal(read().held.size, 0)
pad.buttons[3].pressed = true
assert.equal(read().held.has('KeyL'), true)
const denied = poll({ getGamepads() { throw new Error('blocked') } }, true, true)
assert.equal(denied.lost, true)
assert.equal(denied.lostInput, true)
assert.equal(denied.held.size, 0)
assert.equal(read().connected, true)
pad.buttons = []
read()
pad.connected = false
assert.equal(read().lostInput, false)
pad.connected = true
pad.mapping = ''
assert.equal(read().connected, false)
assert.equal(poll({}, true, true).held.size, 0)
console.log('Xbox layout, stick thresholds, transition guards and API recovery passed')
