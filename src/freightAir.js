import { Group } from 'three'

const { sin, cos, PI } = Math
const tau = PI * 2,
  ink = 0x162332,
  steel = 0x607b87,
  gold = 0xf8a918
const ways = [-1, 1],
  z = -39.25,
  y = 18.37,
  offset = 21.2

// Enamel rings, stencilled plant numbers and scuffed paint. The centre
// medallions and the lips share one print sheet, independent of scenery RNG.
function enamel({ canvas, unlit }) {
  return unlit(
    canvas(1536, 768, g => {
      let seed = 88
      const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
      for (const side of ways) {
        g.save()
        g.translate(side < 0 ? 384 : 1152, 384)
        function circle(r, c) {
          g.fillStyle = c
          g.beginPath()
          g.arc(0, 0, r, 0, tau)
          g.fill()
        }
        circle(390, '#f0a11d')
        circle(373, '#1a3541')
        circle(366, '#147788')
        circle(351, '#123844')
        circle(338, '#1b2a34')
        for (let j = 0; j < 100; j++) {
          g.rotate(tau / 100)
          g.fillStyle = j % 5 ? '#f4c246' : '#fff1c4'
          g.fillRect(-2, 357, 4, j % 5 ? 5 : 12)
          if (j % 5 === 0) {
            g.fillStyle = '#091927'
            g.fillRect(-5, 338, 10, 10)
            g.fillStyle = '#92a7a8'
            g.fillRect(-3, 341, 6, 6)
          }
        }
        circle(316, '#0c222d')
        circle(304, '#fab62e')
        circle(277, '#132836')
        g.font = 'italic 381px Anton, Impact, sans-serif'
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#fff3d5'
        g.fillText(side < 0 ? '01' : '02', -20, 21, 430)
        g.fillStyle = '#192b38'
        g.fillRect(-220, 55, 440, 9)
        for (let j = 0; j < 12500; j++) {
          g.fillStyle = j % 3 ? '#15181b3c' : '#f7efdc45'
          g.fillRect(763 * rand() - 381, 763 * rand() - 381, 1 + rand() * 8, 1 + rand() * 3)
        }
        g.restore()
      }
    }),
  )
}

function hangers({ box, rod, panel, glow, light }, x, side) {
  // Outboard hangers bolt onto the continuous crane track. Inboard
  // stringers bridge the two roof trusses at z=-28 and z=-48.
  const hanger = y + 5.62
  box(side * (offset - 3.8), 26.36, -38, 0.52, 0.68, 20, steel)
  box(side * (offset - 3.8), 26, -38, 0.87, 0.14, 20, ink)
  for (const s of ways) {
    const u = x + s * 3.8
    box(u, 25.35, z, 1.18, 0.32, 1.2, gold)
    box(u, (26 + hanger) / 2, z, 0.46, 26 - hanger, 0.69, steel)
    box(u, hanger, z, 0.93, 0.6, 1.4, ink)
    box(u, hanger - 1.14, z, 0.72, 2.66, 0.73, steel)
    rod([u, 25.36, z], [x + 4.86 * s, y + 2.12, z], 0.13, ink)
    rod([u, 25.36, z], [x + 1.6 * s, y + 5.05, z], 0.09, gold)
    box(u, hanger, z + 0.719, 0.64, 0.31, 0.071, 0xff6831, light)
    panel(u, hanger, z + 0.77, 2.85, 2.26, 0, 0xed5c19, glow)
  }
  box(x, hanger, z, 7.6, 0.39, 0.61, ink)
}

// Cut through the dust with overlapping radial glow cards. Split along
// the long axis to keep the taper soft across each quad's diagonal.
function workLight({ box, panel, rect, poly, light, glow }, x, side) {
  const base = y - 5.47
  box(x, base, z, 2.4, 0.52, 1.57, ink)
  box(x, base - 0.19, z, 2.62, 0.16, 1.71, gold)
  box(x, base - 0.3, z, 2.28, 0.1, 1.32, 0xfff3bb, light)
  panel(x, base - 0.41, z + 0.78, 6.8, 3.94, 0, 0xcc8839, glow)
  for (let j = 0; j < 6; j++) {
    const angle = (j * PI) / 6
    const point = (u, t) => [
      x - 4 * t * side + u * (1.4 + 7 * t) * cos(angle),
      base - 0.32 - base * t,
      z + 7 * t + u * (1.4 + 7 * t) * sin(angle),
    ]
    for (let i = 0; i < 6; i++) {
      const a = i / 6,
        b = (i + 1) / 6
      const v = 0.54 + 0.46 * a,
        w = 0.54 + 0.46 * b
      poly([point(-1, a), point(1, a), point(1, b), point(-1, b)], 0x4a2c14, glow, [
        [0, v],
        [1, v],
        [1, w],
        [0, w],
      ])
    }
  }
  rect(x - 4 * side, 0.023, z + 7, 16, 18, 0xca8141, glow)
}

// Build the drum from both faces. The side of the shed selects a painted
// number, while the direction of the face keeps the digits readable.
function drum({ rod, poly, panel, light, glow, solid }, x, side, print) {
  const segments = 48
  const axis = (a, b, r, q, c, m) =>
    rod([x, y, z + a], [x, y, z + b], r, c, m, r < 1 ? segments / 2 : segments, q)
  axis(-1.12, 1.12, 5.32, 5.32, 0x146575)
  axis(-1.12, 1.12, 4.51, 4.51, ink)
  axis(-0.68, 0.68, 5.35, 5.35, 0x2493a3)
  for (const s of ways) {
    axis(0.805 * s, 0.906 * s, 5.38, 5.38, gold)
    axis(1.08 * s, 1.21 * s, 5.36, 5.27, steel)
    axis(1.21 * s, 1.22 * s, 4.6, 4.46, 0xffd774, light)
    axis(1.22 * s, 0.97 * s, 4.46, 4.46, 0xff802d, light)
    const p = (r, t, d) => [x + s * r * cos(t), y + r * sin(t), z + s * d]
    const uv = (r, t) => [0.5 + 0.25 * side + 0.25 * r * cos(t), 0.5 + 0.5 * r * sin(t)]
    const face = (r, q, d, a, b, textureScale) => {
      const tile = v => uv(v * textureScale, a),
        next = v => uv(v * textureScale, b)
      const pts = [p(r, a, d), p(r, b, d), p(q, b, d)]
      const tileUV = [tile(r), next(r), next(q)]
      if (q) {
        pts.push(p(q, a, d))
        tileUV.push(tile(q))
      }
      poly(pts, 0xffffff, print, tileUV)
    }
    for (let j = 0; j < segments; j++) {
      const a = (tau * j) / segments,
        b = (tau * (j + 1)) / segments
      face(5.27, 4.6, 1.21, a, b, 0.188)
      if (!(j % 2)) face(0.91, 0, 1.39, a, b + tau / segments, 0.913)
      // Raised steel wire hoops and radial stays keep the blades behind
      // a grille, with room between the two planes for the pitched tips.
      for (const r of [1.71, 2.54, 3.25, 3.89]) {
        const d = 1.05 + 0.05 * (4.2 - r)
        poly([p(r, a, d), p(r, b, d), p(r + 0.048, b, d), p(r + 0.048, a, d)], 0x263642)
      }
      if (j % (segments / 8) === 0) rod(p(0.88, a, 1.25), p(4.55, a, 1.07), 0.074, ink, solid, 5)
    }
    axis(0, 1.29 * s, 0.98, 0.98, ink)
    axis(1.29 * s, 1.39 * s, 0.98, 0.91, 0x829098)
    panel(x, y, z + 1.41 * s, 13, 13, 0, 0x28555e, glow)
  }
}

// Curved vanes with a pitched leading edge and a folded hem. Build in
// axle coordinates so every frame only needs one rotation per impeller.
function impeller({ poly, flush }, roof, side) {
  const hub = new Group()
  hub.name = side < 0 ? 'Exhaust L' : 'Exhaust R'
  hub.position.set(side * offset, y, z)
  roof.add(hub)
  for (let j = 0; j < 6; j++) {
    const blade = (r, v) => {
      const u = (r - 0.95) / 3.42
      const a = (tau * j) / 6 + side * (0.48 * u * u + v * (0.38 + 0.24 * u))
      return [r * cos(a), r * sin(a), (0.5 - v) * (0.82 - 0.33 * u) + 0.12 * sin(v * PI)]
    }
    const radii = [0.96, 1.52, 2.29, 3.05, 3.7, 3.83, 4.13, 4.37]
    const hem = (a, b) => {
      const down = p => [p[0], p[1], p[2] - 0.045]
      poly([a, b, down(b), down(a)], 0x273a42)
    }
    for (let i = 1; i < radii.length; i++)
      for (let k = 0; k < 4; k++) {
        const lo = radii[i - 1],
          hi = radii[i]
        const c =
          i === 5 ? ink : i === 6 ? gold : i === 7 ? 0xd54b1e : [0x374c5d, 0x55828b, 0x82a0a0, 0xb0c7bb][k]
        const a = blade(lo, k / 4),
          b = blade(hi, k / 4),
          d = blade(lo, (k + 1) / 4),
          e = blade(hi, (k + 1) / 4)
        poly([a, b, e, d], c)
        if (k === 0) hem(a, b)
        if (k === 3) hem(d, e)
        if (i === 7) hem(b, e)
      }
  }
  flush(hub)
  return hub
}

// Two independent drums frame the crane sign on the run-in. All static
// hardware joins the existing roof batches before we emit the rotors.
export function freightAir(kit, roof) {
  const print = enamel(kit)
  for (const side of ways) {
    const x = side * offset
    hangers(kit, x, side)
    workLight(kit, x, side)
    drum(kit, x, side, print)
  }
  kit.flush(roof)
  const [left, right] = ways.map(side => impeller(kit, roof, side))
  return time => {
    left.rotation.z = time * 1.39
    right.rotation.z = 0.37 - time * 1.23
  }
}
