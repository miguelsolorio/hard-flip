import { addShore } from './beach.js'
import { Group } from 'three'

// The last row of buildings and the waterline disappear into the same haze
// as the far skyline. All dimensions and UV repeats here are in world space.
const sides = [-1, 1]
const { PI, sin, cos } = Math
const tile = (u, v) => [
  [0, 0],
  [u, 0],
  [u, v],
  [0, v],
]

function facades({ index, canvas, lit, rand, pick }) {
  const night = index === 2
  const coast = index === 0
  const rooms = Array.from({ length: 144 }, () => ({
    light:
      rand() < [0, 0.17, 0.58][index]
        ? pick(night ? ['#ffe1a1', '#c0e9ff', '#fff1dd', '#6a8bb4', '#ffd2ab'] : ['#ffa661', '#ffe0aa'])
        : null,
    blind: rand() < 0.43 ? Math.floor(rand() * 56) : 0,
    reflection: pick(['#62869c', '#466589', '#334659', '#91a8b5']),
  }))
  function paint(emission) {
    return canvas(
      1152,
      1152,
      (g, w, h) => {
        g.fillStyle = emission ? '#000' : '#dedad1'
        g.fillRect(0, 0, w, h)
        if (!emission) {
          for (let y = 0; y < h; y += 6) {
            for (let x = (y % 12) - 12; x < w; x += 14) {
              g.fillStyle = 'rgba(55,35,25,' + rand() * (index === 1 ? 0.28 : 0.08) + ')'
              g.fillRect(x, y, 13, 5)
            }
          }
        }
        rooms.forEach(({ light, blind, reflection }, i) => {
          const x = (i % 12) * 96,
            y = Math.floor(i / 12) * 96
          const gap = coast ? 13 : night ? 5 : 16
          const width = 96 - 2 * gap
          g.save()
          g.translate(x + gap, y + 13)
          if (!emission) {
            g.fillStyle = '#3025345c'
            g.fillRect(-gap, -13, 96, 5)
            g.fillRect(-4, 70, width + 8, 10)
            g.fillStyle = '#282636'
            g.fillRect(-3, -4, width + 6, 74)
            g.fillStyle = '#f5ede1'
            g.fillRect(-5, 69, width + 10, 4)
          }
          if (!emission || light) {
            const glass = g.createLinearGradient(0, 0, 0, 68)
            glass.addColorStop(0, emission ? light : reflection)
            glass.addColorStop(1, emission ? '#794535' : '#11182b')
            g.fillStyle = glass
            g.fillRect(0, 0, width, 68)
            g.fillStyle = emission ? '#000' : '#25212c'
            for (let j = 1; j < 3; j++) g.fillRect((width * j) / 3 - 1, 0, 2, 68)
            g.fillRect(0, 19, width, 3)
            g.fillStyle = emission ? '#070409bc' : '#beb6a897'
            g.fillRect(0, 0, width, blind)
            g.fillStyle = '#090a1644'
            g.fillRect(0, 0, width, 7)
          }
          g.restore()
        })
      },
      true,
    )
  }
  const walls = lit(paint(false))
  if (!coast) {
    walls.emissiveMap = paint(true)
    walls.emissive.setScalar(night ? 1.25 : 0.72)
  }
  return walls
}

export function addNeighborhood(kit) {
  const { index, box, rod, panel, rect, lit, light, canvas, glow, rand, pick } = kit
  const night = index === 2,
    coast = index === 0
  const walls = facades(kit)
  const trim = lit(null)
  const palette = [
    [0xffefcb, 0x9addd5, 0xffad88, 0xe9bc74, 0xf1e7d8],
    [0x854e44, 0x9e6350, 0x814737, 0x866f63, 0x485261, 0x5f6973],
    [0x434570, 0x353756, 0x576487, 0x404a63, 0x525062],
  ][index]
  const roof = [0x876d61, 0x3f3840, 0x24273e][index]
  const neons = [0xff4066, 0x28d9ff, 0xffab41, 0xff409d]
  let lastSign = -1
  const signage =
    night &&
    kit.unlit(
      canvas(512, 512, (g) => {
        g.font = 'bold 79px sans-serif'
        g.textAlign = 'center'
        g.fillStyle = '#fff'
        ;['音楽', '映画', '百貨店', 'ホテル'].forEach((word, i) => {
          for (let j = 0; j < word.length; j++) g.fillText(word[j], i * 128 + 64, 113 + j * 136, 108)
        })
      }),
      { alphaTest: 0.4 },
    )

  // Orient each block towards the park, keeping the side elevations and
  // parapets visible as the chase camera moves past the ends of the streets.
  function block(x, z, angle, w, d, top, distant) {
    const c = cos(angle),
      s = sin(angle)
    const p = (u, y, v) => [x + u * c - v * s, y, z + v * c + u * s]
    const beam = (u, y, v, a, h, b, color, mat = trim) =>
      box(...p(u, y, v), Math.abs(c) > 0.5 ? a : b, h, Math.abs(c) > 0.5 ? b : a, color, mat)
    const base = coast ? -0.4 : -26
    const tint = pick(palette)
    const floors = Math.max(1, Math.round((top - base) / 3.45))
    const spacing = (coast ? 2.65 : 2.1) + rand() * 1.32
    const u = Math.floor(rand() * 12) / 12,
      v = Math.floor(rand() * 12) / 12
    const windows = (width) =>
      tile(Math.round(width / spacing) / 12, floors / 12).map(([a, b]) => [a + u, b + v])
    for (const k of sides) {
      panel(...p(0, (top + base) / 2, (k * d) / 2), w, top - base, angle, tint, walls, windows(w))
      panel(...p((k * w) / 2, (top + base) / 2, 0), d, top - base, angle + PI / 2, tint, walls, windows(d))
    }
    beam(0, top, 0, w + 0.55, 0.5, d + 0.55, roof)
    beam(0, top + 0.34, 0, w + 0.8, 0.21, d + 0.8, tint)
    if (coast) {
      const awning = pick([0xe75b38, 0x1b7280, 0xffbd44, 0x366690])
      beam(0, 1.5, d / 2 + 0.1, w - 1, 2.9, 0.18, 0x2c4252)
      for (let j = -w / 2 + 1; j < w / 2; j += 2.3) beam(j, 1.5, d / 2 + 0.23, 0.15, 3, 0.16, tint)
      for (let j = 0; j < 21; j++)
        beam(((j - 10) * w) / 21, 3, d / 2 + 0.8, w / 21, 0.43, 1.85, j % 2 ? 0xffefcf : awning)
      if (rand() < 0.55) {
        beam(w * 0.13, top + 1.13, 0, w * 0.6, 2.12, d * 0.73, tint)
        beam(w * 0.13, top + 2.32, 0, w * 0.6 + 0.65, 0.24, d * 0.73 + 0.65, roof)
      }
      for (let i = 1; i < floors; i++) {
        const y = base + ((top - base) * i) / floors
        beam(0, y, d / 2 + 0.85, w, 0.23, 1.89, 0xefe4c9)
        beam(0, y + 1.1, d / 2 + 1.74, w, 0.099, 0.12, awning)
        for (let j = -w / 2; j <= w / 2; j += 0.83)
          beam(j, y + 0.56, d / 2 + 1.74, 0.055, 1.07, 0.055, 0xefe4c9)
      }
      return
    }
    const steel = night ? 0x495675 : 0x867c71
    beam(-w * 0.17, top + 1.48, 0, w * 0.37, 2.2, d * 0.48, steel)
    if (rand() < 0.58) {
      const h = 3 + rand() * 8
      const mast = w * 0.24
      beam(mast, top + h / 2, 0, 0.16, h, 0.16, roof)
      beam(mast, top + h, 0, 0.26, 0.3, 0.26, 0xff3535, light)
      for (const k of sides)
        rod(p(mast, top + h * 0.78, 0), p(mast, top + 0.4, k * 3.5), 0.037, steel, trim, 4)
    }
    if (distant) return
    const front = d / 2 + 0.18
    for (const k of sides) {
      beam(k * (w / 2 - 0.2), (top + base) / 2, front, 0.48, top - base, 0.41, tint)
      beam(w * 0.27, top + 1.2, k * 2, 2.8, 1.6, 2.35, steel)
    }
    if (night && rand() < 0.67) {
      const choice = Math.floor(rand() * neons.length)
      const id = choice === lastSign ? (choice + 1) % neons.length : choice
      lastSign = id
      const color = neons[id]
      const u = w * 0.32
      beam(u, top - 2, front, 2.72, 10.1, 0.88, roof)
      beam(u, top - 2, front + 0.46, 2.42, 9.8, 0.1, color, light)
      const a = (id + 0.02) / 4,
        b = a + 0.24
      panel(...p(u, top - 2, front + 0.6), 2.36, 9.6, angle, 0xffffff, signage, [
        [a, 0],
        [b, 0],
        [b, 1],
        [a, 1],
      ])
      panel(...p(u, top - 2, front + 0.73), 7.2, 16, angle, color, glow)
      beam(0, top - 0.23, front, w, 0.09, 0.25, color, light)
    } else if (!night && rand() < 0.67) {
      // Steel fire escape landings and downpipes on the brick buildings.
      for (let y = top - 3.3; y > -6; y -= 3.45) {
        beam(0, y, front + 0.5, 5.4, 0.17, 1.6, roof)
        beam(0, y + 1, front + 1.25, 5.4, 0.085, 0.085, roof)
        for (let j = -4; j <= 4; j++) beam(j * 0.66, y + 0.5, front + 1.25, 0.06, 1, 0.06, roof)
        rod(p(-2.3, y, front + 0.76), p(2.3, y - 3.45, front + 0.76), 0.14, roof, trim, 4)
      }
    } else {
      const step = (top - base) / floors
      for (let j = 1; j < floors; j += 2) {
        beam(0, top - j * step, front, w, 0.28, 0.66, steel)
      }
      for (let j = -1; j <= 1; j++) beam(j * w * 0.24, (top + base) / 2, front, 0.21, top - base, 0.92, tint)
    }
  }

  if (coast) {
    addShore(kit)
    pier(kit)
  } else rect(0, -25.9, 0, 920, 920, roof, trim)
  for (const side of sides) {
    for (const across of [false, true]) {
      if (coast && !across && side < 0) continue
      for (const far of coast ? [false] : [false, true]) {
        const limit = (across ? 142 : 180) + (far ? 63 : 0)
        let start = coast && across ? 27 : -limit
        while (start < limit - 10) {
          const w = 12 + rand() * (far ? 24 : 13),
            d = 12 + rand() * 8
          const t = start + w / 2
          start += w + 2 + rand() * (far ? 15 : 8)
          const depth = (across ? 152 : 125) + d / 2 + (far ? 67 : coast ? 29 : 23) + rand() * (far ? 24 : 9)
          const x = across ? t : side * depth,
            z = across ? side * depth : t
          const angle = across ? (side < 0 ? 0 : PI) : (side * PI) / 2
          let top = coast
            ? 6 + Math.floor(rand() * 3) * 3.2
            : far
              ? 10 + rand() ** 2 * (night ? 58 : 43)
              : -3 + rand() * (night ? 30 : 20)
          // Keep the river sunset and landmark towers visible down the central avenue.
          if (across && side < 0 && !coast && t < 52 && t > -137) top *= far ? 0.35 : 0.55
          block(x, z, angle, w, d, top, far)
        }
      }
    }
  }
}

// The wheel, its support frame and the undulating track sit on a real pier.
// Rotate the rim about its hub and counter-rotate each suspended cabin.
function pier({ box, rod, scene, flush, animated, lit }) {
  const frame = lit(null)
  const steel = 0xe8e2d2,
    red = 0xdb3e28,
    blue = 0x235670
  const beam = (a, b, r, color = steel) => rod(a, b, r, color, frame, 5)
  const hub = [-64, 29, -201]
  box(-46, 2.1, -202, 153, 1.4, 28, 0x6d5744, frame)
  for (let i = -120; i < 30; i += 5) {
    beam([i, -0.4, -189], [i, 2.6, -189], 0.42, 0x41322a)
    beam([i, -0.4, -189], [i + 5, 2.6, -189], 0.13, 0x41322a)
  }
  for (const s of sides) {
    for (const k of sides) beam([-64 + s * 12, 2.6, -201 + k * 5.6], [-64, 29, -201 + k * 2.4], 0.56)
    box(-64 + s * 27, 6.2, -195, 14, 7, 10, blue, frame)
    box(-64 + s * 27, 9.8, -195, 15, 0.45, 11, red, frame)
  }
  const track = (j, v = 0) => {
    const a = (j * PI) / 48
    return [-22 + 48 * cos(a), 12 + 4 * sin(a * 3) + 3.8 * cos(2 * a) + 2.5 * sin(a) + v, -205 + 8 * sin(a)]
  }
  for (let j = 0; j < 96; j++) {
    const [x, , z] = track(j)
    beam(track(j), track(j + 1), 0.28, red)
    beam(track(j, -1.1), track(j + 1, -1.1), 0.14, 0xffb24b)
    beam(track(j), track(j + 1, -1.1), 0.1)
    if (j % 2 === 0) beam([x, 2.7, z], track(j), 0.22, blue)
  }
  flush()
  const wheel = new Group()
  wheel.position.set(...hub)
  scene.add(wheel)
  const point = (i, z, r = 22.4) => [cos((i * PI) / 12) * r, sin((i * PI) / 12) * r, z]
  beam([0, 0, -3], [0, 0, 3], 1.6, red)
  for (let i = 0; i < 24; i++) {
    beam(point(i, -1.55), point(i, 1.55), 0.13)
    for (const z of [-1.55, 1.55]) {
      beam(point(i, z), point(i + 1, z), 0.21)
      beam(point(i, z, 20.5), point(i + 1, z, 20.5), 0.135, red)
      beam(point(i, z), point(i + 1, z, 20.5), 0.083)
      beam([0, 0, z], point(i, z), 0.097)
    }
  }
  flush(wheel)
  const cabins = []
  for (let i = 0; i < 24; i++) {
    const cabin = new Group()
    cabin.position.set(...point(i, 0))
    box(0, -1.63, 0, 2.75, 1.32, 2.7, i % 3 ? red : 0xff9b32, frame)
    box(0, -0.67, 0, 2.56, 0.88, 2.55, blue, frame)
    box(0, -0.13, 0, 2.89, 0.27, 2.79, steel, frame)
    flush(cabin)
    wheel.add(cabin)
    cabins.push(cabin)
  }
  animated.push((dt) => {
    wheel.rotation.z += dt * 0.047
    for (const cabin of cabins) cabin.rotation.z = -wheel.rotation.z
  })
}
