import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { promenadeRoute } from '../src/promenade.js'
import { locate, population } from '../src/visitors.js'

// Sample several circuits, including the seam between the last and first
// visitor. Faster lanes must not collapse into a procession of one activity.
for (const index of [0, 1, 2]) {
  const path = promenadeRoute(index, { maxX: 125, maxZ: 152 })
  const visitors = population({ index, path })
  assert.equal(visitors.some((p) => p.beach), index === 0)
  const lanes = new Map()
  for (const p of visitors.filter((p) => p.velocity && !p.beach)) {
    if (!lanes.has(p.offset)) lanes.set(p.offset, [])
    lanes.get(p.offset).push(p)
  }
  for (const direction of [-1, 1]) {
    const passing = visitors.filter((p) => Math.sign(p.velocity) === direction && !p.beach)
    for (const activity of ['bike', 'skate', 'dog', 'walk', 'jog'])
      assert(passing.some((p) => p.activity === activity), activity)
  }
  for (let t = 0; t < 2100; t += 13) {
    for (const p of visitors) {
      locate(path, p, t)
      if (p.beach) assert(p.x < -156 && p.y === -0.37)
    }
    for (const lane of lanes.values()) {
      for (const [j, p] of lane.entries()) {
        const next = lane[(j + 1) % lane.length]
        assert.notEqual(p.activity, next.activity)
        assert(Math.hypot(p.x - next.x, p.z - next.z) > 3, 'Visitor spacing')
      }
    }
  }
}

const server = await createServer({ server: { port: 5267, host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  for (const i of [0, 1, 2]) {
    const result = await page.evaluate(async (index) => {
      const { createPark } = await import('/src/parks.js')
      const { createGame } = await import('/src/physics.js')
      const { createBonuses } = await import('/src/bonuses.js')
      const { spotAt } = await import('/src/districts.js')
      const { loadMaps } = await import('/src/lighting.js')
      const park = createPark(index, await loadMaps(index))
      const { minX, maxX, minZ, maxZ } = park.bounds
      const { PerspectiveCamera, Group } = await import('/tests/three.js')
      const camera = new PerspectiveCamera(61, 1, 0.08, 340)
      const rider = { root: new Group(), update() {} }
      const banked = new Set()
      const game = createGame(park, rider, camera, index, (name, data) => {
        if (name === 'bank') for (const trick of data.tricks) banked.add(trick)
      })
      const s = game.state
      const bonus = createBonuses(park, index, s, () => {})
      const issues = []
      // Check every active instance, including simplified silhouettes and
      // elevated figures that would be missed by testing only contact shadows.
      const crowd = park.scene.children.filter((o) => o.name === 'Pedestrians')
      const wheels = crowd.find((o) => o.geometry.type === 'TorusGeometry')
      const feet = crowd.find((o) => o.geometry.type === 'PlaneGeometry')
      const bodies = crowd.find((o) => o.geometry.type === 'CylinderGeometry')
      function inspectCrowd(observer, dt) {
        park.update(dt, observer)
        if (!bodies?.count) throw Error('Missing background pedestrians')
        for (const mesh of crowd) {
          const data = mesh.instanceMatrix.array
          if (mesh.count > mesh.instanceMatrix.count || !data.subarray(0, mesh.count * 16).every(Number.isFinite))
            throw Error('Invalid pedestrian pose')
          for (let i = 0; i < mesh.count; i++) {
            const x = data[i * 16 + 12], z = data[i * 16 + 14]
            if (Math.max(x - maxX, minX - x, z - maxZ, minZ - z) < 10)
              throw Error('Pedestrian inside park or camera clearance at ' + [x, z])
          }
        }
      }
      // The central viewpoint sees the entire public path, including turns.
      for (let i = 0; i < 40; i++) {
        inspectCrowd(park.spawn, 27)
        if (!wheels?.count || wheels.count % 2) throw Error('Missing bicycle wheels')
      }
      for (const observer of [
        { x: minX, z: 30 }, { x: maxX, z: -30 },
        { x: 75, z: minZ }, { x: -75, z: maxZ },
      ]) {
        inspectCrowd(observer, 0)
        const start = feet.instanceMatrix.array.slice(0, feet.count * 16)
        inspectCrowd(observer, 1)
        if (!feet.count || start.every((n, i) => n === feet.instanceMatrix.array[i]))
          issues.push(['idle crowd', observer])
      }
      const cruise = new Set()
      const ride = (frames, input = cruise) => {
        for (let j = 0; j < frames; j++) {
          game.update(1 / 60, input)
          bonus.update(1 / 60, camera)
          if (!Number.isFinite(s.x + s.y + s.z + camera.position.y)) throw Error('Invalid position')
        }
      }
      // No-input opener from the central halfpipe. The normal stunt still
      // scores, but coasting must leave both the goal and the star open.
      ride(1200)
      const passive = s.score
      const expectedBase = index === 1 ? 350 + 450 : 1000
      if (s.cleared.size || s.stars || passive !== expectedBase)
        issues.push(['passive opening', passive, s.stars, ...s.cleared])
      const headings = new Set(park.spots.map(({ spawn }) => Math.round(spawn.yaw * 180 / Math.PI)))
      const staggered = park.spots.filter(({ x, z }) => Math.hypot(x % 50, z % 60) > 0)
      if (headings.size < 10 || staggered.length < 18) issues.push(['uniform layout', headings.size, staggered.length])
      for (const [n, spot] of park.spots.entries()) {
        // Approach, goal, pickup and map cell must still agree after rotation.
        const { x, z, yaw } = spot.spawn
        const lateral = (spot.x - x) * Math.cos(yaw) + (spot.z - z) * Math.sin(yaw)
        if (spotAt(spot.x, spot.z) !== n || Math.abs(lateral) > 1e-5) issues.push([n, 'misaligned approach'])
        game.resetPosition(spot.spawn)
        if (spotAt(s.x, s.z) !== n || s.y > 0.01) issues.push([n, 'spawn', s.x, s.y, s.z])
        banked.clear()
        ride(430, new Set(['KeyW']))
        const expected = { car: 'Car Hop', mega: 'Mega Gap', loop: 'Full Loop', rooftop: 'Roof Transfer' }[
          spot.type
        ]
        if (expected && !banked.has(expected)) issues.push(['missing stunt', expected, ...banked])
        if (expected && spot.type !== 'loop' && !s.cleared.has(n)) issues.push(['missed push goal', expected])
        const progress = (s.x - spot.x) * Math.sin(yaw) - (s.z - spot.z) * Math.cos(yaw)
        if (progress < 31 && n >= 5) issues.push([n, 'obstruction', s.x, s.y, s.z])
      }
      const cruised = s.stars
      for (const [n, spot] of park.spots.entries()) {
        if (spot.type !== 'car' && spot.type !== 'rooftop') continue
        s.cleared.delete(n)
        game.resetPosition(spot.spawn)
        banked.clear()
        ride(360)
        if (s.cleared.has(n) || s.pickups[n].taken) issues.push(['passive gap reward', spot.name])
        game.resetPosition(spot.spawn)
        banked.clear()
        for (let i = 0; i < 240 && (s.mode !== 'air' || s.z > spot.z + 5); i++) ride(1)
        ride(1, new Set(['KeyJ']))
        ride(120)
        if (!s.cleared.has(n) || !banked.has('Kickflip')) issues.push(['gap trick', spot.name, ...banked])
      }
      const loop = park.spots.find((spot) => spot.type === 'loop')
      const loopIndex = park.spots.indexOf(loop)
      function exitLoop() {
        game.resetPosition(loop.spawn)
        banked.clear()
        for (let n = 0; n < 360 && !s.tricks.includes('Full Loop'); n++) ride(1)
        if (!s.tricks.includes('Full Loop')) issues.push(['no coast loop'])
      }
      exitLoop()
      ride(78)
      if (!banked.has('Full Loop') || s.cleared.has(loopIndex) || s.pickups[loopIndex].taken)
        issues.push(['passive loop reward', ...banked])
      exitLoop()
      ride(14, new Set(['KeyA']))
      ride(50)
      if (!s.pickups[loopIndex].taken) issues.push(['missed exit carve', s.x, s.z])
      exitLoop()
      ride(16)
      ride(1, new Set(['KeyJ']))
      ride(98)
      if (!s.cleared.has(loopIndex) || !banked.has('Kickflip')) issues.push(['loop exit flip', ...banked])

      const arch = park.spots.find((spot) => spot.type === 'rainbow')
      game.resetPosition(arch.spawn)
      ride(116, new Set(['KeyW', 'KeyL']))
      if (s.mode !== 'grind' || s.y < 3.5 || s.multiplier !== 1)
        issues.push(['broken rail chain', s.mode, s.y, s.multiplier])
      // Leave the first uphill segment at speed. The board must rise
      // faster than the crown until it has moved sideways off the rail.
      game.resetPosition(arch.spawn)
      const grindInput = new Set(['KeyW', 'KeyL'])
      for (let n = 0; n < 100 && s.mode !== 'grind'; n++) ride(1, grindInput)
      if (s.mode !== 'grind') issues.push(['missed uphill rail'])
      for (let n = 0; n < 8; n++) {
        ride(1)
        const crown = 0.58 + 3.45 * Math.sin(Math.PI * (arch.z + 14 - s.z) / 34)
        if (s.mode !== 'air' || s.y <= crown) issues.push(['uphill release', n, s.y, crown])
      }
      game.resetPosition({ x: loop.x + 9, z: loop.z - 20, yaw: Math.PI })
      banked.clear()
      ride(255, new Set(['KeyW']))
      if (!banked.has('Full Loop') || Math.abs(s.x - loop.x) > 0.1)
        issues.push(['reverse loop', s.x, s.z, ...banked])

      for (const p of park.posts) {
        if (Math.abs(p.z) > maxZ) continue
        if (park.heightAt(p.x, p.z) > 0.01) issues.push(['post in ramp', p])
        game.resetPosition({ x: p.x, z: p.z + 3 })
        ride(26)
        if (Math.abs(s.x - p.x) < 0.45) issues.push(['post collision', p])
      }
      for (const f of park.features.filter((f) => f.type === 'pipe' || f.type === 'bowl')) {
        game.resetPosition({ x: f.x, z: f.z, yaw: f.angle + Math.PI / 2 })
        // Measure near the apex according to the distance to this lip.
        ride(Math.round(35 + (f.w * 0.31 * 60) / 7.6))
        if (s.mode !== 'air' || s.y < f.h + 1) issues.push([f.type, 'missed launch', f.x, f.z, s.y])
        ride(105)
        if (Math.sin(s.yaw - f.angle) > 0) issues.push([f.type, 'missed reentry', f.x, f.z])
      }
      for (const [n, spot] of park.spots.entries()) {
        const [x, z] = spot.star
        if (spotAt(x, z) !== n) issues.push([n, 'bad star position'])
        // Roll through every star from a short lead-in within its own spot.
        game.resetPosition({ x, z: z + 2.5 })
        ride(30)
        if (!s.pickups[n].taken) issues.push([n, 'unreachable pickup'])
      }
      for (const [n, r] of park.rails.entries()) {
        if (!Object.values(r).every(Number.isFinite)) issues.push([n, 'bad rail'])
        for (let j = 0; j <= 10; j++) {
          const a = j / 10
          const x = (1 - a) * r.x1 + a * r.x2,
            z = (1 - a) * r.z1 + a * r.z2,
            y = (1 - a) * r.y1 + a * r.y2
          if (!park.props.indoorRails.has(r)) {
            for (const b of park.props.rooms)
              if (Math.abs(b.x - x) < b.w / 2 + 0.4 && Math.abs(b.z - z) < b.d / 2 + 1)
                issues.push([n, 'rail crosses room', x, z])
          }
          if (park.heightAt(x, z) > y + 0.08) issues.push([n, 'buried rail', x, z])
        }
      }
      const types = new Set(park.spots.map((spot) => spot.type))
      for (const type of types) {
        if (!park.features.some((f) => f.type === type)) issues.push([type, 'missing geometry'])
      }
      // Flat ground can still be part of a pipe. Check full footprints, including
      // benches, against the rotated bounds of every other feature.
      const { rooms, stacks, tables } = park.props
      const checkPlacement = (obj, kind, allowed) => {
        const { x, z, w, d } = obj
        if (![x, z, w, d].every(Number.isFinite)) throw Error('Missing ' + kind + ' footprint')
        const spot = park.spots[spotAt(x, z)]
        if (allowed && !allowed.includes(spot.type)) issues.push([kind, 'unexpected spot', spot.name])
        for (const f of park.features) {
          if (kind === 'table' && f.type === 'picnic') continue
          const c = Math.abs(Math.cos(f.angle)), a = Math.abs(Math.sin(f.angle))
          if (Math.abs(x - f.x) < (w + f.w * c + f.d * a) / 2 + 1 &&
              Math.abs(z - f.z) < (d + f.w * a + f.d * c) / 2 + 1)
            issues.push([kind, 'too close to', f.type, x, z])
        }
      }
      for (const room of rooms) checkPlacement(room, 'room')
      for (const stack of stacks)
        checkPlacement(stack, 'crate', stack.hasShutter ? null : ['car', 'container', 'rooftop'])
      for (const table of tables) checkPlacement(table, 'table', ['picnic', 'fountain'])

      // Coast through the old obstacle positions and both exits of the crosswise pipe.
      for (const x of [-3, 0, 3, 4]) {
        game.resetPosition({ x, z: 16 })
        ride(145, x === 0 ? new Set(['KeyL']) : cruise)
        if (s.z > 0 || Math.cos(s.yaw) < 0 || s.y !== 0 || s.combo) issues.push(['blocked halfpipe', x, s.z])
      }
      const cross = park.features.find((f) => f.type === 'pipe' && Math.abs(f.angle - Math.PI / 2) < 1e-6)
      for (const dir of [-1, 1]) {
        if (Math.abs(cross.x + dir * 30) > maxX) continue
        for (const offset of [-6, 6]) {
          game.resetPosition({ x: cross.x + dir * 16, z: cross.z + offset, yaw: dir * Math.PI / 2 })
          ride(110)
          if (dir * (s.x - cross.x) < 28) issues.push(['blocked pipe exit', dir, offset])
        }
      }
      if (stacks.some((item) => item.broken)) issues.push(['unexpected crate hit'])
      for (const type of ['picnic', 'fountain']) {
        const spot = park.spots.find((p) => p.type === type)
        const outer = tables.filter((t) => park.spots[spotAt(t.x, t.z)] === spot && Math.abs(t.x - spot.x) >= 8)
        if (outer.length < 2) issues.push([type, 'missing plaza tables'])
        for (const table of outer) {
          for (const dir of [-1, 1]) {
            const z = table.z + dir * (table.d / 2 + 2)
            game.resetPosition({ x: table.x, z, yaw: dir > 0 ? 0 : Math.PI })
            ride(24, new Set(['KeyL']))
            if (s.mode !== 'grind' || s.y < 0.8) issues.push([type, 'table grind', s.mode, s.y])
          }
        }
      }
      const loose = stacks.find((stack) => stack.rows === 1)
      game.resetPosition({ x: loose.x, z: loose.z + 3 })
      ride(1, new Set(['KeyJ']))
      ride(32)
      if (loose.broken) issues.push(['crate broken from above'])
      game.resetPosition({ x: loose.x, z: loose.z + 3 })
      const initialScore = s.score
      ride(32)
      if (!loose.broken || s.score !== initialScore + 100) issues.push(['missed crate'])
      if (rooms.length !== 2 || s.discovered.size) issues.push(['initial rooms', s.discovered.size])
      for (const room of rooms) {
        const { x, z, w, d, window, name } = room
        const entry = z + d / 2
        const outside = { x, z: window.z - 3, yaw: Math.PI }
        const score = s.score
        game.resetPosition(outside)
        ride(1, new Set(['KeyJ']))
        ride(38)
        if (window.broken || s.z >= window.z || s.discovered.has(room)) issues.push([name, 'outside jump'])
        game.resetPosition({ x: x - w / 2 - 2, z, yaw: Math.PI / 2 })
        ride(27)
        if (s.x >= x - w / 2 || s.discovered.has(room)) issues.push([name, 'side entry'])
        game.resetPosition({ x, z: entry + 5 })
        ride(60)
        if (s.room !== room || !s.discovered.has(room) || s.score !== score + 1100)
          issues.push([name, 'hidden entrance', s.z, s.score - score])
        ride(180)
        if (window.broken || s.z <= window.z || Math.cos(s.yaw) > 0) issues.push([name, 'rolled through'])
        game.resetPosition({ x, z: entry + 5 })
        ride(180)
        ride(10, new Set(['Space']))
        ride(35)
        if (!window.broken || window.pane.visible || s.z >= window.z || s.score !== score + 1600)
          issues.push([name, 'ollie out', s.mode, s.z, s.score - score])
        game.resetPosition(outside)
        ride(40)
        if (s.room !== room || s.score !== score + 1600) issues.push([name, 'shortcut or repeat credit'])
        game.resetPosition({ x: x - 1.6, z: z + 8 })
        ride(70, new Set(['KeyL']))
        if (s.mode !== 'grind' || s.multiplier !== 1 || s.z > z + 1)
          issues.push([name, 'indoor rail', s.mode, s.z])
      }
      // Bank each remaining objective on its obstacle. Ride from a short
      // approach where the target is off the standard fast-travel line.
      const keys = (...codes) => new Set(codes)
      for (const [n, spot] of park.spots.entries()) {
        const { x, z, type, spawn } = spot
        const f = park.features.find((f) => f.type === type && spotAt(f.x, f.z) === n)
        game.resetPosition(spawn)
        banked.clear()
        if (n === 12) {
          ride(1, keys('KeyJ'))
          ride(61, keys('KeyI'))
          ride(1, keys('KeyK'))
        } else if (['pipe', 'bowl', 'cradle'].includes(type)) {
          game.resetPosition(type === 'cradle' ? spawn : { x: f.x, z: f.z, yaw: f.angle + Math.PI / 2 })
          for (let j = 0; j < 300 && s.mode !== 'air'; j++) ride(1)
          ride(1, keys('KeyK'))
        } else if (['wave', 'pump', 'ditch'].includes(type)) {
          ride(type === 'pump' ? 61 : 84)
          ride(30, keys('KeyI'))
        } else if (['volcano', 'spine', 'snake', 'pyramid'].includes(type)) {
          if (type === 'volcano') ride(190)
          else if (type === 'spine') {
            for (let j = 0; j < 230 && s.mode !== 'air'; j++) ride(1)
          } else ride(140)
          if (type === 'pyramid') ride(29, keys('KeyJ', 'KeyA'))
          else ride(1, keys(type === 'snake' ? 'KeyJ' : 'KeyK'))
        } else if (['deck', 'stairs', 'picnic', 'fountain', 'container', 'rainbow'].includes(type)) {
          if (type === 'picnic') {
            ride(1, keys('KeyK'))
            ride(100)
            if (s.cleared.has(n) || !banked.has('Indy')) issues.push(['flat grab counted as table grind'])
            game.resetPosition({ x: x + 18.7, z: z + ((n + index) % 2 ? -7 : 7) })
            ride(20, keys('KeyL'))
            ride(90)
            if (s.cleared.has(n) || !banked.has('50-50')) issues.push(['side rail counted as table grind'])
            game.resetPosition(spawn)
          }
          if (type === 'deck') {
            const { yaw } = spawn
            const c = Math.cos(yaw), s = Math.sin(yaw)
            game.resetPosition({ x: x + 3.4 * c - 7 * s, z: z + 3.4 * s + 7 * c, yaw })
          }
          if (type === 'stairs') game.resetPosition({ x: f.x, z: f.z, yaw: f.angle })
          if (type === 'fountain') game.resetPosition({ x: x + 8, z: z + 22 })
          if (type === 'container') game.resetPosition({ x: x + 1.2, z: z + 2 })
          for (let j = 0; j < 180 && s.mode !== 'grind'; j++) ride(1, keys('KeyL'))
          ride(15, keys('KeyL'))
        } else continue // Stunts were exercised in both the push and coast checks above.
        ride(205)
        if (!s.cleared.has(n)) issues.push(['uncleared', spot.name, spot.goal, ...banked, s.x, s.z, s.mode])
      }
      const stats = {
        passive,
        goals: s.cleared.size,
        types: types.size,
        index,
        area: (maxX - minX) * (maxZ - minZ),
        features: park.features.length,
        rails: park.rails.length,
        rooms: s.discovered.size,
        visited: s.visited.size,
        stars: s.stars,
        cruised,
        issues,
      }

      // Pop *before* the automatic lip launch. Measure the first touchdown
      // in the feature's own frame, so a later turn outside cannot pass.
      const push = keys('KeyW')
      const charge = keys('KeyW', 'Space')
      const jumps = [
        ['ollie', charge, push],
        ['hold', charge, null],
        ['flip', cruise, keys('KeyJ')],
        ['diagonal', push, keys('KeyW', 'KeyK')],
      ]
      for (const f of park.features.filter((f) => ['pipe', 'bowl', 'cradle'].includes(f.type))) {
        const cradle = f.type === 'cradle'
        const z = cradle ? f.z + 9 : f.z
        const yaw = cradle ? 0 : f.angle + Math.PI / 2
        const nx = Math.sin(yaw), nz = -Math.cos(yaw)
        const lip = cradle ? 12.2 : f.w * 0.32
        const along = () => (s.z - z) * nx - (s.x - f.x) * nz
        const across = () => (s.x - f.x) * nx + (s.z - z) * nz
        const depth = cradle ? lip : f.d * 0.32
        const radius = () => Math.hypot(across() / lip, f.type === 'pipe' ? 0 : along() / depth)
        for (const [move, approach, pop] of jumps) {
          const reverse = !cradle && move === 'flip'
          const side = reverse ? -1 : 1
          const offset = move === 'diagonal' ? 0.82 * lip * Math.tan(0.4) : 0
          game.resetPosition({
            x: f.x + nz * offset, z: z - nx * offset,
            yaw: yaw + (reverse ? Math.PI : offset ? 0.4 : 0),
          })
          for (let n = 0; n < 120 && side * across() < 0.82 * lip && s.mode === 'ride'; n++)
            ride(1, approach)
          const start = along()
          const height = s.y
          if (pop) ride(1, pop)
          else {
            for (let n = 0; n < 45 && s.mode === 'ride'; n++) ride(1, approach)
          }
          let apex = s.y, hidden = false
          for (let n = 0; n < 150 && s.mode === 'air'; n++) {
            ride(1, move === 'flip' ? cruise : push)
            apex = Math.max(apex, s.y)
            // Include the touchdown frame. The camera can be clear of the
            // wall while the top of the coping still obscures the deck.
            if (s.vy > 0 || hidden) continue
            const lens = camera.position
            for (let i = 1; i <= 16; i++) {
              const t = i / 17
              const ground = park.heightAt(s.x + (lens.x - s.x) * t, s.z + (lens.z - s.z) * t)
              if (ground >= (s.y + 0.05) * (1 - t) + lens.y * t) {
                issues.push([f.type, f.x, f.z, move, 'deck hidden on descent', n, t])
                hidden = true
                break
              }
            }
          }
          const touchdown = radius()
          const failure = [f.type, f.x, f.z, move]
          if (s.mode !== 'ride' || apex < height + 0.9 || touchdown >= 1 || side * across() <= 0 || s.y < 0.1)
            issues.push([...failure, 'missed transition', s.mode, touchdown, s.y, apex])
          if ((move === 'flip' || move === 'diagonal') && !s.tricks.includes('Vert Air'))
            issues.push([...failure, 'missed vert credit'])
          if (move === 'diagonal' && along() - start < 0.6)
            issues.push([...failure, 'lost tangential speed'])
          ride(6)
          if (radius() >= touchdown || s.speed < 3) issues.push([...failure, 'failed to roll back in'])
        }
        game.resetPosition({ x: f.x, z, yaw })
        ride(90, push)
        if (across() <= lip) issues.push([f.type, 'blocked push exit', f.x, f.z])
        // Stress the ends of the wall and nearly tangential approaches.
        function checkGrab(u, v, turn, speed) {
          game.resetPosition({ x: f.x + nx * u - nz * v, z: z + nz * u + nx * v, yaw: yaw + turn })
          s.speed = speed
          ride(1, keys('KeyW', 'KeyK'))
          let outermost = radius()
          for (let n = 0; n < 150 && s.mode === 'air'; n++) {
            ride(1, push)
            outermost = Math.max(outermost, radius())
          }
          if (s.mode !== 'ride' || !s.tricks.includes('Vert Air') || outermost >= 1 || s.y < 0.1)
            issues.push(['escaped wall grab', f.type, f.x, f.z, u, v, outermost, s.mode])
          if (f.type === 'bowl' && along() - v <= 1) issues.push(['stalled rim grab', f.x, f.z])
          const touchdown = radius()
          ride(6)
          if (radius() >= touchdown) issues.push(['grab rolled outward', f.type, f.x, f.z, u, v])
        }
        if (f.type === 'pipe') {
          const flat = f.d / 2 - Math.min(1.5 * f.h, 0.24 * f.d)
          for (const v of [flat - 0.1, flat + 0.1]) checkGrab(f.w / 4, v, 0, 12)
          game.resetPosition({ x: f.x, z, yaw: yaw + 0.55 })
          const grind = keys('KeyL')
          for (let n = 0; n < 140 && s.mode === 'ride'; n++) ride(1, grind)
          if (s.mode !== 'grind') issues.push(['missed coping grind', f.x, f.z])
        }
        if (f.type === 'bowl') {
          checkGrab(0.639 * f.w / 2, 0, 1.5, 13.5)
          // Charge on the flat, then release before touching the transition.
          game.resetPosition({ x: f.x - 0.3 * lip * nx, z: z - 0.3 * lip * nz, yaw })
          for (let n = 0; n < 90 && across() < 0.31 * lip; n++) ride(1, charge)
          ride(1, push)
          if (s.mode !== 'air') issues.push(['missed flat pop', f.x, f.z])
          for (let n = 0; n < 150 && s.mode === 'air'; n++) ride(1, push)
          if (s.mode !== 'ride' || radius() >= 1) issues.push(['early bowl pop escaped', f.x, f.z, radius()])
        }
        if (cradle) {
          const wing = 35 * Math.PI / 180
          checkGrab(9.8 * Math.sin(wing), 9.8 * Math.cos(wing), Math.PI / 2 - wing, 13.5)
        } else {
          // Drop down from just under the coping. The first launch must
          // be on the opposite wall, then continue alternating sides.
          game.resetPosition({ x: f.x + nx * lip * 0.998, z: z + nz * lip * 0.998, yaw: yaw + Math.PI })
          s.speed = 13.5
          let airs = 0
          for (let n = 0; n < 900 && airs < 3; n++) {
            const rolling = s.mode === 'ride'
            ride(1)
            if (radius() >= 1 || s.mode === 'bail') break
            if (rolling && s.mode === 'air') {
              if (across() * (airs % 2 ? 1 : -1) < 0.8 * lip) break
              airs++
            }
          }
          if (airs !== 3) issues.push(['broken drop-in line', f.type, f.x, f.z, airs])
        }
      }
      // Compare the same launch at cruise and full push in each park.
      // No state injection for speed or charge. Only prime the special meter.
      const pipe = park.features.find((f) => f.type === 'pipe' && spotAt(f.x, f.z) === 12)
      const mega = park.spots.find((spot) => spot.type === 'mega')
      const quarter = park.features.find((f) => f.type === 'quarter' && f.x > 120 && Math.abs(f.z) < 12)
      function airLine(kind, fast, combo) {
        const start = kind === 'pipe' ? { x: pipe.x, z: pipe.z, yaw: Math.PI / 2 }
          : kind === 'quarter' ? { x: quarter.x - 12, z: quarter.z + 10, yaw: Math.PI / 2 } : mega.spawn
        game.resetPosition(start)
        banked.clear()
        s.special = combo ? 1 : 0
        const approach = fast ? charge : keys('Space')
        for (let n = 0; n < 240 && s.mode === 'ride'; n++) ride(1, approach)
        if (s.mode !== 'air' || s.vy < 6) issues.push([kind, 'missed charged launch', s.vy])
        const speed = s.speed, launch = s.y
        let apex = launch, frames = 0
        while (s.mode === 'air' && frames < 180) {
          const input = keys('KeyK')
          if (combo && frames < 55) input.add('KeyD')
          if (combo && frames === 38) input.add('KeyU')
          ride(1, input)
          if (frames === 35 && s.trick !== (combo ? 'Method' : 'Indy'))
            issues.push([kind, 'grab ended while held', s.trick])
          apex = Math.max(apex, s.y)
          frames++
        }
        if (s.mode !== 'ride') issues.push([kind, 'failed landing', s.mode])
        if (kind !== 'mega' && (Math.sin(s.yaw) > -0.9 || s.y < 0.1))
          issues.push([kind, 'missed reentry', s.y, s.yaw])
        ride(24)
        const expected = combo ? ['Method', 'BS 360°', ['Laser Flip', 'Rocket Air', 'Impossible'][index]]
          : ['Indy']
        if (kind !== 'mega') expected.push('Vert Air')
        else if (fast) expected.push('Mega Gap')
        if (expected.some((name) => !banked.has(name)) || s.special >= 1)
          issues.push([kind, 'missing air line', expected, ...banked])
        return { speed, height: apex - launch, frames }
      }
      stats.airs = {}
      for (const kind of ['pipe', 'quarter', 'mega']) {
        const slow = airLine(kind, false, false)
        const fast = airLine(kind, true, true)
        stats.airs[kind] = [slow, fast].map(({ speed, height, frames }) =>
          [speed, height, frames / 60].map((v) => Number(v.toFixed(2))).join(' / '))
        if (fast.height < slow.height + 1.2 || fast.frames < slow.frames + 8 || fast.frames < 90)
          issues.push([kind, 'insufficient speed response', slow, fast])
      }
      bonus.dispose()
      game.dispose()
      park.dispose()
      return stats
    }, i)
    console.log(result)
    assert.equal(result.types, 20)
    assert.equal(result.area, 20 * 50 * 76)
    assert.equal(result.visited, 25)
    assert.equal(result.stars, 25)
    assert.deepEqual(result.issues, [])
    assert.equal(result.goals, 25)
  }
} finally {
  await browser.close()
  await server.close()
}
