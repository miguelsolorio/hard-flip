import { Group } from 'three'

const sides = [-1, 1]
const pi = Math.PI
const charcoal = 0x232636, cream = 0xffebbd, ochre = 0xffac08, steel = 0x405359
const uv = (a, b, x = 0, y = 0) => [[x, y], [x + a, y], [x + a, y + b], [x, y + b]]

// A shop occupies one tile. Keep the paired door, sign, shelves and reflections
// together so repeating the bays never crops a word or leaves half an entrance.
const shops = [
  ['CROSSFADE', 'RECORDS   •   TAPES   •   HI-FI', '#cb3733'],
  ['NIGHT OWL', 'COFFEE   /   ALL DAY BREAKFAST', '#047677'],
  ['MERCER DELI', 'HEROES    ★    BAGELS    ★    OPEN 24H', '#377449'],
  ['CINEMA 88', 'DOUBLE BILL    /    7PM   +   9PM', '#bc2927'],
  ['SWITCH', 'SKATEBOARDS   +   REPAIRS', '#282233'],
  ['SUN WASH', 'LAUNDRY    •    WASH & FOLD', '#175c99'],
  ['SLICE JOINT', 'HOT FROM THE BRICK OVEN', '#c14820'],
  ['BODEGA', 'FRESH PRODUCE    /    FLOWERS', '#865127'],
]
function materials({ canvas, lit, unlit, rand }) {
  const walls = lit(canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#b3a595'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 8)
      for (let x = -((y / 8) % 2) * 8; x < w; x += 16) {
        g.fillStyle = 'rgba(87,49,40,' + (0.16 + rand() * 0.38) + ')'
        g.fillRect(x, y, 15, 7)
      }
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 8; col++) {
        g.save()
        g.translate(128 * col, 128 * row)
        g.fillStyle = '#47383889'
        g.fillRect(0, 0, 128, 5)
        g.fillRect(20, 18, 91, 96)
        g.fillStyle = '#322934'
        g.fillRect(24, 14, 80, 92)
        const warm = rand() < 0.21
        const glass = g.createLinearGradient(0, 22, 9, 109)
        glass.addColorStop(0, warm ? '#ffe3a7' : '#8796a3')
        glass.addColorStop(1, warm ? '#d7824a' : '#241f33')
        g.fillStyle = glass
        g.fillRect(29, 19, 70, 83)
        g.fillStyle = '#ece3d177'
        g.fillRect(29, 19, 70, Math.floor(rand() ** 3 * 76))
        g.fillStyle = '#211f2d'
        g.fillRect(62, 18, 4, 85)
        for (const y of [45, 73]) g.fillRect(27, y, 73, 3)
        g.fillStyle = '#e4cfb4'
        g.fillRect(17, 105, 94, 5)
        g.fillRect(18, 9, 92, 6)
        if (rand() < 0.23) {
          g.fillStyle = '#ded9cb'
          g.fillRect(31, 83, 42, 23)
          g.fillStyle = '#665b54'
          for (let x = 34; x < 69; x += 3) g.fillRect(x, 85, 1, 17)
        }
        g.restore()
      }
  }, true))
  const store = lit(canvas(2048, 2048, (g) => {
    shops.forEach(([name, caption, color], i) => {
      g.save()
      g.translate((i % 2) * 1024, Math.floor(i / 2) * 512)
      g.fillStyle = '#242330'
      g.fillRect(0, 0, 1024, 512)
      g.fillStyle = color
      g.fillRect(6, 6, 1012, 142)
      g.strokeStyle = '#ffefb4'
      g.lineWidth = 3
      g.strokeRect(13, 13, 998, 128)
      g.fillStyle = '#fff4cf'
      g.textAlign = 'center'
      g.font = 'italic 900 97px sans-serif'
      g.fillText(name, 512, 102, 937)
      g.font = 'bold 24px sans-serif'
      g.fillText(caption, 512, 131)
      for (let j = 0; j < 5; j++) {
        g.save()
        g.translate(19 + j * 200, 166)
        const glass = g.createLinearGradient(0, 0, 0, 285)
        glass.addColorStop(0, '#7096ad')
        glass.addColorStop(0.44, '#29344b')
        glass.addColorStop(1, '#121625')
        g.fillStyle = glass
        g.fillRect(0, 0, 185, 277)
        g.fillStyle = '#ffdc9b'
        g.fillRect(23, 20, 140, 5)
        if (j === 2) {
          g.strokeStyle = '#c9b7a2'
          g.lineWidth = 9
          g.strokeRect(0, 24, 185, 310)
          g.fillStyle = '#eadac5'
          g.fillRect(144, 140, 8, 60)
          g.fillStyle = '#da3823'
          g.fillRect(43, 88, 98, 37)
          g.fillStyle = '#ffead6'
          g.fillText('OPEN', 92, 115)
        } else if (i === 0 || i === 4 || i === 3) {
          g.fillStyle = ['#b13e35', '#ec9e46', '#1f6a65', '#253555'][j % 4]
          g.fillRect(27, 57, 132, 182)
          g.fillStyle = '#141a22'
          g.beginPath()
          g.arc(92, 138, 54, 0, 2 * pi)
          g.fill()
          g.fillStyle = '#ffdd8e'
          g.font = 'italic bold 18px sans-serif'
          g.fillText(i === 0 ? 'NEW LP' : i === 3 ? 'TONIGHT' : 'DECKS', 92, 145)
          g.fillRect(37, 211, 109, 6)
        } else if (i === 5) {
          g.fillStyle = '#b3bac2'
          g.fillRect(7, 102, 172, 165)
          g.fillStyle = '#485464'
          g.beginPath()
          g.arc(92, 181, 64, 0, 2 * pi)
          g.fill()
        } else {
          for (let shelf = 0; shelf < 3; shelf++) {
            const y = 153 + shelf * 48
            for (let x = 6; x < 168; x += 18) {
              g.fillStyle = ['#b86041', '#ddd090', '#6a9894', '#a73434'][Math.floor(rand() * 4)]
              g.fillRect(x, y, 13, -15 - rand() * 21)
            }
            g.fillStyle = '#938674'
            g.fillRect(0, y, 185, 5)
          }
        }
        g.fillStyle = '#c6e6fc28'
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(55, 0)
        g.lineTo(185, 217)
        g.lineTo(185, 277)
        g.fill()
        g.restore()
      }
      g.restore()
    })
  }))
  store.emissiveMap = store.map
  store.emissive.setScalar(0.26)
  const signs = unlit(canvas(1024, 1024, (g) => {
    for (const [i, text] of ['Mercer St', 'Prince St', 'Crosstown', 'East 10 St', 'ONE WAY  ➜', 'TAXI', 'MERCER ST   /   LOCAL', 'UPTOWN   ↑'].entries()) {
      g.fillStyle = i < 4 ? '#006b51' : i < 6 ? '#f9e8b1' : '#151f31'
      g.fillRect(0, i * 128, 1024, 128)
      g.textAlign = 'center'
      g.font = 'bold 96px sans-serif'
      g.fillStyle = i === 4 || i === 5 ? '#171921' : '#fffdef'
      g.fillText(text, 512, i * 128 + 99, 940)
      if (i < 4) {
        g.strokeStyle = '#fff'
        g.lineWidth = 4
        g.strokeRect(8, 128 * i + 7, 1008, 114)
      }
    }
  }))
  return { walls, store, signs }
}

export function city(kit) {
  const { rod, panel, rect, box, poly, light, metal, slab, stripes, solid, mural, decal, glow,
    scene, flush, rand, animated, solids, posts, registerHeight, addRail } = kit
  const { walls, store, signs } = materials(kit)
  function sign(x, y, z, w, h, a, i) {
    panel(x, y, z, w, h, a, 0xffffff, signs, uv(0.99, 0.121, 0.005, (7 - i) / 8 + 0.002))
  }

  // Three broad avenues meet four narrower cross streets. Disjoint asphalt
  // quads avoid z-fighting through the junctions and leave raised pads intact.
  // Receive object shadows without placing a second shadow caster millimetres
  // above the concrete, which would cause moiré on the long approach.
  const road = kit.register(slab.clone()), marking = kit.register(stripes.clone())
  const asphalt = (x, z, w, d) => rect(x, 0.002, z, w, d, 0x63626a, road, uv(w / 5, d / 5))
  const paint = (x, z, w, d, c = cream) => rect(x, 0.006, z, w, d, c, marking, uv(w / 5, d / 5))
  for (const x of [-100, 0, 100]) {
    for (let j = 0; j < 16; j++) asphalt(x, -142.5 + j * 19, 22, 19)
    for (let z = -120; z <= 120; z += 60) {
      for (const s of sides) {
        paint(x + s * 0.15, z, 0.1, 43, ochre)
        paint(x + s * 10.3, z, 0.16, 44)
        for (let v = -18; v <= 18; v += 6) paint(x + s * 5.6, z + v, 0.15, 2.8)
      }
    }
    for (const z of [-90, -30, 30, 90])
      for (const s of sides) {
        for (let i = -10; i <= 10; i++) paint(x + i * 0.94, z + 8.7 * s, 0.46, 3.1)
        paint(x + s * 5.3, z + s * 10.96, 9.86, 0.26)
      }
  }
  for (const z of [-90, -30, 30, 90]) {
    for (const s of sides) {
      asphalt(s * 50, z, 78, 14)
      asphalt(s * 118, z, 14, 14)
      for (const n of sides) {
        paint(s * 50, z + n * 0.15, 68, 0.1, ochre)
        paint(s * 50, z + n * 6.58, 68, 0.13)
        for (let i = -6; i <= 6; i++) paint(s * 50 + n * 36.7, z + i * 0.95, 3.45, 0.45)
      }
    }
  }

  // Concrete fills only the city blocks. A single concrete sheet underneath
  // the asphalt can win the depth test as the camera pitches on a jump.
  for (const s of sides) for (const [x,w] of [[50,78],[118,14]]) {
    for (const [z,d] of [[-124.5,55],[-60,46],[0,46],[60,46],[124.5,55]])
      rect(s*x, .002, z, w, d, 0xffffff, kit.floor, uv(w/6, d/6))
  }

  const bricks = [0xffb296, 0xe28462, 0xd7e3ec, 0xfed9ac, 0xa9bfcb, 0xda9778]
  function tower(x, y, z) {
    for (const i of sides)
      for (const j of sides) box(x + i, y + 1.3, z + j, 0.18, 2.6, 0.18, charcoal)
    const tank = (a, b, r, color, end = r) => rod([x, y + a, z], [x, y + b, z], r, color, solid, 16, end)
    tank(2.4, 6.3, 1.8, 0x88523a)
    for (let i = 0; i < 5; i++) tank(i * 0.9 + 2.4, i * 0.9 + 2.51, 1.85, charcoal)
    tank(6.3, 7.62, 2.03, steel, 0.02)
  }

  function block(x, z, w, d, floors, id, inside) {
    const height = floors * 3.32 + 4.5
    const tint = bricks[id % bricks.length]
    const frame = id % 2 ? 0x4d3e3c : 0x95816e
    if (inside) solids.push({ x, z, w, d, h: height + 0.64 })
    // The slightly inset core casts to the ground. Bricks, lintels and windows
    // share a repeating atlas with a different floor and bay offset per wall.
    box(x, height / 2, z, w - 0.1, height, d - 0.1, frame)
    box(x, height, z, w + 0.45, 0.5, d + 0.45, charcoal)
    box(x, height + 0.36, z, w + 0.68, 0.22, d + 0.68, frame)
    box(x, 4.46, z, w + 0.46, 0.28, d + 0.46, frame)
    if (id % 4 === 0) tower(x, height + 0.42, z)
    else box(x + w / 5, height + 1.2, z - d / 5, 2.5, 1.9, 3.7, frame)
    for (let face = 0; face < 4; face++) {
      const a = face * pi / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a))
      const width = c ? w : d, front = (c ? d : w) / 2
      const p = (u, y, offset) => [x + c * u - s * (front + offset), y, z + s * u + c * (front + offset)]
      const beam = (u, y, offset, l, h, b, color) => box(...p(u, y, offset), c ? l : b, h, c ? b : l, color)
      panel(...p(0, height / 2 + 2.25, 0), width, height - 4.5, a, tint, walls,
        uv(Math.round(width / 2.6) / 8, floors / 8, ((face + id) % 8) / 8, (id % 8) / 8))
      const count = Math.max(1, Math.round(width / 8))
      const span = width / count
      for (let i = 0; i < count; i++) {
        const k = (id * 3 + face * 2 + i) % 8
        const u = -width / 2 + span * (i + 0.5)
        panel(...p(u, 2.2, 0.01), span, 4.4, a, 0xffffff, store, uv(0.496, 0.247, (k % 2) / 2 + 0.002, (3 - Math.floor(k / 2)) / 4 + 0.0015))
        if (!inside) continue
        beam(u - span / 2, 2.23, 0, 0.26, 4.46, 0.28, frame)
        if ((face + id + i) % 3 === 0) {
          const color = parseInt(shops[k][2].slice(1), 16)
          for (let j = -6; j <= 6; j++) {
            const edge = (n, t) => p(u + (j + n) * span / 13, 3.11 - t * 0.34, t * 0.96)
            poly([edge(-0.5, 0), edge(0.5, 0), edge(0.5, 1), edge(-0.5, 1)], j % 2 ? color : cream)
          }
          beam(u, 2.7, 0.95, span, 0.16, 0.05, color)
        }
      }
      if (!inside) continue
      if ((id + face) % 3 === 0) {
        // Multi-storey fire escapes stop above the shop canopy.
        for (let j = 0; j < Math.min(floors, 5); j++) {
          const y = 4.97 + j * 3.32
          beam(0, y, 0.48, 4.9, 0.11, 1.06, charcoal)
          beam(0, y + 1.04, 1, 4.9, 0.08, 0.08, charcoal)
          for (let n = -4; n <= 4; n++) beam(n * 0.59, y + 0.51, 1, 0.047, 1.04, 0.047, charcoal)
          if (j) for (const k of [0.4, 0.88]) rod(p(-1.93, y, k), p(1.93, y - 3.32, k), 0.11, charcoal, solid, 4)
        }
      }
    }
  }

  // Parked checker cabs have a rideable bonnet, sloping glass and roof, sharing
  // the same profile as the panels. A continuous lower box handles side impacts.
  function cab(x, z) {
    const body = 0xffae08
    const B = (u, y, v, ...args) => box(x + u, y, z + v, ...args)
    B(0, 0.57, 0, 1.93, 0.65, 4.91, body, metal)
    B(0, 0.36, 0, 1.97, 0.19, 5, charcoal)
    const roof = (s, t, k) => [x + s * (0.94 - t * 0.23), 0.895 + 0.64 * t, z + 0.12 + k * (1.76 - t * 0.68)]
    B(0, 1.54, 0.12, 1.46, 0.08, 2.19, body, metal)
    B(0, 1.68, 0, 0.72, 0.23, 0.43, cream)
    rect(x, 0.011, z, 5.3, 9.8, 0x0c1021, decal)
    for (const s of sides) {
      sign(x, 1.68, z + 0.22 * s, 0.69, 0.19, s === 1 ? 0 : pi, 5)
      poly([roof(s, 0, -1), roof(s, 0, 1), roof(s, 1, 1), roof(s, 1, -1)], 0x37465b, metal)
      poly([roof(-1, 0, s), roof(1, 0, s), roof(1, 1, s), roof(-1, 1, s)], 0x324357, metal)
      rod(roof(s, 0, 0), roof(s, 1, 0), 0.054, charcoal, solid, 4)
      for (const k of sides) {
        rod(roof(s, 0, k), roof(s, 1, k), 0.065, body, metal, 4)
        const hub = (r) => [x + s * r, 0.345, z + 1.53 * k]
        rod(hub(0.81), hub(1.02), 0.34, 0x15141a, solid, 12)
        rod(hub(1.02), hub(1.04), 0.34, 0x15141a, solid, 12, 0.23)
        rod(hub(1.04), hub(1.045), 0.23, 0xd1cdc4, metal, 12, 0)
        B(0.67 * k, 0.68, 2.46 * s, 0.38, 0.19, 0.045, s > 0 ? 0xf81a12 : 0xffefd3, light)
      }
      B(0, 0.59, 2.46 * s, 0.43, 0.17, 0.034, cream)
      for (let i = -8; i <= 8; i++) B(0.969 * s, 0.783 + (i % 2 ? 0.075 : 0), i * 0.126, 0.01, 0.076, 0.126, charcoal)
    }
    solids.push({ x, z, w: 1.97, d: 5, h: 0.895 })
    registerHeight(x, z, 1.93, 4.91, 0, (u, v) =>
      0.895 + 0.685 * Math.max(0, Math.min(1, (1.76 - Math.abs(v - 0.12)) / 0.68, (0.94 - Math.abs(u)) / 0.23)))
    registerHeight(x, z, 0.72, 0.43, 0, () => 1.795)
  }

  function signal(x, z, side, id) {
    posts.push({ x, z })
    const base = [x, 0, z], top = [x, 6.6, z]
    rod(base, top, 0.106, steel, metal, 8, 0.077)
    rod(base, [x, 0.79, z], 0.235, steel, metal, 8, 0.15)
    rod(top, [x + side * 6.35, 6.6, z], 0.09, steel, metal, 8)
    rod([x, 5.55, z], [x + side * 2.51, 6.6, z], 0.053, steel, metal)
    box(x, 3.56, z, 2.6, 0.58, 0.28, charcoal)
    box(x, 2.77, z, 1.55, 0.41, 0.29, charcoal)
    for (const s of sides) {
      sign(x, 3.56, z + s * 0.15, 2.56, 0.54, s < 0 ? pi : 0, id)
      sign(x, 2.77, z + s * 0.16, 1.49, 0.35, s < 0 ? pi : 0, 4)
    }
    const u = x + side * 6.13
    box(u, 5.82, z, 0.61, 1.61, 0.42, ochre)
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        const y = 5.82 + j * 0.47, lit = j === (id % 2 ? 1 : -1)
        const color = lit ? j === 1 ? 0xff241d : 0x2bffb7 : 0x281d22
        rod([u, y, z + s * 0.205], [u, y, z + s * 0.32], 0.212, charcoal, solid, 10)
        rod([u, y, z + s * 0.317], [u, y, z + s * 0.322], 0.181, color, lit ? light : solid, 10, 0)
        if (lit) panel(u, y, z + s * 0.35, 1.26, 1.26, 0, color, glow)
      }
    }
  }

  let id = 0
  for (const z of [-120, -60, 0, 60, 120])
    for (const x of [-75, -25, 25, 75]) {
      if ((x === 25 && z === 0) || (x === -75 && z === 120)) continue
      const i = id++
      const taxi = i % 3 === 0
      const w = [7.5, 7.9, 8.1, 7.2][i % 4]
      const d = taxi ? 16 : 21 + (i % 4)
      const floors = [5, 7, 3, 6, 4, 2, 8][i % 7]
      block(x, z + (taxi ? -4 : 0), w, d, floors, i, true)
      if (taxi) cab(x + 1.85, z + 9.3)
      else if (i % 4 === 0) {
        const u = x + 4.47
        // Steel sidewalk ledges on the hydrant side of the block.
        box(u, 0.24, z, 0.79, 0.48, 9, 0xa4978b, slab)
        solids.push({ x: u, z, w: 0.79, d: 9, h: 0.48 })
        registerHeight(u, z, 0.79, 9, 0, () => 0.48)
        addRail([u + 0.38, 0.52, z - 4.5], [u + 0.38, 0.52, z + 4.5])
      }
      const a = x - 2.9, b = z + 13.35
      solids.push({ x: a, z: b, w: .56, d: .414, h: 1.12 })
      const red = 0xbb2a19
      rod([a, 0, b], [a, 0.94, b], 0.166, red, metal, 8)
      rod([a, 0.93, b], [a, 1.12, b], 0.19, red, metal, 8, 0.047)
      rod([a - 0.28, 0.66, b], [a + 0.28, 0.66, b], 0.091, red, metal, 8)
      for (const h of [0.09, 0.84]) rod([a, h, b], [a, h + 0.064, b], 0.207, charcoal, metal, 8)
    }
  for (const s of sides) {
    signal(11.44 * s, -13, -s, 0)
    for (const z of [-120, -60, 60, 120])
      signal(s * 24.8, z - 13.5, -s, z < 0 ? 1 : 3)
  }

  // Row houses frame the horizon with long views down the avenues.
  for (const s of sides) {
    rect(s * 205, -.06, 0, 160, 304, 0x49444b, slab, uv(21, 40))
    rect(0, -.06, s * 218.5, 570, 133, 0x49444b, slab, uv(76, 18))
  }
  for (const s of sides) {
    for (let i = -5; i <= 5; i++) {
      if (i !== 0 && Math.abs(i) !== 4)
        block(25 * i, s * (180 + rand() * 6), 23, 19, 3 + Math.floor(rand() * 6), id++, false)
      if (i !== -1) block(s * (154 + rand() * 4), i * 29, 20, 26, 4 + Math.floor(rand() * 7), id++, false)
    }
    for (let i = -4; i <= 4; i++)
      block(s * 206, i * 44, 23, 32, 6 + Math.floor(rand() * 13), id++, false)
    // Continue the avenues beyond the boundary quarter pipes. A second,
    // offset row of buildings closes the distant gap beneath the skyline
    // even when the camera rises above the roof of a shop.
    for (let j = -5; j <= 5; j++) {
      const x = j * 29
      block(x, s * (231 + 5 * Math.sin(j)), 28, 24, 3 + (j + 6) * 7 % 8, id++, false)
    }
    for (const x of [-100, 0, 100]) {
      asphalt(x, s * 184, 21, 64)
      for (const k of sides) {
        paint(x + k * .15, s * 184, .1, 64, ochre)
        paint(x + k * 9.8, s * 184, .15, 64)
        for (let j = 0; j < 10; j++) paint(x + k * 4.95, s * (155 + 6*j), .15, 3)
        for (const z of [170, 193]) {
          const u = x + k * 10.8
          rod([u,0,s*z], [u,6.4,s*z], .106, steel, metal)
          rod([u,6.4,s*z], [u-k*2.3,6.4,s*z], .086, steel, metal)
          box(u-k*2.3,6.36,s*z,1.2,.21,.4,cream,light)
        }
        box(x + k * 12, .075, s * 184, 3, .15, 64, 0xb7a597)
      }
      for (let j = -10; j <= 10; j++) paint(x + j * .95, s * 159, .5, 3)
    }
    for (let i = -6; i <= 6; i++) {
      box(s * 125.55, 0.45, 23 * i, 0.95, 0.9, 23, steel)
      box(19 * i, 0.45, s * 152.55, 19, 0.9, 0.95, steel)
      if (i % 3 !== 0) {
        panel(s * 125.055, 0.44, 23 * i, 19, 0.86, s * pi / 2, 0xffffff, mural)
        panel(19 * i, 0.44, s * 152.055, 16, 0.86, s > 0 ? pi : 0, 0xffffff, mural)
      }
    }
  }
  flush()

  // The crosstown local runs above the first crossing. Its braced cantilevers
  // reach back to the buildings, keeping the crosswalk open to skaters.
  const overhead = new Group()
  overhead.name = 'Overhead'
  overhead.position.y = -2.25
  scene.add(overhead)
  const z = -24
  box(0, 15.74, z, 450, 0.29, 5.84, charcoal)
  for (const s of sides) {
    const v = z + s * 2.75
    box(0, 15.23, v, 450, 1.42, 0.46, steel)
    for (const y of [14.54, 15.93]) box(0, y, v, 450, 0.2, 0.8, 0x223e40)
    for (let i = -40; i <= 40; i++) {
      box(5 * i, 15.26, v, 0.21, 1.33, 0.74, charcoal)
      box(5 * i, 16.66, v, 0.081, 1.61, 0.084, steel)
    }
    for (const y of [16.5, 17.4]) box(0, y, v, 441, 0.09, 0.09, steel)
    box(0, 16.07, z + 0.82 * s, 450, 0.31, 0.12, charcoal)
    box(0, 14.83, z + 3.18 * s, 18, 2.26, 0.22, charcoal)
    sign(0, 14.86, z + 3.31 * s, 17.8, 2.07, s > 0 ? 0 : pi, 6)
    box(0, 15.96, z + 3.35 * s, 18, 0.1, 0.12, ochre, light)
  }
  for (const x of [-75, -25, 25, 75]) {
    for (const s of sides) {
      const a = x + 2.89 * s
      box(a, 7.26, -12.7, 0.51, 14.52, 0.65, steel)
      solids.push({ x: a, z: -12.7, w: 0.51, d: 0.65, h: 12.27 })
      box(a, 14.06, -19.72, 0.72, 0.83, 15.15, steel)
      rod([a, 8.48, -12.7], [a, 14.1, z - 0.8], 0.45, steel, solid, 4)
    }
  }
  for (let i = -40; i <= 40; i++) box(i * 5, 15.1, z, 0.28, 0.56, 5.4, steel)
  flush(overhead)
  const train = new Group()
  overhead.add(train)
  for (let i = -2; i <= 2; i++) {
    const x = i * 17.82
    box(x, 18.09, z, 17.49, 3.14, 3.32, 0xc2c6c7, metal)
    box(x, 19.74, z, 17.2, 0.24, 3.06, 0x8d979c)
    box(x, 16.42, z, 17.8, 0.57, 2.79, charcoal)
    for (const s of sides) {
      const v = z + s * 1.675
      box(x, 17.32, v, 17.47, 0.21, 0.045, 0x175991)
      for (let j = -5; j <= 5; j++) {
        const a = x + j * 1.52
        const door = j % 4 === 0
        if (door) box(a, 18.09, v, 1.27, 3, 0.065, steel)
        box(a, 18.44, v + s * 0.041, 1.27, 1.34, 0.053, charcoal)
        panel(a, 18.44, v + s * 0.073, 1.09, 1.13, 0, door ? 0x645451 : 0xffc585, light)
        box(a, 18.44, v + s * 0.095, 0.045, 1.21, 0.03, charcoal)
      }
      box(x + s * 8.76, 18.57, z, 0.068, 1.55, 3.28, charcoal)
      for (const t of sides) box(x + s * 8.78, 17.35, z + t * 1.16, 0.08, 0.21, 0.32, s > 0 ? cream : 0xf93025, light)
    }
  }
  flush(train)
  train.position.x = -14
  animated.push((dt) => {
    train.position.x += dt * 14.5
    if (train.position.x > 275) train.position.x -= 550
  })
}
