import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene } from 'three'
import { createGame } from '../src/physics.js'
import { createBonuses } from '../src/bonuses.js'

for (let i = 0; i < 3; i++) {
  const park = {
    scene: new Scene(),
    heightAt: () => 0,
    bounds: { minX: -50, maxX: 50, minZ: -100, maxZ: 100 },
    rails: [],
    spawn: { x: 0, z: 20 },
  }
  const cam = new PerspectiveCamera()
  const rider = { root: new Group(), update() {} }
  const game = createGame(park, rider, cam, i)
  const s = game.state
  const tick = (frames, ...codes) => {
    const held = new Set(codes)
    for (let j = 0; j < frames; j++) game.update(1 / 60, held)
  }
  tick(10, 'Space')
  assert.ok(s.charge > 0)
  game.cancelCharge()
  tick(1)
  assert.equal(s.charge, 0)
  assert.equal(s.mode, 'ride')
  game.resetPosition()
  tick(1, 'KeyJ')
  assert.equal(s.trick, 'Kickflip')
  tick(20)
  tick(1, 'KeyK')
  tick(70)
  assert.equal(s.score, 970)
  assert.equal(s.landed, 2)
  tick(1, 'KeyW', 'KeyI')
  assert.equal(s.trick, 'Nose Manual')
  tick(15, 'KeyI')
  tick(1, 'KeyJ')
  tick(85)
  assert.equal(s.landed, 4)
  const score = s.score
  tick(60, 'KeyI', 'KeyA')
  assert.equal(s.bails, 1)
  tick(90)
  assert.equal(s.score, score)
  assert.equal(s.mode, 'ride')
  game.resetPosition()
  park.rails.push({ x1: 0, z1: 18, y1: 0.75, x2: 0, z2: 4, y2: 0.75 })
  tick(32, 'KeyL')
  assert.equal(s.mode, 'grind')
  tick(1, 'KeyK')
  tick(100)
  assert.ok(s.score > score)
  s.special = 1
  tick(1, 'KeyU')
  assert.equal(s.trick, ['Laser Flip', 'Rocket Air', 'Impossible'][i])
  assert.equal(s.special, 0)
  tick(100)
  assert.ok(s.bestCombo >= 1450)
  game.dispose()

  let picked = 0
  park.spots = Array.from({ length: 25 }, (_, n) => ({ star: [n * 5, 0] }))
  const bonus = createBonuses(park, i, s, (name) => {
    if (name === 'pickup') picked++
  })
  const before = s.score
  const stars = park.scene.children[0].children.filter((obj) => obj.isMesh)
  assert.equal(stars.length, 25)
  for (const star of stars) {
    s.x = star.position.x
    s.z = star.position.z
    bonus.update(1 / 60, cam)
    bonus.update(1 / 60, cam)
  }
  assert.equal(s.score, before + 25000)
  assert.equal(picked, 25)
  bonus.dispose()
  assert.equal(park.scene.children.length, 0)
}
console.log('All skaters, trick chaining, bails, rails, specials and star bonuses passed')

// The bank delay carries the rider across a map seam. Credit the landing only once.
{
  const park = {
    scene: new Scene(),
    heightAt: () => 0,
    rails: [],
    spawn: { x: 0, z: -23 },
    bounds: { minX: -125, maxX: 125, minZ: -152, maxZ: 152 },
    spots: Array.from({ length: 25 }, () => ({ meetsGoal: () => true })),
  }
  const game = createGame(park, { root: new Group(), update() {} }, new PerspectiveCamera())
  for (let run = 0; run < 2; run++) {
    game.resetPosition()
    game.update(1 / 60, new Set(['KeyJ']))
    for (let i = 0; i < 90; i++) game.update(1 / 60, new Set())
    assert.ok(game.state.z < -30)
    assert.deepEqual([...game.state.cleared], [12])
    assert.equal(game.state.score, 1000 + 220 * (run + 1))
  }
  game.dispose()
}

// Reproduce the Boardwalk score exploit and contrast it with linked lines.
function practice(index = 0, hz = 60) {
  const park = {
    scene: new Scene(),
    heightAt: () => 0,
    rails: [],
    spawn: { x: 0, z: 20 },
    bounds: { minX: -125, maxX: 125, minZ: -152, maxZ: 152 },
    spots: Array.from({ length: 25 }, () => ({ meetsGoal: (s) => s.multiplier >= 3 })),
  }
  const banks = [], reasons = []
  const game = createGame(park, { root: new Group(), update() {} }, new PerspectiveCamera(), index, (name, detail) => {
    if (name === 'bank') banks.push(detail)
    if (name === 'bail') reasons.push(detail.reason)
  })
  function tick(frames, ...codes) {
    const held = new Set(codes)
    for (let i = 0; i < frames; i++) game.update(1 / hz, held)
  }
  return { game, park, s: game.state, banks, reasons, tick }
}

for (const index of [0, 1, 2]) {
  for (const hz of [60, 5]) {
    const { game, tick, s, banks } = practice(index, hz)
    tick(hz, 'KeyS')
    const stopped = s.z
    for (let i = 0; i < 10; i++) {
      tick(1, 'KeyS', 'KeyJ')
      tick(hz - 1, 'KeyS')
    }
    tick(hz, 'KeyS')
    assert.equal(s.z, stopped)
    assert.equal(s.score, 2600)
    assert.equal(s.bestCombo, 260)
    assert.equal(s.cleared.size, 0)
    assert.equal(banks.length, 10)
    assert.ok(banks.every((b) => b.multiplier === 1))
    game.dispose()
  }

  const { game, tick, s, banks, reasons } = practice(index)
  tick(1, 'KeyJ')
  tick(30)
  tick(34, 'KeyI')
  tick(3) // A quick release just before popping still links the manual.
  tick(1, 'KeyK')
  tick(90)
  assert.deepEqual(banks[0].tricks, ['Kickflip', 'Manual', 'Indy'])
  assert.equal(banks[0].multiplier, 3)
  assert.ok(s.cleared.has(12))
  tick(15, 'KeyI')
  const drift = s.balance
  tick(3)
  tick(1, 'KeyI')
  assert.deepEqual(s.tricks, ['Manual'])
  assert.ok(s.balance > drift, 'Re-tapping Manual must not reset the meter')
  tick(180, 'KeyI', 'KeyD')
  assert.deepEqual(reasons, ['Lost balance'])
  assert.equal(s.mode, 'ride')
  tick(1)
  tick(1, 'KeyI')
  assert.equal(s.mode, 'manual')
  game.dispose()
}

{
  const { game, tick, s, park, banks, reasons } = practice()
  tick(1, 'KeyJ')
  tick(39)
  tick(1, 'KeyK')
  tick(100)
  tick(1, 'KeyJ')
  tick(36)
  tick(15, 'KeyA')
  tick(100)
  assert.deepEqual(reasons, ['Unfinished trick', 'Landed sideways'])

  // A rail catch inside the roll-away window still carries the first trick.
  game.resetPosition()
  park.rails.push({ x1: 0, z1: 13, y1: 0.7, x2: 0, z2: -5, y2: 0.7 })
  tick(1, 'KeyJ')
  tick(55)
  assert.equal(s.mode, 'ride')
  tick(10, 'KeyL')
  assert.ok(s.grindRails.has(park.rails[0]))
  assert.equal(s.trickPositions.length, 2)
  tick(1, 'KeyK')
  tick(90)
  assert.deepEqual(banks[0].tricks, ['Kickflip', '50-50', 'Indy'])
  assert.equal(s.grindRails.size, 0)
  assert.equal(s.trickPositions.length, 0)

  // An ollie also starts a fresh line. A new, unlinked pop after time
  // expires can only bank the final line, never start another one.
  game.resetPosition()
  tick(1, 'KeyJ')
  tick(55)
  tick(3, 'Space')
  tick(1)
  assert.deepEqual(banks[1].tricks, ['Kickflip'])
  tick(65)
  assert.equal(s.mode, 'ride')
  assert.equal(s.combo, 45)
  s.overtime = true
  tick(1, 'KeyJ')
  assert.deepEqual(banks[2].tricks, ['Ollie'])
  assert.equal(s.mode, 'ride')
  assert.equal(s.combo, 0)
  game.dispose()
}
console.log('Standalone tricks, manual and rail links, recovery, bail reasons and overtime passed')
