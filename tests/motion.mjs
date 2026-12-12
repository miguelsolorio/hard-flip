import assert from 'node:assert/strict'
import { Line3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createGame } from '../src/physics.js'
import { createSkater } from '../src/skater.js'
import { footPlant, cadence } from '../src/stride.js'

for (const speed of [6, 9, 12, 15]) {
  const start = footPlant(0.415, speed)
  const end = footPlant(0.415 + cadence(speed) * 0.014, speed)
  assert.equal(end.weight, 1)
  assert.ok(Math.abs(end.z - start.z - speed * 0.014) < 0.0001, 'Foot slid during loaded push')
}
for (const index of [0, 1, 2]) {
  const rider = createSkater(index)
  const { body, sides, axis } = rider.rig
  const game = createGame(
    {
      scene: new Scene(),
      heightAt: () => 0,
      bounds: { minX: -100, maxX: 100, minZ: -100, maxZ: 100 },
      spawn: { x: 0, z: 50 },
      rails: [],
    },
    rider,
    new PerspectiveCamera(),
    index,
  )
  const checkLimbs = () => {
    for (const { leg, arm } of sides) {
      for (const [bone, length] of [
        [leg.upper, 0.426],
        [leg.lower, 0.412],
        [arm.upper, 0.337],
        [arm.lower, 0.315],
      ]) {
        assert.ok(Math.abs(bone.scale.y - length) < 0.0005, 'Limb stretched')
        assert.ok(Math.abs(bone.quaternion.length() - 1) < 0.00001, 'Invalid joint rotation')
      }
      const ankle = new Vector3(0, 0.104, 0).applyQuaternion(leg.foot.quaternion).add(leg.foot.position)
      const end = new Vector3(0, -leg.lower.scale.y, 0)
        .applyQuaternion(leg.lower.quaternion)
        .add(leg.lower.position)
      assert.ok(ankle.distanceTo(end) < 0.001, 'Ankle detached')
    }
  }
  const tick = (...keys) => {
    game.update(1 / 60, new Set(keys))
    checkLimbs()
  }
  const rest = body.position.y
  const lead = sides[0].leg.foot
  const rear = sides[1].leg.foot
  const deckStance = sides.map(({ leg }) => leg.foot.position.clone())
  // Six seconds without input used to leave the hip line completely fixed.
  // Measure in board space so forward travel cannot masquerade as motion.
  for (const fps of [30, 60, 120]) {
    const samples = []
    game.resetPosition()
    const previous = body.position.clone()
    for (let frame = 0; frame < fps * 6; frame++) {
      game.update(1 / fps, new Set())
      checkLimbs()
      const { x, y, z } = body.position
      const tilt = sides[0].hip.y - sides[1].hip.y
      samples.push({ x, y, z, tilt })
      assert.ok(previous.distanceTo(body.position) * fps < 0.5, 'Abrupt hip motion during coast')
      previous.copy(body.position)
      for (const [j, { leg, arm }] of sides.entries()) {
        assert.ok(leg.foot.position.distanceTo(deckStance[j]) < 0.001, 'Foot slipped during coast')
        assert.ok(arm.hand.position.distanceTo(arm.upper.position) < 0.62, 'Locked elbow during coast')
      }
    }
    const range = (key) => {
      const values = samples.map((s) => s[key])
      return Math.max(...values) - Math.min(...values)
    }
    assert.ok(range('z') > 0.06 && range('x') > 0.04, 'Missing fore-aft or lateral weight transfer')
    assert.ok(range('tilt') > 0.012 && range('y') > 0.03, 'Rigid hip line or knees')
    if (fps === 60) console.log('Coasting range in mm', index,
      ...['x', 'y', 'z', 'tilt'].map((key) => key + '=' + Math.round(1000 * range(key))))
  }
  // Follow the reaching arm through the Indy, including entry and release.
  game.resetPosition()
  const arm = sides[1].arm
  const knee = sides[1].leg.lower.position
  for (let frame = 0; frame < 32; frame++) {
    if (frame === 0) tick('KeyK')
    else tick()
    if (game.state.trick !== 'Indy') continue
    for (const [a, b] of [[arm.upper, arm.lower], [arm.lower, arm.hand]]) {
      const near = new Line3(a.position, b.position).closestPointToPoint(knee, true, new Vector3())
      assert.ok(near.distanceTo(knee) > 0.09, 'Indy arm crossed the knee at frame ' + frame)
    }
  }
  game.state.time = 0
  game.resetPosition()
  // Test the actual shoes, not just the contact marker used for the shadow.
  for (const speed of [3, 6, 12, 15]) {
    rider.update(0, { speed })
    let previous, contacts = 0, minHip = Infinity, armStart
    for (let frame = 1; frame <= 120; frame++) {
      const push = frame / 120
      const dt = 1 / (120 * cadence(speed))
      const height = body.position.y
      rider.update(dt, { speed, push })
      assert.ok(Math.abs(body.position.y - height) / dt < 2.4, 'Hip hit the leg reach limit during push')
      checkLimbs()
      assert.ok(lead.position.distanceTo(deckStance[0]) < 0.001, 'Lead foot left the board during push')
      minHip = Math.min(minHip, body.position.y)
      if (footPlant(push, speed).weight === 1) {
        assert.ok(Math.abs(rear.position.y) < 0.003, 'Push missed the ground')
        if (previous) {
          const planted = previous.clone()
          planted.z += speed * dt
          assert.ok(rear.position.distanceTo(planted) < 0.001, 'Loaded shoe slipped')
        }
        previous = rear.position.clone()
        contacts++
      }
      if (frame === 36) armStart = sides.map(({ arm }) => arm.hand.position.z)
      if (frame === 77) {
        assert.ok(rear.position.z > 0.59 && rear.position.y > 0.24, 'Missing push follow-through')
        assert.ok(sides[0].arm.hand.position.z > armStart[0] + 0.35, 'Front arm did not counterbalance')
        assert.ok(sides[1].arm.hand.position.z < armStart[1] - 0.35, 'Back arm did not drive forward')
      }
    }
    assert.ok(contacts >= 4 && minHip < rest - 0.11, 'Missing loaded push')
    assert.ok(rear.position.distanceTo(deckStance[1]) < 0.001, 'Rear foot missed the tail')
  }
  // Roll through a trough, compress under load and drive up the far wall.
  for (const fps of [30, 60, 120]) {
    let low = Infinity
    for (let i = 0; i <= fps; i++) {
      const slope = -0.63 * Math.cos(Math.PI * i / fps)
      rider.update(i ? 1 / fps : 0, { speed: 13, slope })
      checkLimbs()
      if (i >= fps / 3 && i <= 2 * fps / 3) low = Math.min(low, body.position.y)
      for (const [j, { leg }] of sides.entries())
        assert.ok(leg.foot.position.distanceTo(deckStance[j]) < 0.001, 'Foot lifted while pumping')
    }
    assert.ok(body.position.y - low > 0.105, 'Missing extension out of the transition')
    rider.update(0, { push: 0.415, speed: 13, slope: 0.58 })
    assert.ok(rear.position.distanceTo(deckStance[1]) < 0.001, 'Pushed against a steep wall')
  }
  rider.update(0)
  for (let i = 0; i < 34; i++) tick('Space')
  assert.ok(body.position.y < rest - 0.24)
  tick()
  assert.equal(game.state.mode, 'air')
  for (let i = 0; i < 10; i++) tick()
  assert.ok(body.position.y > rest - 0.03, 'Missing takeoff extension')
  for (let i = 0; i < 80 && game.state.mode === 'air'; i++) tick()
  assert.equal(game.state.mode, 'ride')
  for (let i = 0; i < 6; i++) tick()
  assert.ok(body.position.y < rest - 0.18, 'Missing landing compression')
  for (let i = 0; i < 32; i++) tick()
  assert.ok(Math.abs(body.position.y - rest) < 0.05, 'Did not recover from landing')
  for (const mode of ['push', 'spin', 'repeat']) {
    game.resetPosition()
    for (let i = 0; i < 105; i++) {
      const prev = axis.quaternion.clone(),
        facing = rider.root.quaternion.clone()
      if (mode === 'push') tick('KeyW')
      else if (mode === 'repeat' && (i === 1 || i === 18)) tick('KeyS', 'KeyJ')
      else if (mode === 'spin' && i === 1) tick('KeyJ')
      else if (mode === 'spin' && i > 1 && i < 29) tick('KeyD')
      else tick()
      assert.ok(prev.angleTo(axis.quaternion) < 0.73, 'Deck snapped')
      assert.ok(facing.angleTo(rider.root.quaternion) < 0.4, 'Heading snapped')
    }
  }
  for (const trick of [
    'Indy',
    'Method',
    'Melon',
    'Nosegrab',
    'Tailgrab',
    'Rocket Air',
    'Laser Flip',
    'Impossible',
    'Heelflip',
    'Hardflip',
    'Varial Flip',
  ]) {
    for (let i = 0; i < 80; i++) {
      rider.update(1 / 120, { mode: 'air', airProgress: i / 100, trick, trickProgress: i / 80 })
      checkLimbs()
    }
  }
  game.dispose()

  // Coast off a lip, then lose a 50-50 above the same floor. Inspect both
  // the game trajectory and the actual wrists so a static pose cannot pass.
  for (const rail of [false, true]) {
    const events = []
    let pose
    const park = {
      scene: new Scene(),
      bounds: { minX: -50, maxX: 50, minZ: -50, maxZ: 50 },
      spawn: { x: 0, z: 1 },
      heightAt: (_, z) => (z >= 0 ? (rail ? 3.8 : 4.4) : 0),
      rails: rail ? [{ x1: 0, y1: 4, z1: 2, x2: 0, y2: 4, z2: -30 }] : [],
    }
    const monitor = {
      root: rider.root,
      update(dt, p) {
        pose = p
        rider.update(dt, p)
      },
    }
    const drop = createGame(park, monitor, new PerspectiveCamera(), index, (name) => events.push(name))
    const s = drop.state
    const step = (...keys) => {
      drop.update(1 / 60, new Set(keys))
      checkLimbs()
    }
    if (rail) {
      for (let i = 0; i < 30; i++) step('KeyL')
      assert.equal(s.mode, 'grind')
      for (let i = 0; i < 120 && s.mode === 'grind'; i++) step('KeyL', 'KeyD')
      assert.equal(s.mode, 'bail')
    } else {
      for (let i = 0; i < 30 && s.mode === 'ride'; i++) step()
      assert.equal(s.mode, 'air')
    }
    const start = s.z
    let frames = 0, flail = 0, fastest = 0, uneven = 0
    const wrists = sides.map(({ arm }) => arm.hand.position.clone().sub(body.position))
    const reach = [0, 0]
    while (s.y > 0 && frames < 90) {
      if (rail) assert.equal(pose.bailProgress, 0, 'Recovery started in the air')
      flail = Math.max(flail, pose.flail || 0)
      fastest = Math.min(fastest, s.vy)
      const hands = sides.map(({ arm }) => arm.hand.position.clone().sub(body.position))
      for (let i = 0; i < 2; i++) reach[i] = Math.max(reach[i], wrists[i].distanceTo(hands[i]))
      uneven = Math.max(uneven, Math.abs(hands[0].y - hands[1].y))
      step()
      frames++
    }
    assert.ok(frames >= 32 && frames < 50 && fastest < -10, 'Tall drop did not accelerate into impact')
    assert.ok(start - s.z > 2, 'Lost forward momentum in the air')
    assert.ok(flail > 0.45 && reach.every((d) => d > 0.22) && uneven > 0.15, 'Missing asymmetric flail')
    assert.equal(s.y, 0)
    assert.equal(s.mode, rail ? 'bail' : 'ride')
    for (let i = 0; i < 120; i++) step()
    assert.equal(s.mode, 'ride')
    assert.equal(s.score + s.combo, 0)
    assert.equal(events.filter((e) => e === 'bail').length, Number(rail))
    assert.equal(s.bails, Number(rail))
    assert.ok(Math.abs(body.position.y - rest) < 0.05, 'Rider failed to stand back up')
    step('KeyJ')
    for (let i = 0; i < 70; i++) {
      assert.ok(!pose.flail, 'Ordinary flip inherited a fall')
      step()
    }
    drop.dispose()
  }
  rider.dispose()
}
console.log('Rider limb lengths, push contact, jump, landing, spin, tricks and fall recovery passed')
