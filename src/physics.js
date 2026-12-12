import { createObstacles } from './obstacles.js'
import { grinds } from './grinds.js'
import { cadence, footPlant, pushWeight } from './stride.js'
import { boardShadow } from './boardShadow.js'
import { loopPoint, loopRadius } from './stunts.js'
import { enterLoop, guardLoop } from './loopEntry.js'
import { spotAt } from './districts.js'
import * as THREE from 'three'

const { sin, cos, atan2, abs, min, max, PI, round } = Math
const clamp = (n, low, high) => min(high, max(low, n))
const smooth = (from, to, rate, dt) => to + (from - to) * Math.exp(-rate * dt)
const angle = (a) => atan2(sin(a), cos(a))
const gravity = 21
const flip = ['Kickflip', 'Heelflip', 'Pop Shove-It', 'Hardflip', 'Varial Flip']
const grab = ['Indy', 'Nosegrab', 'Tailgrab', 'Melon', 'Method']
const specials = ['Laser Flip', 'Rocket Air', 'Impossible']

export function createGame(park, skater, camera, skaterIndex = 0, onEvent = () => {}) {
  const { spawn, bounds, heightAt, rails } = park
  const { root } = skater
  const obstacles = createObstacles(park)
  const topSpeed = [13.5, 15, 12.8][skaterIndex]
  const popBonus = [0.25, 0.75, 0][skaterIndex]
  const trickSpeed = [1.07, 1, 1.2][skaterIndex]
  const balanceDifficulty = [0.92, 1, 0.76][skaterIndex]
  const shadow = boardShadow()
  park.scene.add(root, shadow)
  const state = {
    visited: new Set(),
    cleared: new Set(),
    discovered: new Set(),
    room: null,
    time: 0,
    score: 0,
    bestCombo: 0,
    lastCombo: 0,
    base: 0,
    multiplier: 0,
    combo: 0,
    tricks: [],
    trickPositions: [],
    grindRails: new Set(),
    overtime: false,
    landed: 0,
    bails: 0,
    special: 0,
    balance: 0,
    charge: 0,
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    vy: 0,
    mode: 'ride',
    trick: '',
  }
  const s = state
  const loopOrigin = park.features?.find((f) => f.type === 'loop')?.origin
  const endpoints = new Map()
  const endKey = (r, n) => [r['x' + n], r['y' + n], r['z' + n]].map((v) => Math.round(v * 100)).join(',')
  for (const r of rails)
    for (const n of [1, 2]) {
      const key = endKey(r, n)
      if (!endpoints.has(key)) endpoints.set(key, [])
      endpoints.get(key).push({ r, n })
    }
  const gaps = {
    mega: [6.5, 4.4, 'Mega Gap', 750],
    rooftop: [2.1, 9.5, 'Roof Transfer', 450],
    car: [2.1, 2, 'Car Hop', 350],
  }
  const gapFeatures = park.features?.filter((f) => gaps[f.type]) || []
  let loop, gap
  // Follow the helical running surface at a speed determined by entry energy.
  // Ground-based height lookups alone cannot describe the inverted section.
  function tryLoop() {
    loop = enterLoop(s, loopOrigin, brake)
    if (!loop) return false
    const { dir } = loop
    s.trick = ''
    s.balance = 0
    s.mode = 'loop'
    s.yaw = dir === 1 ? 0 : PI
    s.charge = turn = pushCycle = 0
    chargeHeld = false
    onEvent('jump', {})
    return true
  }

  function rideLoop(dt) {
    const { dir, x, z, energy, offset } = loop
    const t = loop.t,
      p = t / (2 * PI)
    const sweep = (6 * p * (1 - p)) / (2 * PI)
    s.speed = Math.sqrt(max(1, energy - 2 * gravity * s.y))
    const length = Math.hypot(9 * sweep, loopRadius * sin(t), loopRadius * cos(t) + 8 * sweep)
    loop.t = min(2 * PI, t + (dt * s.speed) / length)
    const a = dir === 1 ? loop.t : 2 * PI - loop.t
    ;[s.x, s.y, s.z] = loopPoint(x, z, a, offset)
    if (loop.t === 2 * PI) {
      s.mode = 'ride'
      s.speed = 17
      pitch = bank = 0
      loop = null
      cameraYaw = s.yaw
      cameraHeight = 2.65
      cameraY = 0
      add('Full Loop', 1000)
      landingSpot = spotAt(s.x, s.z)
      linkPop = true
      bankDelay = 0.65
      onEvent('land', { impact: 0.8 })
    }
  }

  let previous = new Set(),
    direction,
    steer,
    brake,
    push,
    wantManual,
    wantRail,
    charging,
    pop,
    action
  let grindChoice, selectionSteer, liningUp, approachSide, dismount
  let impactAge, impact, bumpDelay
  let age, launchSpeed, trickTime, trickLength, airTricks, spin, spinCount, rail, railDelay
  let turn, pitch, bank, landing, pushCycle, airPitch, chargeHeld, bankDelay
  let vert, cameraYaw, cameraHeight, cameraY, grindLift, velocity, balanceTime, specialUsed
  let grindX, grindZ, revert, popScored, queued, landingSpot
  let launchY, flail, fallTime, fallSide, fallImpact, falling, slideTime, slideSpeed
  let linkPop, manualLocked, airSpeed, returnWall, grabHeld, grabbing
  let pose, epoch = 0

  function clearCombo() {
    s.base = s.multiplier = s.combo = bankDelay = 0
    landingSpot = null
    s.tricks = []
    s.trickPositions = []
    s.grindRails.clear()
    linkPop = false
    specialUsed = false
  }

  function resetPosition(target = spawn) {
    epoch++
    clearCombo()
    loop = gap = null
    s.x = target.x
    s.z = target.z
    s.room = null
    s.visited.add(spotAt(s.x, s.z))
    s.y = heightAt(s.x, s.z)
    s.yaw = target.yaw || 0
    s.mode = 'ride'
    s.speed = 6.5
    s.vy = s.charge = s.balance = 0
    s.trick = ''
    vert = rail = queued = null
    chargeHeld = false
    age = turn = pitch = bank = landing = pushCycle = spin = spinCount = 0
    railDelay = grindLift = grindX = grindZ = revert = velocity = balanceTime = 0
    residual = settle = 0
    falling = false
    launchY = flail = fallTime = fallImpact = slideTime = slideSpeed = 0
    fallSide = 1
    cameraYaw = s.yaw
    cameraY = s.y
    bumpDelay = 0
    impactAge = 1
    impact = 0
    cameraHeight = 2.04
    selectionSteer = dismount = 0
    manualLocked = false
    returnWall = false
    previous.clear()
    draw(0)
  }

  function trickValue(name, points) {
    // Repeated tricks in a single line have diminishing returns.
    let repeats = 0
    for (const trick of s.tricks) if (name === trick) repeats++
    return round(points / (1 + repeats * 0.5))
  }

  function add(name, points) {
    const value = trickValue(name, points)
    s.tricks.push(name)
    s.trickPositions.push({ x: s.x, y: s.y, z: s.z, speed: s.speed })
    s.base += value
    s.multiplier++
    s.combo = s.base * s.multiplier
    onEvent('trick', { name, points: value })
  }

  function cashIn() {
    if (!s.combo) return
    s.score += s.combo
    s.lastCombo = s.combo
    s.bestCombo = max(s.bestCombo, s.combo)
    s.landed += s.tricks.length
    const ready = s.special >= 1
    if (!specialUsed) s.special = min(1, s.special + min(0.6, s.combo / 5200))
    const here = landingSpot ?? spotAt(s.x, s.z)
    if (!s.cleared.has(here) && park.spots?.[here].meetsGoal(s)) {
      s.cleared.add(here)
      s.score += 1000
      onEvent('goal', { points: 1000, spot: here })
    }
    onEvent('bank', { points: s.combo, tricks: s.tricks, multiplier: s.multiplier })
    if (s.special >= 1 && !ready) onEvent('ready', {})
    clearCombo()
    s.balance = balanceTime = 0
  }

  // Carry the residual rotation into landing, rail lock or fall. The
  // camera follows the line of travel while the board settles beneath it.
  let residual = 0,
    settle = 0
  function finishSpin(delta = 0) {
    residual = revert = angle(spin + revert - delta)
    settle = 0
    spin = 0
  }

  function bail(reason) {
    const drop = max(0, s.y - heightAt(s.x, s.z))
    falling = drop > 0.02
    // A rail catch may have interrupted a previous drop.
    if (falling) fallTime = flail = 0
    fallSide = Math.sign(s.balance || spin) || fallSide
    slideTime = 0
    slideSpeed = rail ? fallSide * min(4.2, 2.2 + drop) : 0
    // Carry the tangent of the grind into free flight. A failed trick
    // already reached the ground, so use its incoming speed for the hit.
    if (rail) s.vy = s.speed * (rail.r.y2 - rail.r.y1) * rail.rate
    const hitSpeed = Math.sqrt(s.vy ** 2 + 2 * gravity * drop)
    fallImpact = min(1, Math.hypot(hitSpeed, s.speed * 0.65) / 14)
    if (!falling) s.vy = 0
    finishSpin()
    gap = null
    manualLocked = wantManual
    onEvent('bail', { points: s.combo, tricks: s.tricks, reason, airborne: falling })
    clearCombo()
    s.mode = 'bail'
    s.bails++
    s.special *= 0.5
    s.trick = ''
    s.balance = spin = age = balanceTime = s.charge = 0
    vert = rail = queued = null
    chargeHeld = false
  }

  function recoveryDuration() {
    return 1.05 + 0.28 * fallImpact
  }

  function bailStep(dt) {
    if (!falling) {
      // Sliding friction acts only after contact, including a second
      // drop if the rider skids over the edge of a platform.
      s.speed *= Math.exp(-4.7 * dt)
      slideSpeed *= Math.exp(-6 * dt)
    }
    const dx = sin(s.yaw), dz = -cos(s.yaw)
    move(
      clamp(s.x + (dx * s.speed - dz * slideSpeed) * dt, bounds.minX + 0.5, bounds.maxX - 0.5),
      clamp(s.z + (dz * s.speed + dx * slideSpeed) * dt, bounds.minZ + 0.5, bounds.maxZ - 0.5),
      dt,
    )
    const ground = heightAt(s.x, s.z)
    if (!falling && s.y - ground > 0.18) {
      falling = true
      slideTime = fallTime = 0
    }
    if (falling) {
      fallTime += dt
      s.vy -= gravity * dt
      s.y += s.vy * dt
      flail = smooth(flail, min(1, fallTime * 6), 22, dt)
      if (s.y > ground) return
      falling = false
      fallImpact = min(1, Math.hypot(s.vy, s.speed * 0.65) / 14)
      s.vy = 0
      onEvent('fallImpact', { impact: fallImpact })
    }
    flail = 0
    s.y = ground
    slideTime += dt
    if (slideTime >= recoveryDuration()) {
      s.mode = 'ride'
      s.speed = 5.2
      age = 0
    }
  }

  // Resolve the approach into speed up the transition and speed along it.
  // Near the coping, lift replaces almost all outward travel. Lower pops
  // carry farther up the face before turning back down under gravity.
  function wallAir({ nx, nz, radius, rise, room }, v) {
    const dx = sin(s.yaw), dz = -cos(s.yaw)
    const normal = s.speed * max(0, dx * nx + dz * nz)
    const tangent = s.speed * (dz * nx - dx * nz)
    // The curve redirects the across-wall kinetic energy upwards. A
    // loaded extension at the lip adds impulse, strongest on a steep face.
    const up = normal * rise
    const lift = Math.hypot(v, up) + 0.25 * s.charge * up
    const duration = 2 * lift / gravity
    const carry = clamp(tangent * duration * 0.76, -0.52 * radius, 0.52 * radius)
    // A straight tangent misses a curved wall. Aim along a chord instead
    // and rotate the ride-away heading with the local normal.
    const bend = Math.asin(carry / radius)
    const inset = carry * Math.tan(bend / 2) + rise * 0.94
    const sweep = min(room * 0.85, normal * duration * 0.14)
    // Leave enough inward speed to carve away even on a glancing air.
    const back = max(normal, abs(tangent) * 0.62)
    const out = atan2(-back * nx - tangent * nz, back * nz - tangent * nx)
    vert = {
      start: s.yaw, delta: angle(out + bend - s.yaw), nx, nz,
      along: carry / duration, inward: inset / duration, sweep: 4 * sweep / duration,
    }
    return lift
  }

  // Read the surface behind the wheels, so the drop beyond a kicker
  // doesn't cancel its slope. Ignore steps and vertical platform edges.
  function takeoffGrade() {
    const dx = sin(s.yaw), dz = -cos(s.yaw)
    const mid = heightAt(s.x - 0.22 * dx, s.z - 0.22 * dz)
    const back = heightAt(s.x - 0.44 * dx, s.z - 0.44 * dz)
    return clamp(min(s.y - mid, mid - back) / 0.22, 0, 1.5)
  }

  function jump(v, intentional = true, side = 0, wall, ramp = false) {
    dismount = side
    if (s.mode === 'grind') railDelay = 0.24
    gap = null
    const dir = cos(s.yaw) > 0 ? 1 : -1
    for (const { type, x, z } of gapFeatures) {
      const [half, w, name, points] = gaps[type]
      const approach = dir * (s.z - z)
      if (abs(cos(s.yaw)) < 0.72 || abs(s.x - x) > w || approach < half - 0.2 || approach >= half + 8)
        continue
      gap = { x, z, dir, half, w, name, points }
      if (type === 'mega' && approach < half + 0.45) v = max(v, 6.8)
    }
    vert = rail = queued = null
    airSpeed = s.speed
    returnWall = false
    const fromSurface = intentional && s.mode !== 'grind' && !wantRail
    if (!wall && fromSurface && s.speed > 1)
      wall = park.transitionAt?.(s.x, s.z, sin(s.yaw), -cos(s.yaw), true)
    if (!wall && (ramp || fromSurface)) {
      // Project approach velocity onto the ramp tangent. The pop adds
      // vertical impulse without increasing forward speed in midair.
      const grade = takeoffGrade()
      if (grade > 0.08) {
        airSpeed = s.speed / Math.hypot(1, grade)
        v += airSpeed * grade * (1 + 0.25 * s.charge)
      }
    }
    if (wall?.distance != null) {
      // Let a long flat pop land on the rising face instead of sailing
      // through a low rim. Short jumps keep their full forward velocity.
      const energy = max(v * v * 0.4, v * v - 2 * gravity * (wall.height * 0.5 - s.y))
      airSpeed = min(s.speed, wall.distance * 0.85 * gravity / (v + Math.sqrt(energy)))
      returnWall = true
    } else if (wall) v = wallAir(wall, v)
    s.mode = 'air'
    s.trick = ''
    launchY = s.y
    fallTime = flail = 0
    fallSide = side || steer || 1
    launchSpeed = s.vy = v
    popScored = intentional
    airPitch = pitch
    airTricks = spin = spinCount = age = s.charge = s.balance = 0
    chargeHeld = false
    if (v > 4) onEvent('jump', {})
  }

  function tryTrick(type, variant = direction) {
    const isSpecial = type === 'special'
    if (isSpecial && s.special < 1) return
    // A held grab can always be handed off to a queued flip or special.
    if (s.mode === 'air' && s.trick) {
      if (grabbing || trickLength - trickTime < 0.16) queued = { type, variant }
      return
    }
    if (s.mode !== 'air') jump((isSpecial ? 10.8 : 8.55) + popBonus + 1.9 * s.charge)
    if (isSpecial) {
      s.special = 0
      specialUsed = true
      onEvent('special', {})
    }
    s.trick = isSpecial ? specials[skaterIndex] : (type === 'flip' ? flip : grab)[variant]
    trickLength = isSpecial ? 0.72 : (type === 'flip' ? 0.405 : 0.47) / trickSpeed
    grabbing = type === 'grab'
    trickTime = 0
    airTricks++
    add(s.trick, isSpecial ? 1450 : (type === 'flip' ? 220 : 265) + variant * 20)
  }

  function balanceMode(mode, name) {
    s.mode = mode
    // A quick re-press during the manual release window continues the
    // same balance attempt. It cannot add a multiplier or reset drift.
    if (mode === 'manual' && linkPop && s.tricks.at(-1)?.endsWith('Manual')) {
      s.trick = s.tricks.at(-1)
      age = 0
      return
    }
    s.trick = name
    s.balance = velocity = age = 0
    onEvent(mode, {})
    add(name, mode === 'grind' ? 200 : 90)
  }

  function balance(dt) {
    balanceTime += dt
    const difficulty = balanceDifficulty * (1 + balanceTime * 0.18)
    const drift = 0.83 * sin(2.3 * balanceTime + 0.4) + 0.42 * cos(4.3 * balanceTime)
    const correction = rail && selectionSteer ? 0 : steer
    velocity += dt * (difficulty * (s.balance * 2.7 + drift) + correction * 5.7 - velocity * 2.65)
    s.balance += velocity * dt
    if (abs(s.balance) >= 1) return bail('Lost balance')
    if (Math.floor(age * 10) > Math.floor((age - dt) * 10)) s.base += rail ? 35 : 14
    s.combo = s.base * s.multiplier
  }

  // Check the approach lane before reserving steering/braking for a
  // selection. For an actual catch, choose the nearest eligible edge
  // (both sides of a table can be within reach at the same time).
  function findRail(approach = false) {
    const fx = sin(s.yaw), fz = -cos(s.yaw)
    const reach = approach ? 14 : 1.24
    let best, distance = 1.24
    for (const r of rails) {
      if (
        s.x < min(r.x1, r.x2) - reach ||
        s.x > max(r.x1, r.x2) + reach ||
        s.z < min(r.z1, r.z2) - reach ||
        s.z > max(r.z1, r.z2) + reach
      )
        continue
      const dx = r.x2 - r.x1,
        dz = r.z2 - r.z1,
        length = Math.hypot(dx, dz)
      const alignment = (dx * fx + dz * fz) / length
      if (abs(alignment) < 0.36) continue
      const t = clamp(((s.x - r.x1) * dx + (s.z - r.z1) * dz) / (length * length), 0, 1)
      if (alignment > 0 ? t > 0.96 : t < 0.04) continue
      const x = r.x1 + dx * t,
        z = r.z1 + dz * t,
        y = r.y1 + (r.y2 - r.y1) * t
      if (s.y < y - 1.22 || s.y > y + 0.52) continue
      const u = x - s.x, v = z - s.z
      if (approach) {
        const ahead = u * fx + v * fz
        if (ahead >= -1.24 && ahead <= reach && abs(u * fz - v * fx) <= 1.24) return true
        continue
      }
      const d = Math.hypot(u, v)
      if (d > distance || (best && d === distance)) continue
      distance = d
      best = { r, t, rate: Math.sign(alignment) / length, dx, dz, x, y, z }
    }
    return best
  }

  function catchRail() {
    if (!wantRail || railDelay > 0 || vert || (s.trick && s.mode === 'air' && trickTime < trickLength * 0.7))
      return
    rail = findRail()
    if (!rail) return
    s.grindRails.add(rail.r)
    const { x, y, z, dx, dz, rate } = rail
    const delta = angle(atan2(dx * rate, -dz * rate) - s.yaw)
    finishSpin(delta)
    s.yaw += delta
    s.speed = max(6.2, s.speed)
    s.vy = 0
    grindLift = s.y - y
    grindX = s.x - x
    grindZ = s.z - z
    s.x = x
    s.z = z
    s.y = y
    approachSide = Math.sign(grindX * cos(s.yaw) + grindZ * sin(s.yaw))
    selectionSteer = steer
    balanceMode('grind', grindChoice)
  }

  function grindStep(dt) {
    // Allow the first direction just after a neutral catch. Replace the
    // entry award, keeping elapsed grind points and a single multiplier.
    const diagonal = push && steer && (s.trick === 'Nosegrind' || s.trick === grinds[direction])
    if (age <= 0.32 && direction && (s.trick === '50-50' || diagonal)) {
      s.tricks.pop()
      s.base += trickValue(grindChoice, 200) - trickValue(s.trick, 200)
      s.trick = grindChoice
      s.tricks.push(s.trick)
      selectionSteer = steer
    }
    // Don't count a held selection as a balance correction. Release it
    // or reverse direction to start balancing, even across rail joints.
    if (steer !== selectionSteer) selectionSteer = 0
    const { r, rate, dx, dz } = rail
    rail.t += s.speed * rate * dt
    const t = clamp(rail.t, 0, 1)
    s.x = r.x1 + t * dx
    s.z = r.z1 + t * dz
    s.y = r.y1 + t * (r.y2 - r.y1)
    if (t !== rail.t) {
      const sign = Math.sign(rate)
      const joint = endpoints.get(endKey(r, sign > 0 ? 2 : 1))
      for (const link of joint || []) {
        if (link.r === r) continue
        const next = link.r,
          k = link.n === 1 ? 1 : -1
        const ux = next.x2 - next.x1,
          uz = next.z2 - next.z1,
          len = Math.hypot(ux, uz)
        if ((k * rate * (dx * ux + dz * uz)) / len < 0.62) continue
        // Carry overshoot, balance and trick time through a continuous curve.
        const carry = abs((rail.t - t) / rate)
        rail = { r: next, rate: k / len, dx: ux, dz: uz, t: (k === 1 ? 0 : 1) + (k * carry) / len }
        s.grindRails.add(next)
        s.yaw += angle(atan2(k * ux, -k * uz) - s.yaw)
        balance(dt)
        return
      }
      return jump(2.4, false)
    }
    balance(dt)
  }

  function land() {
    const unfinished = s.trick && trickTime / trickLength < 0.72
    const sideways = abs(spin - round(spin / PI) * PI) > 1.19
    if (unfinished) return bail('Unfinished trick')
    if (sideways) return bail('Landed sideways')
    if (airTricks === 0 && spinCount === 0 && popScored) add('Ollie', 45)
    const clearedGap = gap && (gap.z - s.z) * gap.dir >= gap.half - 0.15 && abs(s.x - gap.x) <= gap.w + 0.8
    if (clearedGap) add(gap.name, gap.points)
    linkPop = !!(clearedGap || vert)
    gap = null
    if (vert && (airTricks || spinCount)) add('Vert Air', 200)
    finishSpin()
    s.trick = ''
    vert = null
    impactAge = 0
    impact = landing = clamp(-s.vy / 9, 0.25, 1)
    s.vy = age = spin = 0
    s.mode = 'ride'
    landingSpot = spotAt(s.x, s.z)
    bankDelay = 0.36
    onEvent('land', { impact: landing })
    if (wantManual && s.speed > 1.5) balanceMode('manual', push ? 'Nose Manual' : 'Manual')
  }

  // A gap marker signals an attempt. Only keep the composed trick pose
  // while the current trajectory can actually reach the opposite deck.
  function clearingGap() {
    if (!gap) return false
    const speed = min(airSpeed, s.speed)
    const forward = gap.dir * cos(s.yaw) * speed
    if (forward <= 0) return false
    const lip = gap.z - gap.dir * (gap.half + 0.02)
    const t = max(0, (s.z - lip) * gap.dir / forward)
    const x = s.x + sin(s.yaw) * speed * t
    return abs(x - gap.x) <= gap.w + 0.8 &&
      (t === 0 || s.y + s.vy * t - gravity * t * t * 0.5 >= heightAt(x, lip) - 0.025)
  }

  function airStep(dt, ground) {
    if (s.trick) {
      // Freeze only the middle of a grab, leaving a full release before
      // touchdown. Use vertical distance and velocity to anticipate contact.
      const holding = grabbing && grabHeld && !queued && trickTime <= trickLength * 0.6 &&
        (s.vy >= 0 || s.y - ground > 0.25 - s.vy * 0.21 + gravity * 0.21 ** 2 / 2)
      trickTime = holding ? min(trickLength * 0.6, trickTime + dt) : trickTime + dt
      if (trickTime >= trickLength) {
        s.trick = ''
        if (queued) tryTrick(queued.type, queued.variant)
        queued = null
      }
    }
    if (steer && !dismount) spin += steer * dt * 6.9
    else spin = smooth(spin, round(spin / PI) * PI, 13, dt)
    if (abs(spin) / PI >= spinCount + 0.84) {
      spinCount++
      add((spin < 0 ? 'FS ' : 'BS ') + spinCount * 180 + '°', 150 * spinCount)
    }
    s.vy -= gravity * dt
    s.y += s.vy * dt
    // Measure the drop from takeoff, not the apex. A high ollie, vert
    // return or planned gap crossing still has a controlled descent.
    if (s.vy < 0 && !vert && !clearingGap()) {
      fallTime += dt
      const drop = clamp((launchY - ground - 1.45) / 1.4, 0, 1)
      flail = smooth(flail, 0.82 * drop * min(1, fallTime * 6), 22, dt)
    }
    if (s.y <= ground) {
      s.y = ground
      land()
    }
  }

  // Preserve tangential momentum on a glancing hit. Head-on impacts
  // rebound, with the same compression and sound as a hard landing.
  function move(x, z, dt) {
    const rolling = s.mode === 'ride' && !wantRail
    const nextY = s.mode === 'air' || falling ? s.y + (s.vy - gravity * dt) * dt : s.y
    const hit = obstacles.contact(s, x, z, rolling, rolling && push && !charging && s.speed > 9, nextY)
    if (hit?.hop) jump(7.2, false)
    else if (hit?.crown != null) {
      // A missed grind bounces off the bar. Keep the side motion gradual,
      // just as on a deliberate grind release, without awarding an ollie.
      s.y = hit.crown
      s.speed *= 0.72
      finishSpin()
      const alignment = cos(s.yaw) * hit.tz - sin(s.yaw) * hit.tx
      jump(3.6 + max(0, hit.rise / dt), false, Math.sign(alignment) * hit.side)
      impactAge = 0
      impact = 0.75
      onEvent('bump', {})
    } else if (hit) {
      const { nx, nz, depth, guide } = hit
      const approach = -sin(s.yaw) * nx + cos(s.yaw) * nz
      if (!guide && approach > 0 && approach <= 0.55) {
        // Brush along an oblique rail without stalling the forward run.
        const lateral = cos(s.yaw) * nx + sin(s.yaw) * nz
        x += cos(s.yaw) * depth / lateral
        z += sin(s.yaw) * depth / lateral
      } else {
        x += nx * depth
        z += nz * depth
      }
      if (!guide && approach > 0.55) {
        // At a square table end, kick out towards the closer aisle.
        const kick = approach > 0.98 ? 1.4 * hit.turn : 0
        let vx = sin(s.yaw) + 1.55 * approach * nx + kick
        let vz = -cos(s.yaw) + 1.55 * approach * nz
        if (hit.wall) {
          // Skate out along tall faces. A full reversal would put the
          // chase camera inside the wall before the rider clears it.
          const tangent = vx * nz - vz * nx
          const direction = abs(tangent) > 0.05 ? Math.sign(tangent) : 1
          vx = 0.14 * nx + direction * nz
          vz = 0.14 * nz - direction * nx
        }
        const delta = angle(atan2(vx, -vz) - s.yaw)
        if (s.mode === 'air') {
          popScored = false
          residual = revert = angle(revert - delta)
          settle = 0
        } else finishSpin(delta)
        s.yaw += delta
        vert = null
        dismount = 0
      }
      if (bumpDelay <= 0 && (guide || approach > 0.01)) {
        const force = guide || approach <= 0.55 ? 0.16 : approach
        s.speed *= 1 - 0.46 * force
        impactAge = pushCycle = 0
        impact = force
        onEvent('bump', {})
      }
      bumpDelay = 0.14
    }
    s.x = x
    s.z = z
  }

  function step(dt) {
    bumpDelay -= dt
    s.time += dt
    impactAge += dt
    age += dt
    landing = max(0, landing - dt * 4.2)
    railDelay = max(0, railDelay - dt)
    grindLift = smooth(grindLift, 0, 26, dt)
    grindX = smooth(grindX, 0, 19, dt)
    grindZ = smooth(grindZ, 0, 19, dt)
    settle = min(1, settle + dt / (rail ? 0.19 : 0.36))
    revert = residual * (1 - settle * settle * (3 - 2 * settle))
    if (loop || tryLoop()) return rideLoop(dt)
    if (s.mode === 'bail') return bailStep(dt)

    if (s.mode === 'manual' && (!wantManual || s.speed < 1.5)) {
      s.mode = 'ride'
      s.trick = ''
      age = 0
      landingSpot = spotAt(s.x, s.z)
      linkPop = true
      bankDelay = 0.2
    }
    // The roll-away window lets a player catch a rail or a manual. A
    // fresh flatground takeoff banks the old line before scoring the next.
    if (s.mode === 'ride' && s.combo && !linkPop) {
      const trick = action && (action !== 'special' || s.special >= 1)
      if ((pop && chargeHeld) || trick) {
        cashIn()
        if (s.overtime) return
      }
    }
    if (s.mode !== 'air') {
      if (charging) {
        chargeHeld = true
        s.charge = min(1, s.charge + dt * 2.4)
      }
      if (pop && chargeHeld) jump(8.55 + popBonus + 2 * s.charge)
    }
    if (action) tryTrick(action)
    if (s.mode === 'grind' && !wantRail) {
      // Hop clear instead of dropping through a rail mid-span. Steer to
      // choose the landing side, otherwise return to the approach lane.
      const side = steer || approachSide || (s.trick === 'Right Edge' ? -1 : 1)
      const rise = s.speed * (rail.r.y2 - rail.r.y1) * rail.rate
      jump(3.4 + max(0, rise), false, side)
    }
    if (s.mode === 'grind') {
      grindStep(dt)
      return
    }
    if (s.mode === 'ride' && wantManual && s.speed > 1.5)
      balanceMode('manual', push ? 'Nose Manual' : 'Manual')

    // Line up, then hold Grind to choose a contact without steering
    // away from the rail or braking to a stop on a rear grind.
    turn = smooth(turn, liningUp ? 0 : steer, 15, dt)
    if (s.mode === 'ride') {
      s.yaw += turn * (2.73 - 0.048 * s.speed) * dt
      s.speed = brake && !liningUp
        ? max(0, s.speed - 16.8 * dt)
        : smooth(s.speed, push ? topSpeed : 7.6, push ? 1.8 : s.speed > 7.6 ? 0.62 : 1.55, dt)
      if (s.combo && (bankDelay -= dt) <= 0) cashIn()
      if (charging || brake || !pushWeight(pitch)) pushCycle = 0
      else if ((push && !brake && impactAge > 0.28 && s.speed < topSpeed - 0.7) || pushCycle > 0) {
        pushCycle += dt * cadence(s.speed)
        if (pushCycle >= 1) pushCycle = 0
      }
    } else {
      pushCycle = 0
      if (s.mode === 'manual') {
        if (brake) s.speed = max(0, s.speed - 9 * dt)
        balance(dt)
        if (s.mode === 'bail') return
      } else if (!vert && !dismount && !gap) {
        // Spin independently of the launch vector on a gap crossing.
        s.yaw += steer * dt * 0.47
      }
    }

    const speed = s.mode === 'air' ? min(airSpeed, s.speed) : s.speed
    let vx = sin(s.yaw) * speed,
      vz = -cos(s.yaw) * speed
    if (s.mode === 'air' && dismount) {
      const lateral = dismount * 4.5 * sin(PI * min(1, age / 0.32))
      vx += cos(s.yaw) * lateral
      vz += sin(s.yaw) * lateral
    }
    if (vert) {
      const progress = min(1, (age * gravity) / (2 * launchSpeed))
      const curve = progress * progress * (3 - 2 * progress)
      s.yaw = vert.start + curve * vert.delta
      const across = vert.sweep * (1 - 2 * progress) - vert.inward
      vx = across * vert.nx - vert.along * vert.nz
      vz = across * vert.nz + vert.along * vert.nx
    }
    const prevX = s.x,
      prevZ = s.z
    // Steer the board gently around the slim vertical supports. Apply only a
    // lateral correction so a head-on approach never traps the rider.
    let x = s.x + vx * dt,
      z = s.z + vz * dt
    for (const post of park.posts || []) {
      if (abs(z - post.z) > 2 || abs(x - post.x) > 2) continue
      const dx = sin(s.yaw),
        dz = -cos(s.yaw)
      const ahead = (post.x - x) * dx + (post.z - z) * dz
      if (ahead < 0 || ahead > 1.95) continue
      const offset = (post.x - x) * dz - (post.z - z) * dx
      const clearance = 0.72 - abs(offset)
      if (clearance > 0) {
        const nudge = Math.sign(offset || 1) * min(clearance, dt * s.speed * 0.58)
        x -= dz * nudge
        z += dx * nudge
      }
    }
    const oldHeight = heightAt(s.x, s.z)
    const boundedX = clamp(x, bounds.minX + 0.45, bounds.maxX - 0.45)
    const boundedZ = clamp(z, bounds.minZ + 0.45, bounds.maxZ - 0.45)
    if (!vert && (x !== boundedX || z !== boundedZ)) {
      if (x !== boundedX) vx = -vx
      if (z !== boundedZ) vz = -vz
      s.yaw += angle(atan2(vx, -vz) - s.yaw)
      s.speed = max(4, s.speed * 0.82)
      onEvent('bump', {})
    }
    move(boundedX, boundedZ, dt)
    let ground = heightAt(s.x, s.z)
    if (s.mode === 'air') {
      // A late ollie into a vertical face must not count as a landing
      // on the roof. Remain airborne on the approach side of the wall.
      if (ground > oldHeight + 0.37 && s.y < ground - 0.025) {
        s.x = prevX
        s.z = prevZ
        ground = oldHeight
        popScored = false
        vert = null
        dismount = 0
        s.speed *= 0.6
        s.yaw += PI
        residual = revert = angle(revert - PI)
        settle = impactAge = 0
        impact = 0.8
        onEvent('bump', {})
      }
      airStep(dt, ground)
    } else {
      // Speed is measured along the riding surface. Project the step onto
      // the wall so a steep drop-in stays planted even at full speed.
      const travel = speed * dt
      const rise = ground - oldHeight
      if (travel > 0 && abs(rise) > 0.15 * travel) {
        const sign = Math.sign(rise)
        const face = park.transitionAt?.(s.x, s.z, sign * sin(s.yaw), -sign * cos(s.yaw), true)
        if (face?.rise) {
          const scale = travel / Math.hypot(travel, rise)
          s.x = prevX + (s.x - prevX) * scale
          s.z = prevZ + (s.z - prevZ) * scale
          ground = heightAt(s.x, s.z)
        }
      }
      const slope = (ground - oldHeight) / dt
      if (ground > oldHeight + 0.37) {
        // A high, vertical side of a ramp cannot be ridden uphill.
        s.x = prevX
        s.z = prevZ
        s.yaw += PI
        s.speed *= 0.6
        onEvent('bump', {})
      } else if (ground < oldHeight - 0.18) {
        jump(0, false)
      } else {
        s.y = ground
        const dx = sin(s.yaw),
          dz = -cos(s.yaw)
        const rising = slope > 1 && s.speed > 3.5
        // A flat pop that just met the wall still belongs to this line.
        if (!push || !rising || age > 0.55) returnWall = false
        const coping = rising && !wantRail && park.transitionAt?.(s.x, s.z, dx, dz)
        if (coping && (coping.boundary || !push || charging || returnWall)) {
          // Holding a charged ollie through the lip releases it here.
          jump((charging ? 8.55 + 2 * s.charge : 8.7) + popBonus, charging, 0, coping)
        } else if (
          s.mode === 'ride' &&
          slope > (charging ? 1.2 : 2.1) &&
          s.speed > 5.2 &&
          heightAt(s.x + dx * 0.28, s.z + dz * 0.28) <= ground + 0.025 &&
          // A wedge onto a level platform is a roll-on. Keep the charge
          // there for a manual release, but pop at an open or falling lip.
          (!charging || heightAt(s.x + dx * 0.6, s.z + dz * 0.6) < ground - 0.025)
        ) {
          jump(charging ? 8.55 + popBonus + 2 * s.charge : 4.6, charging, 0, null, true)
        }
      }
    }
    if (s.mode !== 'bail') catchRail()
  }

  function interact(prevX, prevZ) {
    const { rooms, stacks, smash } = park.props
    const riding = s.mode !== 'bail'
    function award(event, points, name) {
      s.score += points
      onEvent(event, { points, name })
    }
    // Each substep moves at most a fraction of a metre. Resolve the first
    // face entered, reflecting only the velocity normal to the wall.
    function block({ x, z, w, d }) {
      const rx = w / 2 + 0.24,
        rz = d / 2 + 0.24
      if (abs(s.x - x) >= rx || abs(s.z - z) >= rz) return
      if (abs(prevX - x) >= rx) {
        s.x = prevX
        s.yaw += angle(-2 * s.yaw)
      } else {
        s.z = prevZ
        s.yaw += angle(PI - 2 * s.yaw)
      }
      s.speed *= 0.78
      onEvent('bump', {})
    }
    s.room = null
    for (const room of rooms) {
      const { x, z, w, d, walls, window } = room
      if (abs(s.x - x) > w / 2 + 1 || abs(s.z - z) > d / 2 + 1) continue
      for (const wall of walls) block(wall)
      if (!window.broken && abs(s.x - x) < window.w / 2 && abs(s.z - window.z) < 0.35) {
        if (prevZ > window.z && s.z < prevZ && s.mode === 'air' && popScored && s.y < window.h) {
          window.broken = true
          smash(window, s)
          award('glass', 500)
        } else block(window)
      }
      if (abs(s.x - x) < w / 2 && abs(s.z - z) < d / 2) {
        s.room = room
        if (riding && !s.discovered.has(room)) {
          s.discovered.add(room)
          award('secret', 1000, room.name)
        }
      }
    }
    if (!riding) return
    for (const stack of stacks) {
      if (stack.broken || abs(s.z - stack.z) > stack.d / 2 + 0.3 || abs(s.x - stack.x) > stack.w / 2 + 0.3)
        continue
      if (s.y > stack.h && !stack.hasShutter) continue
      stack.broken = true
      smash(stack, s)
      award('crate', 100)
    }
  }

  function draw(dt) {
    // Sample the ground in the board's local frame, including banked approaches.
    const dx = sin(s.yaw),
      dz = -cos(s.yaw),
      h = heightAt(s.x, s.z)
    const gradient = (u, v) =>
      clamp(
        atan2(heightAt(s.x + u * 0.3, s.z + v * 0.3) - heightAt(s.x - u * 0.3, s.z - v * 0.3), 0.6),
        -0.98,
        0.98,
      )
    const slope = gradient(dx, dz),
      cross = gradient(-dz, dx)
    const air = s.mode === 'air'
    const airProgress = air ? min(1, (age * gravity) / max(0.3, 2 * launchSpeed)) : 0
    const ridePitch = rail ? Math.atan((rail.r.y2 - rail.r.y1) * rail.rate) : slope
    const jumpPitch = vert ? 0.81 * cos(airProgress * PI) : airPitch * max(0, 1 - age * 4) + 0.013 * s.vy
    pitch = smooth(pitch, falling ? 0 : air ? jumpPitch : ridePitch, air ? 12 : 24, dt)
    bank = smooth(bank, air || falling || rail ? 0 : cross, 21, dt)
    if (loop) {
      const t = loop.t,
        u = t / (2 * PI)
      pitch = atan2(loopRadius * sin(t), loopRadius * cos(t) + (8 * 6 * u * (1 - u)) / (2 * PI))
      bank = 0
    }
    root.rotation.set(pitch, -s.yaw - spin - revert, bank, 'YXZ')
    const clearance = max(0, s.y - h)
    // Delay the visible rise very briefly to load the tail on a quick tap.
    const gather = air && popScored && age < 0.145 ? min(clearance, 0.23 * sin((PI * age) / 0.145)) : 0
    root.position.set(s.x + grindX, s.y + grindLift - gather, s.z + grindZ)
    shadow.position.set(s.x, h + 0.024, s.z)
    shadow.rotation.set(slope, -s.yaw - revert, cross, 'YXZ')
    const contact = shadow.material.uniforms
    contact.lift.value = clearance - gather
    contact.manual.value = s.mode === 'manual' ? (s.trick === 'Nose Manual' ? -1 : 1) : 0
    const step = footPlant(pushCycle, s.speed)
    contact.plant.value.set(0.29, step.z, s.mode === 'ride' ? step.weight * pushWeight(slope) : 0)
    shadow.visible = !loop && s.mode !== 'bail'
    pose = {
      time: s.time,
      mode: s.mode,
      speed: s.speed,
      vy: s.vy,
      turn: s.mode === 'ride' ? turn : 0,
      crouch: loop ? 0.68 : s.charge,
      push: s.mode === 'ride' ? pushCycle : 0,
      trick: s.trick,
      trickProgress: air && s.trick ? trickTime / trickLength : 0,
      airProgress,
      airTime: age,
      launchSpeed,
      popped: popScored,
      clearance: air && s.vy < 0 ? max(0, s.y - obstacles.landingHeight(s, h)) : clearance,
      spinning: air && !dismount ? steer : 0,
      slope: air ? 0 : slope,
      impactAge,
      impact,
      landing,
      balance: s.mode === 'ride' ? 0 : s.balance,
      flail: air || falling ? flail : 0,
      fallTime,
      fallSide,
      fallImpact,
      bailProgress: s.mode === 'bail' ? slideTime / recoveryDuration() : 0,
    }
    skater.update(dt, pose)

    if (loop) {
      // Side tracking keeps the full inversion visible without the chase camera
      // crossing through the track as the rider passes over the top.
      const back = 9 + clamp(1 - camera.aspect, 0, 0.6) * 6
      camera.position.set(s.x - loop.dir * back, 4 + s.y * 0.47, loop.z - 2)
      camera.lookAt(s.x, 1.15 + s.y * 0.82, s.z)
      return
    }
    // Follow travel independently of the board's spin. Orbit along the lip on vert.
    cameraYaw += angle(s.yaw - cameraYaw) * (1 - Math.exp(-dt * (vert ? 6.5 : 9.6)))
    cameraY = smooth(cameraY, air ? s.y - min(0.48, clearance * 0.21) : s.y, 12, dt)
    const portrait = clamp(1 - camera.aspect, 0, 0.6)
    const distance = 3.31 + s.speed * 0.051 + 1.31 * portrait
    const cx = s.x - sin(cameraYaw) * distance
    const cz = s.z + cos(cameraYaw) * distance
    const outside = min(cx - bounds.minX, bounds.maxX - cx, cz - bounds.minZ, bounds.maxZ - cz)
    const desired = max(
      1.77 + 0.76 * portrait + 0.036 * s.speed - 0.16 * s.charge - 0.119 * landing,
      heightAt(clamp(cx, bounds.minX, bounds.maxX), clamp(cz, bounds.minZ, bounds.maxZ)) + 1.75 - cameraY,
      3.75 - cameraY - clamp(outside, 0, 2),
    )
    cameraHeight = smooth(cameraHeight, desired, 10, dt)
    // The lens can clear the deck while the coping still hides the rider.
    // Keep the sight line to the wheels above the wall through re-entry.
    const facingWall = s.y > 0.05 && park.transitionAt?.(s.x, s.z, -sin(cameraYaw), cos(cameraYaw), true)?.rise
    if (facingWall) {
      for (let i = 2; i <= 12; i++) {
        const t = i / 12
        const rim = heightAt(s.x + (cx - s.x) * t, s.z + (cz - s.z) * t)
        cameraHeight = max(cameraHeight, s.y - cameraY + (rim + 0.24 - s.y) / t)
      }
    }
    camera.position.set(cx, cameraY + cameraHeight, cz)
    park.props?.cutaway(s, camera.position)
    const targetY = cameraY * 0.26 + s.y * 0.74
    camera.lookAt(
      s.x + sin(cameraYaw) * 2.04,
      targetY + 1.027 - 0.136 * s.charge,
      s.z - cos(cameraYaw) * 2.04,
    )
    const fov = 57.5 + 0.52 * s.speed + portrait * 21
    if (abs(camera.fov - fov) > 0.01) {
      camera.fov = dt ? smooth(camera.fov, fov, 5, dt) : fov
      camera.updateProjectionMatrix()
    }
  }

  function update(dt, keys) {
    if (!(dt > 0)) return
    const pressed = (code) => keys.has(code) && !previous.has(code)
    push = keys.has('KeyW') || keys.has('ArrowUp')
    brake = keys.has('KeyS') || keys.has('ArrowDown')
    steer =
      Number(keys.has('KeyD') || keys.has('ArrowRight')) - Number(keys.has('KeyA') || keys.has('ArrowLeft'))
    direction = steer ? (steer < 0 ? 3 : 4) : brake ? 2 : push ? 1 : 0
    grindChoice = push && steer ? grinds[steer < 0 ? 5 : 6] : grinds[direction]
    if (!keys.has('KeyI')) manualLocked = false
    wantManual = keys.has('KeyI') && !manualLocked
    wantRail = keys.has('KeyL')
    liningUp = wantRail && s.mode === 'ride' && (steer || brake) && findRail(true)
    grabHeld = keys.has('KeyK')
    charging = keys.has('Space')
    pop = !charging && previous.has('Space')
    action = pressed('KeyU') ? 'special' : pressed('KeyJ') ? 'flip' : pressed('KeyK') ? 'grab' : ''
    previous = new Set(keys)
    dt = clamp(dt, 0, 0.25)
    const steps = max(1, Math.ceil(dt * 120))
    for (let i = 0; i < steps; i++) {
      const prevX = s.x,
        prevZ = s.z
      step(dt / steps)
      if (loopOrigin && !loop) guardLoop(s, loopOrigin, prevX, prevZ, dt / steps)
      if (park.props) interact(prevX, prevZ)
      action = ''
      pop = false
      if (s.overtime && !s.combo && s.mode === 'ride') break
    }
    s.visited.add(spotAt(s.x, s.z))
    draw(dt)
  }

  // Pause or controller loss can interrupt an ollie before release.
  function cancelCharge() {
    previous.delete('Space')
    chargeHeld = false
    s.charge = 0
  }

  // The visual root includes grind offsets, spin and full loop inversions.
  // Capture it after drawing, without exposing gameplay or score state.
  function localPose() {
    const p = { ...pose, popped: !!pose.popped, switched: !!skater.switched }
    // These fields can be absent before the first pop or accumulate over
    // an entire session. Only the first few seconds affect the pose.
    p.launchSpeed ??= 0
    p.trickProgress = min(1, p.trickProgress)
    for (const name of ['airTime', 'impactAge', 'fallTime']) p[name] = min(60, p[name])
    const { x, y, z } = root.position
    return { x, y, z, q: root.quaternion.toArray(), p, epoch }
  }

  function dispose() {
    park.scene.remove(root, shadow)
    shadow.material.dispose()
    shadow.geometry.dispose()
  }
  resetPosition()
  return { update, state, resetPosition, cancelCharge, localPose, dispose }
}
