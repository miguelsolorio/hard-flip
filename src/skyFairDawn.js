// Dawn panorama, rock strata and aerostat rigging. The map, flight replay
// and chase camera share one scene, including all flight transforms.
import * as T from 'three'

const { PI, sin, cos, abs, max, min, sqrt } = Math
const tau = PI * 2
const sides = [-1, 1]
const ink = 0x232139,
  teal = 0x026770,
  red = 0xf54823,
  gold = 0xffb929,
  ivory = 0xffedc9

// Paint in the sky shader's equirectangular frame. The back plate and
// reflections use the same sun as the existing low-angle shadow pass.
export function dawn(k) {
  const { scene, skyUniforms, rand } = k
  const atlas = skyUniforms.panorama.value
  const { width: w, height: h } = atlas.image
  const g = atlas.image.getContext('2d')
  const top = g.createLinearGradient(0, 0, 0, h)
  for (const [p, c] of [
    [0, '#3f397d'],
    [0.26, '#566eb3'],
    [0.39, '#7dbbdd'],
    [0.44, '#f5b4af'],
    [0.48, '#ffcf88'],
    [0.51, '#eda277'],
    [1, '#63394c'],
  ])
    top.addColorStop(p, c)
  g.fillStyle = top
  g.fillRect(0, 0, w, h)

  const sun = skyUniforms.lightDir.value
  const x = w * (skyUniforms.turn.value + Math.atan2(sun.x, -sun.z) / tau)
  const y = h * (0.5 - Math.asin(sun.y) / PI)
  // Long cirrus streamers lit along their undersides.
  for (let i = 0; i < 60; i++) {
    const u = rand() * w,
      v = 545 + sqrt(rand()) * 410,
      span = rand() * 270 + 15
    const bend = (rand() - 0.5) * span * 0.11
    for (let n = 0; n < 35; n++) {
      const start = rand() - 0.5,
        len = 0.09 + rand() * 0.53,
        dz = rand() ** 2 * min(20, span * 0.14)
      const point = t => v + bend * (t + t * t) + dz * cos(t * 2.3)
      g.strokeStyle = dz > 12 ? '#ffdaac48' : i % 3 ? '#fff9eb16' : '#80559415'
      g.lineWidth = 1 + rand() * 3
      for (const offset of [-w, 0, w]) {
        g.beginPath()
        const X = t => u + offset + t * span
        g.moveTo(X(start), point(start))
        g.quadraticCurveTo(X(start + len * 0.5), point(start + len * 0.5), X(start + len), point(start + len))
        g.stroke()
      }
    }
  }
  const radiance = g.createRadialGradient(x, y, 0, x, y, 390)
  for (const [t, c] of [
    [0, '#ffffd7'],
    [0.054, '#ffffec'],
    [0.057, '#fff074'],
    [0.11, '#ffc646fc'],
    [0.29, '#ffb35bac'],
    [1, '#ffa66700'],
  ])
    radiance.addColorStop(t, c)
  g.fillStyle = radiance
  g.fillRect(0, 0, w, h)
  // Remote ridgelines continue behind the geometry, including the atlas seam.
  for (let j = 0; j < 3; j++) {
    const base = 975 + j * 24
    g.fillStyle = ['#dc8b88', '#c27a81', '#a66a7b'][j]
    g.beginPath()
    g.moveTo(0, h)
    for (let i = 0; i <= w; i += 2) {
      const a = (i * tau) / w,
        v = sin(9 * a + j * 12) * 26 + sin(a * 31 + j * 4) * 12 + sin(a * 57) * 3 + sin(213 * a) * 1.8
      const notch = Math.exp(-((i - x) ** 2) / 3200)
      g.lineTo(i, base + v * (1 - notch) + notch * 31 + rand() * 1.5)
    }
    g.lineTo(w, h)
    g.fill()
  }
  atlas.needsUpdate = true
  const env = scene.environment
  env.image.getContext('2d').drawImage(atlas.image, 0, 0, env.image.width, env.image.height)
  env.needsUpdate = true
  scene.fog.color.set(0xe9a48a)
  scene.fog.density = 0.00376
  skyUniforms.cloudColor.value.set(0xffc7a6)
  sandstone(k)
}

// Eroded sandstone. Sample the existing tileable fractal field at several
// orientations. Clay and pale mineral deposits break up the weathered beds.
function mineral(k) {
  const field = k.skyUniforms.noiseField.value.image
  const { width: w, height: h } = field
  const noise = field.getContext('2d').getImageData(0, 0, w, h).data
  const sample = (x, y) => (noise[4 * ((y & (h - 1)) * w + (x & (w - 1)))] - 128) / 128
  return k.canvas(
    w,
    h,
    (g, w, h) => {
      const rock = g.createImageData(w, h)
      // Local grit breaks through smooth patches. Dense pebbles and wispy
      // seams share the same map so the strata have no rectangular edges.
      const grit = new Float32Array(w * h)
      for (let i = 0; i < 120; i++) {
        const x = k.rand() * w,
          y = k.rand() * h
        for (let j = 0; j < 90; j++) {
          const u = Math.floor(x + j),
            v = Math.floor(y + sin(j * 0.041) * 3)
          grit[(v % h) * w + (u % w)] += (1 - j / 90) * 17
        }
      }
      for (let i = 0; i < 19000; i++) {
        const x = Math.floor(k.rand() * w),
          y = Math.floor(k.rand() * h)
        const size = 1 + k.rand() ** 3 * 5,
          grain = (k.rand() - 0.51) * 35
        for (let j = 0; j < size; j++) grit[y * w + ((x + j) % w)] += grain
      }
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const base = sample(x, y),
            dust = sample(7 * x, 7 * y),
            detail = sample(31 * x, 31 * y)
          const warp = Math.floor(y + 12 * base + 2 * dust)
          const bed = sample(x, warp * 6)
          const streak = sample(6 * x + Math.floor(4 * base), y + 97)
          const crack = max(0, abs(sample(x * 9 + Math.floor(5 * dust), y * 2 + 73)) - 0.22)
          const mark = grit[x + y * w]
          const washed = max(0, 1 - abs(4.2 * sample(x + 41, warp * 3) - 0.67))
          const shadow = 39 * base + 15 * bed + 30 * streak + 19 * dust + 24 * detail + mark - 113 * crack
          const ochre = 40 * sample(x + 41, warp * 2) + 18 * bed + 12 * washed
          const i = 4 * (y * w + x)
          rock.data[i] = 214 + shadow + ochre * 0.44
          rock.data[i + 1] = 125 + shadow * 0.88 + ochre
          rock.data[i + 2] = 91 + shadow * 0.73 + ochre * 0.83
          rock.data[i + 3] = 255
        }
      g.putImageData(rock, 0, 0)
    },
    true,
  )
}

function sandstone(k) {
  const { rand, scene } = k
  const stone = k.unlit(mineral(k), { vertexColors: true })
  const sectors = new Map()
  const tint = new T.Color()
  function bluff(x, z, rx, rz, height, segments, lean) {
    const ring = []
    const phase = rand() * tau,
      offset = rand(),
      toe = 0.54 + rand() * 0.22
    const shoulder = 0.16 + rand() * 0.4,
      cap = rand() * 0.12 + 0.42
    // A worn cap with gullies in the softer material below. Each side
    // breaks at different elevations, and narrower spires lean into the wind.
    const layers = [
      [-66, 1.18, 0.43],
      [-9, 1.04, 0.68],
      [0.015 * height, 0.94, 0.77],
      [shoulder * 0.49 * height, toe + 0.1, 0.95],
      [shoulder * height, toe, 0.74],
      [(shoulder + 0.07) * height, toe - 0.04, 0.88],
      [(shoulder + 0.13) * height, toe + 0.003, 1.12],
      [(shoulder + 0.19) * height, cap + 0.06, 0.83],
      [0.81 * height, cap + 0.008, 0.89],
      [0.875 * height, cap - 0.007, 0.82],
      [0.917 * height, cap + 0.013, 1.04],
      [0.966 * height, cap - 0.021, 1.14],
      [height, cap - 0.114, 1.27],
      [height, 0, 1.27],
    ]
    const controls = []
    for (let i = 0; i < segments; i++) {
      const a = (tau * i) / segments
      controls.push({
        channel: (0.71 + rand() * 0.45) * (1 + 0.18 * sin(a * 3 + phase) + 0.07 * sin(5 * a)),
        rise: 0.951 + 0.039 * sin(3 * a + phase) + 0.049 * rand(),
        cuts: layers.map(() => rand() - 0.5),
      })
    }
    // Round the silhouettes with a closed quadratic spline. Flutes are
    // cut along the cliff height and taper out over the broken talus.
    const near = max(abs(x) - 125, abs(z) - 152) < 53
    const slices = segments * (near ? 4 : 2)
    // Let the renderer reject whole sectors behind the skater. Keep the
    // finer fluting on foreground shelves in its own culling bounds.
    const sector = Math.floor((Math.atan2(z, x) / tau + 0.5) * 12) + (near ? 0 : 13)
    if (!sectors.has(sector)) sectors.set(sector, { p: [], colors: [], uv: [], indices: [] })
    const { p, colors, uv, indices } = sectors.get(sector)
    for (let i = 0; i < slices; i++) {
      const u = (i * segments) / slices,
        base = Math.floor(u),
        t = u - base
      const l = controls[(base + segments - 1) % segments],
        m = controls[base],
        r = controls[(base + 1) % segments]
      const spline = (a, b, c) => b + ((a - b) * (1 - t) ** 2 + (c - b) * t ** 2) * 0.5
      const a = (tau * (u - 0.5)) / segments
      const ridge = spline(l.channel, m.channel, r.channel)
      const notch = max(0, sin(5 * a + phase) * 0.75 + sin(11 * a) * 0.36)
      const slope = spline(l.rise, m.rise, r.rise) - 0.105 * notch ** 3
      const skew = sin(a + phase) * 0.07
      const shape = layers.map(([e, width, light], j) => {
        if (!width) return [x + rx * lean, height * 0.96, z, light]
        const f = max(0, e / height),
          ripple = spline(l.cuts[j], m.cuts[j], r.cuts[j])
        const flute = 0.044 * cos(15 * a + phase + f) + (near ? 0.025 * sin(23 * a + f * 1.35) : 0)
        const erosion = notch ** 3 * f * 0.1
        const size = width * (ridge + 0.091 * ripple + flute * f - erosion + 0.024)
        const rise = e * slope + height * (skew * sin(f * PI) + 0.024 * ripple * f)
        return [
          x + rx * (size * sin(a) + lean * f),
          rise,
          z + rz * size * cos(a),
          light * (1 + 0.29 * (ridge - 0.94) - erosion),
        ]
      })
      // Round the cap and the foot of each shelf along the section too.
      const cut = []
      for (let j = 0; j < shape.length - 1; j++) {
        const a = shape[j],
          b = shape[j + 1]
        if (j < 2 || j === shape.length - 2 || (!near && j !== 6 && j !== 10)) cut.push(a)
        else {
          const low = shape[j - 1]
          cut.push(a.map((v, n) => 0.73 * v + 0.27 * low[n]))
          cut.push(a.map((v, n) => 0.73 * v + 0.27 * b[n]))
        }
      }
      cut.push(shape.at(-1))
      ring.push(cut)
    }
    // Reserve a full perimeter walk behind the coping, even at the widest
    // toe. Translate the entire bluff so faces never intrude at the corners.
    const axis = abs(x) - 125 > abs(z) - 152 ? 0 : 2
    const sign = Math.sign(axis === 0 ? x : z)
    const rim = axis === 0 ? 145 : 172
    const move = ring.reduce((distance, section) => max(distance, ...section.map(p => rim - sign * p[axis])), 0)
    for (const section of ring) for (const point of section) point[axis] += sign * move
    // A shared vertex and normal per joint keeps the sun gradient
    // continuous around the flutes. Duplicate just the UV seam.
    const around = new T.Vector3(),
      up = new T.Vector3(),
      temp = new T.Vector3()
    const rows = ring[0].length
    const repeats = max(1, Math.round((rx + rz) / 33))
    const redBed = 1 + sin(phase) * 0.084
    for (let i = 0; i <= slices; i++) {
      const line = ring[i % slices]
      const prev = ring[(i + slices - 1) % slices],
        next = ring[(i + 1) % slices]
      for (let j = 0; j < rows; j++) {
        around.fromArray(next[j]).sub(temp.fromArray(prev[j]))
        up.fromArray(line[min(j + 1, rows - 1)]).sub(temp.fromArray(line[max(0, j - 1)]))
        if (j === rows - 1) around.set(0, 1, 0)
        else around.cross(up).normalize()
        const sun = max(0, around.dot(k.skyUniforms.lightDir.value))
        const bounce = around.y * 0.26 - around.x * 0.31 + around.z * 0.19
        const [u, h, v, l] = line[j]
        const n = p.length / 3
        p.push(u, h, v)
        tint
          .setRGB(0.36 + 1.21 * sun, (0.41 + 0.57 * sun) * redBed, (0.77 + 0.27 * sun) * redBed)
          .multiplyScalar(l * (0.88 + bounce))
        colors.push(tint.r, tint.g, tint.b)
        uv.push((i / slices) * repeats + offset, h / 32 + offset + 0.034 * sin((u + v) * 0.11) + 0.023 * cos(v * 0.25))
        if (i && j) indices.push(n - rows - 1, n - 1, n, n - rows - 1, n, n - rows)
      }
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = ((i + rand() * 0.5) * tau) / 24,
      r = 246 + rand() * 38
    const dx = sin(a),
      dz = cos(a),
      f = abs(dx + 0.45) + abs(dz + 0.89)
    const h = (13 + rand() ** 2 * 63) * (f < 0.29 ? 0.29 : 1),
      w = 23 + rand() * 46
    const x = r * dx,
      z = r * dz
    bluff(x, z, w, w * 0.79, h, 28, 0.19 * (rand() - 0.5))
    if (i % 3 !== 1) bluff(x + w * 0.63, z - w * 0.4, w * 0.5, w * 0.54, h * (0.48 + 0.38 * rand()), 14, 0.2)
  }
  for (const s of sides)
    for (let i = 0; i < 7; i++) {
      const dist = 21 + rand() * 11,
        axis = i % 2 === 0,
        u = -97 + i * 31
      const x = axis ? s * (125 + dist) : u,
        z = axis ? u : s * (152 + dist)
      const radius = 11 + rand() * 7
      bluff(x, z, radius, 18, 7 + rand() * 16, 18, 0.14)
      if (i % 3 !== 1) bluff(x + 8, z - 5, 6, 7, 10 + rand() * 21, 14, -0.16)
    }
  const cliffs = new T.Group()
  for (const { p, colors, uv, indices } of sectors.values()) {
    const geometry = new T.BufferGeometry()
    geometry.setIndex(indices)
    geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    cliffs.add(new T.Mesh(geometry, stone))
  }
  cliffs.name = 'Sandia • layered sandstone'
  scene.add(cliffs)
  k.rect(0, -62, 0, 910, 910, 0x9e584b, k.light)
}

// Cut and sewn signal sock on a rotating yoke. Keep the leading hoop
// attached while the tail flexes. Positions depend only on replay time.
function windsocks(k) {
  const { rod, box, solid, light, metal, posts } = k
  const flag = k.group(() => {
    for (let i = 0; i < 8; i++) {
      const a = (tau * i) / 8
      rod([0, 0, 0], [0.7, 0.39 * sin(a), 0.39 * cos(a)], 0.011, ink, solid, 4)
    }
    const p = i => [0.7 + i * 0.48, -0.014 * i * i, 0]
    for (let i = 0; i < 7; i++)
      rod(p(i), p(i + 1), 0.391 - i * 0.032, i % 2 ? ivory : red, solid, 12, 0.391 - (i + 1) * 0.032)
  })
  flag.removeFromParent()
  const socks = []
  for (const s of sides) {
    for (const [u, v, h] of [
      [15, -6, 6.6],
      [25, -84, 7.1],
      [76, 22, 8.4],
      [26, 101, 7.6],
      [111, 86, 7.8],
    ]) {
      const x = s * u
      if (k.heightAt(x, v) > 0.02) continue
      posts.push({ x, z: v })
      rod([x, 0, v], [x, h, v], 0.116, ivory, metal, 8, 0.059)
      for (let j = 0; j < 4; j++)
        rod([x, 0.55 + j * 0.67, v], [x, 0.89 + j * 0.67, v], 0.118 - j * 0.005, red, solid, 8)
      rod([x, 0, v], [x, 0.62, v], 0.3, ink, solid, 8, 0.18)
      box(x, 0.06, v, 0.65, 0.12, 0.65, ink)
      box(x, h + 0.11, v, 0.17, 0.26, 0.17, gold, light)
      const sock = flag.clone()
      sock.position.set(x, h, v)
      sock.name = 'Overhead'
      k.scene.add(sock)
      const geometry = flag.children[0].geometry.clone()
      sock.children[0].geometry = geometry
      socks.push({ sock, vertices: geometry.attributes.position })
    }
  }
  const rest = flag.children[0].geometry.attributes.position.array
  flag.children[0].geometry.dispose()
  return time => {
    socks.forEach(({ sock, vertices }, i) => {
      const phase = 2.7 * time + i * 3
      sock.rotation.y = 0.6 + 0.29 * sin(phase * 0.38)
      for (let j = 0; j < rest.length; j += 3) {
        const t = max(0, rest[j] - 0.7)
        vertices.array[j + 1] = rest[j + 1] + t * 0.092 * sin(phase - 1.7 * t)
        vertices.array[j + 2] = rest[j + 2] + t * 0.061 * cos(phase - 2 * t)
      }
      vertices.needsUpdate = true
    })
  }
}

function fieldArt(k) {
  const { canvas, unlit, lit, rand } = k
  // Weathered paint lets the aggregate and paired wheel scuffs show through.
  const compass = lit(
    canvas(768, 768, (g, w, h) => {
      g.translate(w / 2, h / 2)
      for (const [r, c, size] of [
        [354, '#073f4e', 42],
        [354, '#ffda82', 15],
        [308, '#ef461c', 7],
        [93, '#ffad16', 27],
      ]) {
        g.beginPath()
        g.lineWidth = size
        g.strokeStyle = c
        g.arc(0, 0, r, 0, tau)
        g.stroke()
      }
      for (let i = 0; i < 32; i++) {
        const ray = i % 8 === 0 ? 316 : i % 2 ? 141 : 209
        g.fillStyle = i % 2 ? '#fff3d8' : i % 4 ? '#fe6c38' : '#07505b'
        g.beginPath()
        g.moveTo(-16, 114)
        g.lineTo(0, ray)
        g.lineTo(16, 114)
        g.fill()
        g.fillStyle = '#ffeaba'
        g.fillRect(-5, 271, 10, 23)
        g.rotate(tau / 32)
      }
      g.fillStyle = '#fc5321'
      g.font = 'italic 58px Anton, sans-serif'
      g.textAlign = 'center'
      g.fillText('ABQ', 0, 22, 125)
      g.resetTransform()
      g.globalCompositeOperation = 'destination-out'
      for (let j = 0; j < 22000; j++) g.fillRect(rand() * w, rand() * h, rand() * 6, 2)
    }),
  )
  compass.transparent = true
  compass.depthWrite = false
  compass.opacity = 0.78

  const pennant = unlit(
    canvas(256, 1024, (g, w, h) => {
      g.fillStyle = '#0d404c'
      g.fillRect(0, 0, w, h)
      for (let i = 0; i < 4; i++) {
        g.beginPath()
        g.arc(w / 2, 135, 97 - i * 19, 0, tau)
        g.fillStyle = ['#ef4826', '#ff8626', '#ffc529', '#fff7c4'][i]
        g.fill()
      }
      g.fillStyle = '#0d404c'
      g.beginPath()
      for (const [x, y] of [
        [0, 200],
        [54, 125],
        [91, 150],
        [149, 96],
        [256, 209],
        [256, 241],
        [0, 241],
      ])
        g.lineTo(x, y)
      g.fill()
      g.fillStyle = '#ffefd4'
      g.textAlign = 'center'
      g.font = 'italic 83px Anton, sans-serif'
      g.fillText('ABQ', w / 2 - 4, 267, 177)
      g.translate(w / 2, 613)
      g.rotate(-PI / 2)
      g.font = 'italic 155px Anton, sans-serif'
      g.fillText('SKY FAIR', -12, 57, 571)
      for (let j = 0; j < 3; j++) {
        g.fillStyle = ['#fea819', '#ff652a', '#cb3324'][j]
        g.fillRect(-344 - j * 28, -128, 28, 256)
      }
    }),
    { side: T.FrontSide },
  )
  return { compass, pennant }
}

function bunting(k, x, z, X, Z, h) {
  const { rod, poly, light, solid } = k
  const n = Math.round(Math.hypot(X - x, Z - z) / 1.05)
  const p = (i, y = 0) => [x + ((X - x) * i) / n, h - 1.45 * sin((PI * i) / n) + y, z + ((Z - z) * i) / n]
  for (let i = 0; i < n; i++) {
    rod(p(i), p(i + 1), 0.018, ink, solid, 4)
    poly([p(i + 0.08), p(i + 0.79), p(i + 0.5, -0.78)], [red, ivory, teal, gold][i % 4], solid)
    if (i % 2 === 0) k.box(...p(i, -0.06), 0.126, 0.166, 0.126, ivory, light)
  }
}

function apron(k) {
  const { box, rod, poly, rand, solid, panel } = k
  // The service ledge outside the fence supports concession marquees,
  // boxed ballast and native agaves. All are beyond the chase lens.
  for (const s of sides) {
    box(132 * s, -2, 0, 13, 3.72, 331, 0x9a5841)
    box(0, -2, 159 * s, 252, 3.72, 13, 0x9a5841)
    for (let i = 0; i < 32; i++) {
      const x = i % 2 ? s * (128 + rand() * 7) : rand() * 244 - 122
      const z = i % 2 ? rand() * 308 - 154 : s * (156 + rand() * 7)
      const scale = 0.6 + rand() * 1.25
      for (let j = 0; j < 14; j++) {
        const a = tau * j * 0.381
        const p = (r, h, e) => [
          x + scale * (r * cos(a) - e * sin(a)),
          h * scale - 0.16,
          z + scale * (r * sin(a) + e * cos(a)),
        ]
        const l = rand() * 0.55 + 0.54,
          rise = 1.5 - l + rand() * 0.64
        const color = [0x2c5451, 0x467664, 0x56806b, 0x95a45a][j % 4]
        poly([p(0, 0, 0), p(l * 0.42, 0.38, -0.15), p(l, rise, 0), p(l * 0.42, 0.38, 0.15)], color, solid)
      }
    }
  }
  const booths = ['BALLOON  CREW', 'FLIGHT  LINE', 'PILOT  CHECK-IN', 'CHILE  GRILL'].map(name =>
    k.sign(name, '#164253', '#fff6c7', 6),
  )
  for (const side of sides)
    for (const axis of [0, 1])
      for (let i = 0; i < 4; i++) {
        const v = (i - 1.5) * 55 + (side < 0 ? -6 : 6)
        const f = (x, y, z) => (axis ? [x + v, y, side * (161 - z)] : [side * (134 - z), y, x + v])
        const piece = (x, y, z, w, h, d, c) => box(...f(x, y, z), axis ? w : d, h, axis ? d : w, c)
        const accent = [red, teal, ink, red][(i + axis) % 4]
        for (const s of sides) {
          for (const t of sides) rod(f(s * 4.8, -0.16, t * 3.3), f(s * 4.8, 3.4, t * 3.3), 0.091, ink)
          for (const r of [0, 1]) {
            const roof = (a, b) => f(r ? a : s * b, 3.36, r ? s * b : a)
            const edge = r ? 5.4 : 3.91,
              span = r ? 3.91 : 5.4
            for (let j = 0; j < 8; j++) {
              const a = 2 * edge * (j / 8 - 0.5),
                b = a + edge / 4
              const c = j % 2 ? accent : ivory
              poly([roof(a, span), roof(b, span), f(0, 5.98, 0)], c)
              piece(
                r ? (a + b) * 0.5 : s * span,
                3.04,
                r ? s * span : (a + b) * 0.5,
                r ? b - a : 0.1,
                0.65,
                r ? 0.1 : b - a,
                c,
              )
            }
          }
        }
        piece(0, 0.62, 2.4, 9.7, 1.5, 1, accent)
        piece(0, 1.37, 2.4, 9.9, 0.15, 1.25, ivory)
        piece(0, 1.36, -3.28, 9.55, 3, 0.11, ivory)
        panel(
          ...f(0, 3.1, 3.98),
          7.2,
          1.2,
          axis ? (side > 0 ? PI : 0) : (side * PI) / 2,
          0xffffff,
          booths[(i + axis) % 4],
        )
      }
}

export function launchField(k, x, z) {
  const { box, rod, rect, panel, stripes, light, posts } = k
  k.surface(0, 0, 252, 306, k.floor)
  k.surround(ink, gold)
  apron(k)
  const wind = windsocks(k)
  const { compass, pennant } = fieldArt(k)
  for (const s of sides) {
    // Mark the approaches and landing with aerodrome paint and edge lamps.
    for (let j = 0; j < 19; j++) {
      const v = z + 19 - j * 2.38
      rect(x + 6.16 * s, 0.01, v, 0.16, 1.36, ivory, stripes)
      if (j % 2) continue
      box(x + 6.42 * s, 0.039, v, 0.254, 0.078, 0.35, ink)
      box(x + 6.42 * s, 0.087, v, 0.164, 0.034, 0.26, j < 10 ? gold : ivory, light)
    }
    for (const z of [-90, -30, 30, 90])
      for (const x of [24, 74]) {
        rect(x * s, 0.013, z, 8.3, 8.3, 0xffffff, compass)
      }
    for (const [x, z] of [
      [15, -19],
      [25, 16],
      [75, -22],
      [75, 86],
      [26, -103],
      [73, -105],
      [76, 126],
    ]) {
      const u = x * s
      posts.push({ x: u, z })
      rod([u, 0, z], [u, 7.5, z], 0.098, ink, k.metal, 7, 0.066)
      rod([u, 0.14, z], [u, 0.71, z], 0.19, red)
      box(u, 0.075, z, 0.57, 0.15, 0.57, ink)
      box(u, 7.5, z, 0.183, 0.18, 0.18, gold, light)
      const a = s * 0.28
      for (const y of [2.48, 7.23]) rod([u, y, z], [u + s * 1.35, y, z + 0.39], 0.049, ink)
      for (const angle of [a, a + PI]) panel(u + s * 0.692, 4.855, z + 0.199, 1.18, 4.74, angle, 0xffffff, pennant)
    }
    for (const [a, b, z] of [
      [25, 75, 16],
      [26, 73, -103],
      [26, 75, 101],
      [-75, -25, -84],
    ]) {
      // Each pennant cord terminates at a signal mast or an upright.
      for (const x of [a, b])
        if (!posts.some(p => p.x === s * x && p.z === z)) {
          posts.push({ x: s * x, z })
          rod([s * x, 0, z], [s * x, 7.26, z], 0.084, ink, k.metal, 6)
        }
      bunting(k, s * a, z, s * b, z, 7.1)
    }
  }
  return wind
}
