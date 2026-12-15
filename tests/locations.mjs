import { chromium } from 'playwright'
import { createServer } from 'vite'
import assert from 'node:assert/strict'
import { windClock } from '../src/windArt.js'

// A second installation must share both the current pose and elapsed time
// without losing the underlying ride's frame or changing its receiver.
{
  const ride = {
    phase: 7,
    getFrame() { return this.phase },
    setFrame(phase) { this.phase = phase },
  }
  const park = { ride, animated: [] }
  const poses = []
  windClock(park, time => { poses[0] = time })
  const tick = dt => park.animated.forEach(update => update(dt))
  tick(.5)
  const frame = ride.getFrame()
  windClock(park, time => { poses[1] = time })
  assert.deepEqual(poses, [.5, .5])
  ride.phase = 8
  tick(.25)
  assert.deepEqual(poses, [.75, .75])
  assert.deepEqual(ride.getFrame(), [.75, 8])
  ride.setFrame(frame)
  tick(0)
  assert.deepEqual(poses, [.5, .5])
  assert.equal(ride.phase, 7)
}

const server = await createServer({ server: { host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const failures = []
try {
  for (const location of [3, 4, 5]) {
    const page = await browser.newPage()
    await page.goto(server.resolvedUrls.local[0])
    const result = await page.evaluate(async (location) => {
      const { createPark } = await import('/src/parks.js')
      const { loadMaps } = await import('/src/lighting.js')
      const { createGame } = await import('/src/physics.js')
      const { createBonuses } = await import('/src/bonuses.js')
      const { spotAt } = await import('/src/districts.js')
      const { PerspectiveCamera, Group } = await import('/tests/three.js')
      const park = createPark(location, await loadMaps(location))
      const camera = new PerspectiveCamera(61, 1, .08, 490)
      const events = new Set()
      const game = createGame(park, { root: new Group(), update() {} }, camera, 0,
        (name, detail) => { if (name === 'bank') for (const trick of detail.tricks) events.add(trick) })
      const state = game.state
      const bonus = createBonuses(park, location, state, () => {})
      const issues = []
      const ride = (count, ...keys) => {
        const input = new Set(keys)
        for (let j = 0; j < count; j++) {
          game.update(1/60, input)
          bonus.update(1/60, camera)
          if (!Number.isFinite(state.x + state.y + state.z + camera.position.y)) throw Error('Invalid position')
        }
      }
      const opener = park.spots[12]
      if (park.spots.length !== 25 || park.props.rooms.length !== 2 ||
          opener.type !== ['picnic','container','car'][location-3] || park.spawn.z !== opener.spawn.z)
        issues.push('Bad course layout')
      for (const [i, spot] of park.spots.entries()) {
        const { x, z } = spot.spawn
        game.resetPosition(spot.spawn)
        if (state.y > .01 || spotAt(x,z) !== i || spotAt(...spot.star) !== i) issues.push([i,'spawn or star'])
        events.clear()
        ride(430,'KeyW')
        const stunt = { car: 'Car Hop', rooftop: 'Roof Transfer', loop: 'Full Loop', mega: 'Mega Gap' }[spot.type]
        if (stunt && !events.has(stunt)) issues.push([i,stunt,...events])
        if (i >= 5 && spot.z - state.z < 31) issues.push([i,spot.type,'blocked',state.x,state.z])
        const star = state.pickups[i]
        star.star.visible = true
        star.taken = false
        game.resetPosition({ x: star.x, z: star.z + 2.5 })
        ride(30)
        if (!star.taken) issues.push([i,'unreachable star'])
      }
      for (const rail of park.rails) {
        for (let i=0; i<=10; i++) {
          const at = axis => rail[axis+'1'] + i/10 * (rail[axis+'2'] - rail[axis+'1'])
          const x = at('x'), y = at('y'), z = at('z')
          if (!Number.isFinite(x+y+z) || park.heightAt(x,z) > y + .08) {
            issues.push(['buried rail',x,y,z])
            break
          }
          if (!park.props.indoorRails.has(rail) && park.props.rooms.some(room =>
            Math.abs(x-room.x)<room.w/2+.4 && Math.abs(z-room.z)<room.d/2+1)) {
            issues.push(['rail through room',x,z])
            break
          }
        }
      }
      // Land an actual trick on every new type. Unrelated rails must not clear it.
      const lines = {
        bleachers: [2.55,14,'KeyL'], court:[6,12,'KeyL'], hurdles:[0,4,'KeyJ'],
        conveyor: [0,5,'KeyI'], pallets:[0,2,'KeyK'], girders:[0,17,'KeyL'],
        curb:[3.5,7,'KeyL'], subway:[2.82,16,'KeyL'], hydrants:[0,5,'KeyJ'],
      }
      let goals = 0
      for (const [i, spot] of park.spots.entries()) {
        const line = lines[spot.type]
        if (!line) continue
        const [dx,dz,key] = line
        state.cleared.delete(i)
        if (spot.meetsGoal({grindRails: new Set([{}]),tricks:[],trickPositions:[]})) issues.push([i,'false goal'])
        game.resetPosition({ x:spot.x+dx, z:spot.z+dz })
        events.clear()
        ride(key === 'KeyL' ? 64 : 22, key)
        ride(105)
        if (!state.cleared.has(i)) issues.push([i,spot.type,'goal failed',...events])
        else goals++
        if (spot.type === 'bleachers') {
          state.cleared.delete(i)
          game.resetPosition({x:spot.x+12,z:spot.z+14})
          events.clear()
          ride(64, 'KeyL')
          ride(105)
          if (!events.has('50-50') || state.cleared.has(i)) issues.push([i, 'unrelated flatbar', ...events])
        }
        if (spot.type === 'conveyor' || spot.type === 'pallets') {
          const belt = spot.type === 'conveyor'
          // Verify the outer lanes, the painted pickup lane and the empty aisle.
          for (const side of [-1, 1, 0]) {
            state.cleared.delete(i)
            const offset = side ? side * (belt ? 8 : 5.5) : 3.5
            game.resetPosition({ x: spot.x + offset, z: spot.z + (belt ? 3 : 6) * side + 2 })
            ride(22, key)
            ride(105)
            if (state.cleared.has(i) !== Boolean(side)) issues.push([i, 'side goal', offset, ...state.tricks])
          }
        }
      }
      if (location === 5) {
        // A hydrant is low enough to clear. Tall post steering would drag
        // even an airborne board sideways. Test both contacts at the west curb.
        const x = -77.9, z = -106.65
        game.resetPosition({ x, z: z + 2.75 })
        ride(1, 'KeyJ')
        ride(30)
        if (state.z >= z || Math.abs(state.x-x) > .01) issues.push(['hydrant jump', state.x, state.z])
        game.resetPosition({ x, z: z + 2.75 })
        ride(31)
        if (state.z < z + .2) issues.push(['hydrant collision', state.x, state.z])
      }
      const result = { location, spots:park.spots.length, rails:park.rails.length, goals, issues }
      bonus.dispose()
      game.dispose()
      park.dispose()
      return result
    }, location)
    console.log(JSON.stringify(result))
    failures.push(...result.issues)
    await page.close()
  }
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
  await server.close()
}
