import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Ray, Scene, Vector3 } from 'three'
import { createGame } from '../src/physics.js'
import { loopPoint } from '../src/stunts.js'

// Check the sightline against the actual 96 segments of the helical track.
// A clear ground-height query alone missed the rider going through the ramp.
const origin = [50, -60]
const point = (i, side) => new Vector3(...loopPoint(...origin, (i * Math.PI) / 48, side * 2.05))
const triangles = []
for (let i = 0; i < 96; i++) {
  const a = point(i, -1), b = point(i, 1), c = point(i + 1, 1), d = point(i + 1, -1)
  triangles.push([a, b, c], [a, c, d])
}
const ray = new Ray(), hit = new Vector3(), target = new Vector3()
function checkView(camera, s, label) {
  for (const height of [0.1, 1]) {
    target.set(s.x, s.y + height, s.z)
    ray.origin.copy(camera.position)
    ray.lookAt(target)
    const distance = ray.origin.distanceToSquared(target)
    for (const [a, b, c] of triangles) {
      if (ray.intersectTriangle(a, b, c, false, hit))
        assert.ok(ray.origin.distanceToSquared(hit) > distance, label + ' blocked by loop')
    }
  }
}

for (const dir of [1, -1]) {
  const x = origin[0] + (dir === 1 ? 0 : 9)
  const z = origin[1] + (dir === 1 ? 2 : -6)
  const park = {
    scene: new Scene(),
    spawn: { x, z: z + dir * 20, yaw: dir === 1 ? 0 : Math.PI },
    bounds: { minX: -125, maxX: 125, minZ: -152, maxZ: 152 },
    heightAt: () => 0,
    rails: [],
    features: [{ type: 'loop', origin }],
  }
  for (const approach of ['ride', 'manual', 'air', 'brake', 'edge', 'diagonal']) {
    const label = approach + ' direction ' + dir
    const camera = new PerspectiveCamera(61, dir === 1 ? 1.6 : 0.47, 0.08, 340)
    const banks = []
    const game = createGame(park, { root: new Group(), update() {} }, camera, 0, (name, detail) => {
      if (name === 'bank') banks.push(detail.tricks)
    })
    const s = game.state
    if (approach === 'edge') game.resetPosition({ ...park.spawn, x: x - dir * 1.8 })
    if (approach === 'diagonal') {
      const yaw = park.spawn.yaw + 0.65
      game.resetPosition({ x: x - 20 * Math.sin(yaw), z: z + 20 * Math.cos(yaw), yaw })
    }
    let entered = false
    for (let i = 0; i < 380; i++) {
      const keys = new Set()
      // Grab into a manual on the arrows, or arrive with the grab still in progress.
      if (approach === 'manual' && i === 82) keys.add('KeyK')
      if (approach === 'manual' && i >= 82 && !entered) keys.add('KeyI')
      if (approach === 'air' && i === 148) keys.add('KeyK')
      if (approach === 'brake' && i >= 151 && i < 190) keys.add('KeyS')
      game.update(1 / 60, keys)
      if (s.mode === 'loop') {
        entered = true
        assert.ok(dir * (s.x - camera.position.x) >= 8.99, label + ' side camera')
        assert.equal(s.trick, '')
        assert.equal(s.balance, 0)
      } else checkView(camera, s, label + ' frame ' + i)
    }
    assert.equal(s.bails, 0, label)
    if (approach === 'ride' || approach === 'manual') {
      assert.ok(entered && dir * (s.z - z) < -15, label + ' failed to exit')
      assert.deepEqual(banks, [approach === 'ride' ? ['Full Loop'] : ['Indy', 'Manual', 'Full Loop']])
    } else {
      assert.ok(!entered && Math.abs(s.x - x) > 4, label + ' failed to deflect')
      assert.deepEqual(banks, approach === 'air' ? [['Indy']] : [])
    }
    game.dispose()
  }
}
console.log('Both loop entries, manual link, rejected approaches and chase-camera clearance passed')
