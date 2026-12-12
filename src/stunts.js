// Stunt lines are measured in metres from the centre of the local spot.
const { PI, sin, cos, abs, max, min } = Math
const signs = [-1, 1]
const chalk = 0xfaf1d7,
  silver = 0xc7c8c5
export const loopRadius = 6
export function loopPoint(x, z, t, offset = 0, r = loopRadius) {
  // Offset the exit laterally so the entry and exit tracks don't intersect.
  const p = t / (2 * PI),
    ease = p * p * (3 - 2 * p)
  return [x + 9 * ease + offset, loopRadius - r * cos(t), z + 2 - 8 * ease - r * sin(t)]
}

export function createStunts({
  index,
  style,
  poly,
  rod,
  box,
  rect,
  metal,
  slab,
  stripes,
  planks,
  mural,
  light,
  registerHeight,
  addRail,
  solids,
}) {
  const { edge, accent, line, iron, deck } = style
  const trim = index === 2 ? light : stripes
  const color = index === 2 ? 0x36ffff : line
  const surface = (pts, c, m = slab) =>
    poly(
      pts,
      c,
      m,
      pts.map(([x, y, z]) => [x / 5, (y - z) / 5]),
    )
  const arrows = (x, z, w, dir = -1, y = 0.022) => {
    for (const k of signs) {
      const a = (u, v) => [x + w * k * u, y, z + dir * (v - 0.5 * u) * w]
      poly([a(0, 0), a(1, 0), a(1, 0.32), a(0, 0.32)], color, trim)
    }
  }
  function loop(x, z) {
    const steps = 96,
      W = 2.05
    function p(j, u, extra = 0) {
      return loopPoint(x, z, (2 * PI * j) / steps, u, loopRadius + extra)
    }
    for (let j = 0; j < steps; j++) {
      const strip = (u, v, r, c, m) => {
        const pts = [p(j, u, r), p(j, v, r), p(j + 1, v, r), p(j + 1, u, r)]
        poly(pts, c, m, [
          [0, j / 12],
          [1, j / 12],
          [1, (j + 1) / 12],
          [0, (j + 1) / 12],
        ])
      }
      strip(-W, W, 0.22, iron, metal)
      strip(-W + 0.32, W - 0.32, 0, deck, planks)
      for (const k of signs) {
        strip((W - 0.32) * k, (W - 0.15) * k, 0, j % 8 < 4 ? accent : chalk, stripes)
        strip((W - 0.15) * k, W * k, 0, edge, metal)
        const wall = (a, b, c, m) =>
          poly([p(j, W * k, a), p(j + 1, W * k, a), p(j + 1, W * k, b), p(j, W * k, b)], c, m)
        wall(0, 0.22, accent, stripes)
        wall(0.22, 0.56, edge, metal)
        wall(0.56, 0.64, color, trim)
        if (j % 4 === 0) {
          rod(p(j, W * k, 0.23), p(j + 4, W * k, 0.63), 0.07, silver, metal, 5)
          rod(p(j, W * k, 0.23), p(j - 4, W * k, 0.63), 0.07, silver, metal, 5)
        }
      }
      if (j % 6 === 0) rod(p(j, -W, 0.35), p(j, W, 0.35), 0.13, iron, metal, 6)
    }
    for (const s of signs) {
      const n = s > 0 ? 24 : 72
      const top = p(n, 0, 0.36)
      for (const k of signs) {
        const X = top[0] + k * 2.8,
          Z = top[2] + 0.8 * s
        box(X, 0.21, Z, 1.1, 0.42, 1.45, iron, metal)
        rod([X, 0.34, Z], top, 0.22, accent, metal, 8)
        rod([X, 0.34, Z], p(n + s * 8, k * 1.65, 0.45), 0.115, silver, metal, 6)
      }
      const a = s > 0 ? x : x + 9,
        b = s > 0 ? z + 2 : z - 6
      rect(a, 0.012, b + s * 6.5, W * 2, 13, edge, stripes)
      for (let i = 0; i < 5; i++) arrows(a, b + s * (3 + i * 2), 1.36, -s)
      for (const k of signs) rect(a + W * k, 0.018, b + s * 6.5, 0.13, 13, accent, trim)
    }
    return {
      type: 'loop',
      x: x + 4.5,
      z: z - 2,
      w: 18,
      d: 34,
      angle: 0,
      origin: [x, z],
      // Carve left off the exit stripe to collect it. Both straight lanes stay clear.
      star: [x + 4.5, z - 19],
    }
  }
  function rainbow(x, z) {
    // A tall arched centre grind flanked by two serpentine transfer rails.
    for (const side of [-1, 0, 1]) {
      const p = (j, offset = 0) => {
        const t = j / 32
        return [
          x + side * (10 + 3.9 * sin(2 * PI * t)),
          0.58 + (side ? 1.45 : 3.45) * sin(PI * t) + offset,
          z + 14 - 34 * t,
        ]
      }
      for (let j = 0; j < 32; j++) {
        addRail(p(j), p(j + 1))
        rod(p(j, -0.29), p(j + 1, -0.29), 0.073, side ? edge : accent, stripes, 6)
        rod(p(j, -0.07), p(j + 1, -0.29), 0.04, silver, metal, 4)
        if (j % 3 === 0 || j === 32 - 1) {
          const [a, h, b] = p(j)
          // The high arch leaves room to ride under it between the braces.
          solids.push({ support: true, x: a, z: b, h: h - 0.22, w: !side && j > 1 && j < 30 ? 1.77 : 0.22, d: 0.22 })
          box(a, 0.08, b, 0.68, 0.16, 0.62, iron, metal)
          rod([a, 0, b], p(j, -0.22), 0.11, side ? accent : edge, metal, 8)
          if (!side && j > 1 && j < 30)
            for (const k of signs) rod([a + 0.83 * k, 0.02, b], p(j, -0.3), 0.057, silver, metal, 4)
        }
      }
    }
    for (const s of signs) {
      rect(x + 2.2 * s, 0.013, z - 3, 0.17, 36, color, trim)
      for (let j = 0; j < 9; j++) arrows(x + 9 * s, z + 13 - 4 * j, 1.18)
    }
    return { type: 'rainbow', x, z: z - 3, w: 28, d: 34, angle: 0, star: [x + 10, z - 3] }
  }
  function pyramid(x, z) {
    // Four rideable hips meet on a diamond-shaped plateau.
    const R = 17,
      cap = 3,
      h = 3.5
    const y = (r) => h * min(1, max(0, (R - r) / (R - cap)))
    registerHeight(x, z, R * 2, R * 2, 0, (u, v) => y(abs(u) + abs(v)))
    const point = (k, r, t, lift = 0) => [
      x + r * (cos((k * PI) / 2) * (1 - t) + cos(((k + 1) * PI) / 2) * t),
      y(r) + lift,
      z + r * (sin((k * PI) / 2) * (1 - t) + sin(((k + 1) * PI) / 2) * t),
    ]
    surface(
      [0, 1, 2, 3].map((k) => point(k, cap, 0)),
      edge,
      stripes,
    )
    for (let k = 0; k < 4; k++) {
      const strip = (a, b, c, m) =>
        surface([point(k, a, 0), point(k, a, 1), point(k, b, 1), point(k, b, 0)], c, m)
      strip(cap, cap + 0.32, color, trim)
      strip(cap + 0.32, R - 0.55, k % 2 ? deck : 0xbfc3c2, slab)
      strip(R - 0.55, R, edge, metal)
      for (const t of [0, 0.94])
        surface(
          [
            point(k, cap, t, 0.013),
            point(k, cap, t + 0.06, 0.013),
            point(k, R, t + 0.06, 0.013),
            point(k, R, t, 0.013),
          ],
          accent,
          stripes,
        )
      for (let i = 0; i < 4; i++) {
        const r = 6 + i * 2
        surface(
          [
            point(k, r, 0.38, 0.018),
            point(k, r, 0.62, 0.018),
            point(k, r + 0.32, 0.38 + 0.24, 0.018),
            point(k, r + 0.32, 0.38, 0.018),
          ],
          edge,
          stripes,
        )
      }
      if (k % 2 === 0) {
        addRail(point(k, R, 0, 0.4), point(k, cap, 0, 0.4))
        for (let j = 3; j <= 17; j += 2) rod(point(k, j, 0), point(k, j, 0, 0.35), 0.08, iron, metal)
      }
    }
    addRail([x - cap, h + 0.4, z], [x + cap, h + 0.4, z])
    return { type: 'pyramid', x, z, w: R * 2, d: R * 2, angle: 0, star: [x, z] }
  }
  function ditch(x, z) {
    // The channel walls rise over a flat drain. The end banks taper down to grade.
    const H = 3.85
    const profile = (u) => max(0, min(1, (abs(u) - 3.5) / 6, (16 - abs(u)) / 4))
    const rise = (v) => max(0, min(1, (19 - abs(v)) / 6))
    const top = (u, v) => H * min(profile(u), rise(v))
    registerHeight(x, z - 3, 32, 38, 0, top)
    const p = (u, v, h = 0) => [x + u, top(u, v) + h, z - 3 + v]
    for (const s of signs) {
      const section = (r, v) => p(s * r, v * (19 - 6 * profile(r)))
      for (const [a, b, c, m] of [
        [3.5, 9.15, deck, slab],
        [9.15, 9.5, color, trim],
        [9.5, 12, edge, stripes],
        [12, 16, deck, slab],
      ]) {
        surface([section(a, -1), section(b, -1), section(b, 1), section(a, 1)], c, m)
        for (const k of signs) {
          const pts = [section(a, k), section(b, k)]
          if (profile(b) > 0) pts.push(p(s * b, k * 19))
          if (profile(a) > 0) pts.push(p(s * a, k * 19))
          surface(pts, accent, stripes)
        }
      }
      addRail(p(s * 9.68, -13, 0.1), p(s * 9.68, 13, 0.1))
      poly(
        [p(s * 4, -9, 0.018), p(s * 4, 9, 0.018), p(s * 9, 9, 0.018), p(s * 9, -9, 0.018)],
        0xf6f4ec,
        mural,
      )
      rect(x + 3.2 * s, 0.018, z - 3, 0.21, 38, color, trim)
    }
    for (let j = 0; j < 86; j++) rect(x, 0.014, z + 15 - j * 0.425, 0.64, 0.19, iron, metal)
    // Open steel culvert ribs frame the skater, with reflective warning bands.
    for (const k of [-1, 0, 1]) {
      const arch = (j, v, r) => [
        x + 11 * r * cos((PI * j) / 24),
        H + 6.4 * r * sin((PI * j) / 24),
        z - 3 + k * 7 + v,
      ]
      for (let j = 0; j < 24; j++) {
        for (const s of signs) {
          rod(arch(j, s * 0.34, 1), arch(j + 1, s * 0.34, 1), 0.16, iron, metal, 6)
          rod(arch(j, s * 0.34, 0.96), arch(j + 1, s * 0.34, 0.96), 0.074, j % 4 < 2 ? color : chalk, trim, 6)
        }
        if (j % 2 === 0) rod(arch(j, -0.34, 1), arch(j, 0.34, 1), 0.13, silver, metal, 5)
      }
    }
    return { type: 'ditch', x, z: z - 3, w: 32, d: 38, angle: 0, star: [x, z - 4] }
  }
  function mega(x, z) {
    // A 13 m gap between asymmetric steel-framed takeoff and landing ramps.
    for (const s of signs) {
      const len = s === 1 ? 11 : 14,
        H = s === 1 ? 4.4 : 3.3,
        W = s === 1 ? 4.4 : 6
      const profile = (t) => H * (s === 1 ? t * (0.55 + 0.45 * t) : t * (1.6 - 0.6 * t))
      const height = (u, v) =>
        profile(min(1, max(0, (s === 1 ? 16 - v : v + 22) / len))) * min(1, max(0, W + 1 - abs(u)))
      const at = (u, t, h = 0) => [x + u, profile(t) + h, z + (s === 1 ? 16 : -22) - s * t * len]
      registerHeight(x, z + (s === 1 ? 10.5 : -15), 2 * W + 2, len, 0, (a, b) =>
        height(a, b + (s === 1 ? 10.5 : -15)),
      )
      for (let j = 0; j < 24; j++) {
        const a = j / 24,
          b = (j + 1) / 24
        surface([at(-W, a), at(-W, b), at(W, b), at(W, a)], deck, planks)
        for (const k of signs) {
          const outer = (t) => at(k * (W + 1), t, -profile(t))
          surface([at(k * W, a), at(k * W, b), outer(b), outer(a)], edge, stripes)
          surface(
            [
              at(k * W, a, 0.02),
              at(k * W, b, 0.02),
              at(k * (W - 0.35), b, 0.02),
              at(k * (W - 0.35), a, 0.02),
            ],
            j % 4 < 2 ? chalk : accent,
            stripes,
          )
          if (j % 4 === 0) rod(outer(b), at(k * W, b, 0.05), 0.09, silver, metal, 5)
        }
        if (j % 5 === 2 && s === 1)
          for (const k of signs) {
            const pt = (u, t) => at(k * 2.15 * u, t - u * 0.06, 0.025)
            surface([pt(0, a), pt(0, b), pt(1, b), pt(1, a)], color, trim)
          }
      }
      const end = (u, h) => at(u, 1, h - H)
      poly([end(-W, 0), end(W, 0), end(W, H), end(-W, H)], 0xf3f3f3, mural)
      for (const k of signs) poly([end(k * W, 0), end(k * W, H), end(k * (W + 1), 0)], iron, metal)
      rod(at(-W, 1), at(W, 1), 0.082, silver, metal, 8)
    }
    for (const k of signs) {
      solids.push({ support: true, x: x + 9 * k, z: z - 1, w: 0.48, d: 0.48, h: 5.2 })
      box(x + 9 * k, 2.6, z - 1, 0.45, 5.2, 0.45, iron, metal)
      for (let j = 0; j < 5; j++) box(x + 9 * k, j + 1, z - 1, 0.48, 0.22, 0.48, j % 2 ? chalk : color, trim)
      addRail([x + 13 * k, 0.65, z + 14], [x + 13 * k, 0.65, z - 19])
      for (let j = 0; j < 12; j++) box(x + 13 * k, 0.3, z + 14 - 3 * j, 0.11, 0.6, 0.11, iron, metal)
    }
    rect(x, 0.008, z - 1.5, 15, 12, edge, stripes)
    for (let i = -6; i <= 6; i++) rect(x + i, 0.012, z - 1.5, 0.42, 12, accent, stripes)
    return { type: 'mega', x, z: z - 1.5, w: 16, d: 41, angle: 0, star: [x + 13, z - 12] }
  }
  return { rainbow, loop, pyramid, ditch, mega }
}
