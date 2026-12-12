// Perimeter set dressing. All rigid parts share the park's static material batches.
// The 5.8m setback keeps these props outside the full sweep of the chase camera.
export function addDetails({
  index,
  style,
  box,
  rod,
  poly,
  panel,
  rect,
  solid,
  light,
  slab,
  glow,
  decal,
  heightAt,
  rails,
  canvas,
  lit,
  rand,
  pick,
}) {
  const { sin, cos, PI, hypot } = Math
  const coast = index === 0
  const night = index === 2
  const axis = [-1, 1]
  const ink = 0x242426,
    steel = 0x76797b,
    silver = 0xb3afa8,
    rust = 0x68433a
  const uv = (u, v) => [
    [0, 0],
    [u, 0],
    [u, v],
    [0, v],
  ]
  const post = (x, z, bottom, top, r, color = steel, n = 6, r2 = r) =>
    rod([x, bottom, z], [x, top, z], r, color, solid, n, r2)
  const spot = (x, z, w, d) => rect(x, -0.11, z, w, d, 0x1f1d24, decal)
  function texture(w, h, paint) {
    return lit(
      canvas(
        w,
        h,
        (g, w, h) => {
          paint(g, w, h)
          for (let i = 0; i < (w * h) / 9; i++) {
            g.fillStyle = rand() > 0.45 ? '#ffffff19' : '#03070126'
            g.fillRect(rand() * w, rand() * h, 1, rand() * 4)
          }
        },
        true,
      ),
    )
  }
  // The wider low-contrast weave reads through the mips without moire at long range.
  const mesh = lit(
    canvas(
      256,
      256,
      (g, w, h) => {
        for (let i = -256; i <= 512; i += 32) {
          for (const side of axis) {
            g.beginPath()
            g.moveTo(i, 0)
            g.lineTo(i + side * w, h)
            g.lineWidth = 2.6
            g.strokeStyle = '#5a5b60'
            g.stroke()
            g.lineWidth = 1.1
            g.strokeStyle = side === 1 ? '#f9fbfa' : '#b8b8bd'
            g.stroke()
          }
        }
      },
      true,
    ),
  )
  Object.assign(mesh, { transparent: true, alphaTest: 0.035, depthWrite: false, forceSinglePass: true })
  function fence(x, z, length, alongZ, h) {
    const n = Math.ceil(length / 3)
    const p = (u, v) => [x + (alongZ ? 0 : u), v, z + (alongZ ? u : 0)]
    const colored = night ? 0x36465c : 0x656767
    const half = length * 0.5
    panel(x, h * 0.5 + 0.09, z, length, h, alongZ ? PI * 0.5 : 0, 0xb3b8c0, mesh, uv(length / 1.02, h / 1.06))
    for (const y of [0.09, h + 0.09]) rod(p(-half, y), p(half, y), 0.041, colored)
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * length
      const cap = i === 0 || i === n
      if (cap) {
        rod(p(u, 0.24), p(u + ((i === 0 ? 1 : -1) * length) / n, h + 0.09), 0.028, colored)
        rod(p(u, -0.1), p(u, 0.19), 0.1, steel)
      }
      rod(p(u, -0.12), p(u, h + 0.145), cap ? 0.077 : 0.053, colored)
      rod(p(u, h + 0.125), p(u, h + 0.19), cap ? 0.085 : 0.068, silver, solid, 6, 0.018)
    }
  }
  // Cast-iron drains. The beveled outer lip, through-slots and silt are baked together.
  const grate = texture(512, 256, (g, w, h) => {
    g.fillStyle = '#56534d'
    g.fillRect(0, 0, w, h)
    for (const [inset, c] of [
      [4, '#9b9284'],
      [8, '#221f1c'],
      [14, '#b8a792'],
      [18, '#625952'],
    ]) {
      g.fillStyle = c
      g.fillRect(inset, inset, w - 2 * inset, h - 2 * inset)
    }
    for (let i = 0; i < 16; i++)
      for (let j = 0; j < 2; j++) {
        const x = 32 + 28.8 * i,
          y = 33 + j * 102
        g.fillStyle = '#b4a891'
        g.fillRect(x, y, 16, 91)
        g.fillStyle = '#17191a'
        g.fillRect(x - 2, y - 3, 16, 91)
      }
    g.fillStyle = '#1d1c1a'
    for (const x of [19, 493]) for (const y of [20, 236]) g.fillRect(x - 4, y - 4, 8, 8)
  })
  for (const s of axis)
    for (const [x, z] of [
      [7, 19],
      [-7, 1],
      [8, -8],
      [-4, -27],
      [16, 27],
      [16, -17],
    ]) {
      if (heightAt(s * x, s * z) > 0.01) continue
      rect(s * x, 0.008, s * z, 2.2, 1.5, 0x473832, decal)
      rect(s * x, 0.013, s * z, 0.86, 0.43, 0xe0ded9, grate)
    }
  // Exact positions match the footplates emitted by bar().
  for (const r of rails) {
    const dx = r.x2 - r.x1,
      dz = r.z2 - r.z1
    const n = Math.ceil(hypot(dx, dz) / 3 - 0.00001)
    for (let i = 0; i <= n; i++) {
      const t = 0.05 + (i * 0.9) / n
      const x = r.x1 + dx * t,
        z = r.z1 + dz * t,
        y = heightAt(x, z)
      post(x, z, y + 0.04, y + 0.077, 0.089, steel, 8, 0.064)
      for (const u of axis)
        for (const v of axis) {
          const X = x + 0.112 * u,
            Z = z + 0.112 * v
          post(X, Z, y + 0.038, y + 0.062, 0.022, ink, 6, 0.017)
          rect(X, y + 0.063, Z, 0.026, 0.026, silver)
        }
    }
  }

  // Tiny curled leaves and tufts collect along expansion joints, clear of riding lines.
  for (let i = 0; i < 135; i++) {
    const s = i % 2 === 0 ? 1 : -1
    const x = i % 4 < 2 ? s * (25 - 0.57 * rand()) : s * rand() * 24
    const z = i % 4 < 2 ? (rand() - 0.5) * 75 : s * (38 - 0.57 * rand())
    if (heightAt(x, z) > 0.01) continue
    rect(x, 0.012, z, 0.65, 0.42, 0x48372d, decal)
    const count = 4 + Math.floor(rand() * 8)
    for (let j = 0; j < count; j++) {
      const a = rand() * PI * 2,
        l = 0.05 + rand() * 0.14
      const X = x + rand() * 0.23 - 0.115,
        Z = z + rand() * 0.17 - 0.085
      const C = pick([0x655439, 0xac7754, 0x968252, 0x646039, 0x4a4437])
      const tip = [X + l * cos(a), 0.026 + rand() * 0.065, Z + l * sin(a)]
      poly([[X, 0.013, Z], [X + l * 0.28 * sin(a), 0.018, Z - l * 0.28 * cos(a)], tip], C)
      poly([[X, 0.013, Z], [X - l * 0.21 * sin(a), 0.019, Z + l * 0.21 * cos(a)], tip], C)
    }
  }
  // Splayed monopole footings, access covers and service conduits.
  for (const sx of axis)
    for (const sz of axis) {
      const x = sx * 131,
        z = sz * (coast && sx < 0 ? 42 : 31)
      spot(x, z, 2.7, 2.7)
      box(x, 0.14, z, 0.84, 0.53, 0.84, 0x9f9c95, slab)
      box(x, 0.43, z, 0.64, 0.07, 0.64, steel)
      post(x, z, 0.44, 1.09, 0.215, ink, 8, 0.135)
      post(x, z, 1.08, 1.14, 0.17, silver, 8)
      box(x - 0.14 * sx, 1.85, z, 0.22, 0.54, 0.37, 0x858581)
      box(x - 0.27 * sx, 1.85, z, 0.032, 0.5, 0.32, 0x494d50)
      post(x - 0.21 * sx, z, 0.45, 1.65, 0.035, steel)
      const h = coast ? 8.4 : 10.6
      post(x, z, 1.08, h + 0.33, 0.137, 0x56575a, 9, 0.074)
      const a = Math.atan2(x, -z)
      const at = (u, v, d) => [x + u * cos(a) - d * sin(a), h + v, z + u * sin(a) + d * cos(a)]
      for (const v of [-0.32, 0.32]) {
        rod(at(-1.23, v, 0), at(1.23, v, 0), 0.065, ink)
        for (let i = -2; i <= 2; i++) {
          const p = (u, k, d) => at(0.51 * i + u, v + k + d * 0.29, 0.1 + d - k * 0.29)
          const face = (w, h, d) => [p(-w, -h, d), p(w, -h, d), p(w, h, d), p(-w, h, d)]
          const front = face(0.238, 0.253, 0.23),
            rear = face(0.179, 0.181, 0)
          poly(rear, ink)
          for (let j = 0; j < 4; j++) poly([rear[j], rear[(j + 1) % 4], front[(j + 1) % 4], front[j]], 0x57565a)
          poly(front, ink)
          const lamp = night ? 0xe6f7ff : 0xffeacf
          poly(face(0.2, 0.21, 0.233), coast ? 0x8e9090 : lamp, coast ? solid : light)
          for (let k = -1; k <= 1; k++)
            rod(p(-0.21, k * 0.106, 0.24), p(0.21, k * 0.106, 0.24), 0.011, 0x4e4d4e, solid, 4)
        }
      }
      for (const s of axis) rod(at(0, -1.12, 0), at(s * 1.05, -0.32, 0), 0.042, steel)
      if (!coast)
        panel(...at(0, 0, 0.51), night ? 7 : 4.25, night ? 5.1 : 2.65, a, night ? 0x9cbffa : 0x8e6840, glow)
    }

  if (coast) {
    const boardwalk = texture(512, 512, (g, w, h) => {
      g.fillStyle = '#c4ad91'
      g.fillRect(0, 0, w, h)
      for (let x = 0; x < w; x += 32) {
        g.fillStyle = 'rgba(66,39,22,' + rand() * 0.35 + ')'
        g.fillRect(x, 0, 32, h)
        g.fillStyle = '#493e35'
        g.fillRect(x, 0, 2, h)
        g.fillRect(x, 0, 32, 2)
        for (const u of [6, 24]) for (const v of [8, 505]) g.fillRect(x + u, v, 2, 2)
        for (let k = 0; k < 140; k++) {
          g.fillStyle = rand() > 0.5 ? '#241a0d12' : '#fcf9ec15'
          g.fillRect(x + rand() * 32, rand() * h, 0.65, rand() * 180)
        }
      }
    })
    rect(0, -0.12, 0, 276, 330, 0xede4cf, boardwalk, uv(94, 113))
    for (const s of axis) {
      fence(s * 131, 12 * s, 32, true, 1.8)
      fence(21 * s, 158 * s, 16, false, 1.8)
      // Weathered timber guard rail with a steel midline.
      for (let n = -5; n <= 5; n++) {
        const x = n * 2.85
        box(x, 0.44, s * 161, 0.175, 1.16, 0.175, 0x805e46)
        box(x, 1.02, s * 161, 0.19, 0.055, 0.19, steel)
      }
      box(0, 0.94, s * 161, 28.5, 0.12, 0.14, 0x977963)
      rod([-14.25, 0.48, s * 161], [14.25, 0.48, s * 161], 0.022, steel)
      // Benches on the promenade, individual slats on bent metal frames.
      for (const x of [-10, 1, 11]) {
        const z = s * 158.6
        spot(x, z, 3.8, 1.8)
        for (const u of axis) {
          post(x + u * 0.81, z, -0.12, 0.32, 0.07, ink)
          rod([x + 0.81 * u, 0.27, z - 0.26], [x + 0.81 * u, 0.27, z + 0.26], 0.046, ink)
          rod([x + 0.81 * u, 0.27, z + 0.21 * s], [x + 0.81 * u, 0.81, z + 0.35 * s], 0.037, ink)
        }
        for (let i = -2; i <= 2; i++) box(x, 0.33, z + 0.093 * i, 2.2, 0.06, 0.08, 0xaa7154)
        for (let i = 0; i < 3; i++) box(x, 0.52 + i * 0.115, z + (0.23 + i * 0.03) * s, 2.2, 0.096, 0.05, 0xb78664)
      }
      const x = 26 * s,
        z = 156 * s
      post(x, z, -0.12, 0.9, 0.36, 0x2b655b, 14)
      for (const y of [0.06, 0.78, 0.91]) post(x, z, y, y + 0.058, 0.381, ink, 14)
      post(x, z, 0.95, 1.13, 0.37, 0x35514d, 14, 0.22)
      post(x, z, 1.13, 1.14, 0.22, ink, 14, 0)
    }
    // Elevated beach patrol hut with painted cladding, wraparound glazing and ramp.
    const x = -29,
      z = -164
    box(x, 0, z, 8, 1, 6, 0x897965)
    for (const u of axis)
      for (const v of axis) {
        box(x + 2 * u, 1.24, z + 1.65 * v, 0.23, 2.5, 0.23, 0x718784)
        rod([x + 2 * u, 0.05, z + 1.65 * v], [x - 2 * u, 2.4, z + 1.65 * v], 0.08, 0x53686c)
      }
    box(x, 2.4, z, 6.6, 0.3, 5, 0x537579)
    box(x, 3.21, z, 4.6, 1.45, 3.6, 0x7eabb4)
    for (let j = 0; j < 6; j++) box(x, 2.66 + j * 0.23, z, 4.64, 0.034, 3.64, 0x577e89)
    box(x, 4.51, z, 4.4, 1.2, 3.4, 0x263942)
    for (const y of [3.95, 5.13]) box(x, y, z, 4.8, 0.125, 3.8, 0xc7d4d0)
    for (const s of axis) {
      for (let i = -2; i <= 2; i++) box(x + i * 1.11, 4.53, z + s * 1.72, 0.086, 1.21, 0.083, 0x89a6af)
      box(x + s * 2.95, 3.08, z, 0.08, 1.11, 0.08, 0xe4ded4)
      box(x + s * 2.95, 3.58, z, 0.07, 0.08, 4.8, 0xc6d8d7)
    }
    box(x, 5.23, z, 5.77, 0.19, 4.73, 0xc2dcd8)
    post(x - 1, z, 5.26, 8.17, 0.039, steel)
    // Rippled warning pennant and the white ring on the hut's back rail.
    for (let i = 0; i < 12; i++) {
      const flag = (j, d) => [
        x - 1 + j * 0.14,
        8.02 - d * 0.77 * (1 - j / 12) + 0.09 * sin(j * 0.72),
        z + 0.14 * sin(j * 0.9),
      ]
      poly([flag(i, 0), flag(i, 1), flag(i + 1, 1), flag(i + 1, 0)], 0xde3e25)
    }
    const loop = (i) => [x + 1.43 + 0.386 * sin((PI * i) / 12), 3.26 + 0.386 * cos((PI * i) / 12), z + 1.95]
    for (let i = 0; i < 24; i++) rod(loop(i), loop(i + 1), 0.081, i % 6 < 2 ? 0xdcd4c0 : 0xe94b2c)

    poly(
      [
        [x + 3, 2.53, z + 1.7],
        [x + 3, 2.53, z + 2.46],
        [x + 11, -0.1, z + 2.46],
        [x + 11, -0.1, z + 1.7],
      ],
      0x95afae,
    )
    for (const d of [1.7, 2.46]) {
      for (let i = 0; i < 5; i++) post(x + 3 + i * 2, z + d, 2.5 - i * 0.65, 3.47 - i * 0.65, 0.048, 0xc2dcd8)
      rod([x + 3, 3.47, z + d], [x + 11, 0.86, z + d], 0.055, 0xc2dcd8)
    }
    return
  }
  // Keep the apron outside the playable floor, above the reflected camera's sight line.
  for (const side of [-1, 1]) {
    rect(side * 132.25, -0.12, 0, 10.5, 329, 0x817778, slab, uv(1.5, 49))
    rect(0, -0.12, side * 159.25, 254, 10.5, 0x817778, slab, uv(38, 1.5))
  }
  for (const s of axis) {
    box(s * 136, 0.31, 0, 0.54, 1.29, 329, 0x767170, slab)
    box(0, 0.31, s * 163, 272, 1.29, 0.54, 0x767170, slab)
    fence(s * 131.35, 0, 54, true, 2.56)
    fence(s * 18.5, -158.6, 25, false, night ? 2.97 : 2.26)
    fence(s * 18.5, 158.6, 25, false, night ? 2.97 : 2.26)
  }
  // Rooftop air handling equipment. Louver and fan details share one small tiled texture.
  const louver = texture(512, 256, (g, w, h) => {
    g.fillStyle = '#272930'
    g.fillRect(0, 0, w, h)
    for (let i = 0; i < 24; i++) {
      g.fillStyle = '#77777a'
      g.fillRect(6, 7 + 10 * i, w - 12, 5)
      g.fillStyle = '#b4b3ad'
      g.fillRect(6, 7 + 10 * i, w - 12, 1)
    }
    g.fillStyle = '#484548'
    for (let i = 0; i < 7; i++) g.fillRect(i * 84, 0, 5, h)
  })
  const fan = texture(256, 256, (g, w, h) => {
    g.fillStyle = '#989589'
    g.fillRect(0, 0, w, h)
    g.translate(128, 128)
    g.beginPath()
    g.arc(0, 0, 119, 0, PI * 2)
    g.fillStyle = '#17191c'
    g.fill()
    for (let i = 0; i < 8; i++) {
      g.rotate(PI / 4)
      g.beginPath()
      g.ellipse(12, 58, 17, 50, 0.22, 0, PI * 2)
      g.fillStyle = '#3c3d3c'
      g.fill()
    }
    g.strokeStyle = '#77756f'
    g.lineWidth = 2
    for (let i = 2; i <= 16; i++) {
      g.beginPath()
      g.arc(0, 0, i * 7, 0, PI * 2)
      g.stroke()
    }
    for (let i = 0; i < 5; i++) {
      g.rotate(PI / 5)
      g.fillStyle = '#636364'
      g.fillRect(-2, -116, 4, 232)
    }
  })
  function ac(x, z) {
    const color = pick([0xb6b3ad, 0x868990, 0x81857b])
    spot(x, z, 6.5, 5.1)
    box(x, 0.07, z, 3.5, 0.38, 1.85, ink)
    box(x, 0.99, z, 3.41, 1.61, 1.72, color)
    box(x, 1.81, z, 3.49, 0.099, 1.8, silver)
    for (const s of axis) {
      rect(x + 0.8 * s, 1.87, z, 1.5, 1.5, color, fan)
      panel(x, 0.97, z + 0.87 * s, 3.09, 1.25, 0, 0xe5e2dc, louver)
      panel(x + 1.72 * s, 0.97, z, 1.54, 1.23, PI * 0.5, 0xe5e2dc, louver)
    }
    box(x + 0.7, 1.08, z - 0.92, 0.44, 0.58, 0.095, steel)
    post(x + 0.7, z - 1.03, -0.11, 0.96, 0.043, ink)
    post(x + 0.88, z - 1.03, -0.11, 0.96, 0.034, rust)
  }
  for (const s of axis) {
    for (const z of [-34, 6, 32]) ac(133.6 * s, z)
    ac(s * 19, 160.9 * s)
    for (const z of [-22, 21]) {
      box(s * 132.8, 0.77, z, 1.88, 1.5, 11, 0x818381)
      for (let j = -5; j <= 5; j += 2) box(s * 132.8, 0.77, z + j, 1.99, 1.62, 0.083, 0x55585d)
      box(s * 132.8, 1.07, z + 4, 1.88, 2.57, 2, 0x818381)
      box(s * 132.8, 2.38, z + 4, 2, 0.11, 2.1, steel)
      panel(s * 131.85, 1.91, z + 4, 1.76, 0.64, PI * 0.5, 0xe5e2dc, louver)
    }
  }
  if (!night) {
    const tankWood = texture(1024, 512, (g, w, h) => {
      for (let x = 0; x < w; x += 16) {
        g.fillStyle = pick(['#684a3b', '#504037', '#7e6350', '#7b6757', '#695141', '#5c473e'])
        g.fillRect(x, 0, 16, h)
        g.fillStyle = '#261f1c'
        g.fillRect(x, 0, 2, h)
        for (let i = 0; i < 32; i++) {
          g.fillStyle = rand() > 0.5 ? '#ffe8c517' : '#140c081a'
          g.fillRect(x + rand() * 16, rand() * h, 1, 30 + rand() * 146)
        }
      }
    })
    function waterTower(x, z, h) {
      const n = 36,
        r = 2.45,
        beam = 0x463f3a
      const ring = (i, y, d = r) => [x + d * sin((2 * PI * i) / n), h + y, z + d * cos((2 * PI * i) / n)]
      box(x, h - 0.15, z, 5.28, 0.3, 5.28, beam)
      for (const u of axis)
        for (const v of axis) {
          const a = [x + u * 2, -2, z + v * 2],
            b = [x + u * 2, h, z + v * 2]
          box(a[0], h * 0.5 - 1, a[2], 0.265, h + 2, 0.28, beam)
          rod(a, [x - 2 * u, h, b[2]], 0.059, beam)
          rod(a, [b[0], h, z - 2 * v], 0.059, beam)
        }
      for (let i = 0; i < n; i++) {
        poly([ring(i, 0), ring(i + 1, 0), ring(i + 1, 4.9), ring(i, 4.9)], 0xffffff, tankWood, [
          [i / n, 0],
          [(i + 1) / n, 0],
          [(i + 1) / n, 1],
          [i / n, 1],
        ])
        poly(
          [ring(i, 4.93, 2.79), ring(i + 1, 4.93, 2.79), [x, h + 6.34, z]],
          pick([0x56585b, 0x6b6d6f, 0x61605d]),
        )
        if (i % 3 === 0) rod(ring(i, 4.93, 2.79), [x, h + 6.34, z], 0.035, ink)
      }
      for (const y of [0.16, 0.45, 0.88, 1.55, 2.42, 3.4, 4.58]) post(x, z, h + y, h + y + 0.058, 2.476, ink, 36)
      post(x + 0.43, z - 0.2, h + 5, h + 7.24, 0.101, beam)
      post(x + 0.43, z - 0.2, h + 7.21, h + 7.31, 0.185, ink)
      for (const u of axis) post(x + u * 0.27, z + 2.59, -1, h + 5.35, 0.04, beam)
      for (let y = 0.23; y < h + 5.35; y += 0.37)
        rod([x - 0.29, y, z + 2.59], [x + 0.29, y, z + 2.59], 0.031, beam)
      post(x - 2.24, z - 1.7, -1, h, 0.18, rust)
      post(x - 2.3, z - 1.7, -1, h, 0.089, style.iron)
    }
    // A cluster of rooftop aerials breaks up the flat parapet.
    for (const [x, z, h] of [
      [8, -161, 6.2],
      [24, -162, 4.3],
      [-133, 5, 7.9],
      [-134, -26, 5.5],
      [11, 161, 6.9],
    ]) {
      post(x, z, -0.12, h, 0.059, ink)
      box(x, 0.44, z, 0.53, 1.17, 0.5, steel)
      for (const side of axis) {
        rod([x, h * 0.58, z], [x + 1.57 * side, 0.04, z - 0.6], 0.012, ink)
        rod([x, h - 0.41, z], [x + 0.86 * side, h - 0.4, z + 0.44 * side], 0.036, steel)
        post(x + 0.86 * side, z + 0.44 * side, h - 0.73, h + 0.93, 0.056, ink)
      }
      post(x, z, h, h + 1.2, 0.023, ink)
      post(x, z, h + 1.16, h + 1.24, 0.045, 0xe94635, 6, 0.02)
    }
    waterTower(-29, -163, 8)
    waterTower(134, 13, 5)
    waterTower(-134, 39, 6)
    return
  }

  // Weighted power lines and bundles with individual spans, transformers and insulators.
  for (const s of axis) {
    const x = 135.15 * s
    let last
    for (let i = 0; i < 5; i++) {
      const z = -43 + i * 21.5
      const y = 10.6 + rand() * 0.48
      post(x, z, -1, y + 0.92, 0.21, 0x5f5e63, 9, 0.13)
      for (const h of [y - 2, y]) {
        box(x, h, z, 3.2, 0.13, 0.14, ink)
        for (const u of axis) {
          rod([x, h - 1, z], [x + u * 1.14, h, z], 0.044, ink)
          for (const d of [0.61, 1.32]) {
            const xx = x + d * u
            post(xx, z, h, h + 0.33, 0.06, steel)
            for (let a = 0; a < 3; a++) post(xx, z, h + 0.1 + a * 0.085, h + 0.14 + a * 0.085, 0.107, 0xb6b8ac)
          }
        }
      }
      box(x, y - 4.32, z, 0.53, 0.9, 0.55, 0x444344)
      post(x - 0.54 * s, z, y - 3.81, y - 2.48, 0.37, steel, 12)
      for (const h of [y - 3.79, y - 2.53]) post(x - 0.54 * s, z, h, h + 0.066, 0.4, ink, 12)
      if (i === 0) {
        last = y
        continue
      }
      for (let line = 0; line < 6; line++) {
        const d = [-1.32, -0.61, 0.61, 1.32, -0.61, 0.61][line]
        const h = y + 0.32 - (line > 3 ? 2 : 0)
        const sag = 0.7 + rand() * 1.15
        const coord = (t) => [x + d, h + t * (last - y) - 4 * t * (1 - t) * sag, z - 21.5 * t]
        for (let k = 0; k < 12; k++)
          rod(coord(k / 12), coord((k + 1) / 12), line > 3 ? 0.042 : 0.022, 0x13131a, solid, 4)
      }
      last = y
    }
    // Caged industrial lights along each end of the yard.
    for (const x of [-24, -8, 8, 24]) {
      const z = s * 159.3
      post(x, z, -0.12, 3.4, 0.063, ink)
      const color = x * s > 0 ? 0xffb978 : 0xb9eeff
      box(x, 3.52, z, 0.59, 0.33, 0.21, ink)
      box(x, 3.52, z - s * 0.117, 0.48, 0.23, 0.04, color, light)
      panel(x, 3.52, z - s * 0.16, 4.3, 2.7, 0, color, glow)
      for (const d of [-0.16, 0, 0.16]) post(x + d, z - s * 0.145, 3.39, 3.66, 0.015, ink)
    }
  }
}
