// Distances in metres. Positive local Z is the approach from the travel point.
const { abs, cos, sin, PI, hypot, min, max } = Math
const signs = [-1, 1]
const ivory = 0xeee7d0,
  silver = 0xbbbdb8,
  rubber = 0x19181a
const tile = (a, b) => [
  [0, 0],
  [a, 0],
  [a, b],
  [0, b],
]

export function createStreet({
  index,
  style,
  tables,
  solids,
  poly,
  rect,
  rod,
  box,
  panel,
  solid,
  metal,
  mural,
  slab,
  stripes,
  light,
  registerHeight,
  addRail,
  canvas,
  lit,
}) {
  const { edge, accent, iron, line } = style
  const letters = lit(
    canvas(1024, 256, (g, w, h) => {
      g.font = 'italic 900 160px Anton, Impact, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#eee9cf'
      g.fillText(['PORT / 08', 'FREIGHT / 16', 'CARGO / 03'][index], 512, 126, 950)
      g.fillRect(52, 222, 920, 7)
      g.globalCompositeOperation = 'destination-out'
      for (let i = 0; i < 5800; i++) g.fillRect((i * 53.15) % w, (i * i * 0.71) % h, 1 + (i % 12), 3)
    }),
  )
  letters.alphaTest = 0.5
  const brick = lit(
    canvas(
      512,
      256,
      (g, w, h) => {
        g.fillStyle = '#928073'
        g.fillRect(0, 0, w, h)
        for (let i = 0; i < 8; i++)
          for (let j = 0; j < 9; j++) {
            g.fillStyle = ['#904734', '#693c31', '#954d3c', '#885046', '#7b443a'][
              ((j % 8) * 7 + i * i * 3 + i * j) % 5
            ]
            g.fillRect(j * 64 + 1 - (i % 2) * 32, i * 32 + 1, 61, 29)
          }
        g.fillStyle = '#120c0a38'
        for (let i = 0; i < 8500; i++) g.fillRect((i * 21.32) % w, (i * i * 0.023) % h, 2, 1)
      },
      true,
    ),
  )
  const wood = lit(
    canvas(512, 128, (g, w, h) => {
      g.fillStyle = '#c1874e'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 530; i++) {
        g.fillStyle = i % 3 ? '#371a0f2a' : '#ffedbd40'
        g.fillRect((i * i * 0.83) % w, (i * 7.32) % h, 4 + (i % 79), 0.5 + (i % 2))
      }
    }),
  )
  // Sample the top for wheels and keep the same footprint for side impacts.
  function flat(x, z, w, d, h, table) {
    registerHeight(x, z, w, d, 0, () => h)
    solids.push({ x, z, w, d, h, table })
  }
  const spot = (type, x, z, w, d, a, b) => ({ type, x, z, w, d, angle: 0, star: [x + a, z + b] })

  // The high end of a wedge meets the structure exactly at the given Z.
  function wedge(x, z, width, h, len, dir, color = accent, base = 0) {
    const p = (u, t, dy = 0) => [x + u * width * 0.5, base + h * (1 - t) + dy, z + dir * len * t]
    registerHeight(x, z + dir * len * 0.5, width, len, 0, (_, v) => base + h * (0.5 - (v * dir) / len))
    poly([p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], 0xa8a8a4, slab, tile(width / 4, len / 4))
    for (const s of signs) {
      poly([p(s, 0), p(s, 1), p(s, 0, -h)], color, metal)
      const stripe = (u, t) => p(s * u, t, 0.012)
      poly([stripe(0.87, 0), stripe(1, 0), stripe(1, 1), stripe(0.87, 1)], color, stripes)
      for (const t of [0.43, 0.63]) {
        const arrow = (a, b) => p(a * s, b + abs(a) * 0.24, 0.017)
        poly([arrow(0, t), arrow(0.32, t), arrow(0.32, t + 0.063), arrow(0, t + 0.063)], ivory, stripes)
      }
    }
    for (const t of [0, 0.96])
      poly([p(-1, t, 0.02), p(1, t, 0.02), p(1, t + 0.04, 0.02), p(-1, t + 0.04, 0.02)], silver, metal)
  }

  function picnicTable(u, v, l, paint = accent) {
    // Include both benches and the painted pad in the placement footprint.
    const table = { x: u, z: v, w: 2.9, d: l + 0.74 }
    tables.push(table)
    const board = (dx, y, w, c) => {
      box(u + dx, y - 0.04, v, w, 0.08, l, c)
      rect(u + dx, y + 0.003, v, w, l, c, wood, [
        [0, 0],
        [0, 1],
        [1, 1],
        [1, 0],
      ])
    }
    for (let j = -2; j <= 2; j++) board(j * 0.205, 0.83, 0.199, j % 2 ? 0xe1dbce : 0xffffff)
    flat(u, v, 1.02, l, 0.83, table)
    for (const s of signs) {
      board(s * 0.92, 0.46, 0.395, 0xffffff)
      flat(u + s * 0.92, v, 0.395, l, 0.46, table)
      addRail([u + 0.492 * s, 0.878, v - l / 2], [u + 0.492 * s, 0.878, v + l / 2])
      addRail([u + 1.076 * s, 0.5, v - l / 2], [u + 1.076 * s, 0.5, v + l / 2])
      const leg = v + s * (l / 2 - 0.38)
      box(u, 0.68, leg, 1.04, 0.14, 0.12, paint, metal)
      box(u, 0.32, leg, 2.26, 0.13, 0.14, paint, metal)
      for (const k of signs) {
        rod([u + 0.92 * k, 0, leg], [u + k * 0.2, 0.725, leg], 0.093, paint, metal, 4)
        rod([u + 0.92 * k, 0.01, leg], [u + k * 0.79, 0.136, leg], 0.106, rubber, solid, 4)
        rod(
          [u + 0.43 * k, 0.66, leg + 0.075],
          [u + 0.43 * k, 0.66, leg + 0.095],
          0.04,
          silver,
          metal,
          5,
          0.01,
        )
      }
    }
    rect(u, 0.012, v, 2.9, l + 0.74, paint, stripes)
  }

  function picnic(x, z) {
    const table = (a, b, length, color) => picnicTable(x + a, z + b, length, color)
    for (const s of signs) {
      table(0, 2 + 6 * s, 5.4, edge)
      table(s * 6.2, -2 + 8 * s, 4.9, accent)
      table(s * 6.2, -3 - 6 * s, 4.9, iron)
      for (const offset of [-8, 4]) table(s * 13, offset, 5.6, edge)
      for (let i = -3; i <= 3; i++) rect(x + 3 * s, 0.013, z + i * 4, 0.12, 1.7, ivory)
      wedge(x + 6.2 * s, z - 3 - 6 * s + 2.45, 1.05, 0.83, 1.75, 1, edge)
    }
    table(0, -15, 5.4, edge)
    for (const center of [-15, -4, 8]) wedge(x, z + center + 2.7, 1.06, 0.83, 1.84, 1)
    wedge(x, z - 17.7, 1.06, 0.83, 1.84, -1)
    return spot('picnic', x, z - 3, 15, 34, 0, -1)
  }

  function rooftop(x, z) {
    const center = z - 3,
      h = 3.18
    // Two separate rooftops with a narrow alley between them. The facing coping is grindable.
    for (const side of signs) {
      const cz = center + side * 8,
        wall = center + side * 2.1
      flat(x, cz, 19, 11.8, h)
      rect(x, h, cz, 19, 11.8, 0xb9b3ae, slab, tile(4, 2.5))
      for (const s of signs) {
        panel(x, h * 0.5, cz + s * 5.9, 19, h, 0, 0xffffff, brick, tile(5, 1.66))
        panel(x + 9.5 * s, h * 0.5, cz, 11.8, h, PI / 2, 0xffffff, brick, tile(3, 1.66))
        box(x, h - 0.27, cz + s * 5.91, 19.12, 0.18, 0.14, 0x473736)
        box(x + s * 9.51, h - 0.27, cz, 0.14, 0.18, 11.8, 0x473736)
        addRail([x + 9.45 * s, h + 0.09, cz - 5.9], [x + 9.45 * s, h + 0.09, cz + 5.9])
        for (const dx of [4.6, 7.7]) {
          const u = x + dx * s,
            v = cz + 5.94 * side
          box(u, 1.46, v, 2, 1.96, 0.1, 0x3e3632)
          for (const a of signs)
            for (const b of signs)
              panel(
                u + a * 0.47,
                1.46 + b * 0.45,
                v + 0.063 * side,
                0.886,
                0.846,
                0,
                index === 2 && a + b === 0 ? 0xf7c077 : 0x304455,
                index === 2 && a + b === 0 ? light : metal,
              )
          box(u, 0.49, v, 2.2, 0.118, 0.36, 0xa79788)
        }
        // Northlight roof windows, four glazed panes on each slope.
        const u = x + 5.75 * s
        for (const k of signs) {
          const p = (a, b) => [u + 1.63 * k * a, h + 0.83 * (1 - a), cz + b]
          poly([p(0, -3.6), p(1, -3.6), p(1, 3.6), p(0, 3.6)], 0x567c93, metal)
          for (let j = -2; j <= 2; j++) rod(p(0, 1.8 * j), p(1, 1.8 * j), 0.05, iron, metal, 4)
          rod(p(1, -3.6), p(1, 3.6), 0.08, iron, metal, 4)
          poly([p(0, 3.6 * k), p(1, 3.6 * k), [u - 1.63 * k, h, cz + 3.6 * k]], iron, metal)
        }
        addRail([u, h + 0.9, cz - 3.6], [u, h + 0.9, cz + 3.6])
        registerHeight(u, cz, 3.26, 7.2, 0, (a) => h + 0.83 * (1 - abs(a) / 1.63))
      }
      for (const s of signs) addRail([x + 2.84 * s, h + 0.08, wall], [x + 9.5 * s, h + 0.08, wall])
      wedge(x, cz + side * 5.9, 6.4, h, 5, side, edge)
      wedge(x, wall, 5.4, 1.24, 2.4, side, accent, h)
      panel(x, h + 0.62, wall, 5.4, 1.24, 0, accent, stripes)
      addRail([x - 2.68, h + 1.32, wall], [x + 2.68, h + 1.32, wall])
    }
    return spot('rooftop', x, center, 19, 37.8, -3, -8.4)
  }

  function fountain(x, z) {
    // A pair of tables flanks the plaza entrance, clear of the rim and side banks.
    for (const s of signs) picnicTable(x + s * 8, z + 16, 5.6)
    z -= 2
    const segments = 40
    const ring = (i, r, y) => [x + sin((i * 2 * PI) / segments) * r, y, z + cos((i * 2 * PI) / segments) * r]
    // The dry basin has three climbable risers, a recessed tiled floor and a bronze inner plinth.
    const profile = [
      [0, 1.23, 0xb08042, metal],
      [1.6, 1.23, 0xb08042, metal],
      [1.6, 0.99, edge],
      [2.44, 0.99, ivory],
      [2.44, 0.75, edge],
      [3.65, 0.75, ivory],
      [3.65, 0.51, edge],
      [4.05, 0.51, line],
      [6.5, 0.51, 0x247890],
      [7, 0.51, 0xd3e3ca],
      [7, 0.75, edge],
      [7.94, 0.75, ivory],
      [7.94, 0.51, edge],
      [9.6, 0.51, 0xacaba7],
      [9.6, 0.27, edge],
      [11, 0.27, 0xdecfb8],
      [11, 0.03, edge],
      [12.05, 0.03, 0x897060],
    ]
    registerHeight(x, z, 24.1, 24.1, 0, (u, v) => {
      const r = hypot(u, v)
      for (const [radius, h] of profile) if (r <= radius) return h
      return 0
    })
    for (let i = 0; i < segments; i++) {
      for (let j = 1; j < profile.length; j++) {
        const [a, y] = profile[j - 1]
        const [b, h, c, m = slab] = profile[j]
        const pts = [ring(i, a, y), ring(i, b, h), ring(i + 1, b, h)]
        if (a > 0) pts.push(ring(i + 1, a, y))
        poly(pts, j === 8 && i % 2 ? 0x358997 : c, m)
      }
      for (const [r, y] of [
        [7.84, 0.84],
        [10.94, 0.36],
      ])
        addRail(ring(i, r, y), ring(i + 1, r, y))
      const tip = ring(i + 0.5, 6.34, 0.525)
      poly([ring(i, 4.13, 0.525), tip, ring(i + 1, 4.13, 0.525)], i % 2 ? 0x93c8ca : ivory, stripes)
      if (i % 2 === 0) {
        const p = ring(i, 2.99, 0.768)
        rod(p, [p[0], 0.84, p[2]], 0.126, 0xb38542, metal, 8, 0.044)
      }
      if (i % 5 === 0) {
        poly([ring(i, 1.5, 1.24), ring(i + 0.25, 0.2, 1.24), ring(i + 0.5, 1.5, 1.24)], iron, metal)
      }
    }
    return spot('fountain', x, z, 24.1, 24.1, 0, 0)
  }

  function container(x, z) {
    function freight(a, b, l, c) {
      const u = x + a,
        v = z + b,
        h = 2.58
      flat(u, v, 2.49, l, h)
      rect(u, h - 0.02, v, 2.49, l, c, metal)
      for (let i = -5; i <= 5; i++) rect(u + 0.203 * i, h, v, 0.148, l - 0.22, c, stripes)
      for (const s of signs) {
        const end = v + (s * l) / 2
        panel(u, h / 2, end, 2.49, h, 0, c)
        panel(u + s * 1.21, h / 2, v, l, h, PI / 2, c)
        for (let i = 0; i < l / 0.42 - 1; i++) {
          const point = (a, b, y) => [u + s * a, y, v - l / 2 + 0.21 + i * 0.42 + b]
          for (const k of signs)
            poly(
              [
                point(1.21, 0.15 * k, 0.12),
                point(1.25, 0.093 * k, 0.12),
                point(1.25, 0.093 * k, 2.44),
                point(1.21, 0.15 * k, 2.44),
              ],
              c,
              metal,
            )
          poly(
            [
              point(1.25, -0.093, 0.12),
              point(1.25, 0.093, 0.12),
              point(1.25, 0.093, 2.44),
              point(1.25, -0.093, 2.44),
            ],
            c,
          )
        }
        for (const y of [0.086, 2.49]) {
          box(u, y, end, 2.48, 0.18, 0.13, c, metal)
          box(u + 1.2 * s, y, v, 0.16, 0.18, l, c, metal)
        }
        for (const k of signs) {
          box(u + 1.16 * k, h / 2, end, 0.17, h, 0.14, c, metal)
          box(u + 0.565 * k, h / 2, end + 0.024 * s, 1.09, 2.16, 0.067, c)
          for (const dx of [0.21, 0.92])
            rod(
              [u + dx * k, 0.24, end + 0.09 * s],
              [u + dx * k, 2.35, end + 0.09 * s],
              0.04,
              silver,
              metal,
              5,
            )
          box(u + 0.56 * k, 0.86, end + 0.12 * s, 0.78, 0.064, 0.06, iron, metal)
          for (const y of [0.085, 2.49]) box(u + 1.15 * k, y, end, 0.2, 0.164, 0.24, iron, metal)
        }
        panel(u + 1.268 * s, 1.53, v, min(l * 0.73, 6.8), 1.41, (s * PI) / 2, ivory, letters)
        addRail([u + 1.218 * s, h + 0.07, v - l / 2], [u + 1.218 * s, h + 0.07, v + l / 2])
      }
    }
    freight(0, -2, 12.2, [0x176e76, 0xae412a, 0xa82a59][index])
    for (const s of signs) {
      freight(2.55 * s, -2, 12.2, s < 0 ? 0xb87a2d : 0x344f69)
      freight(9 * s, -2 + s * 3, 6.1, s < 0 ? 0xb44924 : 0x21787b)
      wedge(x + 9 * s, z - 2 + s * 6.05, 2.5, 2.58, 5, s, iron)
      wedge(x, z - 2 + s * 6.1, 3.84, 2.58, 5.1, s, line)
      // Narrow transfer plank between the center stack and ancillary loading dock.
      const v = z - 2 + 3 * s
      box(x + 5.775 * s, 2.46, v, 4, 0.24, 2.3, 0x845530)
      flat(x + 5.775 * s, v, 4, 2.3, 2.58)
      for (let j = -6; j <= 6; j++) rect(x + s * 5.775, 2.585, v + j * 0.173, 4, 0.165, ivory, wood)
      for (const k of signs) addRail([x + s * 3.78, 2.66, v + 1.12 * k], [x + s * 7.76, 2.66, v + 1.12 * k])
      for (let j = -2; j <= 2; j++) rect(x + 12 * s, 0.012, z + j * 6, 0.14, 3, line)
    }
    return spot('container', x, z - 2, 21, 25, 9, 3)
  }

  function car(x, z) {
    z += 5
    function coupe(a, b, c) {
      const u = x + a,
        v = z + b
      const p = (dx, y, dz) => [u + dx, y, v + dz]
      const body = (dx, y, dz, w, h, d, color, m = metal) => box(...p(dx, y, dz), w, h, d, color, m)
      // A tapered cabin, canted glass, rocker panels and dished alloy wheels.
      body(0, 0.51, 0, 4.53, 0.48, 1.88, c)
      body(-0.04, 0.81, 0, 4.39, 0.21, 1.84, c)
      body(0, 0.246, 0, 4.1, 0.119, 1.72, rubber)
      flat(u, v, 4.53, 1.89, 0.92)
      const glass = [0x365571, 0x433341, 0x364896][index]
      const A = (dx, t, s) => p(dx, 0.907 + t * 0.566, (0.913 - t * 0.21) * s)
      for (const s of signs) {
        const lo = s < 0 ? -1.53 : 1.27,
          hi = s < 0 ? -1.02 : 0.65
        poly([A(lo, 0, -1), A(lo, 0, 1), A(hi, 1, 1), A(hi, 1, -1)], glass, metal)
        for (const [a, b, d, e] of [
          [-1.53, -0.29, -0.29, -1.02],
          [-0.2, 1.27, 0.65, -0.2],
        ]) {
          poly([A(a, 0, s), A(b, 0, s), A(d, 1, s), A(e, 1, s)], glass, metal)
          rod(A(a, 0, s), A(e, 1, s), 0.043, c, metal, 4)
          rod(A(b, 0, s), A(d, 1, s), 0.043, c, metal, 4)
        }
        rod(A(-1.59, 0, s), A(1.32, 0, s), 0.026, silver, metal, 4)
        body(s * 2.25, 0.428, 0, 0.174, 0.18, 1.98, silver)
        body(s * 2.273, 0.666, 0, 0.04, 0.23, 0.94, rubber)
        body(s * 2.298, 0.53, 0, 0.032, 0.133, 0.355, ivory, solid)
        for (const k of signs) {
          body(s * 2.278, 0.713, 0.662 * k, 0.052, 0.175, 0.384, s < 0 ? 0xff3b1d : 0xffeed8, light)
          const wheel = (dy, dz) => p(k * 1.468, 0.377 + dy, s * (0.908 + dz))
          const axle = (r, R, z0, z1, m, color) => rod(wheel(0, z0), wheel(0, z1), r, color, m, 12, R)
          axle(0.37, 0.37, -0.094, 0.084, solid, rubber)
          axle(0.37, 0.253, 0.084, 0.107, solid, rubber)
          axle(0.253, 0.225, 0.107, 0.109, metal, silver)
          axle(0.225, 0.003, 0.109, 0.102, solid, iron)
          for (let j = 0; j < 6; j++) {
            const q = (j * PI) / 3
            rod(
              wheel(0, 0.122),
              p(k * 1.468 + 0.224 * cos(q), 0.377 + 0.224 * sin(q), s * 1.021),
              0.039,
              silver,
              metal,
              4,
              0.021,
            )
          }
        }
        body(-0.05, 0.515, s * 0.949, 2.08, 0.066, 0.019, ivory, solid)
        body(0.02, 0.821, s * 0.951, 0.216, 0.04, 0.036, iron)
        body(0.94, 0.987, s * 1.032, 0.236, 0.122, 0.233, c)
      }
      body(-0.185, 1.492, 0, 1.75, 0.085, 1.44, c)
      for (const s of signs) {
        rect(u - 0.185, 1.538, v + s * 0.275, 1.72, 0.194, ivory, stripes)
        rect(u + 1.72, 0.919, v + s * 0.275, 0.815, 0.194, ivory, stripes)
        rect(u - 1.89, 0.919, v + s * 0.275, 0.654, 0.194, ivory, stripes)
      }
      registerHeight(
        u - 0.13,
        v,
        2.8,
        1.826,
        0,
        (dx, dz) =>
          0.92 + 0.61 * max(0, min(1, (dx + 1.4) / 0.51, (1.4 - dx) / 0.62, (0.913 - abs(dz)) / 0.21)),
      )
      for (const k of signs) rect(u + 2.81 * k, 0.01, v, 0.125, 3.26, ivory)
      rect(u, 0.011, v - 1.56, 5.6, 0.14, ivory)
    }
    for (const s of signs) {
      coupe(6.3 * s, -3, s > 0 ? 0xe5d694 : 0x2d708e)
      wedge(x, z - 3 + s * 2.1, 2.4, 1.12, 2.95, s, accent)
      panel(x, 0.56, z - 3 + s * 2.1, 2.4, 1.12, 0, iron, mural)
      wedge(x + 6.3 * s, z - 3 + s * 2.1, 3.8, 1.43, 3.2, s, edge)
      panel(x + 6.3 * s, 0.715, z - 3 + s * 2.1, 3.8, 1.43, 0, edge, mural)
      for (let i = -2; i <= 2; i++) {
        rect(x + s * 10.8, 0.01, z - 3 + 6 * i, 0.12, 3.3, line)
        rect(x + s * 12, 0.01, z - 3 + 6 * i, 0.12, 3.3, line)
      }
      addRail([x + 9.42 * s, 0.61, z - 12], [x + 9.42 * s, 0.61, z + 6])
      for (let j = -3; j <= 3; j++) box(x + 9.42 * s, 0.29, z - 3 + j * 2.9, 0.085, 0.58, 0.085, iron, metal)
    }
    coupe(0, -3, index === 2 ? 0xc83f65 : 0xbb2c24)
    return spot('car', x, z - 3, 21, 19, 6.3, -10)
  }
  return { picnic, rooftop, fountain, container, car }
}
