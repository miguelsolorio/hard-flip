// Original balloon patterns. Each painting spans twelve gores, a half turn
// of the envelope. The vertical texture axis follows the cut of the cloth.
import * as T from 'three'

const { PI, cos, sin, min, max, abs } = Math
const tau = 2 * PI,
  sides = [-1, 1]
const ink = 0x241b2a,
  hickory = 0x854128,
  sand = 0xffc66f,
  scarlet = 0xee3619
const dyes = [
  ['#c71e31', '#ff5724', '#ffb914', '#fff3d5', '#422046', '#ea2939'],
  ['#013c5c', '#026e82', '#00c5b9', '#fff9cd', '#fbba3d', '#094766'],
  ['#552063', '#8b2483', '#ef476c', '#ffae45', '#fff0c3', '#32386b'],
  ['#eb1f45', '#fe5a19', '#ffcf10', '#24b881', '#008cd0', '#703485'],
  ['#1f2845', '#245687', '#4dbadd', '#fffcef', '#ff5636', '#f82c22'],
]

function cloth(k, design) {
  const palette = dyes[design]
  return k.canvas(
    768,
    768,
    (g, w, h) => {
      const tint = (i, j) => {
        switch (design) {
          case 0: {
            const d = abs(2.5 - (i % 6)) * 1.65 + abs(j - 8.5)
            if (d < 2.5) return 0
            if (d < 4.5) return 3
            if (d < 6.5) return 2
            return [0, 5, 1][i % 3]
          }
          case 1: {
            const d = abs((i % 6) - 2.5)
            if (abs(j - 8.5) < 0.6) return 3
            if (abs(j - 8.5) < 1.7) return 4
            if (abs(j - 8.5) < 2 + d) return 5
            return [0, 1, 2, 2, 1, 0][i % 6]
          }
          case 2:
            return (Math.floor((i + (19 - j) * 0.67) * 0.5) + 6) % 6
          case 3:
            return (i + Math.floor(j / 2)) % 6
          default:
            return j < 6 || j > 12 ? i % 2 : abs(9 - j) < 1.5 ? 4 : (i + j) % 2 === 0 ? 3 : 2
        }
      }
      for (let i = 0; i < 12; i++)
        for (let j = 0; j < 20; j++) {
          const x = (i * w) / 12,
            y = (j * h) / 20
          const edge = j === 0 || j === 19
          g.fillStyle = palette[edge ? 0 : tint(i, j)]
          g.fillRect(x, y, w / 12 + 1, h / 20 + 1)
          g.fillStyle = '#e1f0f31b'
          g.fillRect(x, y, w / 12, (h / 20) * 0.1)
          g.fillStyle = '#230e271a'
          g.fillRect(x, y, w / 12, 1.2)
        }
      // The printed sunbird motif is repeated on opposite sides of the float.
      if (design === 1) {
        g.fillStyle = '#ffcb37'
        g.beginPath()
        g.arc(384, 326, 103, 0, tau)
        g.fill()
        g.fillStyle = '#f56127'
        g.beginPath()
        g.arc(384, 326, 83, 0, tau)
        g.fill()
        for (const s of sides) {
          g.save()
          g.translate(384, 331)
          g.scale(s, 1)
          g.beginPath()
          for (const [x, y] of [
            [-1, 66],
            [30, 36],
            [72, 36],
            [56, 26],
            [105, 26],
            [90, 14],
            [132, 14],
            [96, -12],
            [44, -12],
            [25, -22],
            [-1, -21],
          ])
            g.lineTo(x, y)
          g.closePath()
          g.fillStyle = '#1d2844'
          g.fill()
          g.restore()
        }
      }
      for (let i = 0; i < 12; i++) {
        const x = (i * w) / 12
        const crease = g.createLinearGradient(x, 0, x + w / 12, 0)
        for (const [t, c] of [
          [0, '#2a132768'],
          [0.15, '#4b14152b'],
          [0.47, '#ffffff08'],
          [0.86, '#ffcf8707'],
          [1, '#4a0e3a43'],
        ])
          crease.addColorStop(t, c)
        g.fillStyle = crease
        g.fillRect(x, 0, w / 12, h)
        g.fillStyle = '#160d344f'
        g.fillRect(x, 0, 1.4, h)
        g.fillStyle = '#fffccc6b'
        for (let j = 0; j < h; j += 6) g.fillRect(x + 1.6, j, 0.75, 3)
      }
      for (let i = 0; i < 6000; i++) {
        g.fillStyle = i % 2 ? '#340c2611' : '#fff0da14'
        g.fillRect(k.rand() * w, k.rand() * h, 1 + k.rand(), k.rand() * 9)
      }
    },
    true,
  )
}

// A regular gore starts narrow at the throat, fills below the equator
// and gathers at the crown vent. Duplicate just the back UV seam.
function envelope(small) {
  const cuts = [
    [4.15, 1.36],
    [4.6, 1.51],
    [5.1, 1.82],
    [6.4, 2.81],
    [8, 4.04],
    [9.55, 5.27],
    [11.15, 6.58],
    [12.7, 7.72],
    [14.23, 8.63],
    [15.96, 9.4],
    [17.57, 9.83],
    [19, 9.96],
    [20.45, 9.8],
    [21.96, 9.35],
    [23.3, 8.62],
    [24.5, 7.65],
    [25.5, 6.4],
    [26.3, 4.83],
    [26.87, 2.97],
    [27.14, 1.86],
    [27.17, 0],
  ].filter((p, i) => !small || i % 2 === 0 || i === 13)
  const count = small ? 24 : 96
  const p = [],
    c = [],
    uv = [],
    tri = []
  for (let j = 0; j < cuts.length; j++) {
    const [y, r] = cuts[j]
    const [lo, a] = cuts[max(0, j - 1)],
      [hi, b] = cuts[min(j + 1, cuts.length - 1)]
    const slope = (b - a) / (hi - lo)
    for (let i = 0; i <= count; i++) {
      const angle = (i * tau) / count
      const goreAngle = 24 * angle
      const radius = r * (small ? 1 : 1 - 0.015 * cos(goreAngle))
      const nx = sin(angle),
        nz = cos(angle)
      p.push(nx * radius, y, nz * radius)
      const n = small ? 0 : 0.19 * sin(goreAngle)
      const light = ((nx - n * nz) * -0.455 + (nz + n * nx) * -0.884 - slope * 0.114) / Math.hypot(1, slope)
      const transmitted = 0.34 * max(0, -light)
      const warm = max(0, light + 0.32)
      c.push(
        0.38 + warm * 1.1 + transmitted,
        0.39 + warm * 0.65 + transmitted * 0.8,
        0.51 + warm * 0.32 + transmitted * 0.7,
      )
      uv.push((2 * i) / count + 0.37, j / (cuts.length - 1))
      const m = j * (count + 1) + i
      if (i && j) tri.push(m - count - 2, m - count - 1, m, m - count - 2, m, m - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setIndex(tri)
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(c, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return geo
}

function fabric(k, design, heat) {
  const fabric = k.unlit(cloth(k, design), { vertexColors: true })
  fabric.onBeforeCompile = shader => {
    shader.uniforms.flame = heat
    shader.fragmentShader =
      'uniform float flame;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      // Near the mouth the ripstop glows in transmitted burner light.
      float pulse=flame*exp(-vMapUv.y*8.);
      diffuseColor.rgb+=pulse*(vec3(.76,.105,.009)+diffuseColor.rgb*vec3(2.,1.4,.6));
    `,
      )
  }
  return fabric
}

function weave(k) {
  return k.lit(
    k.canvas(512, 256, (g, w, h) => {
      g.fillStyle = '#754025'
      g.fillRect(0, 0, w, h)
      for (let j = 0; j < 32; j++)
        for (let i = -1; i < 16; i++) {
          const x = 32 * i + 16 * (j % 2),
            y = 8 * j
          const cane = g.createLinearGradient(x, y, x + 32, y)
          cane.addColorStop(0, '#855323')
          cane.addColorStop(0.5, ['#d7904e', '#edac60', '#ebb96d'][Math.floor(k.rand() * 3)])
          cane.addColorStop(1, '#754025')
          g.fillStyle = cane
          g.fillRect(x, y, 32, 6.7)
        }
    }),
  )
}

// The basket rim, suspension cables and burner coils have round profiles
// at the close tier. Distant baskets keep only the structural members.
function gondola(k, wicker, close) {
  const { box, rod, panel, metal, solid } = k
  box(0, 0.12, 0, 2.14, 0.23, 1.35, ink)
  box(0, 0.57, 0, 1.96, 0.92, 1.18, hickory)
  for (const s of sides) {
    box(0, 1.01, s * 0.62, 2.18, 0.17, 0.14, ink)
    box(1.011 * s, 1.01, 0, 0.16, 0.17, 1.25, ink)
    if (close) {
      panel(0, 0.58, s * 0.609, 2.07, 0.78, 0, 0xffffff, wicker)
      panel(s * 1.012, 0.58, 0, 1.17, 0.78, PI * 0.5, 0xffffff, wicker)
    }
    for (const t of sides) {
      const a = [s * 0.92, 0.9, t * 0.55],
        b = [s * 0.86, 2.51, t * 0.53]
      rod(a, b, 0.05, ink, solid, 5)
      if (close) {
        rod([s * 1.01, 0.15, t * 0.59], [s * 1.01, 1.06, t * 0.59], 0.078, ink)
        rod([s * 0.882, 1.89, t * 0.541], b, 0.033, sand, metal, 6)
        if (t > 0) rod(b, [s * 0.86, 2.51, -t * 0.53], 0.041, ink)
        for (const h of [0.28, 0.78]) box(0.93 * s, h, t * 0.62, 0.13, 0.08, 0.069, ink)
        rod([s * 0.84, 0.19, t * 0.62], [s * 0.84, 0.96, t * 0.62], 0.029, ink)
      }
    }
    if (close) {
      rod([-0.86, 2.51, s * 0.53], [0.86, 2.51, s * 0.53], 0.042, ink, metal, 8)
      rod([-0.86, 2.51, s * 0.18], [0.86, 2.51, s * 0.18], 0.042, ink, metal, 8)
      const u = s * 0.24
      rod([u, 2.28, 0], [u, 2.86, 0], 0.164, 0x8b817b, metal, 10)
      for (const y of [2.38, 2.65, 2.73, 2.81]) rod([u, y, 0], [u, y + 0.039, 0], 0.189, ink, metal, 10)
      box(u, 2.24, 0, 0.14, 0.15, 0.25, scarlet)
      rod([u, 2.25, 0], [s * 0.81, 1.7, 0.51], 0.025, ink)
    }
  }
  if (close) {
    // Silhouette of a pilot reaching up to the burner valve.
    const flightSuit = 0x16445a
    rod([-0.42, 0.94, 0.02], [-0.45, 1.61, 0.06], 0.166, flightSuit, solid, 9, 0.196)
    rod([-0.42, 1.59, 0.06], [-0.42, 1.67, 0.06], 0.205, sand, solid, 9, 0.092)
    rod([-0.42, 1.65, 0.06], [-0.42, 1.88, 0.1], 0.092, 0xab623e, solid, 8, 0.123)
    rod([-0.42, 1.76, 0.08], [-0.42, 1.83, 0.08], 0.133, ink, solid, 8)
    rod([-0.42, 1.83, 0.08], [-0.42, 1.94, 0.08], 0.137, scarlet, solid, 9, 0.09)
    rod([-0.42, 1.94, 0.08], [-0.42, 1.96, 0.08], 0.09, scarlet, solid, 9, 0)
    box(-0.42, 1.84, 0.211, 0.18, 0.016, 0.148, scarlet)
    for (const [s, elbow, hand] of [
      [1, [-0.14, 1.83, 0.19], [-0.23, 2.22, 0.04]],
      [-1, [-0.68, 1.29, 0.26], [-0.61, 1.1, 0.6]],
    ]) {
      rod([-0.43 + s * 0.151, 1.57, 0.03], elbow, 0.105, flightSuit, solid, 7, 0.078)
      rod(elbow, hand, 0.081, flightSuit, solid, 7, 0.048)
      rod(hand, [hand[0], hand[1] + 0.084, hand[2]], 0.056, ink)
    }
  }
  for (let i = 0; i < (close ? 12 : 4); i++) {
    const a = (tau * (i + 0.5)) / (close ? 12 : 4)
    const u = sin(a),
      v = cos(a)
    const p = [Math.sign(u) * 0.86, 2.51, Math.sign(v) * 0.53]
    const q = [u * 1.34, 4.15, v * 1.34]
    rod(p, q, close ? 0.017 : 0.034, ink, solid, 4)
  }
  rod([0, 3.78, 0], [0, 4.15, 0], 1.22, ink, solid, 24, 1.35)
  rod([0, 4.15, 0], [0, 4.32, 0], 1.36, scarlet, solid, 24, 1.43)
}

function flame(k) {
  const plume = k.group(() => {
    for (const s of sides) {
      const u = 0.24 * s
      k.rod([u, 0.02, 0], [u, 0.36, 0], 0.08, 0x8cffff, k.light, 7, 0.13)
      k.rod([u, 0.36, 0], [u * 0.82, 1, 0], 0.13, 0xfff392, k.light, 7, 0.25)
      k.rod([u * 0.82, 1, 0], [u * 0.42, 2.4, 0], 0.25, 0xff9e14, k.light, 7, 0)
    }
    for (const a of [0, PI / 2]) k.panel(0, 0.8, 0, 2.54, 2.9, a, 0xff8c19, k.glow)
  })
  plume.position.y = 2.84
  return plume
}

// Keep the low fleet clear of jump arcs. Crossing the ring triggers
// a coordinated flash on the three lead balloons.
export function fleet(k) {
  const wicker = weave(k)
  const geometry = [envelope(false), envelope(true)]
  const heat = dyes.map(() => ({ value: 0 }))
  const paint = heat.map((burner, i) => fabric(k, i, burner))
  const basket = [k.group(() => gondola(k, wicker, true)), k.group(() => gondola(k, null, false))]
  const fire = flame(k)
  const fleet = new T.Group()
  fleet.name = 'Overhead'
  k.scene.add(fleet)
  const flight = [
    // x, y at basket, z, size, fabric
    [30, 10.5, -72, 0.93, 0],
    [-30, 10, -62, 0.84, 1],
    [-15, 37, -108, 0.81, 2],
    [-89, 14, -105, 1.15, 3],
    [83, 17, -107, 0.82, 4],
    [102, 10, -34, 0.89, 1],
    [49, 11, 43, 1.12, 3],
    [-39, 14, 58, 1, 4],
    [-83, 17, 17, 0.94, 0],
    [6, 14, 122, 1, 1],
    [84, 15, 110, 0.92, 2],
    [-103, 13, 96, 0.85, 3],
    [-134, 29, -184, 0.86, 3],
    [-87, 45, -162, 0.82, 0],
    [33, 26, -190, 0.81, 1],
    [95, 46, -160, 0.77, 3],
    [160, 27, -110, 0.96, 0],
    [182, 31, 1, 0.92, 2],
    [140, 20, 57, 0.83, 4],
    [122, 42, 137, 0.95, 0],
    [39, 23, 177, 0.9, 3],
    [-49, 28, 172, 0.82, 2],
    [-121, 18, 157, 0.9, 1],
    [-166, 34, 98, 0.87, 0],
    [-177, 28, 39, 0.9, 3],
    [-191, 31, -60, 0.89, 2],
    [-137, 21, -117, 0.97, 4],
  ].map(([x, y, z, scale, style], i) => {
    const tier = +(i >= 12)
    const balloon = new T.Group()
    balloon.name = 'Dawn balloon ' + (i + 1)
    const shell = new T.Mesh(geometry[tier], paint[style])
    const base = basket[tier].clone(),
      flame = tier ? null : fire.clone()
    balloon.add(shell, base)
    if (flame) balloon.add(flame)
    balloon.scale.setScalar(scale)
    fleet.add(balloon)
    return { x, y, z, style, balloon, flame }
  })
  for (const source of [...basket, fire]) source.removeFromParent()
  return (time, burst) => {
    heat.forEach((h, i) => {
      const lit = min(1, max(0, 5 * sin(time * 0.89 + i * 2.1 + 0.9) - 3.2))
      h.value = max(lit, i < 3 ? max(0, 1 - burst * 0.69) : 0) * (0.96 + 0.04 * sin(time * 23))
    })
    flight.forEach(({ x, y, z, style, balloon, flame }, i) => {
      const angle = time * 0.23 + i * 2.82
      balloon.position.set(x + 4.6 * sin(angle * 0.33), y + 1.56 * sin(angle), z + 1.15 * cos(angle * 0.69))
      balloon.rotation.y = 0.19 * sin(angle * 0.72)
      balloon.rotation.z = 0.016 * cos(angle * 0.93)
      if (flame) {
        const power = heat[style].value
        flame.visible = power > 0.03
        flame.scale.y = 0.36 + 0.64 * power
      }
    })
  }
}
