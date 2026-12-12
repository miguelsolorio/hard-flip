// The seams between courses carry the utility lines, pier structures and elevated railway.
// Only narrow poles reach skating level. Keep cross-bracing and decks above the jump envelope.
const sides = [-1, 1]
const { PI, sin, cos } = Math
const ink = 0x242735,
  cream = 0xffefc2,
  steel = 0x77828b
const signs = [
  [
    'PACIFIC PIER',
    'WINDWARD',
    'SURF PATROL',
    'SAIL SCHOOL',
    'NORTH POINT',
    'SALT WATER',
    'BREAKERS',
    'FRESH FISH',
    'LAGOON',
    'SOUTH JETTY',
    'OCEAN AIR',
    'ROLL INN',
    'WEST COAST',
    'TOWER 14',
    'SUN DECK',
    'BOAT CLUB',
    'TOWER 17',
    'COLD BREW',
    'PLAYLAND',
    'SURF SHOP',
    'SUNSET DELI',
    'WAVE RIDER',
    'BOARDWALK',
    'CANVAS CO.',
    'HARBOR 25',
  ],
  [
    'UNION STEEL',
    'SKY RADIO',
    'PIER 03',
    'BOROUGH ICE',
    'EAST RIVER',
    'WATER DEPT.',
    'COLD STORAGE',
    'CHANNEL 7',
    'BRIDGE CO.',
    'ROOF ACCESS',
    'LOCAL',
    'WESTBOUND',
    'JUNCTION',
    'EASTBOUND',
    'EXPRESS',
    'MILLWORKS',
    'SHIPYARD',
    'FM 98.1',
    'STUDIO 19',
    'BOILER NO.2',
    'WEST BANK',
    'CLOCKWORKS',
    'AIR SUPPLY',
    'RADIO 24',
    'WATER WORKS',
  ],
  [
    '星空  HOSHI',
    '祭  MATSURI',
    '月門  MOON',
    'ゲーム  ARCADE',
    '光  LIGHT',
    'カラオケ  SING',
    '祭  MATSURI',
    '電気  VOLTS',
    '音楽  SOUND',
    '夜市  NIGHT',
    '快速  RAPID',
    '西口  WEST',
    '中央  13',
    '東口  EAST',
    '夜行  LATE',
    '雷門  THUNDER',
    'ラーメン  RAMEN',
    '電波  RADIO',
    '祭  FESTIVAL',
    '映画  CINEMA',
    '食堂  DINER',
    '東京  TOKYO',
    '灯  AKARI',
    '空  SKY',
    '南門  SOUTH',
  ],
]
const colors = [
  [0xe3532d, 0x14747e, 0xad2822, 0xff9632, 0x2386aa],
  [0x9c3423, 0x3b5359, 0x282e39, 0x526b74, 0x976331],
  [0xff297f, 0xff482c, 0x27e2ff, 0x8667ff, 0xffb324],
]

// One atlas and one material per park. Insets protect the lettering at lower mip levels.
function fasciaAtlas(index, canvas, lit, unlit) {
  const night = index === 2
  const map = canvas(1536, 1024, (g) => {
    signs[index].forEach((name, i) => {
      const color = '#' + colors[index][(i + Math.floor(i / 5) * 2) % 5].toString(16).padStart(6, '0')
      g.save()
      g.translate((i % 4) * 384, Math.floor(i / 4) * 128)
      g.fillStyle = night ? '#110d27' : color
      g.fillRect(0, 0, 384, 128)
      g.strokeStyle = g.fillStyle = night ? color : '#fff4ce'
      if (night) {
        g.shadowColor = color
        g.shadowBlur = 9
      }
      g.lineWidth = 3
      g.strokeRect(9, 10, 366, 108)
      g.fillRect(18, 19, 348, 3)
      g.fillRect(18, 106, 348, 3)
      g.font = night ? '900 44px sans-serif' : '58px Anton, Impact, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = night ? '#fff2ee' : '#fff6db'
      g.fillText(name, 192, 67, 338)
      if (!night) {
        for (let j = 0; j < 500; j++) {
          g.fillStyle = j % 2 ? '#17120e23' : '#fffadc29'
          g.fillRect((j * 153.21) % 383, (j * j * 0.035) % 127, 1 + (j % 3), 1)
        }
      }
      g.restore()
    })
  })
  return night ? unlit(map) : lit(map)
}

export function addLandmarks({
  index,
  spots,
  posts,
  box,
  rod,
  poly,
  panel,
  rect,
  solid,
  metal,
  planks,
  light,
  glow,
  canvas,
  lit,
  unlit,
}) {
  const coast = index === 0,
    night = index === 2
  const fascia = fasciaAtlas(index, canvas, lit, unlit)
  const offsets = [
    2, 6, -2, 10, -4,
    8, -6, 0, 6, -9,
    -2, 5, -2, -10, 6,
    6, -5, 0, 4, -7,
  ]
  for (const spot of spots) {
    const row = Math.round(spot.z / 60) + 2,
      col = Math.round(spot.x / 50) + 2
    const id = row * 5 + col
    const rail = !coast && row === 2
    // The railway is continuous. Other structures use the pockets between runs.
    const x = rail ? (col - 2) * 50 : spot.x + (row % 2 ? 1 : -1) * (8 + col)
    const z = row === 0 ? -158 : (row - 2) * 60 - 30 + (rail ? 0 : offsets[id - 5])
    const h = rail ? 13 : 12.6 + (id % 3) * 0.85
    const accent = colors[index][(id + row * 2) % 5]
    const frame = night ? 0x243152 : coast ? 0x815640 : 0x43474b
    const point = (a, b, c) => [x + a, b, z + c]
    const beam = (a, b, c, w, height, d, color, mat) => box(x + a, b, z + c, w, height, d, color, mat)
    const tube = (a, b, r, color = frame, n = 5, end = r, mat = solid) =>
      rod(point(...a), point(...b), r, color, mat, n, end)
    const upright = (a, y, top, r, color = frame, d = 0, n = 6, end = r, mat) =>
      tube([a, y, d], [a, top, d], r, color, n, end, mat)
    const face = (pts, color, mat) =>
      poly(
        pts.map((p) => point(...p)),
        color,
        mat,
      )
    const litBar = (a, b, c, w, height, d, color) => beam(a, b, c, w, height, d, color, light)
    const halo = (a, b, c, w, height, color) => panel(x + a, b, z + c, w, height, 0, color, glow)
    const u = (id % 4) / 4,
      v = 1 - Math.floor(id / 4) / 8
    const signUV = [
      [u + 0.002, v - 0.122],
      [u + 0.248, v - 0.122],
      [u + 0.248, v - 0.003],
      [u + 0.002, v - 0.003],
    ]
    function sign(a, y, d, width) {
      const height = width / 3
      beam(a, y, d, width + 0.13, height + 0.12, 0.25, ink)
      for (const s of sides) {
        panel(x + a, y, z + d + 0.135 * s, width, height, s < 0 ? PI : 0, 0xffffff, fascia, signUV)
        if (night) halo(a, y, d + 0.16 * s, width * 1.65, height * 2.8, accent)
      }
    }
    function pier(a, top, color = frame) {
      posts.push({ x: x + a, z })
      upright(a, -0.15, top, 0.17, color, 0, 8, 0.14)
      for (const y of [0.21, 1.3, top - 1.1]) upright(a, y, y + 0.14, 0.182, steel, 0, 8)
      beam(a, top - 0.15, 0, 0.39, 0.31, 3.9, color)
      for (const s of sides) {
        tube([a, top - 1.25, 0], [a, top - 0.26, 1.72 * s], 0.125, color, 4)
        if (rail) tube([a, top - 1.75, 0], [a + 3.5 * s, top + 0.4, 0], 0.15, color, 4)
      }
      if (night) upright(a, 1.47, 1.67, 0.176, accent, 0, 8, 0.176, light)
    }
    function deck(width, depth = 4.7) {
      for (const s of sides) {
        pier(s * width * 0.35, h)
        beam(0, h + 0.16, s * (depth / 2 - 0.45), width, 0.32, 0.22, frame)
        tube([s * width * 0.35, h - 1.38, 0], [s * width * 0.15, h + 0.31, 0], 0.135, frame, 4)
        if (night) litBar(0, h - 0.03, s * (depth / 2 - 0.45), width * 0.75, 0.07, 0.2, accent)
      }
      beam(0, h + 0.38, 0, width, 0.18, depth, coast ? 0xba8a60 : steel, coast ? solid : metal)
      for (let j = -width / 2 + 0.5; j < width / 2; j += 1.75) beam(j, h + 0.21, 0, 0.15, 0.22, depth, frame)
    }
    function guard(width, y, depth, color = cream) {
      for (const s of sides) {
        for (const dy of [0.43, 1.07]) beam(0, y + dy, s * depth, width, 0.068, 0.065, color)
        const count = Math.ceil(width / 2.4)
        for (let j = 0; j <= count; j++)
          upright(width * (j / count - 0.5), y, y + 1.08, 0.045, color, s * depth, 4)
      }
    }
    function pennants(width, y, sag, count) {
      const p = (t) => [width * (t - 0.5), y - 4 * sag * t * (1 - t), 0]
      for (let j = 0; j < count; j++) {
        const a = p(j / count),
          b = p((j + 1) / count)
        tube(a, b, 0.022, ink, 3)
        const [u, v] = p((j + 0.5) / count)
        face([a, b, [u + 0.16, v - 0.85, 0.25]], [accent, cream, 0xfaaf42, 0x2499aa][j % 4])
      }
    }
    function palm(a, height) {
      posts.push({ x: x + a, z })
      height = Math.max(13.1, height)
      const lean = Math.sign(a) * (1.25 + (id % 3) * 0.45)
      const tip = a + lean
      tube([a, -0.2, 0], [a, height * 0.58, 0], 0.2, 0x705442, 7, 0.135)
      tube([a, height * 0.58, 0], [tip, height, 0], 0.135, 0x9c7752, 7, 0.22)
      upright(tip, height - 1.05, height, 0.35, 0x604230, 0, 8, 0.55)
      for (let j = 0; j < 16; j++) {
        const t = j * PI * 0.764 + id
        const r = 2.1 + (j % 4) * 0.35
        const leaf = (d, b, w) => [tip + cos(t) * d * r - sin(t) * w, height + b, sin(t) * d * r + cos(t) * w]
        const lift = j / 6 - 1
        const color = [0x567535, 0x35542c, 0x879b40, 0x637634][j % 4]
        for (const s of sides) {
          const mid = leaf(0.57, lift + 1.25, 0)
          const edge = leaf(0.55, lift + 0.98, 0.36 * s)
          face([leaf(0, 0, 0), mid, edge], color)
          face([edge, mid, leaf(1, 1.5 * lift, 0)], color)
        }
      }
    }
    function pierHouse(cafe) {
      deck(cafe ? 14 : 9, 5.4)
      const base = h + 0.47,
        width = cafe ? 9.2 : 5.1
      const wall = cafe ? cream : 0x83d0cf
      beam(0, base + 1.55, 0, width, 3.1, 3.4, wall)
      beam(0, base + 2.1, 0, width + 0.025, 1.37, 3.43, 0x25485a)
      beam(0, base + 3.26, 0, width + 1.4, 0.32, 4.55, accent)
      for (const s of sides) {
        for (let j = 0; j <= 6; j++)
          beam(width * (j / 6 - 0.5), base + 2.1, 1.74 * s, 0.09, 1.55, 0.12, cream)
        beam(0, base + 1.35, 1.77 * s, width + 0.4, 0.12, 0.36, cream)
        if (cafe) {
          for (let j = 0; j < 14; j++) {
            const a = (j - 7) * 0.72
            const awning = j % 2 ? cream : accent
            face(
              [
                [a, base + 3.1, s * 1.73],
                [a + 0.72, base + 3.1, s * 1.73],
                [a + 0.72, base + 2.58, s * 2.86],
                [a, base + 2.58, s * 2.86],
              ],
              awning,
            )
            panel(x + a + 0.36, base + 2.4, z + s * 2.86, 0.72, 0.37, 0, awning)
          }
        }
      }
      guard(cafe ? 13.8 : 8.8, base, 2.56)
      sign(0, base + 4.5, 0, 6.2)
      upright(-width / 2, base + 3.4, base + 7, 0.054, cream)
      face(
        [
          [-width / 2, base + 7, 0],
          [-width / 2 - 2.5, base + 6.3, 0.36],
          [-width / 2, base + 5.8, 0],
        ],
        0xee4022,
      )
      palm(8.7, base + 3.7)
    }
    function wheel() {
      const r = 8,
        mid = h + r + 2
      const p = (j, d, radius = r) => [radius * cos((j * PI) / 8), mid + radius * sin((j * PI) / 8), d]
      for (const s of sides) {
        pier(5 * s, h)
        for (const k of sides) tube([5 * k, h, 1.85 * s], [0, mid, 1.85 * s], 0.22, cream)
        for (let j = 0; j < 16; j++) {
          tube(p(j, s), p(j + 1, s), 0.107, accent, 4)
          tube([0, mid, s], p(j, s), 0.046, cream, 3)
        }
      }
      tube([0, mid, -2.25], [0, mid, 2.25], 0.85, accent, 10)
      for (let j = 0; j < 16; j++) {
        const [a, y] = p(j, 0)
        tube([a, y, -1.1], [a, y, 1.1], 0.065, cream, 4)
        beam(a, y - 0.85, 0, 1.5, 0.8, 1.68, colors[0][j % 5])
        beam(a, y - 0.22, 0, 1.6, 0.12, 1.76, cream)
      }
      beam(0, h, 0, 12, 0.34, 0.6, ink)
      sign(0, h + 1.3, 0, 7.2)
    }
    function sails() {
      const width = 20 + col
      for (const s of sides) {
        const a = (s * width) / 2
        posts.push({ x: x + a, z })
        upright(a, 0, h + 6 + s, 0.16, cream, 0, 8, 0.09)
        palm(a + 2 * s, h + 3 - s * 2)
        tube([a, h + 6 + s, 0], [0, h + 0.1, 3 * s], 0.05, ink)
        tube([a, h + 6 + s, 0], [0, h + 0.1, -3 * s], 0.05, ink)
        for (let j = 0; j < 10; j++) {
          const p = (u, t) => [a * t, h + 0.1 + (5.9 + s) * t - (1 - u * u) * sin(PI * t), 3 * u * (1 - t)]
          const u = (j - 5) / 5
          for (let k = 0; k < 5; k++) {
            const v = k / 5
            const pts = [p(u, v), p(u + 0.2, v), p(u + 0.2, v + 0.2)]
            if (k !== 4) pts.push(p(u, v + 0.2))
            face(pts, j % 3 ? cream : accent)
          }
        }
      }
      pennants(width, h + 5, 2.5, 22)
      sign(-width / 2, h + 0.4, 0.28, 5)
    }
    function gate() {
      const width = 16 + col * 2
      for (const s of sides) {
        pier((s * width) / 2, h)
        palm(s * (width / 2 + 2.8), h + s * 2)
        const a = s * (width / 2 - 1)
        for (let j = 0; j < 3; j++) {
          const p = (r, dy) => [a + (j - 1) * dy * 0.3 + r, h + dy, j * 0.11]
          for (const side of sides)
            face(
              [p(0, 0), p(0.49 * side, 2.85), p(0.39 * side, 4.45), p(0, 5.6)],
              [0x48a8bd, cream, accent][j],
            )
        }
      }
      beam(0, h, 0, width + 3, 0.4, 0.58, frame)
      for (const s of sides) tube([(s * width) / 2, h, 0], [0, h + 3.8, 0], 0.18, accent)
      sign(0, h + 1.9, 0.45, 11.5)
      for (const s of sides) upright((s * width) / 2, h, h + 3, 0.065, cream)
      pennants(width, h + 3, 2.1, 20)
    }

    function beacon() {
      deck(8, 6)
      const y = h + 0.45
      for (let i = 0; i < 4; i++)
        upright(
          0,
          y + i * 2.3,
          y + (i + 1) * 2.3,
          2.45 - i * 0.24,
          i % 2 ? 0xd63c23 : cream,
          0,
          16,
          2.21 - i * 0.24,
        )
      upright(0, y + 9.2, y + 9.6, 2.35, ink, 0, 16)
      upright(0, y + 9.6, y + 12.2, 1.45, 0xffe58c, 0, 12, 1.45, light)
      for (let j = 0; j < 12; j++) {
        const a = (j * PI) / 6
        upright(1.46 * cos(a), y + 9.6, y + 12.25, 0.074, ink, 1.46 * sin(a))
      }
      upright(0, y + 12.2, y + 13.76, 2.07, 0xaf3021, 0, 16, 0.065)
      upright(0, y + 13.76, y + 15.8, 0.054, ink)
      guard(7.8, y, 2.91)
      sign(0, y + 1.17, 3, 6.7)
      palm(-6.5, y + 4)
    }
    function clockTower() {
      deck(9, 5.6)
      const mid = h + 8
      beam(0, h + 5.8, 0, 6.8, 10.7, 4.7, 0x873c2b)
      beam(0, mid + 3.34, 0, 7.22, 0.41, 5.36, cream)
      beam(0, mid + 4, 0, 5.42, 0.97, 3.45, 0x59605b)
      for (const s of sides) {
        const p = (r, t, d) => [r * sin(t) * s, mid + r * cos(t), d * s]
        tube(p(0, 0, 2.34), p(0, 0, 2.51), 2.78, ink, 24)
        for (let j = 0; j < 24; j++) {
          const t = (j * PI) / 12
          face([p(0, 0, 2.51), p(2.76, t, 2.51), p(2.76, t + PI / 12, 2.51)], cream, light)
          if (j % 2 === 0) tube(p(2.2, t, 2.55), p(2.57, t, 2.55), 0.087, ink, 4)
        }
        for (const t of [-1.12, 1.05]) tube(p(0, 0, 2.62), p(t < 0 ? 1.47 : 2.12, t, 2.62), 0.112, ink)
        for (const k of sides) beam(3.26 * s, mid - 2.15, 2.42 * k, 0.24, 10.65, 0.23, 0xad6239)
      }
      sign(0, h + 2.7, 2.52, 6)
    }
    function truss(width, y, depth, rise, count) {
      for (const side of sides) {
        for (const k of [0, rise]) beam(0, y + k, side * depth, width, 0.24, 0.21, frame)
        for (let j = 0; j < count; j++) {
          const p = (i) => [width * (i / count - 0.5), y + (i % 2) * rise, side * depth]
          tube(p(j), p(j + 1), 0.14, frame, 4)
        }
      }
    }
    function viaduct() {
      const base = h + 0.8
      for (const s of sides) {
        pier(18 * s, h)
        beam(0, h + 0.18, 2.4 * s, 50, 0.44, 0.36, frame)
        beam(0, base - 0.08, s * 0.76, 50, 0.16, 0.12, steel, metal)
        beam(0, base + 0.09, 2.6 * s, 50, 0.23, 0.23, night ? accent : steel, night ? light : solid)
      }
      beam(0, h + 0.54, 0, 50, 0.34, 5.6, 0x505666)
      truss(50, h - 0.9, 1.83, 1.15, 20)
      if (col === 1 || col === 3) {
        // Each two-car unit carries its service name over the end windows.
        for (const s of sides) {
          const a = s * 10.65
          beam(a, base + 2.02, 0, 20.9, 2.88, 3.06, 0xb3b6bd, metal)
          beam(a, base + 3.53, 0, 20.6, 0.25, 2.89, steel)
          beam(a, base + 1.22, 0, 20.92, 0.32, 3.09, accent, night ? light : solid)
          for (const side of sides) {
            const front = a + 10.515 * s
            litBar(front, base + 1.2, side, 0.13, 0.26, 0.38, s * (col - 2) > 0 ? 0xffe9ab : 0xf83322)
          }
          panel(x + a + 10.515 * s, base + 3.16, z, 1.43, 0.47, (-s * PI) / 2, 0xffffff, fascia, signUV)
          for (const k of sides) {
            beam(a + 6.6 * k, base + 0.31, 0, 3, 0.61, 2, ink)
            beam(a + 5.3 * k, base + 3.77, 0, 3.55, 0.3, 1.8, steel)
            beam(a + 10.5 * k, base + 2.29, 0, 0.11, 1.21, 2.56, ink)
            for (let j = -5; j <= 5; j++) {
              const door = Math.abs(j) === 3
              const u = x + a + 1.84 * j
              if (door) panel(u, base + 1.95, z + k * 1.555, 1.57, 2.71, 0, 0x59606d)
              panel(
                u,
                base + 2.38,
                z + k * 1.57,
                door ? 1.22 : 1.58,
                1.03,
                0,
                night ? 0xffedba : ink,
                night ? light : solid,
              )
            }
          }
        }
      } else if (col === 2) {
        beam(0, base + 0.14, 3.5, 29, 0.26, 3.25, steel)
        beam(0, base + 4.8, 2.75, 31, 0.31, 6, frame)
        for (let i = -3; i <= 3; i++) {
          upright(i * 4.5, base + 0.2, base + 4.7, 0.09, steel, 4.7)
          litBar(i * 4.5, base + 4.57, 2.27, 3.8, 0.12, 0.32, 0xfff8cc)
        }
        sign(0, base + 3.28, 5.2, 8.6)
      } else {
        truss(50, base + 0.23, 2.48, 4.7, 12)
        sign(0, base + 2.65, 2.74, 10)
      }
    }
    function tank() {
      deck(9, 6.2)
      const base = h + 0.5
      const r = 2.65
      const p = (j) => [r * cos((j * PI) / 10), base + 5.3, r * sin((j * PI) / 10)]
      upright(0, base, base + 5.3, r, 0xae8067, 0, 20, r, planks)
      for (let i = 0; i < 20; i++) face([p(i), p(i + 1), [0, base + 6.8, 0]], i % 2 ? 0x566266 : 0x515961)
      for (const b of [0.17, 0.5, 1.23, 2.43, 3.62, 4.67, 5.18])
        upright(0, base + b, base + b + 0.065, r + 0.028, ink, 0, 20)
      for (const s of sides) upright(0.34 * s, base, base + 5.72, 0.047, steel, r + 0.2)
      for (let j = 0; j < 15; j++) beam(0, base + j * 0.38, r + 0.2, 0.69, 0.046, 0.06, steel)
      sign(0, base + 1.14, -3, 6.8)
    }
    function aerial() {
      deck(11)
      const base = h + 0.45
      for (let j = 0; j < 5; j++) {
        const p = (u, i) => [u * (2.4 - i * 0.39), base + i * 2.95, 0]
        for (const s of sides) {
          tube(p(s, j), p(s, j + 1), 0.119, j % 2 ? cream : accent)
          tube(p(s, j), p(-s, j + 1), 0.054, steel)
        }
        beam(0, base + 2.95 * j, 0, 4.9 - j * 0.78, 0.1, 0.18, steel)
      }
      upright(0, base + 14.7, base + 17, 0.067)
      litBar(0, base + 17, 0, 0.27, 0.41, 0.27, 0xff4123)
      halo(0, base + 17, 0, 3, 3, 0xf42916)
      for (const s of sides) {
        for (let i = 0; i < 3; i++) {
          const d = 1.23 + 0.5 * i
          beam(d * s, base + 13 - i * 3, 0, 0.36, 2.2, 0.4, steel)
          tube([d * s, base + 12 - i * 3, 0], [s, base + 12 - i * 3, 0], 0.048, steel)
        }
      }
      sign(0, h + 2.2, 0.44, 9.8)
    }
    function stacks() {
      deck(12, 5.4)
      for (let j = -1; j <= 1; j++) {
        const a = j * 3.7,
          top = h + 9.4 + 2 * j + col
        upright(a, h + 0.45, top, 1.55, 0x874b3b, 0, 12, 1.08)
        for (const b of [0, 1.7, 3.4]) {
          const r = 1.1 + ((b + 0.78) * 0.47) / (top - h - 0.45)
          upright(a, top - b - 0.78, top - b, r, b ? cream : ink, 0, 12, r - 0.023)
        }
        rect(x + a, top - 0.45, z, 1.5, 1.5, ink)
      }
      guard(11.8, h + 0.45, 2.56, steel)
      sign(0, h + 2.05, 2.74, 8)
    }
    function coolers() {
      deck(13, 5.6)
      for (const s of sides) {
        const a = s * 3.05,
          mid = h + 3.25
        beam(a, mid, 0, 5.8, 5.58, 4.8, steel)
        for (const k of sides) {
          const d = 2.42 * k
          tube([a, mid, d], [a, mid, d + 0.31 * k], 2.35, ink, 18)
          for (let j = 0; j < 12; j++) {
            const p = (r, t) => [a + r * cos(t), mid + r * sin(t), d + 0.16 * k]
            const t = (j * PI) / 6
            face([p(0.22, t), p(2.3, t + 0.23), p(2.25, t + 0.52), p(0.2, t + 0.37)], 0x3c4144)
            tube(p(2.31, t), p(2.31, t + PI / 6), 0.065, 0x949796, 4)
          }
          tube([a, mid, d], [a, mid, d + 0.3 * k], 0.47, frame, 8)
          tube([a, mid, d + 0.3 * k], [a, mid, d + 0.34 * k], 0.47, ink, 8, 0)
        }
      }
      sign(0, h + 7.38, 0, 8)
    }
    function gantry() {
      const w = 28 + col * 2
      for (const s of sides) {
        pier((s * w) / 2, h)
        upright((s * w) / 2, h, h + 10, 0.22, accent)
        for (let i = 0; i < 5; i++) tube([(s * w) / 2, h + 9.9, 0], [(s * i * w) / 10, h, 0], 0.06, steel)
      }
      truss(w, h, 1.8, 2.6, 14)
      beam(0, h + 0.18, 0, w + 1, 0.26, 3.9, steel)
      sign(0, h + 1.78, 2, 10)
    }
    function lantern(a, y, d, color, size = 1) {
      const ring = (lo, hi, r1, r2, c, mat) =>
        upright(a, y + lo * size, y + hi * size, r1 * size, c, d, 6, r2 * size, mat)
      ring(-0.62, 0.62, 0.21, 0.21, ink)
      ring(-0.51, -0.27, 0.21, 0.39, color, light)
      ring(-0.27, 0.27, 0.39, 0.39, color, light)
      ring(0.27, 0.51, 0.39, 0.21, color, light)
      halo(a, y, d, size * 2.9, size * 3.5, color)
    }
    function lanterns() {
      const w = 26 + col * 2
      for (const s of sides) pier((s * w) / 2, h + 5)
      const p = (i) => [w * (i / 14 - 0.5), h + 1.6 + 3.4 * ((i - 7) / 7) ** 2, 0]
      for (let i = 0; i < 14; i++) {
        tube(p(i), p(i + 1), 0.043, ink, 4)
        if (i) {
          const [a, y] = p(i)
          lantern(a, y - 0.72, 0, i % 3 ? 0xff3c25 : cream, 1.21)
        }
      }
      sign(w / 2, h + 2, 0.26, 6)
    }
    function shrine() {
      const w = 14 + col * 2
      for (const s of sides) {
        const a = w * 0.4 * s
        posts.push({ x: x + a, z })
        upright(a, 0, h + 3.7, 0.2, 0xbb2f23, 0, 8)
        upright(a, 0, 1.8, 0.21, ink)
        beam(a, h + 3, 0, 0.82, 0.27, 0.86, ink)
        lantern(s * w * 0.28, h - 0.95, 0, 0xff4625, 1.66)
      }
      beam(0, h, 0, w, 0.53, 0.65, 0xaf241c)
      litBar(0, h + 0.24, 0, w, 0.063, 0.68, 0xff7639)
      for (let i = -6; i < 6; i++) {
        const p = (u, dy, d) => [(w * u) / 10, h + 3.13 + 0.82 * (u / 6) ** 4 + dy, d]
        for (const s of sides) {
          face(
            [p(i, 0, s * 0.58), p(i + 1, 0, s * 0.58), p(i + 1, 0.68, s * 0.58), p(i, 0.68, s * 0.58)],
            0xb52821,
          )
          tube(p(i, 0.68, s * 0.58), p(i + 1, 0.68, s * 0.58), 0.087, 0xff7827, 4, 0.087, light)
        }
        face([p(i, 0.68, -0.63), p(i + 1, 0.68, -0.63), p(i + 1, 0.68, 0.63), p(i, 0.68, 0.63)], ink)
      }
      sign(0, h + 1.61, 0, 8.3)
    }
    function arcade(food) {
      const w = food ? 15 : 11
      deck(w)
      const y = h + 0.45
      const floors = food ? 1 : 2 + (id % 2)
      for (let i = 0; i < floors; i++) {
        const mid = y + i * 3.8 + 1.9
        beam(0, mid, 0, w - 0.85, 3.8, 3.7, 0x23283d)
        beam(0, mid + 1.7, 0, w, 0.3, 4.4, ink)
        litBar(0, mid + 1.5, 0, w, 0.1, 4.34, i % 2 ? 0xff297f : accent)
        for (const k of sides) {
          for (let j = 0; j < 12; j++) {
            const a = ((j - 5.5) * (w - 1.35)) / 12
            panel(
              x + a,
              mid - 0.12,
              z + k * 1.87,
              (w - 1.35) / 12 - 0.13,
              1.93,
              0,
              food ? 0xffb14a : (id + j + i * 2) % 5 ? 0x7087ac : 0x21274a,
              light,
            )
            if (food && j % 2) lantern(a, mid + 0.78, k * 2.33, j % 3 ? 0xff392c : cream)
          }
          litBar(0, mid - 1.25, k * 1.92, w - 0.6, 0.09, 0.13, accent)
        }
      }
      const top = y + floors * 3.8
      for (const s of sides) {
        upright(3.42 * s, top - 0.19, top + 3.55, 0.091)
        tube([3.42 * s, top, 1.68], [3.42 * s, top + 3.5, 0], 0.073)
      }
      sign(0, top + 2.04, -0.22, 10.6)
      guard(w - 0.36, y, 2.25, frame)
    }

    // The front faces of the attractions look toward their corresponding drop-ins.
    if (coast) {
      const patrol = () => pierHouse(false),
        cafe = () => pierHouse(true)
      const landmarks = [
        wheel,
        gate,
        patrol,
        sails,
        patrol,
        patrol,
        gate,
        cafe,
        sails,
        gate,
        sails,
        cafe,
        gate,
        patrol,
        sails,
        sails,
        patrol,
        cafe,
        wheel,
        gate,
        cafe,
        wheel,
        gate,
        sails,
        beacon,
      ]
      landmarks[id]()
    } else if (night) {
      const diner = () => arcade(true),
        club = () => arcade(false)
      const landmarks = [
        club,
        lanterns,
        shrine,
        club,
        aerial,
        club,
        lanterns,
        shrine,
        aerial,
        diner,
        viaduct,
        viaduct,
        viaduct,
        viaduct,
        viaduct,
        shrine,
        diner,
        aerial,
        lanterns,
        club,
        diner,
        club,
        lanterns,
        aerial,
        shrine,
      ]
      landmarks[id]()
    } else {
      const landmarks = [
        stacks,
        aerial,
        gantry,
        coolers,
        tank,
        tank,
        coolers,
        aerial,
        gantry,
        stacks,
        viaduct,
        viaduct,
        viaduct,
        viaduct,
        viaduct,
        tank,
        gantry,
        aerial,
        coolers,
        stacks,
        gantry,
        clockTower,
        coolers,
        aerial,
        tank,
      ]
      landmarks[id]()
    }
  }
}
