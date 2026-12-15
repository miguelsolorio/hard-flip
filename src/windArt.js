// Above the three original drop-ins. Only the overhead installations move,
// and every pose can be evaluated directly on the Pocket Filmer clock.
import * as T from 'three'

const { PI, sin, cos, min, max } = Math
const tau = 2 * PI,
  sides = [-1, 1]

// Small two-sided patches share one draw and a persistent position buffer.
// Sew the UVs and tint once, then move rows of the fabric as a unit.
export function loom(k, root, label, map, center, reach) {
  const coordinates = [],
    shades = [],
    triangles = []
  let positions
  const color = new T.Color()
  function patch(across, down, swatch) {
    const base = coordinates.length / 2
    const index = (i, j) => base + j * (across + 1) + i
    for (let j = 0; j <= down; j++)
      for (let i = 0; i <= across; i++) {
        const [u, v, c = 0xffffff, light = 1] = swatch(i / across, j / down)
        coordinates.push(u, 1 - v)
        color.set(c).multiplyScalar(light)
        shades.push(color.r, color.g, color.b)
        if (i && j) {
          const a = index(i - 1, j - 1),
            b = index(i, j - 1),
            c = index(i, j),
            d = index(i - 1, j)
          triangles.push(a, b, c, a, c, d)
        }
      }
    return (i, j, x, y, z) => positions.setXYZ(index(i, j), x, y, z)
  }
  function thread(count, color = 0x393140, width = 0.022) {
    const place = patch(2, count, () => [0, 0, color])
    return (j, x, y, z) => {
      place(0, j, x, y - width, z)
      place(1, j, x, y + width, z)
      place(2, j, x + width * 1.5, y, z)
    }
  }
  function weave(extra) {
    const geo = new T.BufferGeometry()
    geo.setIndex(triangles)
    positions = new T.BufferAttribute(new Float32Array(shades.length), 3).setUsage(T.DynamicDrawUsage)
    geo.setAttribute('position', positions)
    geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(coordinates, 2))
    geo.boundingSphere = new T.Sphere(new T.Vector3(...center), reach)
    const mesh = new T.Mesh(geo, k.unlit(map, { vertexColors: true, ...extra }))
    mesh.name = label
    root.add(mesh)
    return () => {
      positions.needsUpdate = true
    }
  }
  return { patch, thread, weave }
}

function disk(g, x, y, r, c) {
  g.fillStyle = c
  g.beginPath()
  g.arc(x, y, r, 0, tau)
  g.fill()
}

function octopusInk(g, w) {
  const top = g.createLinearGradient(0, 0, 0, 512)
  top.addColorStop(0, '#ffb526')
  top.addColorStop(0.3, '#ff6022')
  top.addColorStop(0.72, '#ff391d')
  top.addColorStop(1, '#e72159')
  g.fillStyle = top
  g.fillRect(0, 0, w, 512)
  for (let i = 0; i < 24; i++) {
    const x = (i * w) / 24
    const seam = g.createLinearGradient(x, 0, x + w / 24, 0)
    seam.addColorStop(0, '#89163166')
    seam.addColorStop(0.28, '#fa522300')
    seam.addColorStop(0.8, '#fff09033')
    seam.addColorStop(1, '#6d111a4d')
    g.fillStyle = seam
    g.fillRect(x, 0, w / 24, 512)
    for (let j = 0; j < 2; j++) disk(g, x + 21, 144 - 52 * j + (i % 2) * 28, 14 - j * 4, '#fff498')
  }
  for (const side of sides) {
    const x = 512 + side * 70
    disk(g, x, 306, 64, '#391730')
    disk(g, x, 302, 57, '#fff8d8')
    disk(g, x - 13, 321, 34, '#15a3ad')
    disk(g, x - 14, 319, 28, '#101839')
    disk(g, x - 26, 300, 11, '#fff')
    disk(g, x - 7, 335, 5, '#fff')
    for (let i = 0; i < 3; i++) disk(g, x + side * (58 + i * 20), 374 - i * 14, 8, '#ffb944')
  }
  disk(g, 512, 405, 31, '#ffb53e')
  disk(g, 512, 405, 20, '#611335')
  g.fillStyle = '#ffe566'
  g.fillRect(0, 489, w, 9)
  for (let i = 0; i < 4; i++) {
    const x = i * 256
    g.fillStyle = ['#f53456', '#ff7b23', '#15b6bd', '#ff4433'][i]
    g.fillRect(x, 512, 256, 512)
    g.fillStyle = '#ffcf3d'
    g.fillRect(x, 512, 17, 512)
    g.fillRect(x + 239, 512, 17, 512)
    for (let j = 0; j < 13; j++) {
      const u = x + (j % 2 ? 84 : 172),
        v = 531 + j * 38
      disk(g, u, v, 24, '#fff1c3')
      disk(g, u, v, 11, '#c92f3d')
    }
  }
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 12, 12)
}

// Pacific. The bridle ties off behind the right spar of the West Coast
// arch. Eight tapered windsocks stream independently from the bell.
function octopus(k, root) {
  const cloth = loom(k, root, 'West Coast • giant octopus', k.canvas(1024, 1024, octopusInk), [21, 16, -39], 30)
  const rings = [
    [4.3, 0],
    [4.14, 1.42],
    [3.62, 2.38],
    [2.7, 3.13],
    [1.46, 3.55],
    [0.22, 3.58],
    [-1.2, 3.2],
    [-2.03, 2.86],
    [-2.6, 2.53],
  ]
  const bell = cloth.patch(72, 8, (u, v) => [
    0.002 + 0.996 * u,
    0.004 + 0.49 * v,
    0xffffff,
    0.81 + 0.1 * cos((u - 0.5) * tau) - 0.14 * sin((u - 0.5) * tau) - 0.25 * v + 0.064 * sin(24 * tau * u),
  ])
  const arms = Array.from({ length: 8 }, (_, i) =>
    cloth.patch(9, 28, (u, v) => [
      ([2, 1, 3, 0, 2, 1, 3, 0][i] + 0.04 + u * 0.92) / 4,
      0.51 + 0.48 * v,
      0xffffff,
      0.67 + 0.29 * sin(PI * u) - 0.23 * u,
    ]),
  )
  const bridle = Array.from({ length: 4 }, () => cloth.thread(1, 0x563142, 0.017))
  const line = cloth.thread(14)
  const update = cloth.weave()
  return time => {
    const phase = 0.81 * time
    const x = 22.4 + 1.79 * sin(phase * 0.55),
      y = 17.9 + 1.01 * sin(phase),
      z = -42.4 + 1.4 * cos(phase * 0.45)
    const tilt = 0.77 + 0.11 * sin(phase * 1.1)
    const c = cos(tilt),
      s = sin(tilt)
    for (let j = 0; j < rings.length; j++) {
      const [up, r] = rings[j]
      for (let i = 0; i <= 72; i++) {
        const a = tau * (i / 72 - 0.5)
        const radius = r * (1 - 0.019 * cos(a * 24)),
          u = radius * sin(a)
        const bx = x + c * u - s * up,
          by = y + s * u + c * up,
          bz = z + 0.78 * radius * cos(a)
        bell(i, j, bx, by, bz)
        if ((i === 20 || i === 27) && (j === 3 || j === 6))
          bridle[(i === 27 ? 1 : 0) + (j === 6 ? 2 : 0)](1, bx, by, bz)
      }
    }
    const knotX = x - 4.1,
      knotY = y - 3.2,
      knotZ = z + 2.4
    for (let i = 0; i <= 14; i++) {
      const t = i / 14
      line(i, 0.65 + (knotX - 0.65) * t, 12.59 + (knotY - 12.59) * t - 0.71 * sin(t * PI), -30.27 + (knotZ + 30.27) * t)
    }
    for (const p of bridle) p(0, knotX, knotY, knotZ)
    arms.forEach((place, i) => {
      // Nine segments of the 72-panel hem belong to each arm. Sew them
      // exactly to the edge, then let the cross-section gradually unroll.
      const start = (tau * (i + 0.5)) / 8
      const u = 2.53 * sin(start),
        depth = 0.78 * 2.53 * cos(start)
      const length = 13.7 + 2.9 * cos(3.23 * i)
      const side = cos(start) > 0 ? 1 : -1
      for (let j = 0; j <= 28; j++) {
        const t = j / 28,
          wave = 2.85 * time - 9 * t + i * 0.79
        const blend = min(1, t / 0.28)
        const f = blend * blend * (3 - 2 * blend)
        const dx = t * length
        const dy = t * (u * 1.15 + 0.45 * depth - 1.25 + 0.92 * sin(wave)) - 0.63 * sin(t * PI)
        const dz = t * (-3.61 + 0.95 * depth + 1.01 * cos(wave + 0.4))
        const turn = 0.41 * sin(wave)
        for (let n = 0; n <= 9; n++) {
          const a = (tau * (i + n / 9)) / 8
          const radius = 2.53 * (1 - 0.019 * cos(a * 24))
          const h = radius * sin(a) - u,
            w = 0.78 * radius * cos(a) - depth
          const v = (n / 4.5 - 1) * side
          const span = (0.86 - 0.71 * t) * v * f
          place(
            n,
            j,
            x + c * (u + h * (1 - f)) + s * 2.6 + dx,
            y + s * (u + h * (1 - f)) - c * 2.6 + dy + span * cos(turn + v * 0.28),
            z + depth + w * (1 - f) + dz + span * sin(turn + v * 0.63),
          )
        }
      }
    })
    update()
  }
}

function plumage(g) {
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 512, 512)
  // Feather shafts fan out from the wrist toward the trailing edge.
  for (let row = 3; row >= 0; row--) {
    for (let i = 0; i < 24; i++) {
      g.save()
      g.translate(i * 22, 65 + row * 56)
      g.rotate(0.07 + 0.41 * (i / 24) ** 2)
      const h = row === 3 ? 110 : 63
      const gradient = g.createLinearGradient(-19, 0, 19, 0)
      gradient.addColorStop(0, '#78839a')
      gradient.addColorStop(0.49, '#c7cbe4')
      gradient.addColorStop(0.55, '#ffffff')
      gradient.addColorStop(1, '#c9c8cc')
      g.fillStyle = gradient
      g.beginPath()
      g.ellipse(0, 0, 17, h, 0, 0, tau)
      g.fill()
      g.restore()
    }
  }
  g.fillStyle = '#fff'
  g.fillRect(0, 352, 512, 160)
  g.clearRect(321, 363, 152, 149)
  disk(g, 396, 438, 69, '#282238')
  disk(g, 396, 438, 58, '#ffbd35')
  disk(g, 396, 438, 44, '#ec6b26')
  disk(g, 396, 438, 36, '#120e21')
  disk(g, 381, 417, 14, '#fff')
}

// A small flock banks under Junction station. The wrist trails the stronger
// shoulder stroke on the downbeat, then folds during the recovery.
function pigeons(k, root) {
  const flock = loom(k, root, 'Junction • roof pigeons', k.canvas(512, 512, plumage), [0, 7.4, -17], 21)
  const profile = [
    [-0.19, 0.02, 0.006],
    [-0.125, 0.016, 0.045],
    [-0.01, 0.007, 0.076],
    [0.046, 0.012, 0.081],
    [0.086, 0.03, 0.077],
    [0.111, 0.061, 0.067],
    [0.12, 0.099, 0.057],
    [0.142, 0.123, 0.055],
    [0.17, 0.128, 0.052],
    [0.191, 0.124, 0.044],
    [0.206, 0.116, 0.026],
    [0.218, 0.113, 0.015],
    [0.252, 0.099, 0],
  ]
  const birds = Array.from({ length: 11 }, (_, i) => {
    const pearl = i % 4 === 1
    const silver = pearl ? 0xffebcd : 0x9c9094,
      charcoal = pearl ? 0xe3b493 : 0x3f3246
    const body = flock.patch(8, profile.length - 1, (u, v) => [
      0,
      0.9,
      v > 0.9
        ? 0xeeba87
        : v > 0.79
          ? 0xede6d6
          : v > 0.61
            ? pearl
              ? 0xe9dbcb
              : 0x49415a
            : v > 0.49
              ? 0x2f8582
              : v > 0.4
                ? 0x775576
                : silver,
      0.65 + 0.35 * cos(tau * u),
    ])
    const tail = flock.patch(5, 2, (u, v) => [
      u * 0.4,
      0.18 + v * 0.42,
      v === 0.5 ? silver : charcoal,
      0.68 + 0.15 * cos(u * PI),
    ])
    const wings = sides.map(() =>
      flock.patch(20, 3, (u, v) => [
        u,
        0.035 + v * 0.585,
        u > 0.8 || v === 1 || u === 0.4 || u === 0.55 ? charcoal : silver,
        (0.62 + 0.38 * (1 - v)) * (u < 0.65 || Math.round(u * 20) % 2 ? 1 : 0.67),
      ]),
    )
    const eyes = sides.map(() => flock.patch(1, 1, (u, v) => [(325 + u * 142) / 512, (367 + v * 142) / 512]))
    return { body, tail, wings, eyes }
  })
  const update = flock.weave({ alphaTest: 0.5 })
  return time => {
    birds.forEach(({ body, tail, wings, eyes }, i) => {
      const angle = 2.48 + time * 0.88 - i * 0.185
      const a = 7.6 + sin(i * 1.5) * 1.45,
        b = a * 1.9
      const x = a * sin(angle),
        z = -17 + b * cos(angle)
      const vx = a * cos(angle),
        vz = -b * sin(angle),
        speed = Math.hypot(vx, vz)
      const c = vx / speed,
        s = vz / speed
      const phase = tau * time * (4.1 + 0.14 * cos(i)) + i * 2.5
      const ease = max(0, min(1, (cos(time * 2.23 - i * 0.53) - 0.49) * 3))
      const glide = ease * ease * (3 - 2 * ease)
      const y =
        7.51 +
        0.55 * sin(2 * angle) +
        0.2 * sin(time * 0.93 + i * 1.16) +
        0.34 * cos(3.35 * i) -
        0.045 * sin(phase) * (1 - glide)
      // Positive lateral offsets point away from this orbit. Raise the
      // outer wing and lean into the tighter ends of the ellipse.
      const roll = -0.49 - 0.16 * cos(2 * angle)
      const cr = cos(roll),
        sr = sin(roll)
      const scale = 1.14 + 0.09 * cos(3.4 * i)
      function place(set, i, j, u, h, v) {
        const right = (v * cr + h * sr) * scale
        set(i, j, x + c * u * scale - s * right, y + (h * cr - v * sr) * scale, z + s * u * scale + c * right)
      }
      for (let j = 0; j < profile.length; j++) {
        const [u, h, r] = profile[j]
        for (let n = 0; n <= 8; n++) place(body, n, j, u, h + r * cos((tau * n) / 8), r * sin((tau * n) / 8))
      }
      for (let n = 0; n <= 5; n++)
        for (let j = 0; j <= 2; j++) {
          const spread = (n / 5 - 0.5) * 0.16
          place(tail, n, j, -0.112 - j * 0.09 + spread * spread * 3, 0.023 + j * 0.016, spread * (0.52 + 0.31 * j))
        }
      const beat = 0.11 + (1 - glide) * (0.81 * sin(phase) - 0.12 * cos(phase * 2))
      const tip = beat - 0.57 * cos(phase) * (1 - glide) - 0.08
      for (let d = 0; d < 2; d++) {
        const side = sides[d]
        for (let n = 0; n <= 20; n++) {
          const width = n / 20
          const inner = min(width, 0.48) * 0.45,
            outer = max(0, width - 0.48) * 0.45
          const span = 0.036 + inner * cos(beat) + outer * cos(tip)
          const lift = 0.034 + inner * sin(beat) + outer * sin(tip)
          const front = 0.062 + 0.043 * sin(width * PI) - 0.154 * width ** 4
          for (let j = 0; j <= 3; j++) {
            const t = j / 3
            const edge = (0.192 + 0.053 * sin(width * PI) - 0.178 * width ** 4) * t
            const feather = width > 0.55 && n % 2 && j === 3 ? 0.028 : 0
            place(
              wings[d],
              n,
              j,
              front - edge + feather,
              lift - 0.015 * t + 0.018 * sin(t * PI),
              side * (span - feather),
            )
          }
        }
        for (let u = 0; u <= 1; u++)
          for (let v = 0; v <= 1; v++)
            place(eyes[d], u, v, 0.148 + 0.024 * u, 0.143 - 0.024 * v, side * (0.055 - 0.0025 * u))
      }
    })
    update()
  }
}

function group(k, root, build) {
  k.flush()
  const part = new T.Group()
  build()
  k.flush(part)
  root.add(part)
  return part
}

function junction(k, root) {
  const { rod, box, metal, light } = k
  const brass = 0xd39850,
    oxide = 0x213d41,
    gilt = 0xffdf9a
  const dial = k.unlit(
    k.canvas(512, 512, g => {
      disk(g, 256, 256, 256, '#382325')
      const glass = g.createRadialGradient(242, 222, 12, 256, 256, 250)
      glass.addColorStop(0, '#fff5d0')
      glass.addColorStop(0.75, '#ffe6aa')
      glass.addColorStop(1, '#de923e')
      disk(g, 256, 256, 248, glass)
      for (let i = 0; i < 60; i++) {
        g.save()
        g.translate(256, 256)
        g.rotate((tau * i) / 60)
        g.fillStyle = '#33202c'
        g.fillRect(i % 5 ? -2 : -6, -239, i % 5 ? 4 : 12, i % 5 ? 13 : 33)
        g.restore()
      }
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#271b29'
      g.font = '64px Anton, sans-serif'
      for (const [text, x, y] of [
        ['12', 256, 96],
        ['3', 426, 259],
        ['6', 256, 431],
        ['9', 86, 259],
      ])
        g.fillText(text, x, y)
      g.font = 'bold 23px sans-serif'
      g.fillText('JCT  •  13', 256, 172)
    }),
    { alphaTest: 0.5 },
  )
  const clock = group(k, root, () => {
    // Bolt the hangers into the front lip of the elevated platform.
    for (const side of sides) {
      const x = side * 1.36
      box(x, 1.94, 0, 0.22, 2.02, 0.35, oxide, metal)
      box(x, 2.85, 0, 0.39, 0.24, 0.5, brass, metal)
      rod([x, 2.43, 0], [side * 3.6, 0.99, 0], 0.068, brass, metal, 6)
      for (let i = 0; i < 3; i++) {
        const y = 0.83 - i * 0.59,
          w = 5.9 - 1.1 * i
        box((side * (w + 1.4)) / 2, y, 0, w - 1.4, 0.48, 0.36, oxide, metal)
        for (const face of sides) {
          box((side * (w + 1.4)) / 2, y, face * 0.188, w - 1.4, 0.2, 0.035, brass, metal)
          box((side * (w + 1.4)) / 2, y + 0.16, face * 0.205, w - 1.4, 0.058, 0.035, gilt, light)
          box(side * (w - 0.29), y, face * 0.21, 0.09, 0.43, 0.03, brass, metal)
        }
      }
    }
    const hub = (r, a, b, c, m = metal, R = r) => rod([0, 0, a], [0, 0, b], r, c, m, 48, R)
    hub(2.08, -0.23, 0.23, oxide)
    for (const s of sides) {
      hub(2.09, s * 0.21, s * 0.26, brass)
      hub(2.09, s * 0.26, s * 0.34, brass, metal, 1.95)
      hub(1.95, s * 0.34, s * 0.346, gilt, light, 1.89)
      k.panel(0, 0, s * 0.35, 3.81, 3.81, s < 0 ? PI : 0, 0xffffff, dial)
      hub(0.128, s * 0.37, s * 0.51, oxide)
      hub(0.128, s * 0.51, s * 0.53, brass, metal, 0)
    }
  })
  clock.name = 'Junction • elevated clock'
  // Steel uses attribute height for the street dust mask. Bake the
  // platform offset so the middle wing and spindle stay above the dirt.
  const hubY = 10.99,
    hubZ = -25.9
  for (const mesh of clock.children) mesh.geometry.translate(0, hubY, hubZ)
  const works = loom(k, clock, 'Junction • clockwork', null, [0, hubY, hubZ], 2)
  const hands = []
  for (const side of sides)
    for (let i = 0; i < 3; i++) {
      const profile =
        i === 2
          ? [
              [-0.39, 0.023],
              [-0.32, 0.074],
              [-0.23, 0.021],
              [1.68, 0.018],
            ]
          : [
              [-0.18, 0.044],
              [0.3, 0.048],
              [0.72, 0.09],
              [0.96, 0.045],
              [1.06, 0],
            ]
      const place = works.patch(2, profile.length - 1, u => [
        0,
        0,
        i === 2 ? 0xa31216 : 0x231627,
        u === 0.5 ? 1.95 : 0.86,
      ])
      hands.push({ place, profile, i, side })
    }
  const update = works.weave()
  const flight = pigeons(k, root)
  return time => {
    flight(time)
    for (const { place, profile, i, side } of hands) {
      const angle = (side * tau * (6 * 3600 + 17 * 60 + time)) / [43200, 3600, 60][i]
      const c = cos(angle),
        s = sin(angle)
      for (let j = 0; j < profile.length; j++) {
        const [r, w] = profile[j]
        const h = r * (i === 1 ? 1.49 : 1)
        for (let n = 0; n <= 2; n++) {
          const x = w * (n - 1) * (i === 1 ? 0.65 : 1)
          place(n, j, x * c + h * s, hubY + h * c - x * s, hubZ + side * (0.38 + i * 0.037 + (n === 1 ? 0.012 : 0)))
        }
      }
    }
    update()
  }
}

// Two hand-painted streamers for the platform at Central 13. Their scale
// rows overlap like print blocks, wrapping around each open cloth tube.
function carpInk(g) {
  for (let side = 0; side <= 1; side++) {
    const dark = side ? '#12124b' : '#680737'
    const fill = side ? '#149dd6' : '#ff354c'
    const edge = side ? '#92fffc' : '#ffcc65'
    const light = side ? '#12f9e5' : '#ff8c17'
    const line = side ? '#186abb' : '#d60355'
    g.save()
    g.translate(0, side * 512)
    g.beginPath()
    g.rect(0, 0, 1024, 512)
    g.clip()
    g.fillStyle = fill
    g.fillRect(0, 0, 1024, 512)
    for (let j = 0; j < 20; j++) {
      g.fillStyle = j % 2 ? edge : light
      g.fillRect(802, j * 25.6, 222, 19)
      g.fillStyle = dark
      g.fillRect(810, j * 25.6, 214, 3)
    }
    // Narrow tail band and two rows of large patterned scales.
    for (const [x, width, color] of [
      [985, 39, dark],
      [992, 17, edge],
      [830, 15, dark],
      [859, 9, edge],
    ]) {
      g.fillStyle = color
      g.fillRect(x, 0, width, 512)
    }
    for (let i = 11; i >= 0; i--) {
      for (let j = -1; j <= 8; j++) {
        const x = 249 + i * 47,
          y = j * 64 + (i % 2) * 32
        for (const [dx, w, h, c] of [
          [0, 70, 44, dark],
          [0, 65, 40, edge],
          [-4, 61, 37, line],
          [-5, 56, 34, fill],
          [-3, 49, 26, light],
          [-4, 35, 20, line],
        ]) {
          g.beginPath()
          g.ellipse(x + dx, y, w, h, 0, 0, tau)
          g.fillStyle = c
          g.fill()
        }
        disk(g, x + 38, y, 5, '#fffbd8')
      }
    }
    for (let i = 0; i <= 1; i++) {
      const y = i * 256 + 128
      for (const [x, c] of [
        [67, dark],
        [57, edge],
        [40, line],
        [27, edge],
        [17, fill],
      ]) {
        g.fillStyle = c
        g.beginPath()
        g.ellipse(x, y, 211, 173, 0, 0, tau)
        g.fill()
      }
      for (let j = 0; j < 6; j++) {
        const t = (j - 2.5) * 0.36
        disk(g, 198 * cos(t) + 13, y + 159 * sin(t), 5.5, edge)
      }
      const v = y + (i ? 13 : -13)
      g.save()
      g.translate(122, v)
      g.scale(1, 0.72)
      for (const [r, c] of [
        [58, dark],
        [52, '#fff6c5'],
        [39, dark],
        [32, '#ffb82d'],
        [26, '#091335'],
      ]) {
        disk(g, 0, 0, r, c)
      }
      disk(g, -11, -11, 11, '#fff')
      disk(g, 10, 9, 4, '#fff')
      g.restore()
      for (let j = 0; j < 3; j++) {
        disk(g, 77 + j * 24, y + (i ? -66 : 66), 7, edge)
      }
    }
    for (const [x, w, c] of [
      [0, 41, dark],
      [0, 34, edge],
      [0, 14, '#fffbe7'],
      [47, 7, line],
    ]) {
      g.fillStyle = c
      g.fillRect(x, 0, w, 512)
    }
    g.restore()
  }
  g.fillStyle = '#fff'
  g.fillRect(0, 0, 12, 12)
}

function streamer(cloth, x, y, z, length, side) {
  const ink = side ? 0x25edde : 0xff7243
  const ruby = side ? 0x345be3 : 0xcf1050
  const scale = length / 9
  const silk = cloth.patch(24, 32, (u, v) => [
    0.003 + 0.994 * v,
    side * 0.5 + 0.003 + 0.494 * u,
    0xffffff,
    min(1.1, 0.81 + 0.21 * cos(tau * u) + 0.19 * sin(PI * v) + 0.048 * cos(12 * tau * u)),
  ])
  const line = cloth.thread(1, 0x993d6b, 0.036)
  const bridle = Array.from({ length: 4 }, () => cloth.thread(1, 0xffc16d, 0.016))
  const fans = Array.from({ length: 3 }, () =>
    cloth.patch(10, 2, (u, v) => [0, 0, v === 1 ? 0xffdd69 : v === 0 ? ruby : ink, Math.round(u * 10) % 2 ? 0.7 : 1.6]),
  )
  return time => {
    const phase = 2.75 * time + side * 1.6
    const height = y + 0.2 * sin(0.77 * phase)
    const plane = z + 0.21 * cos(0.66 * phase)
    const knot = x - scale * 1.09
    line(0, knot - 0.48, 13.94, z)
    line(1, knot, height + 0.29, plane)
    for (let j = 0; j <= 32; j++) {
      const t = j / 32,
        wave = phase - t * 8.4
      const dy = height + scale * (t * 0.83 * sin(wave) - 0.69 * sin(t * 2.4))
      const dz = plane + scale * t * (0.49 + 0.91 * cos(wave))
      const tail = max(0, (t - 0.75) / 0.25) ** 1.45
      const radius = scale * (0.87 + 0.47 * sin(tau * t - 0.13) + 0.89 * tail)
      const depth = radius * (0.94 - 0.84 * tail)
      for (let i = 0; i <= 24; i++) {
        const a = (tau * i) / 24,
          h = cos(a),
          w = sin(a)
        const fx = x + length * t - 0.99 * scale * tail * (1 - Math.abs(h))
        const fy = dy + h * radius
        const fz = dz + w * depth
        silk(i, j, fx, fy, fz)
        if (j === 0 && i % 6 === 0 && i < 24) {
          bridle[i / 6](0, knot, height + 0.29, plane)
          bridle[i / 6](1, fx, fy, fz)
        }
      }
      // Start the fins inside the sewn seam so gusts cannot separate them.
      fans.forEach((place, d) => {
        const n = j - (d === 0 ? 9 : 8)
        if (n < 0 || n > 10) return
        const t = n / 10
        const span = scale * (0.18 + 0.62 * sin(PI * t))
        const sign = d === 1 ? -1 : 1
        for (let i = 0; i <= 2; i++) {
          const f = i * 0.5
          place(
            n,
            i,
            x + (length * j) / 32 + f * 0.31,
            dy + (d === 0 ? radius * 0.96 + span * f : -0.22 * radius - span * f * 0.53),
            dz + (d === 0 ? 0.16 * f * sin(wave) : sign * (depth * 0.94 + span * f * 0.85)),
          )
        }
      })
    }
  }
}

// Lacquered caps, ribbed silk, brass trim and a red thread fringe. The
// cords, shells and halos are moved by the same pendulum at the anchor.
function lantern(cloth, lights, x, y, z, scale) {
  const cap = 0x271637,
    brass = 0xffad36,
    red = 0xe33347
  const rows = [
    [13.93 - y, 0.041, cap],
    [0.96, 0.041, cap],
    [0.96, 0.32, cap],
    [0.81, 0.32, cap],
    [0.76, 0.34, brass],
  ]
  for (let j = 0; j <= 12; j++) {
    const r = 0.44 + 0.18 * sin((PI * j) / 12)
    const c = j < 2 || j > 10 ? 0xf5334c : 0xff9849
    const h = 0.71 - (j * 1.42) / 12
    rows.push([h, r * 0.966, c], [h - 0.041, r, j < 2 || j > 10 ? 0xff765a : 0xffdc8a])
  }
  rows.push(
    [-0.81, 0.33, brass],
    [-0.84, 0.32, cap],
    [-0.98, 0.31, cap],
    [-0.98, 0.07, brass],
    [-1.16, 0.07, brass],
    [-1.18, 0.073, red],
    [-1.61, 0.17, red],
    [-1.63, 0, red],
  )
  const shape = cloth.patch(12, rows.length - 1, (u, v) => [
    0,
    0,
    rows[Math.round(v * (rows.length - 1))][2],
    0.92 + 0.29 * cos(u * 4 * PI),
  ])
  const shine = lights.patch(1, 1, (u, v) => [u, v, 0xff4a2c, 0.51])
  const endGlow = lights.patch(1, 1, (u, v) => [u, v, 0xff562c, 0.38])
  return time => {
    const a = 0.125 * sin(1.58 * time + x) + 0.09
    const c = cos(a),
      s = sin(a)
    const X = x + (13.93 - y) * s,
      Y = 13.93 + (y - 13.93) * c,
      Z = z + 0.18 * sin(2.7 * time + x)
    rows.forEach(([h, r], j) => {
      for (let i = 0; i <= 12; i++) {
        const u = scale * r * sin((tau * i) / 12)
        shape(
          i,
          j,
          j ? X + u * c - scale * h * s : x + u,
          j ? Y + u * s + scale * h * c : 13.93,
          (j ? Z : z) + scale * r * cos((tau * i) / 12),
        )
      }
    })
    // A crossed pair keeps the soft edge visible down the platform too.
    const halo = (5.94 + 0.19 * sin(4.1 * time + x)) * scale
    for (let j = 0; j <= 1; j++)
      for (let i = 0; i <= 1; i++) {
        shine(i, j, X + (i - 0.5) * halo, Y + (0.5 - j) * halo, Z)
        endGlow(i, j, X, Y + (0.5 - j) * halo, Z + (i - 0.5) * halo)
      }
  }
}

function koi(k, root) {
  const cloth = loom(k, root, 'Central 13 • koinobori', k.canvas(1024, 1024, carpInk), [0, 10, -25], 18)
  const lights = loom(k, root, 'Central 13 • paper light', k.glow.map, [0, 10, -25], 8)
  const pose = [streamer(cloth, -12.15, 10.48, -25.62, 7.43, 0), streamer(cloth, 5.72, 10.28, -25.69, 9.32, 1)]
  for (const s of sides) {
    pose.push(lantern(cloth, lights, 1.56 * s, 10.26, -25.1, 1))
    pose.push(lantern(cloth, lights, 3.14 * s, 11.31, -25.48, 0.77))
  }
  const update = cloth.weave(),
    shine = lights.weave({ transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending })
  return time => {
    for (const move of pose) move(time)
    update()
    shine()
  }
}

export function windArt(k, index) {
  const root = new T.Group()
  root.name = 'Overhead'
  k.scene.add(root)
  windClock(k, [octopus, junction, koi][index](k, root))
}

export function windClock(k, pose) {
  const { ride } = k
  // Advance once per park even when several installations share the clock.
  if (ride.windPoses) {
    ride.windPoses.push(pose)
    pose(ride.clock)
    return
  }
  ride.windPoses = [pose]
  const { getFrame, setFrame } = ride
  ride.clock ??= 0
  ride.getFrame = () => (getFrame ? [ride.clock, getFrame.call(ride)] : [ride.clock])
  ride.setFrame = ([time, prior]) => {
    ride.clock = time
    if (prior !== undefined) setFrame?.call(ride, prior)
  }
  pose(ride.clock)
  k.animated.push(dt => {
    ride.clock += dt
    for (const update of ride.windPoses) update(ride.clock)
  })
}
