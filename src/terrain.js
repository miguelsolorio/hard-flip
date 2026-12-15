// All dimensions include the approach banks. Local Z runs along each obstacle.
const { abs, min, max, sin, cos, PI } = Math
const signs = [-1, 1]
const clamp = (x) => min(1, max(0, x))
const steel = 0xb6b7b8
const cream = 0xf3eada
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)

// A shared section for the pool and halfpipe, measured as fractions of the radius.
// The flat bottom sits just above the court paint. The outer bank eases into the ground.
const toe = 0.28,
  lip = 0.64,
  rim = 0.72
function section(r, h, base = 0.045) {
  if (r <= lip) {
    const t = clamp((r - toe) / (lip - toe))
    return base + (h - base) * t * t * (0.7 + 0.3 * t)
  }
  const t = clamp((1 - r) / (1 - rim))
  return h * t * t * (2 - t)
}
// Analytic gradient of the riding face in section(), before rotating to world space.
function sectionSlope(r, h, base = 0.045) {
  const t = clamp((r - toe) / (lip - toe))
  return ((h - base) * t * (1.4 + 0.9 * t)) / (lip - toe)
}
function surfaceNormal(du, dv, angle) {
  const k = 1 / Math.hypot(1, du, dv)
  return [k * (dv * sin(angle) - du * cos(angle)), k, -k * (du * sin(angle) + dv * cos(angle))]
}
const profile = [
  ...Array.from({ length: 13 }, (_, i) => toe + ((lip - toe) * i) / 13),
  lip - 0.014,
  lip,
  rim - 0.01,
  rim,
  ...Array.from({ length: 8 }, (_, i) => rim + ((1 - rim) * (i + 1)) / 8),
]

export function createTerrain({
  index,
  style,
  poly,
  rod,
  metal,
  planks,
  pipeWall,
  openingWall,
  slab,
  stripes,
  light,
  registerHeight,
  addRail,
}) {
  const night = index === 2
  const trim = night ? light : stripes
  const marker = night ? 0x42eaff : style.line
  const { edge, accent, deck: concrete, iron } = style

  function frame(x, z, w, d, angle, height) {
    registerHeight(x, z, w, d, angle, height)
    const c = cos(angle),
      s = sin(angle)
    return (u, y, v) => [x + u * c - v * s, y, z + v * c + u * s]
  }

  // Continuous planar UVs keep the scale of the concrete and its wear across all facets.
  function face(points, color, material = slab, normals) {
    poly(
      points,
      color,
      material,
      points.map(([x, , z]) => [x / 5, -z / 5]),
      normals,
    )
  }

  function bowl(x, z, w, d, h, angle = 0) {
    const P = frame(x, z, w, d, angle, (u, v) => section(Math.hypot((2 * u) / w, (2 * v) / d), h))
    const count = 64
    const lining = [0xc1d6d5, 0xe3dad0, 0xa0b5cd][index]
    const tile = [0x167985, 0x2b4d73, 0xac2678][index]
    const ring = (i, r) => {
      const a = (i / count) * 2 * PI
      return P((cos(a) * w * r) / 2, section(r, h), (sin(a) * d * r) / 2)
    }
    const normal = (i, r) => {
      const a = (i / count) * 2 * PI
      const slope = sectionSlope(r, h)
      return surfaceNormal((2 * cos(a) * slope) / w, (2 * sin(a) * slope) / d, angle)
    }
    for (let i = 0; i < count; i++) {
      const a = (r) => ring(i, r),
        b = (r) => ring(i + 1, r)
      face([P(0, section(0, h), 0), b(toe), a(toe)], lining)
      for (let j = 1; j < profile.length; j++) {
        const r = profile[j - 1],
          t = profile[j]
        const A = a(r),
          B = b(r),
          C = b(t),
          D = a(t)
        if (t > lip - 0.025 && t <= lip) {
          // Alternate glazed tiles in two courses just under the coping.
          for (let k = 0; k < 3; k++) {
            const lo = k / 3,
              hi = (k + 1) / 3
            face(
              [lerp(A, B, lo), lerp(A, B, hi), lerp(D, C, hi), lerp(D, C, lo)],
              (i + k + j) % 2 ? tile : cream,
              stripes,
              [normal(i + lo, r), normal(i + hi, r), normal(i + hi, t), normal(i + lo, t)],
            )
          }
        } else if (t === rim) face([A, B, C, D], marker, trim)
        else if (j === profile.length - 1) face([A, B, C, D], edge, stripes)
        else if (t < lip)
          face([A, B, C, D], lining, slab, [normal(i, r), normal(i + 1, r), normal(i + 1, t), normal(i, t)])
        else face([A, B, C, D], t <= rim ? edge : concrete)
        // Paired slashes mark the approaches around the outside of the pool.
        if (r >= rim && j < profile.length - 2 && i % 8 === 0) {
          const stripe = (a, b, q, offset) => {
            const p = lerp(a, b, offset + q - rim)
            p[1] += 0.014
            return p
          }
          for (const [lo, hi, color] of [
            [0.04, 0.34, edge],
            [0.42, 0.56, accent],
          ]) {
            face(
              [stripe(A, B, r, lo), stripe(A, B, r, hi), stripe(D, C, t, hi), stripe(D, C, t, lo)],
              color,
              stripes,
            )
          }
        }
      }
      rod(a(lip), b(lip), 0.072, steel, metal, 8)
    }
    // Flush drain with a stainless rim and slotted grate.
    const drain = (i, r, y) => P(r * cos((i * PI) / 10), y, r * sin((i * PI) / 10))
    for (let i = 0; i < 20; i++) {
      face([P(0, 0.055, 0), drain(i + 1, 0.29, 0.055), drain(i, 0.29, 0.055)], steel, metal)
      face([P(0, 0.06, 0), drain(i + 1, 0.245, 0.06), drain(i, 0.245, 0.06)], 0x232427, metal)
    }
    for (let i = -3; i <= 3; i++) {
      const v = i * 0.06,
        u = Math.sqrt(0.245 ** 2 - v * v)
      rod(P(-u, 0.065, v), P(u, 0.065, v), 0.014, steel, metal, 4)
    }
  }

  function pipe(x, z, w, d, h, angle = 0, opening = false) {
    const wallMaterial = opening && openingWall ? openingWall : pipeWall
    const end = d / 2,
      run = min(1.5 * h, 0.24 * d),
      flat = end - run
    // Leave the center at grade. Even a small raised seam can pop the board on entry.
    const wall = (r) => section(abs(r), h, 0)
    const P = frame(x, z, w, d, angle, (u, v) => min(wall((2 * u) / w), h * clamp((end - abs(v)) / run)))
    const reach = (r) => end - (run * wall(r)) / h
    // Clip each strip to the sloping end planes, so every entry is rideable.
    const at = (r, v) => P((w * r) / 2, wall(r), v)
    // Sheet joints and wheel marks are measured along the riding surface.
    // A second UV set positions paint independently of the panel dimensions.
    const arc = [0]
    for (let i = 1; i < profile.length; i++) {
      const a = profile[i - 1],
        b = profile[i]
      arc.push(arc[i - 1] + Math.hypot(((b - a) * w) / 2, wall(b) - wall(a)))
    }
    const arcLength = arc[profile.indexOf(lip)]
    const normal = (r) => surfaceNormal((Math.sign(r) * 2 * sectionSlope(abs(r), h, 0)) / w, 0, angle)
    const strip = (a, b, color, mat, j) => {
      const l = reach(a),
        m = reach(b)
      // Use matching upward winding on both walls. The shadow lookup applies
      // a normal bias before the renderer flips a double-sided face.
      const sign = Math.sign(a)
      const points = [at(a, sign * l), at(b, sign * m), at(b, -sign * m), at(a, -sign * l)]
      if (mat === wallMaterial) {
        const uv = [
          [l, arc[j - 1]],
          [m, arc[j]],
          [-m, arc[j]],
          [-l, arc[j - 1]],
        ]
        const artwork = uv.map(([v, distance]) => [
          v / (min(flat * 0.92, 8.8) * 2) + 0.5,
          distance / arcLength,
        ])
        poly(
          points,
          color,
          mat,
          uv.map(([v, t]) => [(sign * v) / 4, t / 4]),
          [normal(a), normal(b), normal(b), normal(a)],
          artwork,
        )
      } else face(points, color, mat)
      for (const s of signs) {
        const A = at(a, s * l),
          B = at(b, s * m)
        const C = P((w * b) / 2, 0, s * end),
          D = P((w * a) / 2, 0, s * end)
        if (l === end || m === end) face([A, B, l === end ? C : D], edge)
        else face([A, B, C, D], edge)
      }
    }
    for (const s of signs) {
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j]
        if (b >= lip - 0.014 && b <= lip)
          strip(s * a, s * b, b === lip ? edge : marker, b === lip ? stripes : trim)
        else if (b === rim) strip(s * a, s * b, accent, stripes)
        else strip(s * a, s * b, b > lip && b < rim ? iron : concrete, b <= lip ? wallMaterial : slab, j)
      }
      const coping = (v) => P((s * lip * w) / 2, h + 0.085, v)
      addRail(coping(-flat), coping(flat))
      // Coping tube weld bands sit below the grind line.
      for (let v = -flat + 0.3; v < flat; v += 3.05) {
        const band = (dv) => P((s * lip * w) / 2, h + 0.028, v + dv)
        rod(band(-0.025), band(0.025), 0.06, steel, metal, 10)
      }
    }
  }

  function wave(x, z, w, d, h, angle = 0) {
    const side = min(1.65 * h, w * 0.26),
      half = w / 2 - side
    const crest = (v) => {
      const t = clamp((abs(v) * 2) / d)
      const rise = sin(t * PI) ** 2
      return h * (t < 0.5 ? 0.1 + 0.9 * rise : rise)
    }
    const P = frame(x, z, w, d, angle, (u, v) => crest(v) * clamp((w / 2 - abs(u)) / side))
    const lane = (s, v, inset) => P(s * (half - inset), crest(v), v)
    for (let i = 0; i < 48; i++) {
      const a = d * (i / 48 - 0.5),
        b = d * ((i + 1) / 48 - 0.5)
      face([lane(-1, b, 0.28), lane(1, b, 0.28), lane(1, a, 0.28), lane(-1, a, 0.28)], concrete, planks)
      for (const s of signs) {
        const A = (k) => lane(s, a, k),
          B = (k) => lane(s, b, k)
        face([A(0), B(0), B(0.18), A(0.18)], edge, stripes)
        face([A(0.18), B(0.18), B(0.28), A(0.28)], marker, trim)
        const bank = (v, t) => P(s * (half + side * t), crest(v) * (1 - t), v)
        face([A(0), B(0), bank(b, 0.5), bank(a, 0.5)], accent)
        face([bank(a, 0.5), bank(b, 0.5), bank(b, 1), bank(a, 1)], accent)
      }
      if (i % 4 < 2) {
        const dash = (s, v) => P(s * 0.07, crest(v) + 0.012, v)
        face([dash(-1, b), dash(1, b), dash(1, a), dash(-1, a)], edge, stripes)
      }
    }
  }

  // Bridge and stair plaza share the same four banks. The continuous slope through
  // the middle of the treads lets the board roll without bouncing on every riser.
  function platform(x, z, w, d, h, angle, stairs) {
    const W = w / 2,
      D = d / 2
    const side = min(h * 1.6, W * 0.45),
      run = min(h * (stairs ? 2.3 : 2.7), D * 0.58)
    const top = W - side,
      end = D - run
    const P = frame(x, z, w, d, angle, (u, v) => h * clamp(min((W - abs(u)) / side, (D - abs(v)) / run)))
    const floor = (u, v, dy = 0) => P(u, h + dy, v)
    face(
      [floor(-top, end), floor(top, end), floor(top, -end), floor(-top, -end)],
      concrete,
      stairs ? slab : planks,
    )

    function handrail(u, v1, v2, rise, segments) {
      const point = (t, lift) => P(u, h - rise * t + lift, v1 + (v2 - v1) * t)
      addRail(point(0, 0.73), point(1, 0.73))
      const count = Math.ceil(abs(v2 - v1) / 2.6)
      for (let i = 0; i <= count; i++) {
        // Seat the foot plates on the centers of full steps.
        const t = stairs
          ? (1 + Math.round(((segments - 2) * i) / count)) / segments
          : 0.04 + (0.92 * i) / count
        rod(point(t, 0), point(t, 0.67), 0.051, iron, metal, 8)
        rod(point(t, 0), point(t, 0.042), 0.147, iron, metal, 8, 0.074)
        rod(point(t, 0.49), point(t, 0.63), 0.054, steel, metal, 8)
      }
    }

    for (const s of signs) {
      const bank = (u, t, dy = 0) => P(u, h * (1 - t) + dy, s * (end + run * t))
      const flank = (k, t, dy = 0) => P(s * (top + side * t), h * (1 - t) + dy, k * (end + run * t))
      face([flank(-1, 0), flank(1, 0), flank(1, 1), flank(-1, 1)], edge)
      face(
        [flank(-1, 0, 0.012), flank(1, 0, 0.012), flank(1, 0.07, 0.012), flank(-1, 0.07, 0.012)],
        marker,
        trim,
      )
      for (let i = -2; i <= 2; i++) {
        const slash = (k, t) => P(s * (top + side * t), h * (1 - t) + 0.014, i * 0.56 + k * 0.135 + t * 0.72)
        face([slash(-1, 0.23), slash(1, 0.23), slash(1, 0.76), slash(-1, 0.76)], cream, stripes)
      }
      const path = stairs ? top * 0.63 : top - 0.72
      for (const k of signs) {
        const outer = (t) => bank(k * (top + side * t), t)
        const inset = (t) => bank(k * path, t)
        face([outer(0), outer(1), inset(1), inset(0)], stairs ? concrete : accent, stairs ? slab : stripes)
        const line = (u, t) => bank(k * (path + u), t, 0.015)
        face([line(0, 0), line(0, 1), line(0.105, 1), line(0.105, 0)], marker, trim)
      }
      if (stairs) {
        const n = Math.max(4, Math.round(h / 0.165))
        for (let i = 0; i < n; i++) {
          const a = i / n,
            b = (i + 1) / n,
            mid = (a + b) / 2
          const step = (k, t, level) => P(k * path, h * (1 - level), s * (end + t * run))
          const A = (k) => step(k, max(0, mid - 1 / n), a)
          const B = (k) => step(k, mid, a),
            C = (k) => step(k, mid, b)
          const nose = (k) => step(k, mid - 0.045 / run, a)
          face([A(-1), A(1), nose(1), nose(-1)], concrete)
          face([nose(-1), nose(1), B(1), B(-1)], i === 0 ? accent : steel, i === 0 ? stripes : metal)
          poly([B(-1), B(1), C(1), C(-1)], edge, slab)
          for (const k of signs) {
            face([B(k), bank(k * path, a), bank(k * path, mid)], iron, metal)
            face([C(k), bank(k * path, b), bank(k * path, mid)], iron, metal)
          }
        }
        handrail(0, s * end, s * D, h, n)
      } else {
        const ramp = (k, t) => bank(k * path, t)
        const plate = 1 - 0.15 / run
        face([ramp(-1, 0), ramp(1, 0), ramp(1, plate), ramp(-1, plate)], concrete, planks)
        face([ramp(-1, plate), ramp(1, plate), ramp(1, 1), ramp(-1, 1)], steel, metal)
        for (const t of [0.29, 0.53]) {
          for (const k of signs) {
            const arrow = (u, v) => bank(k * u, t + v + u * 0.11, 0.015)
            face([arrow(0, 0), arrow(1, 0), arrow(1, 0.075), arrow(0, 0.075)], edge, stripes)
          }
        }
        const curb = (u, k) => floor(s * (top - u), k * end, 0.01)
        face([curb(0, -1), curb(0, 1), curb(0.72, 1), curb(0.72, -1)], iron, stripes)
        handrail(s * (top - 0.36), -end, end, 0)
      }
    }
  }

  const stairs = (x, z, w, d, h, angle = 0) => platform(x, z, w, d, h, angle, true)
  const deck = (x, z, w, d, h, angle = 0) => platform(x, z, w, d, h, angle, false)
  return { bowl, pipe, wave, stairs, deck }
}

// At either open end the sloping deck cuts the wall below the coping.
// Invert the inner section's t²(0.7 + 0.3t) to locate that lower crest.
function pipeCrest(height) {
  let t = Math.sqrt(height)
  for (let i = 0; i < 3; i++)
    t -= (t * t * (0.7 + 0.3 * t) - height) / (t * (1.4 + 0.9 * t))
  return toe + (lip - toe) * t
}

// Query the riding face in local coordinates. A ground launch only needs
// the lip. A pop also needs the lower transition and the run to the far wall.
export function createTransitions(features) {
  const custom = features.filter((f) => f.transition)
  const curved = features.filter((f) => f.type === 'pipe' || f.type === 'bowl')
  return function transitionAt(x, z, dx, dz, popping = false) {
    for (const f of custom) {
      const wall = f.transition(x, z, dx, dz, popping)
      if (wall) return wall
    }
    for (const f of curved) {
      const a = x - f.x,
        b = z - f.z
      if (abs(a) > f.w + f.d || abs(b) > f.w + f.d) continue
      const c = cos(f.angle),
        s = sin(f.angle)
      const u = a * c + b * s,
        v = b * c - a * s
      const bowl = f.type === 'bowl'
      if (abs(v) >= f.d / 2 || abs(u) > f.w / 2) continue
      const run = min(1.5 * f.h, 0.24 * f.d)
      const level = bowl ? 1 : min(1, (f.d / 2 - abs(v)) / run)
      const crest = level < 1 ? pipeCrest(level) : lip
      const rx = f.w / 2, rz = bowl ? f.d / 2 : Infinity
      const r = Math.hypot(u / rx, v / rz)
      if (r > crest + 1e-8 || (!popping && r < crest - 0.028)) continue
      const nu = u / (rx * rx), nv = v / (rz * rz)
      const length = Math.hypot(nu, nv) || 1
      const nx = (nu * c - nv * s) / length,
        nz = (nu * s + nv * c) / length
      // On a curved rim even an initially tangential trajectory will
      // cross the coping. Keep that momentum along the wall instead.
      const approach = dx * nx + dz * nz
      const threshold = bowl ? -0.25 : 1e-6
      if (r > toe + 0.07 && approach > (popping ? threshold : 0.1)) {
        // Local radius of curvature of the elliptical contour, infinite
        // on straight walls. Used to aim diagonal airs back inside the rim.
        const radius = bowl ? (rx * rz) ** 2 * length ** 3 / (r * r) : Infinity
        return { nx, nz, radius, rise: (r - toe) / (lip - toe), room: max(0, crest - r) * r / length }
      }
      if (!popping) continue
      // A flat-bottom ollie can clear a small pool. Intersect the approach
      // ray with the coping ellipse, ignoring the open ends of a pipe.
      const du = dx * c + dz * s, dv = dz * c - dx * s
      const A = (du / rx) ** 2 + (dv / rz) ** 2
      const B = du * nu + dv * nv
      if (A < 1e-10) continue
      const distance = (Math.sqrt(B * B + A * max(0, crest * crest - r * r)) - B) / A
      if (bowl || abs(v + distance * dv) < f.d / 2) return { distance, height: f.h * level }
    }
  }
}
