import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Scene } from 'three'
import { createGame } from '../src/physics.js'
import { createStunts } from '../src/stunts.js'
import { createStreet } from '../src/street.js'

// Place an actual table at the origin, with or without its approach wedge.
// Keep the height samples and collision geometry, skipping only the artwork.
function streetFixture(index, type = 'fountain') {
  const tables = [], rails = [], heights = [], solids = []
  const skip = () => {}
  const features = []
  const street = createStreet({
    index, tables, solids, style: {}, canvas: skip, lit: () => ({}),
    box: skip, panel: skip, poly: skip, rect: skip, rod: skip,
    addRail([x1, y1, z1], [x2, y2, z2]) {
      rails.push({ x1, y1, z1, x2, y2, z2 })
    },
    registerHeight(x, z, w, d, angle, sample) {
      assert.equal(angle, 0)
      heights.push((a, b) => Math.abs(a - x) <= w / 2 && Math.abs(b - z) <= d / 2 ? sample(a - x, b - z) : 0)
    },
  })
  if (type === 'rooftop') features.push(street.rooftop(0, 3))
  else if (type === 'container') street.container(0, 0)
  else if (type === 'picnic') street.picnic(0, -8)
  else street.fountain(-8, -16)
  return {
    rails, solids, features,
    props: { tables, rooms: [], stacks: [], cutaway: skip },
    heightAt: (x, z) => Math.max(0, ...heights.map((f) => f(x, z))),
  }
}

function run(index, geometry, spawn) {
  const park = {
    scene: new Scene(), spawn, heightAt: () => 0,
    bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
    ...geometry,
  }
  let peakFlail = 0, firstBail
  const rider = {
    root: new Group(),
    update(dt, p) {
      peakFlail = Math.max(peakFlail, p.flail)
      if (p.mode === 'bail') firstBail ??= p
    },
  }
  const bumps = []
  const game = createGame(park, rider, new PerspectiveCamera(), index, (name) => {
    if (name === 'bump') bumps.push(game.state.speed)
  })
  function ride(frames, ...keys) {
    const held = new Set(keys)
    for (let i = 0; i < frames; i++) game.update(1 / 60, held)
  }
  return { ...game, bumps, ride, peakFlail: () => peakFlail, firstBail: () => firstBail }
}

const across = { rails: [{ x1: -5, y1: 0.75, z1: 0, x2: 5, y2: 0.75, z2: 0 }] }
const along = { rails: [{ x1: 0, y1: 0.75, z1: 0, x2: 0, y2: 0.75, z2: -10 }] }
const angled = { rails: [{ x1: -4, y1: 0.55, z1: -2, x2: 4, y2: 1.45, z2: 2 }] }
for (const index of [0, 1, 2]) {
  const table = streetFixture(index)
  const start = { x: 0, z: 3 }
  for (const [name, geometry, spawn, distance, keys] of [
    ['rail side', across, start, (s) => s.z],
    ['rail end', along, start, (s) => Math.hypot(s.x, Math.max(0, s.z))],
    ['inclined diagonal', angled, start, (s) => (s.z - s.x / 2) / Math.sqrt(1.25)],
    ['manual', across, start, (s) => s.z, ['KeyI']],
    ['table end', table, { x: 0, z: 6 }, (s) => s.z - 2.8],
    ['gap between seat and table', table, { x: 0.62, z: 6 }, (s) => s.z - 2.8],
    ['bench end', table, { x: -0.92, z: 6 }, (s) => s.z - 2.8],
    ['bench side', table, { x: 4, z: 0, yaw: -Math.PI / 2 }, (s) => s.x - 1.1175],
  ]) {
    const game = run(index, geometry, spawn)
    let closest = Infinity, incomingSpeed
    for (let i = 0; i < 60; i++) {
      if (!game.bumps.length) incomingSpeed = game.state.speed
      game.ride(1, ...(keys || []))
      closest = Math.min(closest, distance(game.state))
    }
    assert.ok(closest > 0.15 && closest < 0.9, `${name} clearance ${closest}m`)
    assert.equal(game.bumps.length, 1, name)
    assert.ok(game.bumps[0] < incomingSpeed, `${name} should slow the rider`)
    if (geometry === along) assert.ok(game.state.z < -0.5, 'Failed to steer around rail end')
    else assert.ok(distance(game.state) > closest + 0.5, `${name} trapped rider`)
    game.dispose()
  }

  // At full speed a single slow frame covers the entire obstacle.
  const fast = run(index, across, start)
  fast.state.speed = 17
  fast.update(0.25, new Set(['KeyW']))
  assert.ok(fast.state.z > 0 && fast.bumps.length === 1, 'Tunneled through rail')
  fast.dispose()

  // With enough run-up, pushing into a low crossbar should clear it in
  // the air. An automatic hop cannot award trick or combo points.
  const hop = run(index, across, { x: 0, z: 12 })
  for (let n = 0; n < 120 && hop.state.z > 0; n++) hop.ride(1, 'KeyW')
  assert.ok(hop.state.z <= 0 && hop.state.y > 0.75 && hop.state.mode === 'air', 'Failed crossbar hop')
  hop.ride(60, 'KeyW')
  assert.equal(hop.state.mode, 'ride')
  assert.equal(hop.bumps.length, 0)
  assert.equal(hop.state.score + hop.state.combo, 0)
  hop.dispose()

  const fall = run(index, across, { x: 0, z: 5.4 })
  fall.ride(60, 'KeyI', 'KeyD')
  assert.equal(fall.state.mode, 'bail')
  assert.ok(fall.state.z > 0, 'Bail slide crossed rail')
  fall.dispose()

  const jump = run(index, across, start)
  jump.ride(1, 'Space')
  jump.ride(60)
  assert.ok(jump.state.z < -2 && jump.state.mode === 'ride' && !jump.bumps.length, 'Ollie blocked')
  jump.dispose()

  // Miss the grind while descending along a rail. The board should bounce
  // off the crown once and move sideways over several frames to land clear.
  for (const x of [0, 0.11]) {
    const miss = run(index, along, { x, z: 3 })
    const s = miss.state
    miss.ride(1, 'Space')
    for (let i = 0; i < 108; i++) {
      const prevX = s.x
      miss.ride(1)
      assert.ok(Math.abs(s.x - prevX) < 0.12, 'Missed grind snapped sideways')
      if (s.z <= 0 && s.z >= -10 && Math.abs(s.x) < 0.35)
        assert.ok(s.y >= 0.73, 'Board passed through rail crown')
    }
    assert.equal(miss.bumps.length, 1)
    assert.ok(Math.abs(s.x) > 0.5 && s.mode === 'ride' && s.y === 0, 'Missed grind failed to land clear')
    assert.equal(s.score + s.combo, 0, 'Missed grind credited a trick')
    miss.dispose()
  }

  const pass = run(index, along, { x: 0.42, z: 3 })
  pass.ride(1, 'Space')
  pass.ride(80)
  assert.equal(pass.bumps.length, 0, 'Parallel near miss bounced off the rail')
  assert.ok(Math.abs(pass.state.x - 0.42) < 0.01)
  pass.dispose()

  // Starting a jump just short of the end cannot lift the board onto the
  // tabletop before impact. Sampling only the ground height would snap it up.
  const late = run(index, table, { x: 0, z: 3.46 })
  late.ride(1, 'Space')
  late.ride(1)
  assert.equal(late.state.mode, 'air')
  late.ride(14)
  assert.ok(late.state.z > 2.8 && late.bumps.length === 1, 'Late ollie passed through table end')
  late.dispose()

  const freight = run(index, streetFixture(index, 'container'), { x: 11.1, z: 1, yaw: -Math.PI / 2 })
  freight.ride(1, 'Space')
  freight.ride(8)
  assert.equal(freight.state.mode, 'air')
  assert.ok(freight.state.x > 10.245 && freight.state.y < 1.3, 'Late ollie snapped onto freight roof')
  const wall = 10.245
  freight.ride(7)
  assert.ok(freight.state.x > wall + 0.8, 'No room to spread arms beside the wall')
  freight.ride(68)
  assert.equal(freight.bumps.length, 1)
  assert.equal(freight.state.score + freight.state.combo, 0)
  freight.dispose()

  for (const [geometry, spawn] of [[along, start], [table, { x: 0.49, z: 6 }]]) {
    const grind = run(index, geometry, spawn)
    grind.ride(42, 'KeyL')
    assert.equal(grind.state.mode, 'grind')
    assert.equal(grind.bumps.length, 0)
    grind.dispose()
  }

  const landing = run(index, table, { x: 0, z: 6 })
  landing.ride(1, 'Space')
  landing.ride(53)
  assert.equal(landing.state.mode, 'ride')
  assert.equal(landing.state.y, 0.83, 'Failed to land on tabletop')
  landing.ride(45)
  assert.ok(landing.state.z < -3 && landing.state.y === 0, 'Failed to roll off tabletop')
  assert.equal(landing.bumps.length, 0)
  landing.dispose()

  // Keep the ollie charged so the ramp does not auto-launch at the lip.
  const wedge = run(index, streetFixture(index, 'picnic'), { x: 0, z: 6 })
  wedge.ride(21, 'Space')
  assert.ok(wedge.state.y > 0 && wedge.state.y < 0.83, 'Missing table approach wedge')
  wedge.ride(24, 'Space')
  assert.ok(Math.abs(wedge.state.z) < 2.7 && wedge.state.y === 0.83 && wedge.state.mode === 'ride')
  assert.equal(wedge.bumps.length, 0, 'Table end blocked the ramp')
  wedge.dispose()
}
// An attempt across the alley is only controlled if it can reach the
// opposite roof. Check both stepping off a ledge and missing the wedge.
const roof = streetFixture(0, 'rooftop')
for (const [x, z, speed] of [[3.6, 2.7, 6.5], [0, 3.7, 6.5], [0, 3.7, 13.5]]) {
  const game = run(0, roof, { x, z })
  game.state.speed = speed
  for (let i = 0; i < 90; i++) {
    game.ride(1)
    if (game.state.mode === 'air') break
  }
  assert.equal(game.state.mode, 'air')
  for (let i = 0; i < 90 && game.state.mode === 'air'; i++) game.ride(1)
  assert.equal(game.state.mode, 'ride')
  if (speed > 10) {
    assert.ok(game.state.tricks.includes('Roof Transfer'))
    assert.equal(game.peakFlail(), 0)
  } else {
    assert.equal(game.state.y, 0)
    assert.ok(game.peakFlail() > 0.45)
  }
  game.dispose()
}

// Catching a grind interrupts the first drop. A later loss of balance
// must start a new reaction instead of immediately throwing both arms up.
const chain = run(0, {
  heightAt: (_, z) => z > 0 ? 6 : 0,
  rails: [{ x1: 0, y1: 4, z1: -1.8, x2: 0, y2: 4, z2: -30 }],
}, { x: 0, z: 1 })
chain.ride(71, 'KeyL')
assert.equal(chain.state.mode, 'grind')
assert.ok(chain.peakFlail() > 0.6)
chain.ride(60, 'KeyL', 'KeyD')
assert.equal(chain.state.mode, 'bail')
assert.ok(chain.firstBail().fallTime <= 1 / 60 && chain.firstBail().flail < 0.1)
chain.dispose()

// At the top of the arch, the diagonal braces are much narrower than
// their footprint. Falling clear of a brace should never whip the camera.
const arch = { rails: [], solids: [] }
const skip = () => {}
createStunts({
  index: 0, style: {}, poly: skip, rod: skip, box: skip, rect: skip, solids: arch.solids,
  addRail([x1, y1, z1], [x2, y2, z2]) { arch.rails.push({ x1, y1, z1, x2, y2, z2 }) },
}).rainbow(0, 3)
for (const side of ['KeyA', 'KeyD']) {
  const game = run(0, arch, { x: 0, z: 18.25 })
  for (let i = 0; i < 85; i++) {
    game.update(1 / 24, new Set(i > 38 ? ['KeyL', side] : ['KeyL']))
    assert.equal(game.state.yaw, 0)
  }
  assert.equal(game.state.mode, 'bail')
  assert.equal(game.state.y, 0)
  assert.ok(Math.abs(game.state.x) > 2)
  assert.equal(game.bumps.length, 0)
  game.dispose()
}
console.log('Obstacle contacts, bail slides, ollies, grinds and tabletop landings passed for all riders')

// Chord boxes made the lens snap and allowed a wallride in empty space beside
// round features. Check the same radial surface at axial and oblique headings.
{
  const {createObstacles}=await import('../src/obstacles.js')
  for (const radius of [2.78,3.03]) {
    const drum={x:0,z:0,h:4.1,w:radius*2,d:radius*2,radius}
    const obstacles=createObstacles({rails:[],solids:[drum],heightAt:()=>0})
    for (let i=0;i<36;i++) {
      const a=i*Math.PI/18, nx=Math.sin(a), nz=Math.cos(a)
      const s={mode:'ride',x:nx*(radius+.52),y:0,z:nz*(radius+.52)}
      const hit=obstacles.contact(s,nx*(radius+.4),nz*(radius+.4),false,false,0)
      assert.ok(hit && Math.abs(hit.depth-.06)<1e-6)
      assert.ok(Math.abs(hit.nx-nx)<1e-6 && Math.abs(hit.nz-nz)<1e-6)
      assert.equal(obstacles.contact(s,s.x,s.z,false,false,0),undefined)
      const eye={x:nx*(radius+2.25),y:0,z:nz*(radius+2.25)}
      assert.ok(Math.abs(obstacles.cameraLimit(eye,-nx*4,-nz*4)-.5)<1e-6)
      assert.equal(obstacles.cameraLimit(eye,nz*4,-nx*4),1)
      assert.equal(obstacles.cameraLimit({...eye,y:5},-nx*4,-nz*4),1)
      const lip={x:nx*(radius+.24),y:0,z:nz*(radius+.24)}
      assert.equal(obstacles.cameraLimit(lip,-nx*4,-nz*4),0)
      assert.equal(obstacles.cameraLimit(lip,nx*4,nz*4),1)
    }
  }
  const drums=createObstacles({rails:[],heightAt:()=>0,solids:[
    {x:0,z:5,w:6,d:6,h:4,radius:3,onBump(){}},
    {x:0,z:4,w:.5,d:.5,h:4}
  ]})
  const eye={x:0,y:0,z:0}
  assert.equal(drums.cameraLimit(eye,0,5),.35)
  assert.ok(Math.abs(drums.cameraLimit(eye,0,5,true)-.7)<1e-9)
}
console.log('Round exhibits and bumpers passed 72 contact and camera approaches')
