import * as T from 'three'

const { abs, exp, sin, cos, sqrt, PI } = Math
const bell = (d, w) => exp(-((d / w) ** 2))
const saturate = (x) => Math.min(1, Math.max(0, x))

// Cross sections in millimetres from the chin to the crown. The front
// half is sampled more densely through the eyes, nose and lips.
const skull = [
  [-105, 5, 73, 66],
  [-101, 24, 88, 41],
  [-94, 39, 99, 14],
  [-84, 54, 103, -11],
  [-72, 65, 104, -29],
  [-56, 75, 107, -52],
  [-40, 81, 109, -73],
  [-28, 86, 109, -85],
  [-9, 92, 111, -96],
  [8, 93, 109, -102],
  [18, 92, 109, -104],
  [34, 94, 115, -109],
  [46, 96, 116, -113],
  [76, 101, 114, -115],
  [103, 97, 104, -108],
  [131, 82, 85, -91],
  [154, 54, 55, -62],
  [168, 0, 0, -8],
]

function section(y) {
  let i = 0
  while (i < skull.length - 2 && y > skull[i + 1][0]) i++
  const a = skull[Math.max(i - 1, 0)],
    b = skull[i]
  const c = skull[i + 1],
    d = skull[Math.min(i + 2, skull.length - 1)]
  const t = (y - b[0]) / (c[0] - b[0])
  return [1, 2, 3].map(
    (k) =>
      b[k] +
      0.5 *
        t *
        (c[k] - a[k] + t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] + t * (3 * (b[k] - c[k]) + d[k] - a[k]))),
  )
}

function patch(width, height, sample) {
  const pos = [],
    colors = [],
    indices = []
  for (let j = 0; j <= height; j++)
    for (let i = 0; i <= width; i++) {
      const [x, y, z, c] = sample(i / width, j / height)
      pos.push(x * 0.001, y * 0.001, z * 0.001)
      colors.push(c.r, c.g, c.b)
      const k = j * (width + 1) + i
      if (i && j) indices.push(k - width - 2, k - width - 1, k, k - width - 2, k, k - 1)
    }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function sculptFace(g, kit, index, part) {
  const skin = new T.Color(kit.skin),
    lip = new T.Color(kit.lip)
  const iris = new T.Color([0x503322, 0x39211a, 0x486869][index])
  const brow = new T.Color(kit.hair).multiplyScalar(index === 2 ? 0.21 : 0.64)
  const eyeX = [35, 34, 36][index],
    eyeY = 14,
    span = index === 1 ? 16.5 : 16
  const mouthX = [29, 31, 28][index]
  const mouthY = (x) => -46 - 1.3 * bell(x, 4) + (index === 1 ? 2.1 : 0.35) * (x / mouthX) ** 2
  const browY = (x) => 32 + 4.5 * bell(x - 46, 21) - 3 * bell(x - 69, 7)
  const nose = [1.02, 0.87, 0.97][index]
  const jaw = [1.01, 0.926, 0.981][index]
  function surface(x, y, row = section(y)) {
    const [w, front, back] = row
    const u = abs(x),
      eye = u - eyeX
    const z = (front + back) / 2 + ((front - back) / 2) * sqrt(Math.max(0, 1 - (x / Math.max(w, 1)) ** 2))
    const f = (cx, cy, rx, ry) => bell(u - cx, rx) * bell(y - cy, ry)
    const cheeks = 5 * f(50, -6, 29, 19) - 4 * f(59, -34, 18, 21)
    const eyes = -5.6 * f(eyeX, 18, 22, 13) + 3.6 * f(eyeX, 13, 15, 7) + 4.4 * f(eyeX, 31, 27, 9)
    const bridge = 15 * f(0, 2, 11, 23) + 19 * f(0, -12, 12, 10) + 9 * f(13, -16, 7, 7)
    const under = -3 * f(10, -21, 5, 3) + 2 * f(5, -30, 3, 8)
    const mouth =
      6 * f(0, -42, 36, 20) +
      5.4 * f(0, mouthY(u) + 4, 22, 4.5) +
      5.6 * f(0, mouthY(u) - 5, 21, 4.4) -
      2.1 * f(0, mouthY(u), 22, 1.8)
    const chin = 5 * f(0, -80, 26, 14) - 2 * f(0, -62, 20, 5)
    return z + (cheeks + eyes + bridge * nose + under + mouth + chin) * saturate((w - u) / 18)
  }
  // Compress the angular sampling interval over the face. This keeps the
  // silhouette smooth while retaining the thin shadow between the lips.
  const ys = [-105, -103, -101, -98, -94, -89, -84, -79, -74, -69, -64]
  for (let y = -61; y <= 44; y += y >= -56 && y < -37 ? 1 : 2) ys.push(y)
  ys.push(50, 57, 65, 76, 88, 103, 117, 131, 145, 154, 161, 166, 168)
  const rows = ys.map((y) => {
    const row = section(y)
    row[0] *= 1 + (jaw - 1) * bell(y + 62, 48)
    return row
  })
  g.finish = 'skin'
  const head = patch(108, ys.length - 1, (u, v) => {
    const j = Math.round(v * (ys.length - 1)),
      y = ys[j]
    const [w, front, back] = rows[j]
    const t = 2 * u - 1
    const a = 1.22 * t + (PI - 1.22) * t ** 5
    const x = w * sin(a),
      dx = abs(x)
    const c = skin.clone()
    if (cos(a) < 0) return [x, y, (front + back) / 2 + (front - back) * 0.5 * cos(a), c.multiplyScalar(0.8)]
    const z = surface(x, y, rows[j])
    const f = (cx, cy, rx, ry) => bell(dx - cx, rx) * bell(y - cy, ry)
    const line = mouthY(dx)
    const rouge = 0.29 * f(52, -12, 23, 17) + 0.39 * f(0, -14, 14, 11)
    c.lerp(lip, rouge)
    const upper = 7 - 2 * bell(dx, 4)
    c.lerp(lip, 1.12 * bell(dx, mouthX) * bell(y - line, y > line ? upper + 2 : 9))
    let ao =
      1 -
      0.38 * f(eyeX, 21, 27, 13) -
      0.22 * f(eyeX, 4, 18, 5) -
      0.21 * f(0, -22, 17, 5) -
      0.23 * f(0, -60, 17, 4)
    ao *=
      1 - 0.83 * f(0, line, mouthX * 0.97, 1.47) - 0.39 * f(mouthX, line, 4, 3) - 0.73 * f(10, -20, 4.8, 2.7)
    ao *= 1 - 0.51 * bell(y - 75, 31) - 0.42 * bell(y + 108, 13)
    if (index === 0) {
      const beard = saturate((-y - 62 + 0.54 * dx) / 18) * (1 - f(0, -47, 31, 12))
      ao *= 1 - 0.33 * beard - 0.44 * f(12, -36 - 0.16 * dx, 17, 4)
    }
    return [x, y, z, c.multiplyScalar(ao)]
  })
  part(g, head, 0xffffff)
  for (const side of [-1, 1]) {
    // Curved cornea and eyelid ribbons share the same outline.
    function eyePoint(u, v) {
      const t = side * (u * 2 - 1)
      const x = side * (eyeX + span * t),
        shape = Math.max(0, 1 - t * t) ** 0.76
      const y = eyeY + 1.08 * t + (8.5 * v - 3.35) * shape
      return [x, y, surface(x, y) + 0.92 + 1.9 * shape * sin(PI * v)]
    }
    g.finish = 'eye'
    part(
      g,
      patch(30, 12, (u, v) => {
        const [x, y, z] = eyePoint(u, v)
        const r = Math.hypot(x - side * (eyeX - 1), y - eyeY - 1.25)
        const col = new T.Color(0xb3a59b)
        if (r < 7.1) col.copy(iris).multiplyScalar(r > 5.8 ? 0.36 : 1.3)
        if (r < 3.1) col.setHex(0x140f0e)
        col.multiplyScalar(0.98 - 0.61 * bell(v - 1, 0.41) - 0.48 * bell(abs(2 * u - 1) - 1, 0.34))
        if (Math.hypot(x - side * (eyeX - 1) - 2.5, y - eyeY - 3.3) < 1.06) col.setHex(0xfff8e9)
        return [x, y, z, col]
      }),
      0xffffff,
    )
    g.finish = 'skin'
    for (const sign of [-1, 1]) {
      part(
        g,
        patch(26, 5, (u, v) => {
          const d = sign > 0 ? v : 1 - v
          const [x, base, z] = eyePoint(u, sign > 0 ? 1 : 0)
          const y = base + sign * d * (sign > 0 ? 5.5 : 4.2) * sin(PI * u)
          const c = skin.clone().lerp(lip, 0.33)
          c.multiplyScalar(sign > 0 ? 0.13 + 0.74 * sin(PI * d) : 0.66 + 0.26 * d)
          return [x, y, z + (surface(x, y) - z) * d + 1.18 * sin(PI * d) + 0.23, c]
        }),
        0xffffff,
      )
    }
    g.finish = 'hair'
    part(
      g,
      patch(17, 3, (u, v) => {
        const t = side > 0 ? u : 1 - u
        const x = side * (17 + 51 * t)
        const y =
          browY(abs(x)) + (v - 0.5) * (index === 1 ? 6 : 8) * (1 - 0.63 * t) * saturate(18 * t * (1 - t))
        return [
          x,
          y,
          surface(x, y) + 0.95 + 0.62 * sin(PI * v),
          brow
            .clone()
            .lerp(skin, 0.35 * abs(2 * v - 1) ** 3 + 0.15 * bell(t, 0.14))
            .multiplyScalar(0.92 + 0.23 * sin(97 * t)),
        ]
      }),
      0xffffff,
    )
  }
}
