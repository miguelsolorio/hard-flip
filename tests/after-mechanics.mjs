// Physics and real park collision checks. No renderer or account required.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene } from 'three'
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { parsePose } from '../relay/src/protocol.js'
import { createGame } from '../src/physics.js'

function setup(extra = {}, index = 0) {
  const park = {
    scene: new Scene(),
    heightAt: () => 0,
    bounds: { minX: -125, maxX: 125, minZ: -152, maxZ: 152 },
    rails: [],
    spawn: { x: 0, z: 20 },
    ...extra,
  }
  const camera = new PerspectiveCamera(62, 16 / 9, 0.08, 490)
  const skater = { root: new Group(), update() {} }
  const events = []
  const game = createGame(park, skater, camera, index, (name, detail) => events.push({ name, detail }))
  function ride(frames, ...codes) {
    const keys = new Set(codes)
    for (let i = 0; i < frames; i++) game.update(1 / 60, keys)
    assert.ok(parsePose(JSON.stringify({ type: 'pose', seq: 1, pose: game.localPose() })))
  }
  return { game, camera, events, s: game.state, ride }
}

{
  const { game, s, ride } = setup()
  assert.equal(game.retryMarker(), false)
  ride(25, 'KeyW', 'KeyD')
  assert.ok(game.setMarker())
  const { x, z, yaw, speed } = s
  ride(15, 'KeyJ')
  assert.ok(!game.setMarker() && s.combo)
  assert.ok(game.retryMarker())
  assert.deepEqual([s.x,s.z,s.yaw,s.speed], [x,z,yaw,speed])
  assert.equal(s.mode, 'ride')
  assert.equal(s.combo, 0)
  ride(90,'KeyJ')
  assert.ok(s.score)
  const score = s.score
  game.retryMarker()
  assert.equal(s.score, score)
  game.dispose()
}

// Spin only during the last few ticks of a flat kickflip. Rotations beyond
// the save window must still bail, and every grade loses the proper momentum.
for (const [late, quality, speed] of [[0,'Bolts',6.5],[5,'Sketchy',5.59],[9,'Saved it',4.55],[11,'',0]]) {
  const { game, s, ride, events } = setup()
  ride(1, 'KeyJ')
  ride(49 - late)
  ride(late, 'KeyD')
  if (!quality) assert.equal(s.mode, 'bail')
  else {
    assert.equal(s.mode, 'ride')
    assert.equal(game.localPose().p.landingQuality, quality)
    assert.equal(events.find(e => e.name === 'land').detail.quality, quality)
    assert.ok(Math.abs(s.speed - speed) < 1e-5)
  }
  game.dispose()
}

for (let index = 0; index < 5; index++) {
  const r = { x1:0, y1:0.75, z1:18, x2:0, y2:0.75, z2:-18 }
  const { game, s, ride } = setup({ rails:[r] }, index)
  ride(12, 'KeyL', 'KeyJ')
  assert.equal(s.trick, 'Darkslide')
  assert.equal(s.railContact, r)
  assert.ok(game.localPose().p.darkslide > 0 && game.localPose().p.darkslide < 1)
  ride(24, 'KeyL')
  assert.equal(game.localPose().p.darkslide, 1)
  ride(6)
  assert.ok(s.mode === 'air' && game.localPose().p.darkslide > 0 && game.localPose().p.darkslide < 1)
  ride(60)
  assert.equal(game.localPose().p.darkslide, 0)
  assert.ok(s.score >= 550 && s.mode === 'ride')
  game.resetPosition({ x:8, z:20 })
  s.special = 1
  ride(1,'KeyU')
  assert.equal(s.trick, ['Laser Flip', 'Rocket Air', 'Impossible', 'Clock Out', 'Afterimage'][index])
  ride(100)
  assert.ok(s.bestCombo >= 1450)
  game.dispose()
}

{
  const { game, camera, ride, s } = setup()
  const distance = () => Math.hypot(camera.position.x - s.x, camera.position.z - s.z)
  game.setCameraOptions(0.75, true)
  const close = distance()
  game.setCameraOptions(1.5, true)
  assert.ok(Math.abs(distance() - 2 * close) < 0.001)
  ride(35, 'KeyW', 'KeyA')
  assert.equal(camera.fov, 62)
  game.setCameraOptions(1, false)
  ride(35, 'KeyW')
  assert.ok(camera.fov > 62)
  const before = distance()
  ride(30, 'KeyW', 'Space')
  ride(27)
  assert.ok(distance() > before + 0.2)
  game.dispose()
}
{
  const { camera, game } = setup({ solids:[{ x:0, z:23, w:8, h:5, d:1 }] })
  assert.ok(camera.position.z < 22.5)
  game.dispose()
}


{
  const a = { x1:0, y1:0.75, z1:18, x2:0, y2:0.75, z2:15 }
  const b = { ...a, z1:15, z2:2 }
  const { s, ride, game } = setup({ rails:[a,b] })
  ride(17, 'KeyL')
  assert.equal(s.railContact, a)
  for (let f=0; f<40; f++) {
    a.x1 = b.x1 = a.x2 = b.x2 = f * 0.01
    ride(1, 'KeyL')
    assert.equal(s.mode, 'grind')
    assert.ok(Math.abs(s.x - a.x1) < 1e-6)
  }
  assert.equal(s.railContact, b)
  assert.deepEqual(s.tricks, ['50-50'])
  game.dispose()
}

// Each of the six original parks has a real, playtested transfer beside a
// mural. Use the built collision data, including room walls and overhangs.
const server = await createServer({ server: { port:0, host:'127.0.0.1', hmr:false } })
await server.listen()
const browser = await chromium.launch({ args:['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  for (let index = 0; index < 6; index++) {
    const routes = await page.evaluate(async index => {
      const { createGame } = await import('/src/physics.js')
      const { createPark } = await import('/src/parks.js')
      const { loadMaps } = await import('/src/lighting.js')
      const { Group, PerspectiveCamera } = await import('/tests/three.js')
      const park = createPark(index, await loadMaps(index))
      const camera = new PerspectiveCamera(62, 16/9, .08, 490)
      const game = createGame(park, { root:new Group(), update() {} }, camera)
      const state = game.state
      const ride = (count, ...codes) => {
        const keys = new Set(codes)
        for (let i=0; i<count; i++) game.update(1/60, keys)
      }
      const routes = []
      for (const w of park.walls) {
        if (!w.transfer) continue
        const side = w.side, start = { x:w.face + 2.18*side, z:w.z + 9, yaw:-.37*side }
        game.resetPosition(start)
        ride(1, 'Space')
        ride(55, 'KeyL')
        const wall = state.mode === 'wallride'
        ride(1)
        ride(28,'KeyL')
        const rail = state.mode === 'grind' && Math.abs(state.x - w.outer) < .01
        const tricks = state.tricks.slice()
        const score = state.score
        ride(111)
        routes.push({ start, wall, rail, tricks, bank:state.score > score })
      }
      game.dispose()
      park.dispose()
      return routes
    }, index)
    assert.ok(routes.length, 'Missing transfer at ' + index)
    for (const route of routes) {
      assert.ok(route.wall && route.rail && route.bank, JSON.stringify({ index, route }))
      assert.deepEqual(route.tricks, ['Wallride', 'Wallie', '50-50'])
    }
    console.log('Park ' + index + ': ' + routes.length + ' elevated mural transfers landed')
  }
} finally {
  await browser.close()
  await server.close()
}
console.log('Session markers, recovery, darkslides, camera, specials and wallies passed')
