import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createGame } from '../src/physics.js'
import { createSkater } from '../src/skater.js'

// Coordinates in the deck pivot frame, measured at the hanger, deck
// underside or low wheel rim. The nose points down local -Z.
const cases = [
  ['50-50', [], [0, -0.066, 0]],
  ['Nosegrind', ['KeyW'], [0, -0.066, -0.283]],
  ['5-0', ['ArrowDown'], [0, -0.066, 0.283]],
  ['Boardslide', ['KeyA'], [0, 0.006, 0]],
  ['Lipslide', ['ArrowRight'], [0, 0.006, 0]],
  ['Left Edge', ['ArrowUp', 'ArrowLeft'], [-0.113, -0.083, 0]],
  ['Right Edge', ['KeyW', 'KeyD'], [0.113, -0.083, 0]],
]

for (const index of [0, 1, 2]) {
  const rider = createSkater(index)
  const { axis } = rider.rig
  const park = {
    scene: new Scene(),
    heightAt: () => 0,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
    spawn: { x: 0, z: 18 },
    rails: [
      { x1: 0, y1: 0.75, z1: 15, x2: 0, y2: 0.75, z2: 10 },
      { x1: 0, y1: 0.75, z1: 10, x2: 0, y2: 0.75, z2: -10 },
      { x1: 0, y1: 0.75, z1: -10, x2: 0, y2: 0.75, z2: -15 },
    ],
  }
  const game = createGame(park, rider, new PerspectiveCamera(), index)
  const s = game.state
  const tick = (n, ...keys) => {
    for (let i = 0; i < n; i++) game.update(1 / 60, new Set(keys))
  }
  for (const sign of [1, -1]) {
    for (const [name, keys, point] of cases) {
      game.resetPosition({ x: 0, z: 18 * sign, yaw: sign === 1 ? 0 : Math.PI })
      tick(80, 'KeyL', ...keys)
      assert.equal(s.mode, 'grind', name)
      assert.deepEqual(s.tricks, [name])
      assert.ok(sign * s.z < 10, 'Did not cross the rail joint')
      assert.ok(Math.abs(s.balance) < 0.5, 'Selection altered balance')
      const contact = axis.localToWorld(new Vector3(...point))
      assert.ok(contact.distanceTo(new Vector3(s.x, s.y + 0.014, s.z)) < 0.001, name)
      const nose = new Vector3(0, 0, -1).applyQuaternion(axis.quaternion)
      const across = new Vector3(1, 0, 0).applyQuaternion(axis.quaternion)
      if (name === 'Boardslide') assert.ok(nose.x < -0.99)
      if (name === 'Lipslide') assert.ok(nose.x > 0.99)
      if (point[2]) assert.ok(nose.y * Math.sign(point[2]) > 0.15)
      if (point[0]) assert.ok(across.y * Math.sign(point[0]) < -0.3)
      tick(1, 'KeyL')
      tick(8, 'KeyL', 'KeyA')
      assert.equal(s.trick, name)
      const before = s.score
      let z = axis.getWorldPosition(new Vector3()).z
      for (let j = 0; j < 18; j++) {
        tick(1)
        const next = axis.getWorldPosition(new Vector3()).z
        const speed = (z - next) * sign * 60
        assert.ok(speed > 0 && speed < s.speed + 3, name + ' exit speed ' + speed)
        z = next
      }
      assert.ok(Math.abs(s.x) > 0.7 && s.y > 0.75, 'Failed to clear rail on dismount')
      tick(50)
      assert.ok(s.score > before && s.mode === 'ride')
    }
  }
  for (const sign of [-1, 1]) {
    game.resetPosition({ x: 0, z: 5 })
    tick(30, 'KeyL')
    tick(20, sign < 0 ? 'ArrowLeft' : 'ArrowRight')
    assert.ok(s.x * sign > 0.8 && s.mode === 'air', 'Dismounted on the wrong side')
    tick(24)
    assert.equal(s.mode, 'ride')
  }
  // Both table edges are in reach. Neither the rail list order nor
  // travel direction should prevent a catch on the closer one.
  for (const x of [-0.49, 0.49]) {
    park.rails.push({ x1: x, y1: 0.75, z1: 10, x2: x, y2: 0.75, z2: -10 })
    game.resetPosition({ x, z: 3 })
    tick(3, 'KeyL')
    assert.equal(s.x, x)
  }
  game.resetPosition({ x: 0, z: 3 })
  tick(9, 'KeyL')
  const points = s.base
  tick(1, 'KeyL', 'ArrowUp')
  tick(1, 'KeyL', 'ArrowUp', 'ArrowRight')
  assert.deepEqual(s.tricks, ['Right Edge'])
  assert.equal(s.multiplier, 1)
  assert.equal(s.base, points)
  tick(15, 'KeyL')
  tick(60, 'KeyL', 'ArrowRight')
  assert.equal(s.mode, 'bail', 'Should be able to steer out of balance after release')
  for (const key of ['KeyW', 'KeyS']) {
    game.resetPosition({ x: 0, z: 3 })
    tick(24, 'KeyL', key)
    tick(5, 'KeyL', 'Space')
    let z = axis.getWorldPosition(new Vector3()).z
    for (let j = 0; j < 12; j++) {
      tick(1, 'KeyL')
      const next = axis.getWorldPosition(new Vector3()).z
      assert.ok(s.mode === 'air' && next < z, key + ' jumped backwards or immediately reattached')
      z = next
    }
  }
  game.resetPosition({ x: 10, z: 3 })
  tick(12, 'KeyL', 'KeyS', 'KeyA')
  assert.ok(s.yaw < 0 && s.speed < 5, 'Grind blocked normal controls away from rails')
  game.dispose()
  rider.dispose()
}
console.log('Grind contacts, entry, balance, rail joints, exit and banking passed for all riders')
