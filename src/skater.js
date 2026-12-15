import { deckPrint, gripCuts, isDeckPrint } from './deckArt.js'
import { baseRig, silverTrail } from './riderAfterHours.js'
import { footPlant, pushWeight } from './stride.js'
import { sculptFace } from './riderFace.js'
import { riderMaterial, finish } from './riderSurface.js'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const PI = Math.PI,
  TAU = PI * 2,
  { sin, cos } = Math
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const clamp = (x) => Math.min(1, Math.max(0, x))
const ink = 0x171720,
  white = 0xf9f4df,
  steel = 0x9d9fa8
const kit = [
  {
    skin: 0xc38661,
    lip: 0x8a4a38,
    hair: 0x30221c,
    shirt: 0x23232c,
    pants: 0xafaa9e,
    seam: 0x898990,
    shoe: 0x28272c,
    accent: 0xff5c12,
    deck: 0x1f1e20,
  },
  {
    skin: 0x824734,
    lip: 0x5b2526,
    hair: 0x21181c,
    shirt: 0xcf5724,
    pants: 0x496074,
    seam: 0x30435e,
    shoe: 0xe0d6c5,
    accent: 0xffc531,
    deck: 0x42c9d2,
  },
  {
    skin: 0xe7b99a,
    lip: 0xba795e,
    hair: 0xe8bf8e,
    shirt: 0x654887,
    pants: 0x34373e,
    seam: 0x24252b,
    shoe: 0x3e3e40,
    accent: 0xb1d24b,
    deck: 0x9258f7,
  },
]

// Static details are combined per joint, so bolts, shoelaces and hair cost no extra draws.
function joint(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group()
  parent.add(g)
  g.position.set(x, y, z)
  g.parts = []
  return g
}
function part(g, geo, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  if (geo.index) {
    const prev = geo
    geo = geo.toNonIndexed()
    prev.dispose()
  }
  if (!geo.attributes.normal) geo.computeVertexNormals()
  geo.deleteAttribute('uv')
  geo.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))).translate(x, y, z)
  const rgb = new T.Color(color),
    count = geo.attributes.position.count
  const colors = geo.attributes.color?.array || new Float32Array(count * 3)
  if (!geo.attributes.color) {
    for (let i = 0; i < count; i++) rgb.toArray(colors, 3 * i)
  } else if (color !== 0xffffff) {
    for (let i = 0; i < count; i++) {
      colors[3 * i] *= rgb.r
      colors[3 * i + 1] *= rgb.g
      colors[3 * i + 2] *= rgb.b
    }
  }
  const code =
    color === steel || color === 0xffc453 || color === 0xbd8227 || color === 0xdba443
      ? finish.metal
      : finish[g.finish || 'fabric']
  geo.setAttribute('finishCode', new T.BufferAttribute(new Uint8Array(count).fill(code), 1))
  geo.setAttribute('color', new T.BufferAttribute(colors, 3))
  g.parts.push(geo)
}
function oval(g, c, x, y, z, w, h, d, rx, ry, rz) {
  part(g, new T.SphereGeometry(1, 10, 7).scale(w, h, d), c, x, y, z, rx, ry, rz)
}
function box(g, c, x, y, z, w, h, d, r = 0, rx, ry, rz) {
  part(g, r ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz)
}
function post(g, c, x, y, z, r, h, rx, rz) {
  part(g, new T.CylinderGeometry(r, r, h, 12), c, x, y, z, rx, 0, rz)
}
function cable(g, c, r, points) {
  part(g, new T.TubeGeometry(new T.CatmullRomCurve3(points.map((a) => V(...a))), points.length * 2, r, 6), c)
}
function panels(pos, uv, indices) {
  const b = new T.BufferGeometry()
  b.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  b.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  b.setIndex(indices)
  b.computeVertexNormals()
  return b
}
// Elliptical cross sections [height, half-width, depth, forward offset, side offset].
function profile(rows, n = 14) {
  const pos = [],
    uv = [],
    idx = []
  rows.forEach(([y, w, d = w, z = 0, x = 0], j) => {
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        a = u * TAU
      pos.push(x + sin(a) * w, y, z + cos(a) * d)
      uv.push(u, (y - rows[0][0]) / (rows.at(-1)[0] - rows[0][0]))
      const k = (n + 1) * j + i
      if (i < n && j > 0) idx.push(k - n - 1, k - n, k, k, k - n, k + 1)
    }
  })
  return panels(pos, uv, idx)
}

// Neutral fabric weave baked once per type. Pattern scales with the garment
// UVs, so the weave, seams and forearm ink stay locked to the changing pose.
function surfaceMap(type) {
  const size = 256
  const data = new Uint8Array(size * size * 4)
  let seed = 1759
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      seed = (seed * 1664525 + 1013904223) >>> 0
      const noise = seed / 4294967296
      let tint = 1
      if (type === 'skin') {
        tint = 1 - noise * 0.035
      } else if (type === 'ink') {
        const sy = y / size + 0.006 * sin((x / size) * TAU)
        if ((sy > 0.305 && sy < 0.325) || (sy > 0.344 && sy < 0.357)) tint = 0.235 + 0.07 * noise
      } else {
        const seam = Math.min(Math.abs(x - 64), Math.abs(x - 192))
        const weave = (x + 2 * y) % 5 === 1 ? 0.079 : 0.004
        tint = 0.95 - 0.089 * noise - weave + 0.031 * sin(11 * x + sin(y * 0.07))
        if (seam < 2) tint *= 0.68
        if (seam === 3 && y % 3 !== 0) tint = 1
        if (y < 5 || y === 7) tint *= 0.68
      }
      const i = (y * size + x) * 4
      data[i] = data[i + 1] = data[i + 2] = Math.min(255, 255 * tint)
      data[i + 3] = 255
    }
  const map = new T.DataTexture(data, size, size)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Cut the garment around its local axis and gather it onto the limb. Diagonal
// ridges model tension, compressed folds accumulate around elbows and cuffs.
function garment(rows, kind, side, color, index) {
  const tee = kind === 'torso',
    jeans = kind === 'leg',
    bare = kind === 'skin'
  const count = tee ? 56 : jeans ? 32 : 28
  const steps = tee || jeans ? 70 : bare ? 28 : 44
  const positions = [],
    colors = [],
    uvs = [],
    faces = []
  const lo = rows[0][0],
    hi = rows.at(-1)[0]
  const base = new T.Color(color)
  const gaussian = (x, center, radius) => Math.exp(-(((x - center) / radius) ** 2))
  let row = 0
  for (let j = 0; j <= steps; j++) {
    const v = j / steps,
      y = lo + (hi - lo) * v
    while (row < rows.length - 2 && y > rows[row + 1][0]) row++
    const a = rows[row],
      b = rows[row + 1],
      f = (y - a[0]) / (b[0] - a[0])
    const w = lerp(a[1], b[1], f),
      d = lerp(a[2] ?? a[1], b[2] ?? b[1], f)
    const z0 = lerp(a[3] || 0, b[3] || 0, f)
    for (let i = 0; i <= count; i++) {
      const u = i / count,
        theta = u * TAU,
        x = sin(theta),
        z = cos(theta)
      let shade = 1,
        bulge = 0,
        offsetY = 0
      if (!bare) {
        const phase = theta * side + (tee ? index : side)
        const seam = gaussian(z, 0, 0.085)
        const longFold = sin(phase * 9 + sin(v * 5 + theta * 3)) + 0.61 * sin(phase * 13 + sin(v * 9 + theta))
        const bend = tee
          ? gaussian(v, 0.2, 0.18) + 0.6 * gaussian(v, 0.69, 0.21) * Math.abs(x)
          : jeans
            ? gaussian(y, -1, 0.23) + 1.14 * gaussian(y, -1.79, 0.24) + 0.65 * gaussian(y, -0.36, 0.2)
            : 0.95 * gaussian(v, 0.19, 0.15) + 0.75 * gaussian(v, 0.61, 0.16)
        const wave = sin(
          v * (tee ? 39 : jeans ? 70 : 29) + 3.1 * sin(phase + v * 7) + 1.8 * cos(phase * 3 + v * 6),
        )
        const ripple = cos(v * (tee ? 81 : jeans ? 100 : 49) + 1.9 * sin(phase * 2 + v * 3))
        const fold = (wave + 0.29 * ripple) * bend
        const crease = gaussian(wave, -0.86, 0.41) * bend
        bulge = 0.022 * longFold + (tee ? 0.035 : 0.039) * fold - 0.02 * crease - 0.011 * seam
        shade = 1 + 0.054 * longFold + 0.098 * fold - 0.21 * crease - 0.08 * seam
        // Stress lines fan out from the armpit and bunch behind the
        // flexed knee. Their recessed sides carry a soft contact shadow.
        const tension = tee
          ? gaussian(v, 0.44, 0.34) * Math.abs(x)
          : jeans
            ? gaussian(y, -1, 0.24) * Math.max(0, -z) + 0.74 * gaussian(y, -1.81, 0.17)
            : gaussian(v, 0.34, 0.24) * Math.abs(z)
        const strain = sin(v * (jeans ? 89 : 46) + x * z * side * 8 + 2.3 * sin(theta + v * 12))
        bulge += tension * (0.053 * strain - 0.041 * gaussian(strain, -1, 0.28))
        shade *= 1 + tension * (0.124 * strain - 0.29 * gaussian(strain, -1, 0.3))
        if (tee) {
          offsetY = (0.008 * sin(theta * 3 + 0.8) + 0.011 * cos(theta * 2)) * (1 - v)
          shade *= 1 - 0.46 * gaussian(y, 0.34, 0.16) * Math.abs(x) ** 5 - 0.38 * gaussian(y, 0.525, 0.031)
          shade *= 1 - 0.24 * gaussian(y, lo + 0.015, 0.008)
          if (index === 2) shade *= 1 - 0.63 * gaussian(y, 0.395, 0.097) * Math.max(0, -z)
        } else if (jeans) {
          shade *= 1 - 0.5 * gaussian(y, 0, 0.24) - 0.2 * gaussian(y, -2, 0.117)
          shade *= 1 - 0.41 * gaussian(y, -0.45, 0.56) * Math.max(0, -x * side)
          shade *= 1 - 0.18 * gaussian(y, -0.97, 0.12) * Math.max(0, -z)
          offsetY = 0.027 * cos(phase * 2 + 1.1) * gaussian(y, -1.94, 0.27)
          if (index !== 0) shade *= 1 - 0.37 * gaussian(y, -0.56, 0.185) * Math.max(0, x * side)
        } else shade *= 1 - 0.29 * gaussian(y, lo, 0.06) - 0.24 * Math.max(0, -x * side)
      } else {
        shade *=
          1 -
          0.52 * gaussian(y, index === 0 ? -0.74 : -0.45, 0.23) -
          0.23 * gaussian(y, -1, 0.14) * Math.max(0, z)
        bulge =
          0.021 * sin(theta * 4 + y * 3) +
          0.072 * gaussian(y, -1.32, 0.28) * gaussian(x, 0.53 * side, 0.33) +
          0.071 * gaussian(y, -0.59, 0.28) * Math.max(z, 0) +
          0.034 * gaussian(y, -1.68, 0.27) * cos(3 * theta + y * 2)
        shade *= 1 - 0.17 * gaussian(y, -1.02, 0.046) * Math.max(0, z)
      }
      positions.push(x * w * (1 + bulge), y + offsetY, z0 + z * d * (1 + bulge))
      uvs.push(u, v)
      shade = Math.max(0.18, shade)
      colors.push(base.r * shade, base.g * shade, base.b * shade)
      const k = j * (count + 1) + i
      if (i < count && j > 0) faces.push(k - count - 1, k - count, k, k, k - count, k + 1)
    }
  }
  const geo = panels(positions, uvs, faces)
  // UV seam must not interrupt the normals on the front of the shirt.
  const normals = geo.attributes.normal
  for (let j = 0; j <= steps; j++) {
    const a = j * (count + 1),
      b = a + count
    const n = V().fromBufferAttribute(normals, a).add(V().fromBufferAttribute(normals, b)).normalize()
    normals.setXYZ(a, n.x, n.y, n.z)
    normals.setXYZ(b, n.x, n.y, n.z)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  return geo
}

// Both IK frames already carry a segment length in their scale. They can
// directly deform a continuous knitted sleeve or trouser leg with two weights.
function drape(upper, lower, geo, texture = 'fabric') {
  const joints = [],
    weights = []
  for (let i = 0; i < geo.attributes.position.count; i++) {
    const t = smoothStep((-geo.attributes.position.getY(i) - 0.78) / 0.44)
    joints.push(0, 1, 0, 0)
    weights.push(1 - t, t, 0, 0)
  }
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  geo.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4))
  const materials = upper.parent.garmentMaterials
  if (!materials.has(texture))
    materials.set(
      texture,
      riderMaterial(
        {
          vertexColors: true,
          map: surfaceMap(texture),
          roughness: texture === 'fabric' ? 0.97 : 0.68,
        },
        texture === 'fabric' ? 'fabric' : 'skin',
      ),
    )
  const material = materials.get(texture)
  const mesh = new T.SkinnedMesh(geo, material)
  const skeleton = new T.Skeleton([upper, lower], [new T.Matrix4(), new T.Matrix4().makeTranslation(0, 1, 0)])
  mesh.bind(skeleton, new T.Matrix4())
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  upper.parent.add(mesh)
}

function skin(g, geo, map) {
  const m = new T.Mesh(
    geo,
    riderMaterial(
      { map, vertexColors: !!geo.attributes.color, roughness: 0.91 },
      geo.attributes.color ? 'fabric' : 'paint',
    ),
  )
  m.castShadow = m.receiveShadow = true
  g.add(m)
  return m
}
function screenPrint(color, accent, index) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#' + new T.Color(color).getHexString()
  ctx.fillRect(0, 0, 1024, 512)
  ctx.translate(512, 242)
  const paper = '#fff8df',
    black = '#141318',
    pop = '#' + new T.Color(accent).getHexString()
  function draw(c, d) {
    ctx.fillStyle = c
    ctx.fill(new Path2D(d))
  }
  // Each character has their own weathered silkscreen.
  if (index === 3 || index === 4) {
    ctx.rotate(-PI/2)
    if (index === 3) {
      for (const side of [-1,1]) {
        for(let i=-2;i<=2;i++)
          draw(pop,'M'+(side*139+i*17)+' -102 l-26 53 h9 l26 -53Z')
      }
      draw(black, 'M-170 -45 H170 V45 H-170Z')
      ctx.fillStyle = paper
      ctx.textAlign = 'center'
      ctx.font = 'italic 900 68px Arial,sans-serif'
      ctx.fillText('CLOCK OUT',0,22,306)
    } else {
      ctx.font = 'italic 900 97px Arial,sans-serif'
      ctx.textAlign = 'center'
      for(let i=5;i>=0;i--) {
        ctx.fillStyle = i === 0 ? paper : pop
        ctx.globalAlpha = 1 - i*.17
        ctx.fillText('ECHO', 14*i-40,26,300)
      }
      ctx.globalAlpha = 1
    }
  } else if (index === 1) {
    ctx.rotate(-0.13)
    ctx.strokeStyle = paper
    ctx.lineWidth = 5
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.ellipse(0, 0, 116, 36, (i * PI) / 4, 0, TAU)
      ctx.stroke()
    }
    draw(
      black,
      'M0 -143 L14 -27 L94 -86 L33 -12 L148 0 L34 10 L95 94 L16 36 L0 150 L-14 39 L-88 95 L-30 13 L-142 0 L-26 -9 L-98 -88 L-13 -27Z',
    )
    ctx.fillStyle = paper
    ctx.textAlign = 'center'
    ctx.font = '900 italic 82px Arial,sans-serif'
    ctx.fillText('NOVA', 0, 22)
  } else if (index === 2) {
    ctx.translate(0, 44)
    ctx.rotate(-0.12)
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = i === 0 ? pop : paper
      ctx.font = 'italic 900 87px Arial,sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('AXEL', i * 10, i * 69 + 28)
    }
  } else {
    ctx.rotate(-0.13)
    ctx.strokeStyle = pop
    ctx.lineWidth = 12
    ctx.beginPath()
    ctx.ellipse(0, -8, 129, 67, -0.5, 0, TAU)
    ctx.stroke()
    for (let i = 0; i < 2; i++) {
      draw(pop, 'M-89 10 L-166 -55 -129 -54 -177 -121 -91 -37 -126 -36Z')
      ctx.rotate(PI)
    }
    draw(black, 'M-88 -11 Q-93 -98 0 -99 Q94 -100 88 -8 L74 44 49 54 47 90 -42 90 -48 55 -77 41Z')
    draw(
      paper,
      'M-77 -9 Q-80 -84 0 -85 Q81 -86 77 -7 L62 36 37 44 34 78 15 78 11 54 9 78 -9 78 -11 53 -15 78 -33 78 -36 45 -64 36Z',
    )
    draw(
      black,
      'M-63 -28 L-13 -13 Q-6 26 -45 17 Q-70 10 -63 -28 M63 -28 L13 -13 Q6 26 45 17 Q70 10 63 -28 M0 12 L10 34 -10 34Z',
    )
    draw(pop, 'M-8 -116 L33 -118 2 -85 27 -87 -19 -40 -4 -74 -34 -70Z')
    ctx.textAlign = 'center'
    ctx.font = 'italic 900 40px Arial, sans-serif'
    ctx.fillStyle = index === 1 ? black : paper
    ctx.fillText(['HARD FLIP', 'NOVA', 'AXEL'][index], 0, 134)
  }
  ctx.resetTransform()
  let seed = 31
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296
  ctx.fillStyle = '#05000077'
  ctx.fillRect(0, 495, 1024, 3)
  ctx.setLineDash([5, 4])
  ctx.lineWidth = 1
  ctx.strokeStyle = '#ffffff55'
  for (const y of [492, 499]) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(canvas.width, y)
    ctx.stroke()
  }
  const pigment = '#' + new T.Color(color).getHexString()
  for (let j = 0; j < 17000; j++) {
    ctx.fillStyle = j % 4 === 0 ? pigment : rand() > 0.5 ? '#ffeedd17' : '#00000021'
    ctx.fillRect(rand() * 1024, rand() * 512, 1 + rand() * 3, 1 + rand() * 2)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
function buildDeck(g, c, index) {
  const p = [],
    uv = [],
    idx = []
  for (let j = 0; j <= 36; j++) {
    const z = 0.47 * sin((j / 36 - 0.5) * PI),
      w = 0.123 * Math.sqrt(1 - Math.max(0, (Math.abs(z) - 0.355) / 0.115) ** 2)
    for (let i = 0; i <= 8; i++) {
      const x = (i / 4 - 1) * w
      p.push(x, 0.089 + Math.max(Math.abs(z) - 0.305, 0) ** 1.5 * 0.92 + x * x * 0.44, z)
      uv.push(0.5 + z / 0.94, 0.5 + x / 0.246)
      const k = j * 9 + i
      if (i * j) idx.push(k - 10, k - 9, k, k - 10, k, k - 1)
    }
  }
  if (typeof document !== 'undefined') skin(g, panels(p, uv, idx), deckPrint(index,c.deck))
  else part(g, panels(p, uv, idx), c.deck)
  g.finish = 'grip'
  part(g, panels(p, uv, idx.slice().reverse()).translate(0, 0.015, 0), 0x24252a)
  gripCuts(index, c.accent, 0xe8d4ab, (tint, points) => {
    const outline = points.map(([x,z]) => new T.Vector2(x/1000,-z/1000))
    const cut = new T.ShapeGeometry(new T.Shape(outline)).rotateX(-PI/2)
    const pos = cut.attributes.position
    for (let j=0; j<pos.count; j++) pos.setY(j,.1054+.44*pos.getX(j)**2)
    cut.computeVertexNormals()
    part(g,cut,tint)
  })
  g.finish = 'paint'
  for (const s of [-1, 1]) {
    const edge = []
    for (let j = 0; j <= 36; j++) {
      const k = (j * 9 + (s === 1 ? 8 : 0)) * 3
      edge.push([p[k], p[k + 1] + 0.007, p[k + 2]])
    }
    // Alternating maple veneers and the dyed centre ply follow the
    // concavity, including the taper at the nose and tail.
    const veneers = [
      [-0.007, -0.003, 0xb87844],
      [-0.003, 0.0005, c.accent],
      [0.0005, 0.005, 0xe4ad71],
      [0.005, 0.008, 0x302d2b],
    ]
    for (const [bottom, top, tint] of veneers) {
      const side = [],
        coords = [],
        faces = []
      edge.forEach(([x, y, z], i) => {
        side.push(x, y + bottom, z, x, y + top, z)
        coords.push(i, 0, i, 1)
        const k = i * 2
        if (i) faces.push(k - 2, k - 1, k, k, k - 1, k + 1)
      })
      part(g, panels(side, coords, s > 0 ? faces : faces.reverse()), tint)
    }
    const z = s * 0.283
    box(g, 0x403c3b, 0, 0.086, z, 0.074, 0.008, 0.082, 0.003)
    box(g, steel, 0, 0.078, z, 0.068, 0.012, 0.076, 0.004)
    post(g, steel, 0, 0.058, z + s * 0.011, 0.022, 0.043, s * 0.36)
    post(g, c.accent, 0, 0.059, z - s * 0.017, 0.018, 0.018)
    post(g, steel, 0, 0.038, z, 0.015, 0.217, 0, PI / 2)
    for (const t of [-1, 1]) {
      part(g, new T.CylinderGeometry(0.014, 0.023, 0.066, 12), steel, t * 0.034, 0.04, z, 0, 0, (-t * PI) / 2)
      const tire = [
        [0.013, -0.02],
        [0.031, -0.02],
        [0.036, -0.018],
        [0.038, -0.014],
        [0.038, 0.014],
        [0.036, 0.018],
        [0.03, 0.02],
        [0.02, 0.02],
        [0.014, 0.017],
        [0.013, 0.012],
      ].map(([r, h]) => new T.Vector2(r, h))
      part(g, new T.LatheGeometry(tire, 24), 0xe3dbc5, t * 0.099, 0.038, z, 0, 0, (-t * PI) / 2)
      part(g, new T.TorusGeometry(0.025, 0.0018, 5, 22), c.accent, t * 0.119, 0.038, z, 0, PI / 2)
      post(g, ink, t * 0.116, 0.038, z, 0.015, 0.004, 0, PI / 2)
      post(g, steel, t * 0.119, 0.038, z, 0.01, 0.006, 0, PI / 2)
      post(g, ink, t * 0.122, 0.038, z, 0.005, 0.002, 0, PI / 2)
      for (const d of [-1, 1]) {
        post(g, steel, t * 0.03, 0.105, z + 0.024 * d, 0.005, 0.002)
        post(g, ink, t * 0.03, 0.106, z + 0.024 * d, 0.002, 0.001)
      }
    }
  }
  for (const t of [-1, 1]) {
    box(g, c.accent, t * 0.061, 0.108, 0.18, 0.122, 0.002, 0.012, 0, 0, 0, t * 0.047)
    box(g, white, t * 0.061, 0.108, 0.16, 0.122, 0.002, 0.003, 0, 0, 0, t * 0.047)
  }
}

// Curved tapered locks with a broken silhouette rather than a solid haircap.
function locks(g, color, index) {
  g.finish = 'hair'
  const braids = index === 1,
    count = braids ? 21 : 56,
    length = braids ? 28 : 9
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU
    const x = sin(a),
      z = cos(a)
    const end =
      (index === 2 ? 0.008 : -0.023) +
      0.016 * sin(i * 13) +
      (z > 0 ? (index === 2 ? 0.047 : 0.09) : 0.047) * z
    const pos = [],
      uv = [],
      faces = []
    const pigment = new T.Color(color).multiplyScalar(0.79 + 0.33 * sin(i * 7.3))
    const posAt = (t) => {
      const curl = sin(t * 4.9 + i * 0.33)
      if (braids) {
        const swing = sin(t * 4.1) * 0.145
        return [
          x * (0.066 + 0.043 * sin(t * 3)) + 0.028 * curl * t,
          0.207 + 0.053 * sin(6.2 * t) - 0.32 * t - 0.104 * t * t * (0.51 + 0.59 * cos(i * 13)),
          -0.117 + z * 0.059 - swing * 0.74 - 0.182 * t + 0.023 * t * sin(i * 8),
        ]
      }
      const drift = 0.008 * t * t + 0.008 * curl
      return [
        x * (0.099 + drift) + 0.009 * sin(7 * t + a * 5),
        lerp(index === 2 ? 0.064 : 0.089, end, t) - 0.023 * t * t * Math.max(-z, 0),
        z * (0.109 + drift) - 0.007 * t - 0.003 * t * t - 0.017 * sin(7 * t + a) * t,
      ]
    }
    for (let j = 0; j <= length; j++) {
      const t = j / length,
        [x0, y0, z0] = posAt(t)
      for (let k = 0; k <= 6; k++) {
        const p = (TAU * k) / 6
        const r = braids
          ? 0.017 * (1 - 0.32 * t) * (0.94 + 0.18 * sin(64 * t + p * 2 + i))
          : 0.016 * (0.98 + 0.31 * cos(i)) * Math.min(1, 2.24 * (1 - t))
        pos.push(x0 + sin(p) * r, y0, z0 + cos(p) * r)
        uv.push(k / 6, t)
        const h = j * 7 + k
        if (k < 6 && j) faces.push(h - 7, h, h - 6, h, h + 1, h - 6)
      }
    }
    part(g, panels(pos, uv, faces), pigment)
    if (!braids && end < 0.057) {
      // Tapered stray strands break up the hairline along the ears and neck.
      for (let h = -1; h <= 1; h++) {
        const pos = [],
          uv = [],
          faces = []
        for (let j = 0; j <= 8; j++) {
          const t = j / 8,
            [px, py, pz] = posAt(t)
          const offset = 0.011 + 0.006 * sin(5 * t + i + h) + 0.004 * h
          for (const edge of [-1, 1]) {
            const d = h * 0.007 + edge * 0.0027 * (1 - t)
            pos.push(px + x * offset + z * d, py - t * 0.017, pz + z * offset - x * d)
            uv.push(edge, t)
          }
          const k = 2 * j
          if (j) faces.push(k - 2, k, k - 1, k - 1, k, k + 1)
        }
        part(g, panels(pos, uv, faces), pigment.clone().multiplyScalar(1.27 + 0.36 * h))
      }
    }
    if (braids && i % 4 === 0) {
      const [x0, y0, z0] = posAt(1)
      post(g, 0xbd8227, x0, y0 + 0.006, z0, 0.012, 0.021)
    }
  }
}
function buildHead(g, c, index) {
  const { skin, hair, lip } = c
  sculptFace(g, c, index, part)
  const cheek = new T.Color(skin).multiplyScalar(0.87)
  for (const s of [-1, 1]) {
    g.finish = 'skin'
    oval(g, cheek, s * 0.095, -0.004, -0.003, 0.013, 0.031, 0.017, 0.24)
    oval(g, lip, s * 0.105, -0.003, 0, 0.003, 0.017, 0.01)
    cable(g, skin, 0.004, [
      [s * 0.103, -0.021, 0.007],
      [s * 0.109, -0.005, -0.011],
      [s * 0.107, 0.021, -0.014],
      [s * 0.104, 0.024, 0.003],
      [s * 0.101, 0.009, 0.011],
    ])
    oval(g, skin, s * 0.106, -0.006, 0.01, 0.004, 0.007, 0.004)
    g.finish = 'metal'
    if (index === 1)
      part(g, new T.TorusGeometry(0.023, 0.003, 6, 15), 0xffc453, 0.108 * s, -0.045, 0.005, 0, 0.8 * s)
    if (index === 2) {
      post(g, steel, s * 0.11, -0.021, 0.005, 0.012, 0.012, 0, PI / 2)
      post(g, ink, s * 0.114, -0.021, 0.005, 0.009, 0.016, 0, PI / 2)
    }
  }
  g.finish = 'hair'
  part(g, new T.SphereGeometry(1, 28, 17).scale(0.11, 0.114, 0.122), hair, 0, 0.093, -0.017)
  let hairPivot
  if (index === 1) {
    hairPivot = joint(g, 0, 0.206, -0.125)
    locks(joint(hairPivot, 0, -0.206, 0.125), hair, index)
  } else locks(g, hair, index)
  if (index === 1) {
    part(g, new T.SphereGeometry(1, 28, 16).scale(0.115, 0.118, 0.111), hair, 0, 0.107, -0.052)
    for (let j = 0; j <= 26; j++) {
      const a = (j / 26 - 0.5) * 2.93
      const x = sin(a),
        z = cos(a)
      const pigment = new T.Color(hair).multiplyScalar(1.3 + 0.61 * sin(13 * j))
      cable(g, pigment, 0.006 + 0.002 * sin(8 * j), [
        [0.093 * x, 0.017 + 0.066 * z, 0.085 * z],
        [0.109 * x, 0.063 + 0.059 * z, 0.101 * z - 0.007],
        [0.106 * x, 0.104 + 0.067 * z, 0.086 * z - 0.016],
        [0.094 * x, 0.151 + 0.059 * z, 0.041 * z - 0.04],
        [0.071 * x, 0.192 + 0.033 * z, -0.102],
      ])
    }
    oval(g, hair, 0, 0.19, -0.125, 0.078, 0.054, 0.074)
    post(g, 0xdba443, 0, 0.18, -0.121, 0.078, 0.016, -0.35)
    for (const s of [-1, 1])
      cable(g, hair, 0.009, [
        [0.04 * s, 0.168, 0.085],
        [0.093 * s, 0.055, 0.066],
        [0.11 * s, -0.048, 0.076],
      ])
  } else {
    g.finish = 'fabric'
    if (index === 0) {
      part(
        g,
        profile(
          [
            [0.077, 0.121, 0.132],
            [0.079, 0.126, 0.139],
            [0.087, 0.126, 0.14],
            [0.145, 0.127, 0.144],
            [0.195, 0.105, 0.119],
            [0.225, 0.046, 0.057],
            [0.228, 0],
          ],
          32,
        ),
        ink,
      )
      part(g, new T.SphereGeometry(1, 28, 9).scale(0.119, 0.011, 0.097), ink, 0, 0.092, -0.154, -0.08)
      for (const radius of [0.106, 0.112]) {
        const seam = []
        for (let j = -9; j <= 9; j++) {
          const a = (j * PI) / 19
          seam.push([radius * sin(a), 0.098 - 0.008 * cos(a), -0.154 - (radius - 0.022) * cos(a)])
        }
        cable(g, 0x37363a, 0.001, seam)
      }
      post(g, 0x444247, 0, 0.23, 0, 0.013, 0.008)
      for (let k = 0; k < 6; k++) {
        const a = (TAU * k) / 6
        cable(g, 0x2e2b30, 0.002, [
          [0.128 * sin(a), 0.084, 0.144 * cos(a)],
          [0.127 * sin(a), 0.146, 0.144 * cos(a)],
          [0.105 * sin(a), 0.195, 0.12 * cos(a)],
          [0.048 * sin(a), 0.225, 0.058 * cos(a)],
          [0, 0.228, 0],
        ])
      }
      for (let k = 0; k < 3; k++)
        box(g, k === 1 ? white : c.accent, (k - 1) * 0.016, 0.141, -0.144, 0.01, 0.024, 0.004, 0, 0, 0, -0.28)
      box(g, 0x343038, 0, 0.102, 0.141, 0.09, 0.034, 0.009, 0.003)
      for (let i = -2; i <= 2; i++) post(g, ink, i * 0.016, 0.101, 0.145, 0.004, 0.005, PI / 2)
    } else {
      part(
        g,
        profile(
          [
            [0.07, 0.128, 0.139],
            [0.155, 0.127, 0.138],
            [0.171, 0.128, 0.135, -0.003],
            [0.191, 0.119, 0.123, -0.011],
            [0.22, 0.11, 0.111, -0.02],
            [0.259, 0.054, 0.06, -0.039],
            [0.266, 0, 0, -0.042],
          ],
          36,
        ),
        c.accent,
      )
      part(
        g,
        profile(
          [
            [0.055, 0.121, 0.13],
            [0.062, 0.138, 0.147],
            [0.125, 0.137, 0.145],
            [0.134, 0.12, 0.13],
          ],
          48,
        ),
        c.accent,
      )
      for (let i = 0; i < 82; i++) {
        const a = (i * TAU) / 82
        part(
          g,
          new T.CylinderGeometry(0.0028, 0.0036, 0.062, 5),
          0x9abb3f,
          0.137 * sin(a),
          0.094,
          0.146 * cos(a),
        )
      }
      box(g, ink, 0, 0.091, 0.148, 0.047, 0.036, 0.007)
      box(g, white, 0, 0.091, 0.152, 0.026, 0.007, 0.003, 0, 0, 0, 0.18)
    }
  }
  return hairPivot
}

function buildTorso(body, c, index) {
  const { shirt, skin: skinTone, pants, seam, accent } = c
  const hoodie = index === 2
  const waist = index === 1 ? 0.17 : 0.24
  const hem = index === 1 ? 0.086 : -0.046
  const hemDepth = index === 1 ? 0.144 : 0.195
  const cloth = garment(
    [
      [hem, waist, hemDepth, -0.008],
      [hem + 0.014, waist + 0.006, hemDepth + 0.004, -0.008],
      [hem + 0.032, waist - 0.001, hemDepth - 0.003, -0.009],
      [0.15, index === 1 ? 0.156 : 0.199, 0.133, -0.018],
      [0.24, 0.191, 0.148, 0.001],
      [0.392, 0.222, 0.143, 0.009],
      [0.463, 0.231, 0.123],
      [0.501, 0.178, 0.108],
      [0.525, 0.084, 0.091],
      [0.53, 0, 0],
    ],
    'torso',
    1,
    0xffffff,
    index,
  )
  let top
  if (typeof document !== 'undefined') {
    // The shoulders stay anchored. The front hem lifts over the thighs when
    // crouching, and a second small displacement lets the loose back billow.
    const position = cloth.attributes.position
    const rise = position.clone(),
      flap = position.clone()
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      const hemWeight = clamp((0.25 - y) / 0.28) ** 2
      const lift = clamp((0.248 - y) / 0.289) * clamp((z + 0.123) * 6.3)
      rise.setXYZ(i, x * (1 + 0.083 * lift), y + lift * 0.216, z + 0.038 * lift)
      flap.setXYZ(
        i,
        x + 0.007 * hemWeight * sin(30 * z),
        y + 0.014 * hemWeight * cos(25 * x),
        z - 0.033 * hemWeight,
      )
    }
    cloth.morphAttributes.position = [rise, flap]
    top = skin(body, cloth, screenPrint(shirt, accent, index))
    top.material.side = T.DoubleSide
  } else part(body, cloth, shirt)
  body.finish = 'skin'
  post(body, skinTone, 0, 0.541, 0.025, 0.063, 0.155)
  body.finish = 'fabric'
  part(body, new T.TorusGeometry(0.084, 0.014, 7, 20), hoodie ? 0x523174 : ink, 0, 0.521, 0.007, PI / 2)
  if (hoodie) {
    part(
      body,
      profile(
        [
          [0.322, 0.03, 0.018, -0.159],
          [0.34, 0.093, 0.034, -0.158],
          [0.376, 0.139, 0.041, -0.145],
          [0.411, 0.147, 0.058, -0.128],
          [0.44, 0.16, 0.079, -0.1],
          [0.493, 0.145, 0.082, -0.093],
          [0.548, 0.115, 0.061, -0.075],
          [0.559, 0.102, 0.048, -0.075],
        ],
        24,
      ),
      0x553877,
    )
    for (const s of [-1, 1])
      cable(body, 0x61417f, 0.012, [
        [s * 0.1, 0.54, -0.04],
        [s * 0.127, 0.486, -0.146],
        [s * 0.112, 0.41, -0.172],
        [s * 0.039, 0.365, -0.192],
        [0, 0.36, -0.196],
      ])
    for (const s of [-1, 1]) {
      cable(body, white, 0.006, [
        [0.058 * s, 0.513, 0.087],
        [0.066 * s, 0.455, 0.128],
        [0.069 * s, 0.304, 0.154],
      ])
      post(body, ink, 0.069 * s, 0.3, 0.154, 0.008, 0.025)
    }
    box(body, 0x553979, 0, 0.123, 0.11, 0.261, 0.129, 0.045, 0.032)
  } else {
    cable(body, index ? 0xffc453 : steel, 0.005, [
      [-0.077, 0.535, 0.028],
      [-0.065, 0.48, 0.108],
      [0, 0.411, 0.142],
      [0.065, 0.48, 0.108],
      [0.077, 0.535, 0.028],
    ])
    box(body, index ? 0xffc453 : steel, 0, 0.412, 0.143, 0.018, 0.031, 0.007)
  }
  box(body, index === 1 ? ink : accent, 0.111, 0.385, 0.132, 0.079, 0.024, 0.006, 0, 0, 0.3, 0.16)
  box(body, white, 0.116, 0.358, 0.129, 0.064, 0.009, 0.006, 0, 0, 0.3, 0.16)
  oval(body, pants, 0, 0.004, 0, 0.183, 0.133, 0.122)
  part(
    body,
    profile([
      [0.026, 0.18, 0.126],
      [0.069, 0.172, 0.122],
    ]),
    ink,
  )
  if (index === 1) box(body, steel, 0, 0.044, 0.127, 0.073, 0.042, 0.015)
  if (index === 1) {
    body.finish = 'skin'
    part(
      body,
      profile(
        [
          [0.033, 0.159, 0.114],
          [0.063, 0.155, 0.113],
          [0.094, 0.14, 0.118],
          [0.139, 0.139, 0.119],
        ],
        26,
      ),
      skinTone,
    )
    body.finish = 'fabric'
    for (const sign of [-1, 1]) {
      box(body, seam, sign * 0.103, 0.045, -0.101, 0.019, 0.063, 0.016, 0.004, 0, -sign * 0.62)
      box(body, seam, sign * 0.162, 0.045, -0.041, 0.017, 0.061, 0.021, 0.004, 0, -sign * 1.23)
    }
    for (const s of [-1, 1])
      box(body, seam, 0.089 * s, -0.012, -0.095, 0.109, 0.098, 0.022, 0.01, 0, -0.42 * s)
  }
  if (index === 0) {
    cable(body, steel, 0.006, [
      [-0.166, 0.009, -0.042],
      [-0.219, -0.116, 0.002],
      [-0.197, -0.152, 0.084],
      [-0.134, 0.007, 0.121],
    ])
  }
  return top
}
function buildLeg(upper, lower, foot, c, s, index) {
  const { pants, seam, shoe, accent } = c
  drape(
    upper,
    lower,
    garment(
      [
        [-2.034, 0.063, 0.068, 0.01],
        [-2.006, 0.094, 0.093, 0.018],
        [-1.95, 0.097, 0.097, 0.014],
        [-1.91, 0.107, 0.103, 0.008],
        [-1.84, 0.096, 0.094, 0.001],
        [-1.78, 0.09, 0.089, -0.006],
        [-1.714, 0.103, 0.104, 0.001],
        [-1.61, 0.096, 0.099],
        [-1.34, 0.095, 0.108, -0.011],
        [-1.16, 0.089, 0.092, -0.007],
        [-1.025, 0.106, 0.111, 0.01],
        [-0.915, 0.102, 0.11, 0.01],
        [-0.756, 0.105, 0.107, -0.004],
        [-0.35, 0.115, 0.124],
        [-0.083, 0.112, 0.12],
        [0.06, 0.092, 0.092],
        [0.13, 0.059, 0.058],
        [0.148, 0.008],
      ],
      'leg',
      s,
      pants,
      index,
    ),
  )
  // Heavy twin-needle seam, then the pocket welt.
  for (const sign of [-1, 1]) {
    cable(upper, seam, 0.0022, [
      [s * 0.101, -0.057, sign * 0.008],
      [s * 0.112, -0.28, sign * 0.008],
      [s * 0.108, -0.57, 0.004 + sign * 0.008],
      [s * 0.105, -0.8, -0.004 + sign * 0.008],
    ])
    cable(lower, seam, 0.0022, [
      [s * 0.097, -0.13, sign * 0.008],
      [s * 0.096, -0.34, -0.011 + sign * 0.008],
      [s * 0.096, -0.57, sign * 0.008],
      [s * 0.092, -0.72, sign * 0.008],
    ])
  }
  if (index > 0) {
    box(upper, seam, s * 0.107, -0.567, 0, 0.047, 0.295, 0.16, 0.012)
    box(upper, pants, s * 0.127, -0.464, 0, 0.022, 0.114, 0.171, 0.01)
    box(upper, index === 2 ? accent : ink, s * 0.14, -0.467, 0, 0.003, 0.053, 0.047)
  } else {
    box(upper, seam, s * 0.098, -0.235, -0.038, 0.008, 0.146, 0.013, 0, 0.18 * s, 0, -0.06 * s)
    box(lower, seam, s * 0.103, -0.906, 0, 0.004, 0.048, 0.063)
  }
  // Shoe contours fan out at the metatarsals, then tuck beneath the toe.
  // Cross sections run along the length of the shoe instead of up the leg.
  foot.finish = 'suede'
  const stripe = index === 1 ? 0x37475c : 0xd9d8cd
  const sole = index === 1 ? 0xcbb693 : 0xe6e2d2
  const contour = [
    [-0.113, 0, 0.014],
    [-0.111, 0.025, 0.012],
    [-0.101, 0.049, 0.006],
    [-0.079, 0.059, 0.004],
    [-0.026, 0.059, 0.004],
    [0.015, 0.057, 0.004],
    [0.061, 0.063, 0.004],
    [0.111, 0.065, 0.005],
    [0.148, 0.06, 0.01],
    [0.17, 0.048, 0.014],
    [0.184, 0.03, 0.023],
    [0.19, 0, 0.029],
  ]
  const layers = [
    [0, 0.005, ink],
    [0.005, 0.026, sole],
    [0.026, 0.029, 0xa19c8b],
    [0.029, 0.035, sole],
  ]
  for (const [lo, hi, clr] of layers) {
    const pos = [],
      uv = [],
      idx = []
    for (let j = 0; j < contour.length; j++) {
      const [z, w, y] = contour[j]
      for (const [x, h] of [
        [w, 0],
        [w, 1],
        [-w, 1],
        [-w, 0],
      ]) {
        pos.push(x, y + (h ? hi : lo), z)
        uv.push(x, h)
      }
      if (j)
        for (let k = 0; k < 4; k++) {
          const a = j * 4 + k,
            b = j * 4 + ((k + 1) % 4)
          idx.push(a - 4, b - 4, a, a, b - 4, b)
        }
    }
    part(foot, panels(pos, uv, idx), clr)
  }
  part(
    foot,
    profile(
      [
        [-0.111, 0.022, 0.018, -0.06],
        [-0.097, 0.049, 0.047, -0.077],
        [-0.072, 0.058, 0.061, -0.091],
        [-0.044, 0.059, 0.063, -0.093],
        [0.015, 0.057, 0.052, -0.08],
        [0.056, 0.063, 0.044, -0.077],
        [0.099, 0.064, 0.03, -0.063],
        [0.144, 0.058, 0.026, -0.062],
        [0.169, 0.048, 0.022, -0.063],
        [0.182, 0.03, 0.015, -0.064],
        [0.189, 0.005, 0.006, -0.063],
      ],
      18,
    ),
    shoe,
    0,
    0,
    0,
    PI / 2,
  )
  const lighter = new T.Color(shoe).multiplyScalar(index === 1 ? 0.76 : 1.56)
  box(foot, lighter, 0, 0.106, 0.053, 0.078, 0.029, 0.118, 0.01, 0.39)
  for (let j = 0; j < 4; j++) {
    const y = 0.099 + j * 0.009,
      z = 0.097 - j * 0.021
    for (const side of [-1, 1]) {
      cable(foot, stripe, 0.0036, [
        [side * 0.037, y - 0.008, z],
        [0, y + 0.004, z - 0.008],
        [-side * 0.036, y, z - 0.016],
      ])
    }
  }
  for (const side of [-1, 1]) {
    for (let j = 0; j < 4; j++) {
      const y = 0.099 + j * 0.009,
        z = 0.097 - j * 0.021
      part(
        foot,
        new T.TorusGeometry(0.004, 0.0014, 4, 8),
        steel,
        side * 0.037,
        y - 0.006,
        z,
        -1.18,
        0,
        side * 0.37,
      )
    }
    cable(foot, lighter, 0.002, [
      [side * 0.058, 0.046, -0.077],
      [side * 0.058, 0.081, -0.065],
      [side * 0.052, 0.102, -0.043],
      [side * 0.05, 0.11, -0.012],
    ])
    cable(foot, stripe, 0.0013, [
      [side * 0.06, 0.04, -0.059],
      [side * 0.061, 0.065, -0.048],
      [side * 0.058, 0.085, -0.027],
      [side * 0.056, 0.092, -0.005],
    ])
    for (let j = 0; j < 8; j++)
      box(foot, 0x71685b, side * 0.062, 0.033, 0.065 + j * 0.01, 0.003, 0.001, 0.006)
    cable(foot, stripe, 0.0037, [
      [side * 0.061, 0.057, 0.081],
      [side * 0.06, 0.073, 0.046],
      [side * 0.054, 0.073, 0.014],
      [side * 0.056, 0.086, -0.04],
    ])
    cable(foot, lighter, 0.003, [
      [side * 0.061, 0.04, 0.108],
      [side * 0.061, 0.068, 0.099],
      [side * 0.041, 0.086, 0.108],
      [0, 0.089, 0.117],
    ])
    box(foot, accent, side * 0.055, 0.079, -0.049, 0.006, 0.01, 0.022)
  }
  box(foot, accent, 0, 0.067, -0.109, 0.049, 0.017, 0.004)
}
function buildArm(upper, lower, hand, c, s, index) {
  const { skin, shirt } = c
  const hoodie = index === 2
  if (!hoodie) {
    drape(
      upper,
      lower,
      garment(
        [
          [-2.01, 0.031, 0.026],
          [-1.83, 0.032, 0.03],
          [-1.56, 0.038, 0.042],
          [-1.27, 0.047, 0.052, -0.005],
          [-1.19, 0.049, 0.05, -0.004],
          [-1.04, 0.043, 0.043, -0.004],
          [-0.98, 0.042, 0.044, -0.009],
          [-0.91, 0.042, 0.043, -0.004],
          [-0.74, 0.046, 0.051],
          [-0.45, 0.053, 0.057],
          [-0.18, 0.058, 0.058],
        ],
        'skin',
        s,
        skin,
        index,
      ),
      index === 0 && s > 0 ? 'ink' : 'skin',
    )
  }
  const edge = hoodie ? -1.97 : index === 1 ? -0.57 : -0.86
  const cuff = hoodie
    ? [
        [edge, 0.041],
        [edge + 0.095, 0.048],
        [edge + 0.144, 0.071],
        [-1.76, 0.074],
        [-1.59, 0.071],
        [-1.36, 0.077],
        [-1.02, 0.075],
        [-0.9, 0.087],
      ]
    : [
        [edge, 0.015],
        [edge + 0.04, 0.087],
        [edge + 0.086, 0.091],
      ]
  drape(
    upper,
    lower,
    garment(
      [...cuff, [-0.335, 0.091], [-0.09, 0.084], [0.056, 0.078], [0.166, 0.062], [0.224, 0.018]],
      'sleeve',
      s,
      shirt,
      index,
    ),
  )
  if (!hoodie) {
    if (s < 0) {
      post(lower, ink, 0, -0.819, 0, 0.039, 0.129)
      post(lower, c.accent, 0, -0.715, 0, 0.04, 0.038)
      box(lower, steel, -0.038, -0.813, 0.001, 0.011, 0.098, 0.029, 0.004)
    }
  } else post(lower, 0x553877, 0, -0.91, 0, 0.046, 0.18)
  // Articulated fingers with slightly staggered knuckles and relaxed curl.
  hand.finish = 'skin'
  part(
    hand,
    profile(
      [
        [-0.083, 0.011, 0.009, 0.003],
        [-0.076, 0.031, 0.014, 0.002],
        [-0.066, 0.038, 0.017, 0.001],
        [-0.047, 0.039, 0.02],
        [-0.023, 0.037, 0.022],
        [-0.005, 0.031, 0.024],
        [0.014, 0.03, 0.024],
        [0.021, 0.023, 0.017],
      ],
      16,
    ),
    skin,
  )
  const nail = new T.Color(skin).lerp(new T.Color(0xe9b8a3), 0.26)
  for (let j = 0; j < 4; j++) {
    const x = (1.5 - j) * 0.018 * s,
      length = [0.071, 0.078, 0.073, 0.058][j]
    const y = -0.069 + 0.004 * Math.abs(j - 1)
    const radius = [0.0098, 0.0103, 0.0097, 0.0086][j]
    const curl = 0.017 + j * 0.004
    const rows = [
      [0, 0, 0],
      [0.055, 0.69, 0.81],
      [0.18, 0.87, 0.98],
      [0.31, 0.83, 1.01],
      [0.46, 0.99, 0.98],
      [0.61, 0.96, 0.89],
      [0.8, 1.03, 1.06],
      [1, 1.12, 1.08],
      [1.17, 0.8, 0.82],
    ].map(([t, w, d]) => [
      y + (t - 1) * length,
      radius * w,
      radius * d,
      curl * (1 - t) ** 2,
      x * (1 + 0.18 * (1 - t)),
    ])
    part(hand, profile(rows, 9), skin)
    oval(hand, nail, x * 1.15, y - length * 0.89, curl * 0.77 - 0.006, 0.0058, 0.008, 0.0017, -0.57)
  }
  part(
    hand,
    profile(
      [
        [-0.087, 0.002, 0.002, 0.04, s * 0.049],
        [-0.083, 0.009, 0.007, 0.037, s * 0.05],
        [-0.069, 0.011, 0.011, 0.029, s * 0.049],
        [-0.056, 0.012, 0.013, 0.022, s * 0.045],
        [-0.043, 0.014, 0.014, 0.016, s * 0.039],
        [-0.025, 0.016, 0.014, 0.01, s * 0.031],
        [-0.009, 0.009, 0.009, 0.005, s * 0.02],
      ],
      11,
    ),
    skin,
  )
}
// Flex the fingers around the deck's bevel in two stages, including the
// fingernails. The thumb opposes them on the top of the grip tape.
function gripTarget(hand) {
  const mesh = hand.children.find((child) => child.isMesh)
  const geo = mesh.geometry
  const pos = geo.attributes.position,
    closed = pos.clone()
  const xAxis = V(1, 0, 0)
  for (let i = 0; i < pos.count; i++) {
    const point = V().fromBufferAttribute(pos, i)
    if (point.y > -0.066) continue
    if (Math.abs(point.x) > 0.039 && point.z > 0.017) {
      point.z += 0.008 * smoothStep((-point.y - 0.066) / 0.021)
    } else {
      const bend = (y, z, amount) => {
        if (point.y >= y) return
        const hinge = V(0, y, z)
        point.sub(hinge).applyAxisAngle(xAxis, -amount).add(hinge)
      }
      bend(-0.112, 0.009, 0.82)
      bend(-0.089, 0.002, 0.52)
    }
    closed.setXYZ(i, point.x, point.y, point.z)
  }
  geo.morphAttributes.position = [closed]
  mesh.updateMorphTargets()
  return mesh.morphTargetInfluences
}

function assemble(root) {
  const material = riderMaterial({ vertexColors: true, roughness: 0.84 })
  const nodes = []
  root.traverse((o) => {
    if (o.parts) nodes.push(o)
  })
  for (const o of nodes) {
    if (o.parts.length) {
      const mesh = new T.Mesh(mergeGeometries(o.parts), material)
      mesh.castShadow = mesh.receiveShadow = true
      o.add(mesh)
      for (const part of o.parts) part.dispose()
    }
    delete o.parts
  }
}

// Analytic two-bone IK keeps soles fixed on deck through compression and carving.
// Bend direction specifies the preferred side for the knee or elbow.
function aim(joint, a, b, side, twistLimit) {
  const y = a.clone().sub(b)
  const height = y.length()
  y.normalize()
  const x = side.clone().addScaledVector(y, -side.dot(y)).normalize()
  joint.position.copy(a)
  joint.scale.y = height
  const rotation = twistLimit ? new T.Quaternion() : joint.quaternion
  rotation.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)))
  if (twistLimit) {
    // As an arm sweeps past the shoulder line its projected seam can
    // reverse. Transport the previous frame along the bone first, then
    // let the sleeve twist without disturbing either joint position.
    const previous = V(0, 1, 0).applyQuaternion(joint.quaternion)
    joint.quaternion.premultiply(new T.Quaternion().setFromUnitVectors(previous, y))
    joint.quaternion.rotateTowards(rotation, twistLimit)
  }
}
// A single hinge axis for both bones keeps the trouser seams continuous
// across bent knees. Solve the two different bone lengths with the cosine rule.
function solve(limb, a, b, pole, side, upper, lower, twistLimit) {
  const axis = b.clone().sub(a)
  const span = Math.max(0.001, axis.length())
  axis.normalize()
  const bend = pole.addScaledVector(axis, -pole.dot(axis)).normalize()
  const along = (upper * upper - lower * lower + span * span) / (2 * span)
  const joint = a
    .clone()
    .addScaledVector(axis, along)
    .addScaledVector(bend, Math.sqrt(Math.max(0, upper * upper - along * along)))
  const hinge = bend.cross(axis)
  if (limb.hand) hinge.negate()
  // The seam runs along the hinge. Allow the forearm to rotate with the wrist.
  if (limb.hand) hinge.lerp(side, 0.75).normalize()
  aim(limb.upper, a, joint, hinge, twistLimit)
  aim(limb.lower, joint, b, hinge, twistLimit)
}
const grabs = {
  Indy: [-1, 0.138, 0, 0.02, -0.47],
  Nosegrab: [1, 0, -0.423, 0.58, 0.06],
  Tailgrab: [-1, 0, 0.433, -0.51, 0.07],
  Melon: [1, -0.128, 0, 0.16, 0.56],
  Method: [1, -0.128, 0, -0.23, 0.82],
  'Rocket Air': [0, 0, -0.443, 0.91, 0.04],
}
const flips = {
  Kickflip: [0, 0, -1],
  Heelflip: [0, 0, 1],
  'Pop Shove-It': [0, 0.5, 0],
  Hardflip: [0, -0.5, -1],
  'Varial Flip': [0, 0.5, -1],
  'Laser Flip': [0, -1, 1],
  Impossible: [-1, 0, 0],
  'Clock Out': [0, 1, -1],
  Afterimage: [0, -1, 2],
}
function smoothStep(n) {
  n = clamp(n)
  return n * n * (3 - 2 * n)
}
function lerp(a, b, n) {
  return a + (b - a) * n
}

export function createSkater(persona = 0, model = null) {
  const index = baseRig(persona)
  const c = persona === 3
    ? { ...kit[index], shirt:0x10505d, pants:0x133645, accent:0xff721b, deck:0xd7c134 }
    : persona === 4
      ? { ...kit[index], shirt:0x6da6de, pants:0x7a92a2, accent:0x64f8ff, deck:0x224796 }
      : kit[index]
  const root = new T.Group()
  const supportFrame = joint(root)
  const rider = joint(supportFrame),
    body = joint(rider),
    head = joint(body, 0, 0.628, 0.044)
  head.scale.set(0.83, 0.86, 0.86)
  const axis = joint(supportFrame),
    deck = joint(axis, 0, -0.083, 0)
  buildDeck(deck, c, persona)
  const ponytail = model ? model.braid : buildHead(head, c, index)
  const top = !model && buildTorso(body, c, index)
  const sides = []
  rider.garmentMaterials = new Map()
  for (const s of [1, -1]) {
    const leg = { upper: joint(rider), lower: joint(rider), foot: joint(rider) }
    const arm = { upper: joint(rider), lower: joint(rider), hand: joint(rider) }
    if (!model) {
      buildLeg(leg.upper, leg.lower, leg.foot, c, s, index)
      buildArm(arm.upper, arm.lower, arm.hand, c, s, index)
    }
    sides.push({ leg, arm, s })
  }
  delete rider.garmentMaterials
  assemble(root)
  for (const { arm } of sides) arm.curl = model ? [0] : gripTarget(arm.hand)
  if (model) supportFrame.add(model.scene)
  const echo = persona === 4 && model?.closeUp ? silverTrail(root,axis,model) : null
  // Stance, preferred knee flexion, and shoulder lead vary by rider.
  const stance = [0.266, 0.247, 0.282][index]
  const rest = [0.927, 0.944, 0.902][index]
  const lead = [2.26, 2.39, 2.16][index]
  const tempo = [2.36, 2.65, 2.09][index]
  const looseness = [1, 0.91, 1.08][index]
  const worldUp = V(0, 1, 0)
  let clock = 0,
    glide = 0,
    manual = 0,
    slide = 0,
    edge = 0,
    grind = 0,
    compression = 0,
    rollFollow = 0,
    reach = 0,
    twistFollow = 0,
    windup = 0
  let lastPush = 0,
    recovery = 0,
    grade = 0,
    lastProgress = 0
  let switched = false,
    lastTrick = ''
  let balance = 0,
    lean = 0,
    scramble = 0,
    separated = 0,
    slideOut = 0
  const hipSpeed = V()
  // Analytic critically damped response. Retain momentum through a change of
  // state (e.g. a push interrupted by a pop), without frame-dependent easing.
  function suspend(position, target, velocity, dt, rate) {
    if (!dt) {
      velocity.set(0, 0, 0)
      return position.copy(target)
    }
    const decay = Math.exp(-rate * dt)
    const delta = position.sub(target)
    const temp = velocity.clone().addScaledVector(delta, rate).multiplyScalar(dt)
    velocity.addScaledVector(temp, -rate).multiplyScalar(decay)
    return delta.add(temp).multiplyScalar(decay).add(target)
  }
  // Store the solved joints for Pocket Filmer. Re-solving the inputs on a
  // seek would skip the damped shoulder, wrist, hip and balance motion.
  const joints = [supportFrame, axis, body, head]
  for (const {leg, arm} of sides) joints.push(leg.upper, leg.lower, leg.foot, arm.upper, arm.lower, arm.hand)
  if (ponytail) joints.push(ponytail)
  let lastDrive
  function captureRig() {
    if (!lastDrive) return
    const data = new Float64Array(joints.length * 8 + sides.length * 4)
    let i = 0
    for (const joint of joints) {
      joint.position.toArray(data, i)
      joint.quaternion.toArray(data, i + 3)
      data[i + 7] = joint.scale.y
      i += 8
    }
    for (const {ankle, arm} of sides) {
      ankle.toArray(data, i)
      data[i + 3] = arm.curl[0]
      i += 4
    }
    return {data, drive:lastDrive, trail:echo?.capture()}
  }
  function applyRig({data, drive, trail}) {
    let i = 0
    for (const joint of joints) {
      joint.position.fromArray(data, i)
      joint.quaternion.fromArray(data, i + 3)
      joint.scale.y = data[i + 7]
      i += 8
    }
    for (const side of sides) {
      side.ankle ??= V()
      side.ankle.fromArray(data, i)
      side.arm.curl[0] = data[i + 3]
      i += 4
    }
    model.drive({body, head, sides, ...drive})
    model.gear?.(drive.clock, drive.push, drive.turn, drive.peak)
    if (trail) echo?.update(0, 0, false, trail)
  }
  function update(dt = 0, p = {}) {
    clock = p.time ?? clock + dt
    const { mode = 'ride', turn = 0, crouch = 0, landing = 0, trick = '', push = 0 } = p
    const damp = (value, target, rate) => (dt ? lerp(value, target, 1 - Math.exp(-rate * dt)) : target)
    const wave = 0.68 * sin(clock * 2.61 + index) + 0.32 * sin(clock * 5.3)
    const wind = clamp(((p.speed ?? 7) - 4) / 11)
    const air = mode === 'air',
      isGrind = mode === 'grind',
      isManual = mode === 'manual'
    const a = air ? clamp(p.airProgress || 0) : 0
    const seconds = air ? (p.airTime ?? a * 0.84) : 0
    const progress = air ? clamp(p.trickProgress || 0) : 0
    const grab = grabs[trick],
      flip = flips[trick]
    if (!dt) {
      lastTrick = ''
      switched = false
    }
    if ((lastTrick !== trick || progress < lastProgress) && Math.abs(flips[lastTrick]?.[1]) === 0.5)
      switched = !switched
    // A spectator may have arrived after the half-turn that reversed the deck.
    if (p.switched !== undefined) switched = p.switched
    lastProgress = progress
    lastTrick = trick
    const pulse = (v, lo, peak, end) =>
      smoothStep((v - lo) / (peak - lo)) * smoothStep((end - v) / (end - peak))
    // Spot an early landing on a rising bank and release the board in time.
    const release = p.vy < 0 ? smoothStep((p.clearance ?? 2) / 1.32) : 1
    const hold = grab ? smoothStep(progress * 2.85) * smoothStep((1 - progress) * 2.84) * release : 0
    const kick = flip ? smoothStep((progress - 0.05) * 3.65) * smoothStep((0.96 - progress) * 3) * release : 0
    const flick = flip ? pulse(progress, 0.055, 0.32, 0.83) * release : 0
    const handSide = grab?.[0] || 0
    const dark = smoothStep(p.darkslide ?? (trick === 'Darkslide' ? 1 : 0))
    const invert = sin(PI * dark)
    const vault = trick === 'Clock Out' ? pulse(progress, 0, .165, .425) : 0
    // Keep the right hand on the bevel through the leading-foot plant.
    // Release it just ahead of the board's first independent rotation.
    const vaultGrip = trick === 'Clock Out'
      ? smoothStep(progress / .103) * smoothStep((.292 - progress) / .059)
      : 0
    const spinOut = trick === 'Afterimage' ? smoothStep(progress) : 0
    // A restored quaternion can decompose to equivalent nonzero X/Z angles.
    // This pivot is pure yaw, including the first live tick after a seek.
    supportFrame.rotation.set(0, spinOut * TAU, 0)
    const dip = grab && Math.abs(grab[1]) > 0.1 ? hold : 0
    // Keep the midair balance reflex independent of the impact clock. The
    // leading shoulder reaches first, then the hips take the load on contact.
    const bailing = mode === 'bail'
    const fall = bailing ? clamp(p.bailProgress || 0) : 0
    const side = p.fallSide || 1
    const force = p.fallImpact ?? 0.65
    const phase = (p.fallTime || 0) * (12.6 + index * 0.66) + side * 0.74
    const near = 1 - smoothStep(((p.clearance ?? 3) - 0.12) / 1.75)
    const panic = clamp(p.flail || 0) * (1 - Math.max(hold, kick))
    scramble = damp(scramble, panic, 26)
    separated = damp(separated, bailing ? panic : 0, 22)
    const lurch = pulse(fall, 0, 0.125, 0.32)
    const down = smoothStep(fall / 0.32) * smoothStep((0.965 - fall) / 0.395)
    const rebound = pulse(fall, 0.31, 0.395, 0.515) * force
    const rise = pulse(fall, 0.49, 0.71, 0.96)
    if (!dt || !bailing) slideOut = 0
    slideOut = Math.max(slideOut, separated, smoothStep(fall / 0.36))
    const loose = slideOut * smoothStep((0.91 - fall) / 0.325)
    const skid = loose * (0.72 + 0.24 * force)
    // A pop or a rail catch can interrupt a push mid-stride. Let the back
    // foot return under the rider instead of snapping it straight to the deck.
    const slope = mode === 'ride' ? p.slope || 0 : 0
    const flat = push ? pushWeight(slope) : 0
    if (flat || !dt) lastPush = push
    recovery = dt
      ? recovery + Math.max(-dt / 0.14, Math.min(dt / 0.12, flat - recovery))
      : flat
    const stride = lastPush
    const support = smoothStep(stride / 0.25) * smoothStep((1 - stride) / 0.27) * smoothStep(recovery)
    const step = footPlant(stride, p.speed ?? 7)
    const sweepBack = smoothStep((stride - 0.286) / 0.302)
    const drive = support * (sweepBack * 2 - 1)
    const load = pulse(stride, 0.08, 0.374, 0.67) * support
    // Compress as the wheels enter a transition and extend through the
    // upper wall. The lagging grade measures curvature at the rider's speed.
    grade = damp(grade, slope, 8)
    const pressure = clamp((slope - grade) * 3.8) * (1 - smoothStep(slope / 0.48))
    const pump = mode === 'ride'
      ? (0.58 * pressure + 0.31 * clamp(-grade * 2)) * (0.6 + 0.4 * wind)
      : 0
    balance = damp(balance, p.balance || 0, 16)
    lean = damp(lean, turn * (air ? 0.24 : 1), 18)
    manual = damp(
      manual,
      (isManual || isGrind) && /Nose/.test(trick) ? -1 : isManual || trick === '5-0' ? 1 : 0,
      21,
    )
    slide = damp(slide, isGrind && trick === 'Boardslide' ? 1 : isGrind && trick === 'Lipslide' ? -1 : 0, 17)
    edge = damp(edge, trick === 'Left Edge' ? -1 : trick === 'Right Edge' ? 1 : 0, 18)
    grind = damp(grind, isGrind ? 1 : 0, 22)
    rollFollow = damp(rollFollow, lean, 8)
    twistFollow = damp(twistFollow, air ? p.spinning || 0 : 0, 12)

    // The front foot leads the ollie. Pull the rear foot through later, then
    // extend both legs according to clearance on the way down to meet the slope.
    const strength = air ? clamp((p.launchSpeed ?? 9) / 7.2) : 0
    const pop = p.popped === false ? 0 : strength
    const snap = pop * pulse(seconds, 0, 0.092, 0.29)
    const extend = pop * pulse(seconds, 0.025, 0.128, 0.268)
    const clearance = p.vy < 0 ? smoothStep((p.clearance ?? 2) / 0.85) : 1
    const tuck = strength * smoothStep((seconds - 0.074) / 0.21) * smoothStep((1 - a) / 0.39) * clearance
    const peak = clamp(tuck + 0.55 * hold)
    const impact = p.impactAge ?? (landing > 0 ? (1 - landing) / 4.2 : 1)
    const saving = p.landingQuality === 'Saved it' && mode === 'ride'
    const shaky = p.landingQuality === 'Sketchy' && mode === 'ride'
    const rescue = saving ? smoothStep(impact/.155) * smoothStep((.56-impact)/.304) : 0
    const wobble = shaky ? pulse(impact,0,.12,.55) : 0
    const scrambleYaw = (wobble + .44*rescue) * sin(impact*33)
    const absorb = (p.impact ?? 1) * pulse(impact, -0.025, 0.093, 0.39)
    const recoil = (p.impact ?? 1) * pulse(impact, 0.26, 0.39, 0.56)
    // Transfer pressure between the trucks without moving either shoe.
    // Spend longer over one leg, soften the knees in transit, then let the
    // trailing shoulder and hands settle after the change of support.
    const free = mode === 'ride'
      ? (1 - support) * (1 - crouch) * smoothStep(impact / 0.52) *
        (1 - 0.8 * Math.abs(lean)) * (1 - clamp(Math.abs(grade) * 2))
      : 0
    glide = damp(glide, free * (0.36 + 0.64 * clamp((p.speed ?? 7) / 5)), free > glide ? 6 : 23)
    const beat = clock * tempo + index * 1.45 + 0.48 * sin(clock * 1.21 + index)
    const shift = glide * (0.74 * sin(beat) + 0.26 * sin(beat * 1.76 - 0.83))
    const settle = glide * (0.64 * sin(beat - 0.49) + 0.36 * sin(clock * 3.81 + index))
    const soften = glide * (0.55 - 0.31 * cos(beat * 1.61) + 0.14 * sin(beat - 0.96))
    const sway = glide * (0.68 * cos(beat - 0.31) + 0.32 * sin(clock * 3.47 - index))
    const bend = clamp(
      crouch +
        0.22 * Math.abs(lean) +
        0.25 * support + 0.27 * load + pump +
        0.22 * grind + (mode === 'wallride' ? .64 : 0) +
        0.13 * Math.abs(manual) +
        0.1 * Math.abs(slope),
    )
    compression = damp(compression, bend, air ? 23 : 16)
    windup = damp(windup, air ? 0 : crouch, air ? 10 : 16)
    const coil = clamp(
      compression + .85 * rescue + .2 * wobble + 0.91 * absorb - 0.115 * recoil + 0.255 * pop * pulse(seconds, 0, 0.052, 0.142),
    )
    reach = damp(
      reach,
      clamp(
        0.52 * Math.abs(lean) +
          0.42 * pump + wobble + rescue + (mode === 'wallride' ? .9 : 0) +
          peak * 0.74 +
          snap * 0.9 +
          Math.abs(manual) * 0.96 +
          grind +
          down +
          0.43 * absorb,
      ),
      14,
    )
    const hunch =
      0.245 +
      index * 0.024 +
      coil * 0.525 + .27 * rescue + .44 * vaultGrip +
      tuck * 0.21 +
      hold * 0.248 +
      support * 0.146 + 0.105 * drive + 0.18 * grade +
      0.106 * wind +
      0.139 * soften - 0.099 * glide - 0.045 * sway +
      0.022 * wave -
      0.18 * extend
    const twist =
      lead +
      0.126 * settle + 0.048 * sway +
      0.05 * wave +
      0.64 * support +
      0.145 * drive + 0.23 * grade -
      0.24 * rollFollow -
      0.16 * hold +
      0.46 * slide + .46 * dark + .22 * wobble * sin(impact*17) +
      0.115 * flick -
      0.37 * twistFollow -
      0.18 * windup
    const brace = 0.21 * balance + 0.14 * rollFollow - 0.021 * sin(clock * 2.7) + 0.104 * settle + 0.044 * glide
    if (top) {
      top.morphTargetInfluences[0] = index === 1 ? 0 : clamp(0.34 + 0.64 * coil + 0.83 * peak + 0.33 * kick)
      top.morphTargetInfluences[1] =
        (0.51 + 0.3 * sin(clock * 10.5) + 0.19 * sin(clock * 17.7)) * (0.24 + wind * 0.76)
    }
    if (ponytail) {
      ponytail.rotation.x = damp(
        ponytail.rotation.x,
        0.18 * wind + 0.17 * support + 0.08 * wave + 0.4 * peak - 0.35 * absorb - 0.18 * extend,
        10,
      )
      ponytail.rotation.z = damp(
        ponytail.rotation.z,
        -0.44 * rollFollow - 0.26 * balance + 0.047 * sin(clock * 5.7) - 0.34 * twistFollow,
        9,
      )
    }

    // Keep the feet attached to the unflipped reference plane. Move the pivot
    // to the tail on takeoff, and to the loaded truck when balancing.
    const pitch = lerp(
      0.485 * snap - 0.135 * tuck + 0.246 * manual - 0.078 * balance * Math.abs(manual),
      grab?.[3] || 0,
      hold,
    )
    const roll = lerp(.102 * scrambleYaw - lean * 0.118 - edge * 0.39, grab?.[4] || 0, hold)
    const yaw = ((slide + dark) * PI) / 2 + .087 * scrambleYaw
    const plane = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, roll, 'YXZ'))
    axis.position.set(
      skid - (trick === 'Method' ? 0.186 : 0) * hold,
      0.083 +
        0.253 * tuck +
        0.093 * hold +
        0.055 * dip +
        0.071 * Math.abs(manual) +
        0.013 * Math.abs(lean) +
        0.056 * lurch +
        0.096 * snap,
      (0.41 + 0.13 * side) * skid - 0.059 * snap,
    )
    // Keep the chosen support point on the rail crown as the deck tilts.
    // In the axis frame the hangers sit 66 mm below the pivot, the deck
    // underside 6 mm above it. Move feet, board and rider as a unit.
    const offset = supportFrame.position
    if (isGrind) {
      const height = lerp(-0.066 + 0.072 * Math.abs(slide) - 0.017 * Math.abs(edge), -.022, dark)
      offset.set(0.113 * edge, height, 0.283 * manual).applyQuaternion(plane)
      offset.add(axis.position).negate()
      offset.y += 0.014
      offset.multiplyScalar(grind)
    } else {
      // Carry the deck center out of the lock. Dropping the truck offset
      // with the pitch would pull a 5-0 backwards on the first free frame.
      offset.x = damp(offset.x, 0, 8)
      offset.y = damp(offset.y, 0, 22)
      offset.z = damp(offset.z, 0, 8)
    }
    axis.quaternion.copy(plane)
    if (dark) axis.rotateZ(PI * dark)
    if (flip) {
      const f = trick === 'Clock Out' ? clamp((progress - .285)/.635) : clamp((progress - 0.094) / 0.83)
      const spin = TAU * lerp(f, smoothStep(f), 0.49)
      axis.rotateY(flip[1] * spin)
      axis.rotateX(flip[0] * spin + (trick === 'Hardflip' ? 0.71 * kick : 0))
      axis.rotateZ(flip[2] * spin)
    }
    if (switched) axis.rotateY(PI)
    // Let the loose board yaw and bounce, then coast on its wheels.
    axis.rotateY((0.79 + 0.28 * force) * loose)
    axis.rotateZ(0.42 * lurch + separated * (1 - near) * 0.5)

    // Let the pelvis carry the load over the support foot while the shoulders
    // open independently. Body yaw is measured from +Z, board nose is -Z.
    const pelvis = 1.88 + 0.72 * support - 0.15 * rollFollow + 0.93 * (slide + dark) -
      0.08 * hold - 0.08 * twistFollow - 0.088 * shift
    const hipTilt = 0.166 * (drive + 0.8 * balance) - 0.096 * shift + 0.039 * lean
    // Load before the pushing leg reaches full extension, especially at
    // high speed where the ground moves past the shoe in just a few frames.
    const preload = (0.027 + 0.058 * wind) * pulse(stride, 0.21, 0.461, 0.7) * support
    const targetHip = V(
      -0.086 -
        0.143 * coil +
        lean * 0.169 +
        0.105 * support +
        0.049 * sway - 0.031 * soften + 0.02 * glide +
        0.014 * wave +
        balance * 0.102 +
        0.075 * edge -
        0.056 * peak -
        (handSide > 0 ? 0.123 : 0) * dip,
      rest +
        0.061 * glide - 0.071 * soften - preload +
        0.011 * wave -
        0.04 * wind -
        0.291 * coil +
        0.054 * extend +
        0.024 * peak -
        0.09 * hold -
        0.062 * dip +
        0.046 * Math.abs(manual),
      0.021 -
        0.069 * shift - 0.008 * glide +
        0.153 * manual -
        0.138 * support - 0.052 * grade +
        0.036 * drive +
        0.043 * coil +
        (handSide > 0 ? 0.169 : -0.052) * dip -
        0.035 * snap,
    )
    targetHip.x += .105 * vaultGrip
    targetHip.y -= .215 * vaultGrip
    targetHip.x -= .057*rescue - .045*scrambleYaw
    targetHip.y -= .146*rescue + .038*dark
    targetHip.x -= 0.055 * scramble + 0.075 * rise
    targetHip.y -= scramble * (0.068 + 0.095 * near) + 0.062 * lurch
    targetHip.z += 0.058 * scramble * sin(phase) - 0.09 * lurch
    targetHip.lerp(V(-0.24 - 0.05 * force, 0.084 + 0.037 * rebound, 0.08 - 0.077 * side), down)
    suspend(body.position, targetHip, hipSpeed, dt, air ? 55 : 43)
    const torso = new T.Quaternion().setFromEuler(
      new T.Euler(
        lerp(hunch + (0.38 * near - 0.19) * scramble, -0.5 - 0.14 * force, down) +
          0.22 * lurch + 0.55 * rise + 0.135 * rebound,
        lerp(twist + 0.24 * scramble * sin(phase + 0.58), 1.91 + 0.18 * side, down),
        -0.063 + brace + .56 * vaultGrip - .82*rescue + .155*scrambleYaw - 0.064 * support + 0.021 * wave - 0.435 * dip * handSide +
          0.21 * scramble * sin(phase - 0.5) + side * (0.23 * lurch - 0.26 * down + 0.16 * rise),
        'YXZ',
      ),
    )
    body.quaternion.slerp(torso, damp(0, 1, air ? 44 : 29))
    const legPlane = V(0, 0, -1).applyQuaternion(plane)
    for (const limb of sides) {
      const { leg, s } = limb,
        front = s === 1
      const hip = V(0.096 * s * cos(hipTilt), 0.096 * s * sin(hipTilt), 0).applyAxisAngle(worldUp, pelvis)
      const foot = leg.foot
      const base = V(-0.032, 0.023, -s * (front ? stance : stance + 0.017))
      if (front) base.z += 0.054 * windup - 0.057 * snap
      else base.z += 0.041 * windup
      // During inversion lift both shoes outside the swept wheel volume.
      // Land on the upturned wood just inside each truck, clear of its axle.
      base.z = lerp(base.z, -s * .174, dark)
      base.y += .162 * invert - .027 * dark
      base.applyQuaternion(plane).add(axis.position)
      foot.quaternion.copy(plane)
      const toe = front ? 2.119 + 0.69 * support : 1.42 + 1.6 * support
      let anklePitch = 0
      if (!front && support) {
        // Clear the rail before passing the lead shoe. Plant beside the
        // bolts, then let the heel rise into a trailing, toe-down recovery.
        const advance = smoothStep((stride - 0.054) / 0.288)
        const trail = pulse(stride, 0.475, 0.63, 0.922)
        const heel = pulse(stride, step.end, 0.663, 0.941)
        const lower = smoothStep((stride - 0.206) / (step.start - 0.206))
        const lift = smoothStep((stride - step.end) / 0.112)
        base.x = lerp(base.x, 0.29 - 0.055 * trail, support)
        base.z += support * ((step.z - base.z) * advance + 0.217 * trail)
        base.y += support * (
          0.071 * pulse(stride, 0, 0.19, 0.339) +
          0.23 * heel + 0.091 * sin(PI * recovery) -
          (base.y + 0.001) * lower * (1 - lift)
        )
        anklePitch = support * (0.92 * heel - 0.13 * pulse(stride, 0.105, 0.235, 0.35))
      }
      base.y += kick * (front ? 0.175 : 0.137) + 0.056 * flick
      if (trick === 'Impossible') base.y += 0.219 * kick
      base.x += front ? 0.063 * kick - (flip?.[2] || 0) * 0.139 * flick : -0.052 * kick
      base.z -= s * (0.069 * kick + 0.032 * flick)
      if (vault) {
        // The lead leg kicks down beside the board. The back shoe lifts
        // the tail into the reaching hand before the spinning release.
        const launchFoot = front ? V(.375,-.222,-.243) : V(-.032,.026,.272).applyQuaternion(plane).add(axis.position)
        base.lerp(launchFoot, vault)
        if (front) {
          // On a flat-ground vault compensate for the visible takeoff arc,
          // and let the planted sole travel backwards at skating speed.
          const plant = smoothStep((seconds-.052)/.025)*smoothStep((.145-seconds)/.036)
          if (p.popped && p.clearance < .4 && Math.abs(progress*.72-seconds)<.025) {
            base.x = lerp(base.x,.36,plant)
            base.z = lerp(base.z, -.24 + T.MathUtils.clamp((seconds-.092)*(p.speed ?? 6.5),-.185,.18), plant)
            anklePitch += .41*flick*plant
            base.y = lerp(base.y, .003 - p.clearance + .096*base.z, plant)
            foot.quaternion.slerp(new T.Quaternion().setFromAxisAngle(V(1),-.096),plant)
          }
          anklePitch += .27*vault*(1-plant)
        }
      }
      base.x -= skid
      base.z -= (0.41 + 0.13 * side) * skid
      // A recoverable drop keeps both shoes on the deck. After a real
      // separation the legs scissor, then draw in under the hips in turn.
      const pedal = s * sin(phase - 0.86)
      base.x += separated * (0.08 + 0.16 * pedal)
      base.y += separated * (0.15 + 0.12 * pedal)
      base.z -= separated * s * (0.115 + 0.067 * pedal)
      base.lerp(V(0.255 + 0.055 * s * side, 0.031, -s * (0.42 + 0.065 * s * side)), down)
      base.y += 0.11 * lurch + 0.14 * pulse(fall, 0.56, 0.735 + s * 0.03, 0.95)
      anklePitch += separated * (0.18 - 0.26 * pedal) + 0.17 * down
      foot.position.copy(base)
      foot.rotateY(toe + (front ? 0.31 : -0.12) * flick)
      foot.rotateX(anklePitch + (front ? -0.41 : 0.24) * flick)
      foot.rotateZ((front ? 0.213 : -0.142) * flick)
      const ankle = V(0, 0.104, 0).applyQuaternion(foot.quaternion).add(base)
      limb.hip = hip
      limb.ankle = ankle
      const dx = ankle.x - body.position.x - hip.x,
        dz = ankle.z - body.position.z - hip.z
      const limit = Math.sqrt(Math.max(0.01, 0.826 ** 2 - dx * dx - dz * dz))
      const maxY = ankle.y - hip.y + limit
      // Ease into the reach constraint instead of hitting a locked knee.
      const zone = Math.max(0, 0.065 - Math.abs(maxY - body.position.y))
      body.position.y = Math.min(body.position.y, maxY) - (zone * zone) / 0.26
      if (body.position.y >= maxY - 0.003) hipSpeed.y = Math.min(0, hipSpeed.y)
    }
    // Look through the turn, then spot the board and the landing while airborne.
    // Use a world-relative target so torso flexion doesn't tip the head sideways.
    const gaze = new T.Quaternion().setFromEuler(
      new T.Euler(
        0.132 +
          0.059 * soften - 0.04 * shift +
          0.04 * wave +
          0.18 * coil +
          0.24 * tuck +
          0.256 * kick +
          0.23 * hold +
          0.056 * support +
          0.2 * down + 0.27 * scramble + 0.14 * rise,
        PI - 0.116 - 0.42 * lean - 0.44 * twistFollow + 0.052 * sin(clock * 1.94) -
          0.33 * down + 0.098 * glide * sin(beat * 0.74 + 0.65),
        0.124 * rollFollow + 0.086 * balance + 0.12 * dip * handSide - 0.013 * wave -
          0.15 * side * down + 0.115 * scramble * sin(phase - 0.8),
        'YXZ',
      ),
    )
    head.quaternion.slerp(body.quaternion.clone().invert().multiply(gaze), damp(0, 1, 32))
    const shoulderLine = V(1, 0, 0).applyQuaternion(body.quaternion)
    const breath = sin(2.29 * clock + index) * (0.94 - 0.53 * peak)
    for (const { leg, arm, s, hip, ankle } of sides) {
      const front = s === 1
      const pole = V(1, 0.08, -s * (front ? 0.86 : 0.61)).applyQuaternion(plane)
      pole.z += (front ? 0.31 : -0.62) * glide - 0.24 * shift
      // Tuck the trailing knee inside the reaching arm on an Indy.
      if (!front && trick === 'Indy') pole.z -= 0.55 * hold
      if (front && vaultGrip) pole.lerp(V(1.1, .15, -.85).applyQuaternion(plane), vaultGrip)
      pole.lerp(V(front ? 0.32 : 0.26, 0.16, -1).applyQuaternion(plane), support * (front ? 0.87 : 1))
      pole.lerp(V(0.21, 1, -s * 0.26), down)
      solve(leg, hip.add(body.position), ankle, pole, legPlane, 0.426, 0.412)
      // Let the knee fold first on a quick Indy. The deck needs time
      // to rise into reach before the hand can hook over the edge.
      const catchUp = trick === 'Indy' ? smoothStep((seconds - 0.045) / 0.191) : 1
      const grasp = grab && (!grab[0] || grab[0] === s) ? hold * catchUp : 0
      // Collarbone raises when reaching for balance, then rolls forward on
      // the gripping side. Drive shoulder, elbow and wrist from one chain.
      const lift =
        0.025 * reach +
        s * (0.012 * sway - 0.008 * shift) +
        0.006 * breath +
        s * (0.019 * drive + 0.022 * balance) -
        0.034 * grasp -
        0.014 * absorb + 0.055 * scramble * (0.6 + 0.4 * s * sin(phase))
      const shoulder = V(s * 0.192, 0.43 + lift, 0.037 * grasp + 0.016 * windup - 0.022 * s * drive)
        .applyQuaternion(body.quaternion)
        .add(body.position)
      const swing = 0.036 * sin(clock * 3.6 + s * 0.91) + 0.023 * wave
      const high = front ? 0.088 : -0.032
      const sweep = 0.15 * twistFollow - 0.08 * flick
      const wrist = V(
        s * (0.162 + reach * 0.339 + coil * 0.118 + 0.038 * wave) - rollFollow * 0.113,
        -0.54 +
          (0.389 + high) * reach +
          0.122 * coil +
          s * (0.272 * balance + swing + 0.185 * rollFollow + 0.028) +
          0.186 * snap -
          0.072 * windup,
        (front ? 0.247 : 0.102) +
          0.094 * coil +
          s * sweep +
          0.046 * sin(clock * 3.25 + s * 1.9) -
          0.038 * wind -
          0.18 * windup,
      )
        .applyQuaternion(body.quaternion)
        .add(shoulder)
      if (glide) {
        // The free arms hang under gravity. On a weight change the hands
        // swing past the ribs at slightly different times and heights.
        const drift = glide * sin(beat - (front ? 0.76 : 1.29))
        wrist.x += looseness * (0.053 * glide + 0.092 * sway - s * 0.075 * drift)
        wrist.y += looseness * (0.051 * soften + s * 0.041 * settle)
        wrist.z -= s * (0.067 * soften - 0.021 * glide) + 0.061 * drift
      }
      if (support) {
        // Counter the free leg in the direction of travel with bent elbows.
        const swingZ = s * (2 * sweepBack - 1)
        const arc = V(-s * 0.144, -0.49 + 0.104 * swingZ ** 2, 0.365 * swingZ - 0.032)
        wrist.lerp(arc.add(shoulder), support)
      }
      if (grasp) {
        const edge = grab[1] !== 0
        const target = V(
          edge ? Math.sign(grab[1]) * 0.145 : grab[0] ? 0 : s * 0.044,
          edge ? 0.115 : 0.162,
          edge ? 0 : Math.sign(grab[2]) * 0.475,
        )
          .applyQuaternion(plane)
          .add(axis.position)
        wrist.lerp(target, grasp)
        // Sweep outside the trouser leg before reaching under the toe rail.
        // The arc vanishes during the hold so the fingers stay on the edge.
        if (trick === 'Indy') {
          const arc = 4 * grasp * (1 - grasp)
          wrist.x += 0.18 * arc
          wrist.z += 0.19 * arc
          wrist.y += 0.078 * arc
        }
      }

      if (wobble > 0) {
        const a = impact * 14.6 + (front ? 0 : PI)
        const balanceArc = V(s*.41,.39*sin(a),.26+.29*cos(a)).applyQuaternion(body.quaternion)
        wrist.lerp(balanceArc.add(shoulder), wobble)
      }
      if (rescue > 0) {
        const reachPoint = front
          ? V(shoulder.x+.036, .064, shoulder.z-.135)
          : V(-.67,1.04,.32)
        wrist.lerp(reachPoint,rescue)
      }
      if (scramble > 0.001) {
        // Sweep the arms on offset arcs in shoulder space. A higher hand
        // moves back while the lower arm reaches forward to break the fall.
        const arc = phase + (s === side ? 0 : 2.58)
        const reflex = V(
          s * (0.39 + 0.085 * cos(arc)),
          0.175 + 0.393 * sin(arc) - 0.42 * near,
          0.125 + 0.278 * cos(arc) + 0.157 * near,
        ).applyQuaternion(body.quaternion).add(shoulder)
        wrist.lerp(reflex, smoothStep(scramble))
      }
      const first = s === side
      const catchWeight = smoothStep(fall / (first ? 0.245 : 0.325)) *
        smoothStep((0.89 - fall) / (first ? 0.195 : 0.285))
      if (catchWeight) {
        // Palm thickness and the location of the wrist pivot differ by mesh.
        const palmHeight = [0.073, front ? 0.049 : 0.033, 0.089][index]
        wrist.lerp(V(-0.49 - 0.12 * force + 0.19 * rise, palmHeight, -s * (first ? 0.46 : 0.385)), catchWeight)
      }
      if (dt) {
        const lag = Math.exp(-dt * (25 - 11 * glide - 6 * scramble + 70 * grasp + 33 * vault))
        wrist.lerp(arm.hand.position, lag)
      }
      const catchDeck = front ? 0 : vaultGrip
      if (catchDeck) {
        const edge = V(.176, .154, .045).applyQuaternion(plane).add(axis.position)
        wrist.lerp(edge, catchDeck)
      }
      const delta = wrist.clone().sub(shoulder)
      wrist.copy(shoulder).add(delta.clampLength(0.21, 0.643 - (front ? 0.068 : 0.047) * glide))
      // Keep the elbow pole clear of the wrist's arc during a windmill.
      const elbow = V(s * (0.46 - 0.56 * scramble), -0.34, -0.83).applyQuaternion(body.quaternion)
      if (grasp)
        elbow.lerp(V(0.72, 0.04, 0.07).applyQuaternion(plane), grasp * (trick === 'Indy' ? 0.68 : 0.28))
      if (grasp && trick === 'Indy') elbow.z += 0.62 * grasp
      if (catchDeck) elbow.lerp(V(1, .04, .32).applyQuaternion(plane), catchDeck)
      solve(arm, shoulder, wrist, elbow, shoulderLine, 0.337, 0.315, scramble > 0.001 ? dt * 15 : 0)
      arm.hand.position.copy(wrist)
      const previous = arm.hand.quaternion.clone()
      arm.hand.quaternion.copy(arm.lower.quaternion)
      arm.hand.rotateX(0.091 + reach * 0.176 - 0.054 * sin(clock * 4 + s) - 0.4 * grasp)
      arm.hand.rotateY(s * (0.86 - 0.52 * grasp) + 0.18 * settle - s * 0.11 * sway)
      arm.curl[0] = damp(arm.curl[0], clamp(0.12 + 0.25 * coil + 0.11 * wind + grasp +
        0.12 * glide + 0.07 * s * settle), 35)
      if (grasp) {
        const inward = Math.atan2(-grab[1], -grab[2])
        const grip = plane.clone().multiply(new T.Quaternion().setFromAxisAngle(worldUp, inward))
        arm.hand.quaternion.slerp(grip, smoothStep(grasp))
      }
      if (catchDeck) {
        const grip = plane.clone().multiply(new T.Quaternion().setFromAxisAngle(worldUp, -PI / 2))
        // Lead the elbow with the palm, so a different pre-jump wrist
        // rotation cannot delay the catch until after the shoe has lifted.
        arm.hand.quaternion.slerp(grip, smoothStep(catchDeck * 2))
        arm.curl[0] = lerp(arm.curl[0], .86, catchDeck)
      }
      if (catchWeight || (front && rescue)) {
        // Flatten the palm to catch the slide, with fingers splayed outwards.
        const y = V(0.72, 0, s * 0.69).normalize()
        const z = V(0, -1, 0)
        const palm = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(y.clone().cross(z), y, z))
        arm.hand.quaternion.slerp(palm, catchWeight || rescue)
      }
      if (dt) arm.hand.quaternion.copy(previous.rotateTowards(arm.hand.quaternion, dt * (catchDeck ? 43 : 21)))
    }
    if (model) lastDrive = {pelvis, hipTilt, breath, clock, push:drive, turn, peak}
    model?.drive({ body, head, sides, pelvis, hipTilt, breath })
    model?.gear?.(clock, drive, turn, peak)
    echo?.update(dt, progress, trick === 'Afterimage')
  }
  function dispose() {
    root.removeFromParent()
    const materials = new Set()
    root.traverse((o) => {
      if (o.geometry && !model?.shared?.has(o.geometry)) o.geometry.dispose()
      o.skeleton?.dispose()
      if (o.material) materials.add(o.material)
    })
    const textures = new Set()
    for (const m of materials) {
      for (const t of Object.values(m)) if (t?.isTexture && !model?.shared?.has(t) && !isDeckPrint(t)) textures.add(t)
      m.dispose()
    }
    for (const t of textures) {
      t.image?.close?.()
      t.dispose()
    }
  }
  update()
  return { root, update, dispose, captureRig: model && captureRig, applyRig: model && applyRig, layer: echo?.layer,
    get switched() { return switched }, rig: { body, head, sides, axis } }
}
