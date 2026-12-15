// Tissue and crepe paper leave the two sides of the sun. Every curl is a
// delayed section of the same flight path, so scrubbing needs no simulation.
import * as T from 'three'

const { sin, cos, min, max, hypot, PI } = Math
const clamp = x => min(1, max(0, x))
const inks = [0xff482a, 0x00b6b7, 0xffba21, 0xffefaa, 0xe92563]
const turns = 32

export function festival(k, x, z, ring) {
  // An isolated seed keeps the scenery generator and other rides untouched.
  let seed = 3641
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const pieces = [],
    indices = []
  let count = 0
  for (const side of [-1, 1]) {
    for (let i = 0; i < 35; i++) {
      const ribbon = i < 3
      const arc = ribbon ? [-0.64, -0.22, 0.25][i] + 0.05 * side : rand() * 1.46 - 0.81
      const vx = side * (ribbon ? [5.9, 6.6, 4.7][i] : 4.75 + 4.4 * rand())
      const vy = ribbon ? [7.1, 4.2, 7.6][i] : 10 * rand() - 0.45
      const vz = ribbon ? [27.5, 21.6, 23.2][i] : 13 + 14 * rand()
      // Two orthogonal axes across the launch direction.
      const along = hypot(vx, vy),
        length = hypot(vx, vy, vz)
      const color = new T.Color(inks[ribbon ? (side > 0 ? [1, 2, 0][i] : i) : Math.floor(rand() * inks.length)])
      const rows = ribbon ? turns : 2
      pieces.push({
        start: count,
        rows,
        ribbon,
        color,
        vx,
        vy,
        vz,
        x: side * (ring.radius + 0.84 + 0.07 * cos(arc * 4)),
        y: ring.radius * sin(arc),
        ux: -vy / along,
        uy: vx / along,
        wx: (vx * vz) / (along * length),
        wy: (vy * vz) / (along * length),
        wz: along / length,
        delay: ribbon ? 0.012 * i : rand() * 0.079,
        life: 0.98 + rand() * 0.29,
        width: ribbon ? 0.049 : 0.032 + 0.032 * rand(),
        radius: ribbon ? 0.16 + 0.11 * rand() : 0.059 + 0.055 * rand(),
        phase: rand() * PI * 2,
        spin: (rand() < 0.5 ? -1 : 1) * (ribbon ? 6 : 9 + rand() * 13),
      })
      for (let j = 0; j < rows; j++) {
        const a = count + j * 2
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
      count += 2 * (rows + 1)
    }
  }
  const geo = new T.BufferGeometry()
  const attribute = () => new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage)
  const pos = attribute(),
    colors = attribute()
  geo.setIndex(indices)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', colors)
  geo.boundingSphere = new T.Sphere(new T.Vector3(0, 0, -9), 18)
  // Share the crown lights’ two-sided vertex-color program so the first
  // pass needs no shader compilation. Six curls and 64 folded slips draw once.
  const paper = new T.Mesh(geo, k.light)
  paper.visible = false
  paper.name = 'Dawn Patrol • tissue streamers'
  const overhead = new T.Group()
  overhead.name = 'Overhead'
  overhead.position.set(x, ring.y, z + ring.z)
  overhead.add(paper)
  k.scene.add(overhead)

  return age => {
    if (age <= 0 || age >= 1.35) {
      if (paper.visible) {
        // Discard the last frame once, including on a rewind through launch.
        paper.visible = false
        pos.array.fill(0)
        colors.array.fill(0)
      }
      return
    }
    paper.visible = true
    for (const p of pieces) {
      const t = max(0, age - p.delay)
      const launch = clamp(t / 0.045)
      const fade = launch * clamp((p.life - t) / 0.23)
      const roll = p.phase + p.spin * t
      const curl = Math.tanh(t * 5.7)
      for (let j = 0; j <= p.rows; j++) {
        const s = j / p.rows
        const flight = p.ribbon ? t - 0.175 * s * curl : t
        const drift = flight / (1 + 0.62 * flight)
        const gust = sin(roll * 0.59 - 3 * s * curl)
        const bx = p.x + p.vx * drift + 0.74 * flight * flight + 0.1 * gust * t
        const by = max(3.4 - ring.y, p.y + p.vy * drift - 4.9 * flight * flight)
        const bz = -p.vz * drift
        const scale = fade * clamp((ring.y + by - 3.4) / 1.25)
        const a = p.ribbon ? roll + 12.5 * s * curl : roll
        const turn = p.ribbon ? a + 0.42 * sin(a) : roll * 0.73
        const u = cos(a),
          v = sin(a)
        const r = p.radius * scale
        const lengthwise = p.ribbon ? r * u : r * (2 * s - 1)
        const depth = p.ribbon ? r * v : j === 1 ? 0.28 * r : 0
        // The outer edge catches a narrow warm highlight on each turn.
        const light = 0.47 + 0.81 * Math.abs(cos(turn + 0.17))
        for (let edge = 0; edge < 2; edge++) {
          const w = (edge * 2 - 1) * p.width * scale
          const n = p.start + 2 * j + edge
          if (p.ribbon) {
            const across = lengthwise + w * cos(turn)
            const out = depth + w * sin(turn)
            pos.setXYZ(n, bx + across * p.ux + out * p.wx, by + across * p.uy + out * p.wy, bz + out * p.wz)
          } else {
            const across = w * cos(turn) - depth * sin(turn)
            pos.setXYZ(
              n,
              bx + u * lengthwise - v * across,
              by + v * lengthwise + u * across,
              bz + w * sin(turn) + depth * cos(turn),
            )
          }
          const glint = (edge ? 0.155 : 0.008) * (1 + sin(turn))
          colors.setXYZ(
            n,
            p.color.r * light + glint,
            p.color.g * light + 0.64 * glint,
            p.color.b * light + 0.21 * glint,
          )
        }
      }
    }
    pos.needsUpdate = colors.needsUpdate = true
  }
}
