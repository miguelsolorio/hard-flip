// Flow terrain is swept along curves. Collision uses the actual rendered triangles
// so a rider follows the same surface even on the diagonals between two rollers.
const { PI, abs, min, max, sin, cos, floor, hypot } = Math
const sides = [-1, 1]
const cream = 0xf6ebd0,
  steel = 0xbbbaba
const clamp = (t) => min(1, max(0, t))
const ease = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t))

export function createFlow({
  index,
  style,
  poly,
  rod,
  metal,
  planks,
  mural,
  slab,
  stripes,
  light,
  registerHeight,
  addRail,
}) {
  const { edge, accent, iron, deck } = style
  const marker = index === 2 ? 0x43edff : style.line
  const trim = index === 2 ? light : stripes
  const lane = [0x657880, 0x605765, 0x575d80][index]
  const mark = (points, color, material = stripes) =>
    poly(
      points,
      color,
      material,
      points.map(([x, , z]) => [x / 5, -z / 5]),
    )

  function surface(type, x, z, w, d, star) {
    // One-metre bins keep adaptive sweeps local during contact baking and play.
    const cells = new Map()
    function triangle(a, b, c) {
      const u = b[0] - a[0],
        v = b[2] - a[2],
        r = c[0] - a[0],
        s = c[2] - a[2]
      const det = u * s - v * r
      if (abs(det) < 1e-9) return
      const hit = (x, z) => {
        x -= a[0]
        z -= a[2]
        const i = (x * s - z * r) / det,
          j = (z * u - x * v) / det
        return i >= -1e-7 && j >= -1e-7 && i + j <= 1.0000001
          ? a[1] + i * (b[1] - a[1]) + j * (c[1] - a[1])
          : 0
      }
      const right = floor(max(a[0], b[0], c[0])),
        far = floor(max(a[2], b[2], c[2]))
      for (let i = floor(min(a[0], b[0], c[0])); i <= right; i++)
        for (let j = floor(min(a[2], b[2], c[2])); j <= far; j++) {
          const key = i + 64 * j
          if (!cells.has(key)) cells.set(key, [])
          cells.get(key).push(hit)
        }
    }
    registerHeight(x, z, w, d, 0, (u, v) => {
      const X = x + u,
        Z = z + v
      const bin = cells.get(floor(X) + 64 * floor(Z))
      if (bin)
        for (const sample of bin) {
          const y = sample(X, Z)
          if (y > 0) return y
        }
      return 0
    })
    function face(points, color = deck, material = slab) {
      triangle(points[0], points[1], points[2])
      if (points.length === 4) triangle(points[0], points[2], points[3])
      mark(points, color, material)
    }
    const point = (u, y, v) => [x + u, y, z + v]
    return { feature: { type, x, z, w, d, star, angle: 0 }, face, point }
  }

  // Radial launch with a shallow dished crown, steel rim and mineral-red sunburst.
  function volcano(x, z) {
    z -= 3
    const { feature, point, face } = surface('volcano', x, z, 28, 28, [x, z + 4.1])
    const lip = 3.65,
      height = 3.85,
      count = 56
    const profile = [
      0.62,
      1.5,
      2.2,
      2.7,
      3,
      3.3,
      3.53,
      lip,
      4.02,
      4.22,
      4.7,
      5.3,
      6,
      6.8,
      7.7,
      8.8,
      10,
      11.3,
      12.7,
      13.75,
      14,
    ]
    const ring = (i, r) => {
      const a = (2 * PI * i) / count
      const y =
        r <= lip
          ? 2.06 + (height - 2.06) * clamp((r - 0.62) / (lip - 0.62)) ** 2
          : height * clamp((14 - r) / (14 - 4.22)) ** 2
      return point(cos(a) * r, y, sin(a) * r)
    }
    for (let i = 0; i < count; i++) {
      const A = (r) => ring(i, r),
        B = (r) => ring(i + 1, r)
      face([point(0, 2.06, 0), B(0.62), A(0.62)], i % 2 ? iron : steel, metal)
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j]
        const pts = [A(a), B(a), B(b), A(b)]
        if (b <= lip) face(pts, b === lip ? marker : edge, b === lip ? trim : slab)
        else if (b <= 4.22) face(pts, b === 4.22 ? marker : iron, b === 4.22 ? trim : metal)
        else if (b === 14) face(pts, edge, stripes)
        else {
          const ray = i % 8
          const fill = ray === 0 || (ray === 1 && b <= 8.8) ? accent : ray === 7 && b <= 6.8 ? edge : deck
          face(pts, fill, fill === deck ? slab : stripes)
        }
      }
      rod(A(lip), B(lip), 0.075, steel, metal, 5)
    }
    return feature
  }

  // Alternating high banks flank the sinuous gutter. Each end rolls into grade.
  function snake(x, z) {
    z -= 3
    const { feature, point, face } = surface('snake', x, z, 29, 36, [x, z])
    const path = (v) => 5.5 * sin((v * PI) / 18)
    const sample = (s, u, v) => {
      const h = (2.38 + 0.74 * s * sin((v * PI) / 18)) * ease((18 - abs(v)) / 5)
      const rise = u < 5.7 ? clamp((u - 1.6) / 4.1) ** 2 : clamp((9 - u) / 2.78)
      const y = h * rise + 0.045 * clamp(9 - u) * clamp(18 - abs(v))
      return point(path(v) + s * u, y, v)
    }
    const profile = [0, 0.08, 1.6, 2.4, 3.15, 3.8, 4.35, 4.8, 5.2, 5.45, 5.57, 5.7, 6.22, 6.44, 8.8, 9]
    for (let i = 0; i < 48; i++) {
      const v = -18 + 0.75 * i
      for (const s of sides) {
        const A = (u) => sample(s, u, v),
          B = (u) => sample(s, u, v + 0.75)
        for (let j = 1; j < profile.length; j++) {
          const a = profile[j - 1],
            b = profile[j],
            pts = [A(a), B(a), B(b), A(b)]
          if (b === 0.08) face(pts, i % 4 < 2 ? marker : deck, i % 4 < 2 ? trim : slab)
          else if (b === 5.7 || b === 5.57) face(pts, (i + j) % 2 ? cream : edge, stripes)
          else if (b === 6.22) face(pts, iron, metal)
          else if (b === 6.44) face(pts, marker, trim)
          else if (b > 6.44) face(pts, b === 9 || i % 8 === 0 ? edge : accent, stripes)
          else face(pts, deck, slab)
        }
      }
    }
    return feature
  }

  // Double-sided transfer ramp with a long, grindable center seam.
  function spine(x, z) {
    z -= 2
    const { feature, point, face } = surface('spine', x, z, 32, 16, [x, z])
    const crest = 3.12
    const cuts = [
      -16, -15.8, -11.4, -11.05, -10.8, -10.5, -9, -7, -5, -3, -1, 1, 3, 5, 7, 9, 10.5, 10.8, 11.05, 11.4,
      15.8, 16,
    ]
    const arc = [0, 0.13, 0.28, 0.43, 0.61, 0.84, 1.15, 1.54, 2, 2.55, 3.2, 4, 4.9, 5.95, 7, 7.79, 8]
    for (const s of sides) {
      const wall = (u, v) => point(u, crest * clamp((16 - abs(u)) / 5) * clamp((8 - v) / 7.87) ** 2.65, s * v)
      for (let i = 1; i < cuts.length; i++)
        for (let j = 1; j < arc.length; j++) {
          const a = cuts[i - 1],
            b = cuts[i],
            r = arc[j - 1],
            t = arc[j],
            m = abs((a + b) / 2)
          const pts = [wall(a, r), wall(b, r), wall(b, t), wall(a, t)]
          if (t === 0.13 || t === 8) face(pts, steel, metal)
          else if (t === 0.28 || (m > 10.8 && m < 11.4)) face(pts, marker, trim)
          else if (m > 10.5) face(pts, m > 15.8 || m < 11 ? edge : accent, stripes)
          else {
            face(pts, deck, planks)
            if (m <= 5 && r >= 0.61 && t <= 4.9) {
              const uv = (u, v) => [0.5 + s * u * 0.098, 1 - (v - 0.61) / 4.29]
              poly(
                pts.map(([X, y, Z]) => [X, y + 0.017, Z]),
                0xe1ded8,
                mural,
                [uv(a, r), uv(b, r), uv(b, t), uv(a, t)],
              )
            }
          }
        }
    }
    addRail(point(-11, crest + 0.09, 0), point(11, crest + 0.09, 0))
    return feature
  }

  // Open crescent. The rider can carve laterally through the concave wall or
  // coast straight at its tiled rim and turn back down the radius.
  function cradle(x, z) {
    z += 4
    const { feature, point, face } = surface('cradle', x, z, 36, 36, [x, z - 6])
    const lip = 12.2,
      count = 56
    const profile = [
      5,
      6,
      7,
      8,
      8.85,
      9.55,
      10.13,
      10.6,
      11,
      11.33,
      11.6,
      11.8,
      11.97,
      12.06,
      lip,
      12.45,
      12.95,
      13.1,
      14,
      15.1,
      16.1,
      17,
      17.8,
      18,
    ]
    const ring = (i, r) => {
      const a = (PI * i) / count
      const h = (3.28 + 2.05 * sin(a) ** 2) * ease(min(i, count - i) / 9)
      const y = h * (r <= lip ? clamp((r - 5) / (lip - 5)) ** 2.62 : clamp((18 - r) / (18 - 13.1)))
      return point(r * cos(a), y, -r * sin(a))
    }
    for (let i = 0; i < count; i++) {
      const A = (r) => ring(i, r),
        B = (r) => ring(i + 1, r)
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j]
        const pts = [A(a), A(b), B(b), B(a)]
        if (b === lip || b === 12.06) face(pts, marker, trim)
        else if (b > lip)
          face(pts, b === 13.1 ? accent : b <= 12.95 ? iron : edge, b <= 12.95 ? metal : stripes)
        else if (b === 11.97 || b === 11.8) face(pts, (i + j) % 2 ? cream : iron, stripes)
        else if ((i % 14 === 0 || i % 14 === 13) && b > 6) face(pts, accent, stripes)
        else face(pts, b === 6 ? edge : deck, planks)
      }
      rod(A(lip), B(lip), 0.09, steel, metal, 5)
    }
    feature.transition = (a, b, dx, dz, popping) => {
      const u = a - x,
        v = b - z,
        r = hypot(u, v)
      // Follow the tapered wings down to the open mouth. The angular
      // cut keeps the low, almost level ends clear for through traffic.
      if (r < 6 || r > lip || -v < 0.18 * r || (!popping && r < lip - 0.42)) return
      if (dx * u + dz * v > r * (popping ? -0.25 : 0.1))
        return { nx: u / r, nz: v / r, radius: r, rise: (r - 5) / (lip - 5), room: lip - r }
    }
    feature.z = z - 9
    feature.d = 18
    return feature
  }

  // An unbroken asphalt circuit with six rollers, raised outer berms,
  // checkered apex curbs, a racing line and a start stripe across both lanes.
  function pump(x, z) {
    z -= 3.5
    const { feature, point, face } = surface('pump', x, z, 33, 38, [x + 9.9, z])
    const count = 96
    const profile = [
      0.28, 0.37, 0.407, 0.42, 0.44, 0.51, 0.59, 0.604, 0.68, 0.727, 0.755, 0.795, 0.83, 0.852, 0.89, 0.986,
      1,
    ]
    function ring(i, r) {
      const a = (i * 2 * PI) / count
      const rollers = 0.98 * sin(3 * a) ** 2
      const berm = (1.65 + 0.85 * sin(a) ** 2) * clamp((r - 0.61) / 0.22) ** 2
      const approach = ease((r - 0.28) / 0.18)
      const shoulder = clamp((1 - r) / 0.148)
      const y = approach * shoulder * (0.18 + rollers + berm)
      return point(cos(a) * r * 16.5, y, sin(a) * r * 19)
    }
    for (let i = 0; i < count; i++) {
      const A = (r) => ring(i, r),
        B = (r) => ring(i + 1, r)
      for (let j = 1; j < profile.length; j++) {
        const a = profile[j - 1],
          b = profile[j],
          pts = [A(a), B(a), B(b), A(b)]
        if (b === 0.42 || b === 0.755) face(pts, cream, stripes)
        else if ((b === 0.604 && i % 4 < 2) || b === 0.852) face(pts, marker, trim)
        else if (b === 0.407 || b === 0.795) face(pts, i % 4 < 2 ? cream : accent, stripes)
        else if (i < 2 && b >= 0.44 && b <= 0.727) face(pts, (i + j) % 2 ? iron : cream, stripes)
        else if (b <= 0.37 || b > 0.852) face(pts, b === 1 ? edge : deck)
        else face(pts, lane)
      }
    }
    return feature
  }
  return { volcano, snake, spine, cradle, pump }
}
