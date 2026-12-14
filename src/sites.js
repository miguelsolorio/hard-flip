// Reserve the full run-up and landing, including flat space inside a pipe.
// Test on both sets of axes so the pockets beside diagonal runs stay usable.
const { abs, cos, sin, min } = Math
function footprint({ x, z, w, d, angle = 0 }, margin) {
  const c = cos(angle),
    s = sin(angle)
  const u = w / 2 + margin,
    v = d / 2 + margin
  const rx = abs(c) * u + abs(s) * v,
    rz = abs(s) * u + abs(c) * v
  return (a, b, hw, hd) => {
    const dx = a - x,
      dz = b - z
    return (
      abs(dx) < rx + hw &&
      abs(dz) < rz + hd &&
      abs(c * dx + s * dz) < u + abs(c) * hw + abs(s) * hd &&
      abs(c * dz - s * dx) < v + abs(c) * hd + abs(s) * hw
    )
  }
}

// Fit a mix of long planted borders and shorter stopping places into the
// open shoulders of each district. No randomness shared with course art.
export function findSites({ location, features, spots, solids, posts, rails, props, heightAt }) {
  const busy = []
  const reserve = (obj, pad = 1) => busy.push(footprint(obj, pad))
  for (const f of features) {
    reserve(f, 1.2)
    // A transverse pipe is also a through route. Quarter pipes need a
    // straight approach from the adjacent flat, even at the outer walls.
    if (f.type === 'pipe' && abs(sin(f.angle)) > 0.95) reserve({ ...f, d: f.d + 34 })
    if (f.type === 'quarter') reserve({ ...f, d: f.d + 21 })
  }
  for (const b of solids) reserve(b, 1.5)
  for (const b of props.rooms) reserve({ ...b, d: b.d + 10 }, 4.5)
  for (const b of [...props.tables, ...props.stacks]) reserve(b, 2)
  for (const { x, z } of posts) reserve({ x, z, w: 0.5, d: 0.5 }, 2)
  for (const { x1, x2, z1, z2 } of rails) {
    const dx = x2 - x1,
      dz = z2 - z1
    reserve(
      { x: (x1 + x2) / 2, z: (z1 + z2) / 2, w: 0.16, d: Math.hypot(dx, dz) + 3, angle: Math.atan2(-dx, dz) },
      1.7,
    )
  }
  for (const { spawn, star, type } of spots) {
    const { x, z, yaw } = spawn
    reserve({ x: x + 37 * sin(yaw), z: z - 37 * cos(yaw), angle: yaw, w: 6, d: 96 })
    reserve({ x: star[0], z: star[1], w: 5, d: 7 })
    if (type === 'loop') reserve({ x: x + 9, z, w: 5, d: 96 })
  }
  // Keep streets, running lanes, moving stock and the boardwalk gap open.
  const street = location === 5,
    train = location === 7
  for (const z of [-90, -30, 30, 90]) reserve({ x: 0, z, w: 250, d: street ? 14 : 5 }, 0.5)
  if (street) for (const x of [-100, 0, 100]) reserve({ x, z: 0, w: 22, d: 304 }, 0.4)
  if (location === 3) reserve({ x: 45, z: 90, w: 145, d: 7 })
  if (location === 6) reserve({ x: 0, z: -39, w: 32, d: 8 })
  if (train) reserve({ x: 6, z: 0, w: 52, d: 304 })
  const sites = []
  function fit(x, z, along, length, width, side, district, variant) {
    const w = along ? width : length,
      d = along ? length : width
    if (abs(x) + w / 2 > 121 || abs(z) + d / 2 > 146) return false
    if (busy.some((overlaps) => overlaps(x, z, w / 2, d / 2))) return false
    for (let i = 0; i <= Math.ceil(w); i++)
      for (let j = 0; j <= Math.ceil(d); j++)
        if (heightAt(x - w / 2 + min(i, w), z - d / 2 + min(j, d)) > 0.005) return false
    const site = { x, z, w, d, along, length, width, side, district, variant }
    sites.push(site)
    reserve(site, 5)
    return true
  }

  // Frame the first exit with two low borders, leaving the loop and
  // the cross street beyond it unobstructed.
  if (location < 3)
    for (const s of [-1, 1]) {
      for (const u of [9, 14, 18]) if (fit(u * s, -24.9, false, 7, 2.5, 1, 12, s + 4)) break
    }
  // Give the centre and its sightlines first choice. Alternate the end and
  // orientation of each island instead of repeating a grid of identical beds.
  for (let pass = 0; pass < 2; pass++) {
    for (let n = 0; n < 25; n++) {
      const i = (12 + n * 7) % 25
      const x = ((i % 5) - 2) * 50,
        z = (Math.floor(i / 5) - 2) * 60
      const v = (i * 17 + location * 13 + pass * 7) % 23
      const a = v % 2 ? -1 : 1,
        b = v % 5 < 2 ? -1 : 1
      const side = pass ? -1 : 1
      const candidates = [
        [a * 12, -23, false],
        [-a * 17, 23, false],
        [a * 22, b * 13, true],
        [-a * 23, -b * 14, true],
        [a * 23, -b * 6, true],
        [-a * 22, b * 5, true],
        [a * 21, -b * 21, false],
        [-a * 17, b * 20, false],
        [a * 15, b * 14, true],
        [-a * 13, -b * 12, true],
      ]
      const large = !pass && !train
      const garden = [0, 1, 2, 3, 5, 6].includes(location)
      const sizes = large
        ? [
            ...(garden ? [[15 + (v % 5), 5.7 + (v % 3)]] : []),
            [9 + (v % 6), 3.4 + (v % 3) * 0.65],
            [8, 2.9],
            [5.5, 2.2],
          ]
        : [
            [7.2 + (v % 3), 2.8],
            [4.6, 1.9],
            [3.5, 1.45],
          ]
      outer: for (const [l, w] of sizes)
        for (let j = 0; j < candidates.length; j++) {
          const [u, t, along] = candidates[(j + (i === 12 ? 0 : v)) % candidates.length]
          const dx = u * side,
            dz = t * side
          if (fit(x + dx, z + dz, along, l, w, -Math.sign(along ? dx : dz), i, v)) break outer
        }
    }
  }
  // Tight perimeter corners can only take a short seat and a pot.
  for (let i = 0; i < 25; i++) {
    if (sites.some((s) => s.district === i) || train) continue
    const x = ((i % 5) - 2) * 50,
      z = (Math.floor(i / 5) - 2) * 60
    corner: for (const dz of [-24, 24, -20, 20, -15, 15, -10, 10, 0])
      for (const dx of [-16, 16, -12, 12, -20, 20, -8, 8, -22, 22])
        if (fit(x + dx, z + dz, false, 3.8, 1.45, dz > 0 ? -1 : 1, i, i)) break corner
  }
  return sites
}
