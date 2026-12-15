// Metres. At 120 Hz even a loop exit advances less than the board radius.
// Index the full clearance envelope, so one cell lookup covers each substep.
const { abs, min, max, floor, hypot, sign } = Math
const cell = (x) => floor(x / 8)
const key = (i, j) => i + 128 * j
const radius = 0.46
const armReach = 0.81

// Approximate the deck plan with its half-width and half-length, plus steel.
function boardReach(incidence) {
  return 0.075 + 0.12 * Math.sqrt(max(0, 1 - incidence ** 2)) + radius * incidence
}

export function createObstacles(park) {
  const grid = new Map()
  function insert(shape, x, z, rx, rz) {
    for (let i = cell(x - rx); i <= cell(x + rx); i++)
      for (let j = cell(z - rz); j <= cell(z + rz); j++) {
        const id = key(i, j)
        if (!grid.has(id)) grid.set(id, [])
        grid.get(id).push(shape)
      }
  }
  for (const r of park.rails) {
    const x = (r.x1 + r.x2) / 2, z = (r.z1 + r.z2) / 2
    // Flush coping and table trim already have a rideable surface beneath.
    const base = max(park.heightAt(x, z), park.heightAt(x, z + 0.01), park.heightAt(x, z - 0.01))
    if ((r.y1 + r.y2) / 2 - base < 0.18) continue
    const dx = r.x2 - r.x1, dz = r.z2 - r.z1
    const len = hypot(dx, dz)
    if (!len) continue
    insert({ r, tx: dx / len, tz: dz / len, len }, x, z, abs(dx) / 2 + 4, abs(dz) / 2 + 4)
  }
  for (const b of park.solids || [])
    insert(b, b.x, b.z, b.w / 2 + armReach, b.d / 2 + (b.support ? 2.4 : armReach))

  // Release a grab or tuck before the board reaches steel, even when
  // the ground under the rail is still several metres away.
  function landingHeight({ x, y, z, yaw }, ground) {
    const nearby = grid.get(key(cell(x), cell(z)))
    if (!nearby) return ground
    for (const { r, tx, tz, len } of nearby) {
      if (!r) continue
      const u = x - r.x1, v = z - r.z1
      const t = min(len, max(0, u * tx + v * tz))
      const height = r.y1 + (r.y2 - r.y1) * (t / len)
      if (height <= ground || height > y + 0.02) continue
      const distance = hypot(u - t * tx, v - t * tz)
      const reach = boardReach(abs(tz * Math.sin(yaw) + tx * Math.cos(yaw)))
      const weight = min(1, max(0, 1 - (distance - reach) / 0.09))
      ground += (height - ground) * weight
    }
    return ground
  }

  function contact(s, x, z, guide, canHop, nextY, leavingWall) {
    const nearby = grid.get(key(cell(x), cell(z)))
    if (!nearby) return
    const vx = x - s.x, vz = z - s.z
    const travel = hypot(vx, vz)
    let best, hop = false
    for (const shape of nearby) {
      if (shape === leavingWall) continue
      const { r, tx, tz, len } = shape
      let nx, nz, depth
      if (r) {
        const u = x - r.x1, v = z - r.z1
        const along = u * tx + v * tz
        const t = min(len, max(0, along))
        const height = r.y1 + (r.y2 - r.y1) * (t / len)
        // Clear the crown on a jump or pass under a high arch.
        if (min(s.y, nextY) >= height - 0.012 || height - s.y > 2.2) continue
        const lateral = u * tz - v * tx
        const gap = abs(lateral)
        const end = along - t
        const clearance = radius + 0.075
        // Like a bank launch, a fast push with a clear run-up can pop
        // over a low crossbar. Late approaches still have to hit it.
        if (canHop && !end && height - s.y <= 0.85 && gap <= 3.4 && gap > 3.4 - travel &&
            sign(lateral) * (vx * tz - vz * tx) < -0.95 * travel) hop = true
        if (gap >= clearance) continue
        // Ease around a rail end when travelling along it. Preserve the
        // player's heading and let an intentional grind catch take priority.
        const forward = vx * tx + vz * tz
        if (guide && abs(end) < 1.65 && end * forward < 0 && abs(forward) > 0.92 * travel) {
          const side = gap < 1e-5 ? 1 : sign(lateral)
          const shift = min(clearance - gap, travel * 0.52)
          if (abs(end) > clearance || gap + shift >= clearance) {
            best ??= { nx: tz * side, nz: -tx * side, depth: shift, guide: true }
            continue
          }
        }
        const distance = hypot(lateral, end)
        depth = clearance - distance
        if (depth <= 0) continue
        // Project the deck onto the contact normal. Passing alongside
        // a rail needs less room than crossing it nose first.
        const side = sign((s.x - r.x1) * tz - (s.z - r.z1) * tx) || 1
        nx = distance > 1e-6 ? (u - t * tx) / distance : tz * side
        nz = distance > 1e-6 ? (v - t * tz) / distance : -tx * side
        const incidence = abs(nx * Math.sin(s.yaw) - nz * Math.cos(s.yaw))
        const deck = boardReach(incidence)
        depth = min(clearance, 0.36 + 0.45 * incidence) - distance
        if (depth <= 0) continue
        // A rider falling off a grind already has lateral momentum.
        // Let them clear the bar without snapping sideways or popping up.
        if (s.mode === 'bail' && lateral * (vx * tz - vz * tx) > 0) continue
        if (s.mode !== 'bail' && s.y >= height - 0.012 && s.vy < 0 && distance <= deck) {
          const across = vx * tz - vz * tx
          const side = abs(across) > travel * 0.12 ? sign(across) : sign(lateral) || 1
          const rise = (r.y2 - r.y1) * forward / len
          return { crown: height, side, tx, tz, rise }
        }
        // Ease a near miss out of the rider clearance margin.
        if (distance > deck) depth = min(depth, max(0.01, travel * 0.6))
      } else {
        const { w, d, h } = shape
        if (s.y >= h - 0.012) continue
        // The side box blocks entry from the street. Once on a curved
        // fender or bumper the board can be below that box's nominal top.
        if (shape.vehicle && s.y > 0 && abs(s.x - shape.x) <= w / 2 + .2 && abs(s.z - shape.z) <= d / 2 + .2) {
          const surface = park.heightAt(s.x, s.z)
          if (surface > 0 && s.y >= surface - .012) continue
        }
        const u = x - shape.x, v = z - shape.z
        // The arched rail has diagonal braces. Their full footprint
        // only exists at floor level, well below a rider leaving the bar.
        const width = shape.support && w > d && s.mode === 'bail'
          ? w - (w - d) * max(0, s.y / h) : w
        const dx = abs(u) - width / 2, dz = abs(v) - d / 2
        if (shape.support && guide && dx < radius && dz > radius && dz < 2.4 && v * vz < 0) {
          best ??= { nx: sign(u) || 1, nz: 0, depth: min(radius - dx, travel * 0.75), guide: true }
          continue
        }
        // A rider extends both arms to balance in the air. Leave room
        // for the leading hand as the board turns along a tall wall.
        const margin = s.mode === 'air' && h - s.y > 1.3 ? armReach : radius
        if (max(dx, dz) >= margin) continue
        if (shape.radius) {
          const distance = hypot(u,v)
          depth = shape.radius + margin - distance
          if (depth <= 0) continue
          nx = distance ? u/distance : 1
          nz = distance ? v/distance : 0
        } else if (dx > 0 && dz > 0) {
          // Round the clearance at exposed corners so a glancing board
          // can keep moving along the adjacent face.
          const distance = hypot(dx, dz)
          depth = margin - distance
          if (depth <= 0) continue
          nx = sign(u) * dx / distance
          nz = sign(v) * dz / distance
        } else {
          depth = margin - max(dx, dz)
          nx = dx > dz ? sign(u) : 0
          nz = dx > dz ? 0 : sign(v)
          // Banks that meet the end at full height are rideable.
          if (!shape.vehicle && !shape.support && nz && park.heightAt(x, z - nz * (dz - 0.01)) >= h - 0.02) continue
        }
      }
      if (!best || best.guide || depth > best.depth) {
        const turn = shape.table && nz ? sign(x - shape.table.x) || 1 : 0
        const wall = shape.h - s.y > 1.3
        best = { nx, nz, depth, turn, wall, onBump: shape.onBump }
      }
    }
    return best || (hop ? { hop } : undefined)
  }
  // Sweep the chase boom from the rider outwards. Check only tall solids
  // that can approach the lens. The room cutaway handles shed walls.
  const blockers = (park.solids || []).filter(b => b.h > 1.5)
  function cameraLimit(s, dx, dz, ignoreBumpers = false) {
    let limit = 1
    const ix = 1 / (dx || 1e-9), iz = 1 / (dz || 1e-9)
    for (const b of blockers) {
      if (ignoreBumpers && b.onBump && b.radius) continue
      if (b.h < s.y + 1.22) continue
      const u = b.x - s.x, v = b.z - s.z
      const w = b.w * 0.5 + 0.25, d = b.d * 0.5 + 0.25
      if (abs(u) > w + abs(dx) || abs(v) > d + abs(dz)) continue
      if (b.radius) {
        // First intersection of the horizontal camera boom and the drum.
        const length2 = dx*dx + dz*dz
        const along = u*dx + v*dz
        const cross = u*dz - v*dx
        const disc = (b.radius+.25)**2 * length2 - cross*cross
        if (disc < 0 || !length2) continue
        if (along <= 0) continue
        // A boom aimed into the housing can start in the padded margin.
        // Stay tucked until it clears the lip, but allow an outward view.
        const start = max(0, (along - Math.sqrt(disc)) / length2)
        if (start < limit && s.y + 1.06 + start*.92 < b.h+.25) limit = start
        continue
      }
      const x0 = (u - w) * ix, x1 = (u + w) * ix
      const z0 = (v - d) * iz, z1 = (v + d) * iz
      const start = max(min(x0, x1), min(z0, z1))
      if (start < 0 || start >= limit || start > min(max(x0, x1), max(z0, z1))) continue
      if (s.y + 1.06 + start * 0.92 < b.h + 0.25) limit = start
    }
    return limit
  }
  return { contact, landingHeight, cameraLimit }
}
