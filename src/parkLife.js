import { findSites } from './sites.js'
import { createPlanting } from './planting.js'

const charcoal = 0x253039,
  iron = 0x39454a,
  nickel = 0xa6a49b,
  shade = 0x180f18
const timber = [0xaa6034, 0xc78447, 0xae693d, 0xb8733b, 0x94532d]
const sides = [-1, 1]

// Build in metres facing the adjacent line, with +u along the seat and +v
// towards the skater. Art and contact share this frame, including end caps.
function furniture(k, site, foliage) {
  const { x, z, along, side, length, width, variant: n, district } = site
  const { location, index, style, solid, light, decal, rod, registerHeight, solids } = k
  const point = (u, y, v) => (along ? [x + v * side, y, z + u] : [x + u, y, z + v * side])
  const size = (w, d) => (along ? [d, w] : [w, d])
  function block(u, y, v, w, h, d, color, mat = solid) {
    const [a, b] = size(w, d)
    k.box(...point(u, y, v), a, h, b, color, mat)
  }
  function shadow(u, v, w, d, y = 0.021) {
    k.rect(...point(u, y, v), ...size(w, d), shade, decal)
  }
  function contact(u, v, width, depth, h, rideable = true) {
    const [x, , z] = point(u, 0, v),
      [w, d] = size(width, depth)
    solids.push({ x, z, w, d, h, furnishing: true })
    if (rideable) registerHeight(x, z, w, d, 0, () => h)
  }
  function tube(u, v, from, to, r, c, r2 = r) {
    rod(point(u, from, v), point(u, to, v), r, c, solid, 12, r2)
  }
  const night = index === 2,
    accent = n % 2 ? style.line : style.accent
  const frame = [0x225660, charcoal, 0x273356, 0x253d60, iron, 0x20443a, 0x312356, iron, charcoal, 0x193451][
    location
  ] ?? style.iron
  function bench(u, v, back) {
    const l = 2.24
    shadow(u, v, l * 1.68, 1.2)
    // Separate hardwood battens on a pair of cast, splayed steel feet.
    for (const s of sides) {
      const a = u + s * 0.8
      block(a, 0.036, v, 0.155, 0.072, 0.54, frame)
      block(a, 0.337, v, 0.12, 0.107, 0.53, frame)
      for (const t of sides)
        rod(point(a, 0.05, v + t * 0.183), point(a, 0.335, v + t * 0.085), 0.049, frame, solid, 5)
      if (back) rod(point(a, 0.32, v - 0.19), point(a, 0.93, v - 0.347), 0.047, frame)
      shadow(a, v, 0.47, 0.95)
    }
    block(u, 0.294, v, 1.67, 0.082, 0.08, frame)
    for (let j = 0; j < 5; j++) block(u, 0.428, v + (j - 2) * 0.111, l, 0.075, 0.101, timber[(j + n) % 5])
    contact(u, v, l, 0.55, 0.466)
    if (back) {
      for (let j = 0; j < 3; j++)
        block(u, 0.646 + j * 0.128, v - 0.219 - j * 0.032, l, 0.112, 0.054, timber[(n + j) % 5])
      contact(u, v - 0.28, l, 0.13, 0.958)
    }
    if (night) block(u, 0.325, v + 0.22, 1.48, 0.036, 0.035, accent, light)
  }
  function bin(u, v) {
    contact(u, v, 0.56, 0.56, 0.93)
    shadow(u, v, 1.26, 1.26)
    tube(u, v, 0, 0.79, 0.247, charcoal, 0.28)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6,
        c = Math.cos(a),
        s = Math.sin(a)
      rod(point(u + 0.24 * c, 0.08, v + 0.24 * s), point(u + 0.27 * c, 0.79, v + 0.27 * s), 0.022, frame)
    }
    tube(u, v, 0.76, 0.82, 0.3, accent)
    tube(u, v, 0.82, 0.93, 0.306, iron, 0.181)
    tube(u, v, 0.93, 0.84, 0.18, 0x0f1017, 0.17)
    tube(u, v, 0.84, 0.835, 0.17, 0x0f1017, 0)
  }
  function tub(u, v, r) {
    contact(u, v, r * 1.82, r * 1.82, 0.65)
    shadow(u, v, 3.5 * r, 3.5 * r)
    const clay = [0xaa5131, 0x93664c, 0xc08159, frame][n % 4]
    tube(u, v, 0, 0.61, r * 0.72, clay, r)
    tube(u, v, 0.56, 0.67, r * 1.04, clay)
    tube(u, v, 0.67, 0.669, r * 1.04, 0xe2ab7c, r * 0.91)
    tube(u, v, 0.67, 0.64, r * 0.92, 0x352621, 0)
    foliage.plants(...point(u, 0.645, v), r * 1.48, 1.05 + (n % 4) * 0.16)
  }

  // A locked bike leaning against a steel hoop. The frame, crank and
  // both rims are open so the silhouette holds up from the cross street.
  function bike(u, v) {
    const p = (a, h, b = 0) => point(u + a, h, v + b)
    const bar = (a, b, r = 0.021, c = charcoal) => rod(p(...a), p(...b), r, c, solid, 5)
    const rim = (a, t, r) => p(a + r * Math.cos(t), 0.338 + r * Math.sin(t))
    for (const a of [-0.54, 0.54]) {
      for (let j = 0; j < 16; j++) {
        const t = (j * Math.PI) / 8,
          b = ((j + 1) * Math.PI) / 8
        const band = (r, R, c) => k.poly([rim(a, t, r), rim(a, b, r), rim(a, b, R), rim(a, t, R)], c)
        band(0.296, 0.341, 0x161c1d)
        band(0.28, 0.296, nickel)
        if (j % 2) rod(p(a, 0.338), rim(a, t, 0.285), 0.005, nickel, solid, 3)
      }
      shadow(u + a, v, 0.64, 0.24)
      rod(p(a, 0.338, -0.024), p(a, 0.338, 0.024), 0.042, nickel)
    }
    const crank = [-0.055, 0.31],
      seat = [-0.2, 0.78],
      fork = [0.349, 0.76]
    for (const a of [seat, crank]) for (const b of [[-0.54, 0.338], fork]) bar(a, b, 0.024, accent)
    bar(crank, seat, 0.031, accent)
    bar(seat, [-0.23, 0.94])
    bar([-0.35, 0.94], [-0.13, 0.94], 0.043)
    bar([0.54, 0.338], [0.29, 0.93], 0.028)
    bar([0.29, 0.93, -0.31], [0.29, 0.93, 0.31])
    for (const s of sides) {
      bar([0.29, 0.93, s * 0.22], [0.29, 0.93, s * 0.32], 0.035)
      bar([s * 0.36, 0, -0.105], [s * 0.36, 0.77, -0.105], 0.036, iron)
    }
    bar([-0.36, 0.77, -0.105], [0.36, 0.77, -0.105], 0.036, iron)
    bar([-0.055, 0.31, -0.06], [-0.055, 0.31, 0.06], 0.093)
    bar([-0.055, 0.31, 0.06], [0.075, 0.19, 0.06])
    block(u + 0.075, 0.19, v + 0.13, 0.1, 0.035, 0.15, iron)
    contact(u, v, 1.65, 0.26, 0.87)
    shadow(u, v, 2.25, 0.55)
  }

  function parasol(u, v, h) {
    tube(u, v, h, h + 3, 0.046, 0xceb596)
    contact(u, v, 0.11, 0.11, h + 3, false)
    for (let i = 0; i < 12; i++) {
      const tip = (j, r, y) =>
        point(u + Math.cos((j * Math.PI) / 6) * r, h + y, v + Math.sin((j * Math.PI) / 6) * r)
      const color = i % 2 ? 0xffedc9 : accent
      const a = tip(i, 1.8, 2.42),
        b = tip(i + 1, 1.8, 2.42)
      k.poly([point(u, h + 2.985, v), a, b], color)
      k.poly([a, b, tip(i + 1, 1.8, 2.29), tip(i, 1.8, 2.29)], color)
      rod(point(u, h + 2.42, v), tip(i, 1.14, 2.62), 0.014, iron, solid, 4)
    }
  }

  // Press stock, lashing straps on low freight pallets, or a road case
  // with corner protectors, a recessed handle and a row of lit VU meters.
  function equipment(u, v, l, d) {
    const consoleCase = [8,11,13].includes(location),
      paper = location === 9
    const h = 0.62 + 0.16 * (n % 5)
    const c = paper ? 0xefe4c5 : consoleCase ? (location === 8 ? 0x21222a : frame) : [0x40686c, 0x9e5233, 0x71634e, 0x556257][n % 4]
    contact(u, v, l, d, h)
    shadow(u, v, l * 1.65, d * 1.75)
    for (const i of [-1, 0, 1]) block(u + i * l * 0.41, 0.066, v, 0.16, 0.132, d, consoleCase ? iron : 0x88522c)
    block(u, 0.148, v, l, 0.068, d, consoleCase ? nickel : 0xb47742)
    block(u, h / 2 + 0.09, v, l, h - 0.18, d, c)
    if (consoleCase) {
      for (const s of sides) {
        block(u + s * (l / 2 - 0.036), h / 2 + 0.09, v, 0.08, h - 0.17, d + 0.036, nickel)
        block(u, h - 0.09, v + (s * d) / 2, l, 0.047, 0.041, nickel)
      }
      block(u, h * 0.61, v + d / 2, l * 0.62, 0.24, 0.043, 0x11111a)
      for (let i = -5; i <= 5; i++) {
        const a = u + i * l * 0.047
        block(
          a,
          h * 0.61,
          v + d / 2 + 0.028,
          0.042,
          0.119 + 0.06 * Math.sin(n + i * 2),
          0.024,
          i < 3 ? (location === 8 ? 0x31f7ad : style.line) : 0xff605a,
          light,
        )
      }
      block(u, h * 0.55, v - d / 2, 0.5, 0.2, 0.034, 0x0a0a10)
      block(u, h * 0.55, v - d / 2 - 0.026, 0.31, 0.056, 0.049, nickel)
    } else {
      if (paper) {
        for (let i = 0.24; i < h - 0.04; i += 0.067) block(u, i, v, l + 0.012, 0.011, d + 0.012, 0xa89c8a)
        block(u, h, v, l, 0.018, d, [0xc84924, 0x1c5967, 0xeba62c][n % 3])
        for (let i = 0; i < 4; i++)
          block(u - 0.18 * l, h + 0.014, v + (i - 1.5) * 0.085, l * 0.29, 0.014, 0.042, 0xffefd6)
      }
      for (const s of sides) {
        block(u + s * l * 0.329, h / 2 + 0.05, v, 0.072, h - 0.064, d + 0.037, paper ? charcoal : 0xeb951e)
        block(u, h * 0.61, v + s * (d / 2 + 0.012), 0.38, 0.192, 0.022, 0xe6e3cb)
        for (let i = -2; i <= 2; i++)
          block(u + 0.05 * i, h * 0.61, v + s * (d / 2 + 0.027), 0.022, 0.119, 0.01, iron)
      }
    }
  }
  const end = length / 2
  const inside = [4, 8, 9, 11, 13].includes(location)
  if (inside || location === 7) {
    const rest = inside && (n % 3 === 0 || district === 12)
    const d = Math.min(1.52, width - 0.14),
      l = Math.min(2.95, length * 0.48)
    if (rest) {
      bench(0, 0.16, n % 2)
      tub(1.61, 0, 0.39)
      if (length > 5 && length <= 8) bin(-1.82, 0)
    }
    if (!rest || length >= 9) {
      const offset = (length - l) / 2 - 0.08
      equipment(-offset, 0, l, d)
      if (!rest && length > 4) equipment(offset, 0, l * 0.81, d * 0.86)
    }
    return
  }
  // A few freestanding pots and seats interrupt the longer, grass-filled
  // borders. Leave the whole gap between objects passable.
  if (length < 5.6 || (length < 11 && n % 4 === 0 && district !== 12)) {
    bench(0, 0, true)
    tub(Math.max(1.56, end - 0.43), 0, 0.38)
    if (length > 4 && length < 7) bin(0.44 - end, 0)
    if (length >= 7) bike(-2.4, 0)
    return
  }
  // Leave a staggered gap between planters on the pier and at busy
  // junctions. Wide sunny sites get a recessed seating area instead.
  const layout = (n + location * 3 + district) % 5
  const wide = length > 13 && width > 5
  const split = wide && (layout === 1 || location === 6)
  const terrace = wide && !split && (layout === 0 || layout === 3)
  const seat = width > 2 && (n % 3 !== 1 || district === 12 || split)
  const depth = width - (seat ? 0.91 : 0),
    v = (depth - width) / 2
  const high = [1, 2, 6].includes(location)
  const h = high ? 0.455 : n % 3 ? 0.16 : 0.095
  const stone = high ? frame : [0xcac1b2, 0xb3aa9b, 0xafa89d][n % 3]
  const beach = location === 0 || location === 6
  function border(u, t, span, breadth, trees) {
    shadow(u, t, span * 1.46, breadth * 1.65)
    block(u, h / 2, t, span, h, breadth, stone)
    contact(u, t, span, breadth, h)
    if (high) {
      block(u, h - 0.052, t, span + 0.038, 0.104, breadth + 0.038, 0xb4ae9e)
      block(u, 0.107, t, span + 0.02, 0.041, breadth + 0.02, accent, night ? light : solid)
    }
    const [w, d] = size(span - 0.23, breadth - 0.23)
    foliage.meadow(...point(u, h + 0.012, t), w, d)
    for (const [a, b, height] of trees) {
      foliage.tree(...point(a, h, b), height)
      contact(a, b, 0.25, 0.25, height + h, false)
      shadow(a, b, 2.3, 1.8, h + 0.024)
    }
    const count = Math.ceil(span / 1.55)
    for (let j = 0; j < count; j++) {
      const a = u + ((j + 0.5) / count - 0.5) * span
      const b = t + Math.sin(j * 4 + n) * (breadth - 1) * 0.34
      const r = 0.47 + ((n + 3 * j) % 5) * 0.089
      if (trees.some(([x, z]) => Math.hypot(a - x, b - z) < r + 0.14)) continue
      foliage.plants(...point(a, h + 0.012, b), r, 0.56 + ((n + j) % 5) * 0.146)
      shadow(a, b, r * 2, r * 1.8, h + 0.023)
    }
  }
  const height = 3.8 + (n % 6) * 0.45
  const front = width / 2 - 0.4
  if (split) {
    // Keep the cross path open between a deep pocket of grasses and a
    // shaded seat looking across the line.
    const l = length * 0.32,
      m = length - l - 2.75
    border(l / 2 - end, v - 0.55, l, depth - 1.1, [])
    border(end - m / 2, v, m, depth, [[end - 1.7, v - 0.54, height]])
    if (beach && n % 2) parasol(l / 2 - end, front - 1.12, 0)
    bench(l / 2 - end, front, false)
    bench(end - m / 2, front, true)
    if (n % 2) bin(end - 0.6, front)
    return
  }
  if (terrace) {
    const span = length * 0.48
    border(span / 2 - end, 0, span, width, [
      [-end + 1.6, -0.8, height],
      [-end + span - 1.4, 1.14, height * 0.71],
    ])
    const back = width * 0.42
    border(span / 2 + 0.05, (back - width) / 2, length - span - 0.1, back, [])
    const seatX = span / 2
    if (beach) parasol(seatX, 0.38, 0)
    bench(seatX, 1.12, true)
    if (location === 3 || n % 2) bike(end - 1.23, front)
    else tub(end - 0.75, 0.4, 0.6)
    bin(span - end + 0.63, front)
    return
  }
  const trees = []
  if (length >= 7 && (n % 3 !== 1 || district === 12 || wide)) {
    const root = (end - 1.26) * (n % 2 ? -1 : 1)
    trees.push([root, v, height])
    if (wide && layout !== 4) trees.push([-root * 0.63, v - depth * 0.21, height * 1.14])
    if (wide && location === 3) trees.push([root * 0.34, v + depth * 0.28, height * 0.72])
  }
  border(0, v, length, depth, trees)
  if (seat) {
    bench(length > 8 ? -0.135 * length : 0, front, n % 3 !== 2)
    if (length >= 10 && n % 2) bench(0.21 * length, front, false)
    if (n % 3 || district === 12) bin(end - 0.52, front)
    if (length >= 12 && n % 3 === 2) bike(1.33 - end, front)
  }
}

export function addParkLife(kit) {
  const sites = findSites(kit)
  const foliage = kit.location === 7 ? null : createPlanting(kit)
  for (const site of sites) furniture(kit, site, foliage)
  kit.flush()
  return sites
}
