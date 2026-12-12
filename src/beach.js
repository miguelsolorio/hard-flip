import { Group } from 'three'
import { addSurf } from './surf.js'

const { PI, cos, sin } = Math
const white = 0xfff5d9,
  steel = 0xc4cfcd
const sides = [-1, 1]
const colors = [0x19758b, 0xe65331, 0xe7a531, 0x276090, 0x75b7aa, 0xec7459]

// Bent aluminium frames and striped canvas folded into a sling.
function chair({ rod, poly, rect, decal }, x, z, angle, color) {
  const u = cos(angle),
    v = sin(angle)
  const at = (a, b, c) => [x + a * u - c * v, b - 0.37, z + c * u + a * v]
  rect(x, -0.344, z, 1.75, 1.24, 0x483536, decal)
  for (const s of sides) {
    const c = s * 0.324
    rod(at(-0.41, 0, c), at(0.51, 1.06, c), 0.023, steel, undefined, 4)
    rod(at(0.42, 0, c), at(-0.39, 0.53, c), 0.021, steel, undefined, 4)
    rod(at(-0.22, 0.55, c), at(0.15, 0.58, c), 0.026, white, undefined, 4)
  }
  for (let i = 0; i < 7; i++) {
    const a = i * 0.09 - 0.315,
      b = a + 0.09
    const cloth = i % 2 ? white : color
    poly([at(0.51, 1.05, a), at(0.51, 1.05, b), at(-0.05, 0.32, b), at(-0.05, 0.32, a)], cloth)
    poly([at(-0.05, 0.32, a), at(-0.05, 0.32, b), at(-0.39, 0.52, b), at(-0.39, 0.52, a)], cloth)
  }
}

function umbrella({ rod, poly, rect, decal }, x, z, color, size, tilt) {
  const top = size * 2.32 - 0.37
  rod([x, -0.37, z], [x, top + 0.045, z], 0.034, 0xe0c797)
  rect(x + 1.12, -0.348, z, 4.4 * size, 3.68 * size, 0x4d3430, decal)
  function rib(j, r, drop) {
    const a = (j * PI) / 10 + tilt
    const dx = cos(a) * r * size,
      dz = sin(a) * r * size
    return [x + dx, top + dz * tilt - drop * size, z + dz]
  }
  for (let j = 0; j < 20; j++) {
    const tint = j % 4 < 2 ? color : white
    const a = rib(j, 0.87, 0.184),
      b = rib(j + 1, 0.87, 0.184)
    const c = rib(j, 1.44, 0.565),
      d = rib(j + 1, 1.44, 0.565)
    poly([[x, top, z], a, b], tint)
    poly([a, c, d, b], tint)
    poly([c, d, rib(j + 1, 1.44, j % 2 ? 0.675 : 0.74), rib(j, 1.44, j % 2 ? 0.74 : 0.675)], tint)
    if (j % 2 === 0) rod([x, top - 0.63, z], a, 0.012, 0xd6b48a, undefined, 3)
  }
}

function dunes({ poly, rect, decal, rand, pick }) {
  // Broken clumps along the boardwalk leave sight lines across the sand.
  for (let i = 0; i < 65; i++) {
    const x = -143.65 - rand() * 1.28,
      z = -159 + rand() * 318
    const size = 0.41 + rand() * 0.74
    rect(x, -0.356, z, 2.15 * size, 3.24 * size, 0x82643c, decal)
    for (let n = 0; n < 43; n++) {
      const a = 2 * PI * rand()
      const u = x + cos(a) * size * rand() * 0.67,
        v = z + sin(a) * size * rand()
      const h = size * (0.29 + rand() * 0.52)
      const shade = pick([0x8a8a42, 0xb4a05a, 0x8b7a32, 0xb9ab66, 0x596235])
      const w = 0.047 * size,
        drift = rand() * 0.35
      poly(
        [
          [u - w, -0.38, v - w],
          [u + w, -0.38, v + w],
          [u + drift + h * 0.43 * cos(a), h - 0.37, v + h * 0.43 * sin(a)],
        ],
        shade,
      )
    }
  }
}

function sailboats({ box, rod, poly, animated, scene, flush, rand, pick, lit }) {
  // Model each hull in its own frame to let it heel and swing at anchor.
  flush()
  const enamel = lit(null)
  for (const [i, z] of [-185, -131, -64, -39, 13, 71, 104, 188].entries()) {
    const boat = new Group()
    const x = -202 - rand() * 96
    const size = 0.69 + rand() * 0.53
    const tint = pick([0x22354a, 0x185558, 0x9e352a])
    const sail = i % 3 === 1 ? pick(colors) : 0xfff9ee
    const h = 9 + rand() * 3
    const yaw = rand() * 1.14 - 0.57 + (i % 2) * PI
    const plank = (u, y, v, w, b, d, c) => box(u, y, v, w, b, d, c, enamel)
    const line = (a, b, w, c = steel) => rod(a, b, w, c, enamel, 5)
    const keel = (s, v) => s * 1.16 * (1 - 0.97 * Math.pow(Math.abs(v) / 4.8, 2.4))
    for (const s of sides) {
      for (let j = -4; j < 5; j++) {
        const edge = (v, depth) => [keel(s, v) * (0.98 - depth * 0.24), 0.58 - depth + v * v * 0.008, v]
        for (const [a, b, color] of [
          [0, 0.19, white],
          [0.19, 1.48, tint],
        ])
          poly([edge(j, a), edge(j + 1, a), edge(j + 1, b), edge(j, b)], color, enamel)
        poly([edge(j, 0), edge(j + 1, 0), [0, 0.59, j + 1], [0, 0.59, j]], white, enamel)
      }
      line([0, h, 0], [0, 0.51, s * 4.32], 0.019)
      // Camber the cloth between the mast and its trailing edge.
      const panel = (f, t) => {
        const width = (s > 0 ? 3.74 : 4.1) * (1 - t)
        return [
          0.51 * sin(PI * f) * (1 - t),
          1.1 + (h * (s > 0 ? 0.8 : 0.965) - 1.1) * t + 0.24 * f,
          s * (0.09 + f * width),
        ]
      }
      for (let k = 0; k < 6; k++)
        for (let j = 0; j < 5; j++) {
          const a = k / 6,
            b = (k + 1) / 6,
            lo = j / 5,
            hi = (j + 1) / 5
          const color = s > 0 && j !== 1 ? sail : j === 3 && i % 2 === 0 ? 0xc1d0d3 : white
          poly([panel(a, lo), panel(b, lo), panel(b, hi), panel(a, hi)], color, enamel)
        }
    }
    plank(0, 0.78, -0.85, 1.53, 0.51, 2.89, white)
    plank(0, 0.9, -0.85, 1.55, 0.15, 2.45, 0x2f5067)
    line([0, 0.3, 0], [0, h + 0.2, 0], 0.064, 0x4e5861)
    line([0, 1.05, 0], [0, 1.28, -4.2], 0.049)
    poly(
      [
        [0, h + 0.2, 0],
        [0, h - 0.4, 0],
        [0.16, h - 0.12, -1.43],
      ],
      0xc73921,
      enamel,
    )
    flush(boat)
    scene.add(boat)
    boat.scale.setScalar(size)
    boat.position.set(x, -0.12, z)
    let t = i * 4.37
    const float = (dt) => {
      t += dt
      boat.rotation.set(0.039 * sin(t * 1.06), yaw + 0.147 * sin(t * 0.23), 0.086 * cos(t * 1.24))
      boat.position.y = -0.11 + 0.126 * sin(t * 1.53)
      boat.position.z = z + 1.24 * sin(0.23 * t)
    }
    float(0)
    animated.push(float)
  }
}

export function addShore(kit) {
  const { rand, pick, rect, box } = kit
  addSurf(kit)
  dunes(kit)
  for (let i = 0; i < 35; i++) {
    const west = i < 22
    const x = west ? -146.6 - rand() * 8.4 : -122 + rand() * 131
    const z = west ? -161 + i * 15.1 + rand() * 8 : (i % 2 ? 1 : -1) * (179 + rand() * 6)
    const color = pick(colors)
    const towel = pick(colors)
    rect(x - 0.83, -0.351, z, 1.95, 0.97, towel)
    for (const k of sides) rect(x - 0.83 + k * 0.81, -0.346, z, 0.066, 0.97, white)
    if (rand() < 0.8) umbrella(kit, x, z, color, 0.84 + 0.29 * rand(), rand() * 0.27 - 0.135)
    chair(kit, x - 0.3, z + 0.89, rand() * 0.76 - 0.38, color)
    if (rand() < 0.58) chair(kit, x - 0.52, z - 1.19, 0.37, pick(colors))
    if (rand() < 0.65) {
      box(x + 0.31, -0.17, z - 0.68, 0.49, 0.39, 0.63, pick(colors))
      box(x + 0.31, 0.05, z - 0.68, 0.51, 0.082, 0.652, white)
    }
  }
  sailboats(kit)
}
