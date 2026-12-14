// A single cutout atlas for turf, fine twigs, seed heads and larger leaves.
// Keep its random stream separate from course construction and pedestrian paths.
export function createPlanting({ location, index, canvas, lit, poly, rod }) {
  let seed = 17041 + location
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = colors => colors[Math.floor(rand() * colors.length)]
  const { cos, sin, PI } = Math
  const tropical = [0, 3, 6, 8, 9].includes(location)
  const night = index === 2
  const leaves = night ? ['#267760', '#64b65c', '#9fd476', '#bedd8c'] :
    ['#386027', '#52802b', '#789f3e', '#9fbb53']
  const flowers = [
    ['#ff8341', '#ffbe36'], ['#cc91ed', '#ffe4fb'], ['#ff76b1', '#ffccec'],
    ['#e96937', '#ffbf48'], ['#ffd669', '#ffaf3d'], ['#e88cac', '#fff1cd'],
    ['#ff69b1', '#feab6a'], null, ['#c8a2ff', '#fc87ee'],
    ['#dc4226', '#ffb64c'],
  ][location] ?? ['#ffbe36', '#ffefd2']

  function paint(g) {
    function oval(x, y, a, b, angle, color) {
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x, y, a, b, angle, 0, PI * 2)
      g.fill()
    }
    // Dapple the ground at several scales, then break up the color with
    // individual blades. The inset UVs leave a gutter for the mip chain.
    g.save()
    g.beginPath()
    g.rect(0, 0, 512, 512)
    g.clip()
    g.fillStyle = night ? '#528e4a' : '#4c7028'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 900; i++) {
      const r = 4 + rand() * 53
      oval(rand() * 512, rand() * 512, r, r * .65, rand() * PI, pick(['#15280f0e', '#ddea820d']))
    }
    for (let i = 0; i < 24000; i++) {
      const x = rand() * 512, y = rand() * 512
      g.fillStyle = pick(['#d2f78377', '#151d0866', '#8eb25255', '#17270977'])
      g.beginPath()
      g.moveTo(x - 1, y)
      g.lineTo(x + 1, y + 1)
      g.lineTo(x + rand() * 12 - 5, y + rand() * 11 - 6)
      g.fill()
    }
    g.restore()

    // Thin twigs with overlapping leaf sprays. Darker values in the heart
    // of the branch keep the whole crown from reading as one flat color.
    g.save()
    g.translate(768, 256)
    for (let i = 0; i < 56; i++) {
      const a = i * 2.4, reach = 68 + rand() * 148
      const x = cos(a) * reach, y = sin(a) * reach
      g.lineWidth = 2
      g.strokeStyle = '#514531'
      g.beginPath()
      g.moveTo(0, 0)
      g.quadraticCurveTo(x * .65, y * .27, x, y)
      g.stroke()
      for (let j = 0; j < 40; j++) {
        const t = .35 + .65 * rand()
        const u = x * t + (rand() - .5) * 47, v = y * t + (rand() - .5) * 47
        const angle = a + (rand() - .5) * 2.8
        const l = 6 + rand() * 11
        oval(u, v, l, l * .5, angle, pick(leaves))
        oval(u, v - 2, l * .8, l * .17, angle, '#faffbd38')
      }
    }
    const shade = g.createRadialGradient(0, 10, 8, 0, 0, 222)
    shade.addColorStop(0, '#111e0be0')
    shade.addColorStop(1, '#1c280c00')
    g.globalCompositeOperation = 'source-atop'
    g.fillStyle = shade
    g.fillRect(-256, -256, 512, 512)
    g.restore()

    // Wide field grass, upright fountain grass and a flowering border.
    for (let tile = 0; tile < 3; tile++) {
      g.save()
      g.translate((tile % 2) * 512, tile < 2 ? 512 : 768)
      const bloom = tile === 2
      for (let i = 0; i < 430; i++) {
        const stem = i % (tile ? 17 : 10) === 0
        const x = tile ? 256 + (rand() - .5) * 200 : 34 + rand() * 440
        const u = (rand() - .5) * (tile ? 1.65 : .54) + (x - 256) / 820
        const dx = Math.max(28 - x, Math.min(484 - x, u * (tile ? 220 : 113)))
        const tip = 246 - (1 - Math.abs(u) * .38) * (stem ? 161 + rand() * 45 : 35 + rand() * 120)
        // Stagger blade roots to break up straight seams between sprays.
        const root = tile ? 250 : 247 - (i * 73 % 51)
        g.fillStyle = pick(leaves)
        if (tile && stem) {
          g.strokeStyle = g.fillStyle
          g.lineWidth = 2.6
          g.beginPath()
          g.moveTo(x, 250)
          g.quadraticCurveTo(x + dx * .22, tip + (250 - tip) * .2, x + dx, tip)
          g.stroke()
        }
        g.beginPath()
        g.moveTo(x, root)
        g.quadraticCurveTo(x + dx * .22, tip + (250 - tip) * .2, x + dx, tip)
        g.quadraticCurveTo(x + dx * .22 + 3, tip + (250 - tip) * .2, x + (bloom ? 12 : 6), root)
        g.fill()
        if (!stem) continue
        if (bloom) {
          const color = pick(flowers)
          for (let k = 0; k < 6; k++) {
            const angle = k * PI / 3
            oval(x + dx + 4 * cos(angle), tip + 4 * sin(angle), 4.5, 2.5, angle, color)
          }
          oval(x + dx, tip, 3, 3, 0, '#ffdf75')
        } else if (tile) {
          oval(x + dx + u * 8, tip - 8, 2.7, 19, u, '#eace8f')
        }
      }
      const fade = g.createLinearGradient(0, 115, 0, 250)
      fade.addColorStop(0, '#16260900')
      fade.addColorStop(1, tile ? '#162609c0' : '#4d7028c0')
      g.globalCompositeOperation = 'source-atop'
      g.fillStyle = fade
      g.fillRect(0, 0, 512, 256)
      g.restore()
    }

    // A long pointed leaf, with a raised midrib and alternating veins.
    g.save()
    g.translate(768, 1018)
    for (const side of [-1, 1]) {
      g.save()
      g.scale(side, 1)
      g.fillStyle = side < 0 ? '#649e54' : '#488748'
      g.beginPath()
      g.moveTo(0, 0)
      g.bezierCurveTo(175, -50, 380, -140, 0, -243)
      g.fill()
      g.clip()
      for (let j = 1; j < 29; j++) {
        const y = -j * 7.9
        const w = 194 * Math.sin(j * PI / 30)
        g.strokeStyle = j % 3 ? '#d6ec8740' : '#2d562e40'
        g.lineWidth = 3
        g.beginPath()
        g.moveTo(0, y)
        g.quadraticCurveTo(w * .65, y - 12, w, y - 25)
        g.stroke()
      }
      g.restore()
    }
    g.fillStyle = '#adc76e'
    g.fillRect(-4, -240, 8, 240)
    g.restore()
  }

  const mat = lit(canvas(1024, 1024, paint))
  mat.name = 'Planting'
  mat.alphaTest = .35
  // Both sides of the cutouts share the same rounded plant normals. Avoid
  // flipping an entire spray from sunlight to shade as the camera passes.
  mat.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nnormal *= faceDirection;')
  }
  const uv = (x, y, w, h) => [
    [x, y + h], [x + w, y + h], [x + w, y], [x, y],
  ].map(([u, v]) => [u / 1024, 1 - v / 1024])
  const turf = uv(8, 8, 496, 496), crown = uv(532, 20, 472, 472)
  const grass = uv(26, 524, 460, 236), plumes = uv(522, 524, 492, 236), border = uv(10, 780, 492, 236)
  const up = [0, 1, 0]
  function spray(x, y, z, w, h, a, tilt, map, color) {
    const c = cos(a), s = sin(a)
    const point = (u, v) => [x + c * u - s * v * tilt, y + v * h, z + s * u + c * v * tilt]
    poly([point(-w/2, 0), point(w/2, 0), point(w/2, 1), point(-w/2, 1)], color, mat, map,
      [[-c * .6, .8, -s * .6], [c * .6, .8, s * .6], up, up])
  }

  function meadow(x, y, z, w, d) {
    const cols = Math.ceil(w / 3), rows = Math.ceil(d / 3)
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const p = (u, v) => [x + ((i + u) / cols - .5) * w, y, z + ((j + v) / rows - .5) * d]
      // Mirror every adjoining edge, so the fine ground grain joins continuously.
      const corners = [p(0, 1), p(1, 1), p(1, 0), p(0, 0)]
      const map = turf.map(([u, v]) => [i % 2 ? .5 - u : u, j % 2 ? 1.5 - v : v])
      poly(corners, 0xffffff, mat, map)
    }
    // A jittered low-discrepancy sequence distributes independent overlapping
    // ribbons across the whole bed, without rows of paired, cross-shaped tufts.
    // Shorten each end separately where the ribbon meets the border.
    const count = Math.ceil(w * d * 4.65)
    const phase = rand() * PI * 2
    for (let i = 0; i < count; i++) {
      const u = ((i * .754877666 + rand() * .03) % 1 - .5) * w
      const v = ((i * .569840291 + rand() * .03) % 1 - .5) * d
      const a = rand() * 2 * PI, c = cos(a), s = sin(a)
      const half = .69 + rand() * .37
      const span = sign => Math.min(half,
        (w / 2 - sign * Math.sign(c) * u) / Math.abs(c),
        (d / 2 - sign * Math.sign(s) * v) / Math.abs(s))
      const left = span(-1), right = span(1), mid = (right - left) / 2
      const h = .19 + .14 * rand() + .055 * sin(phase + u * 1.9 + v + sin(v * 2.3))
      const tint = pick([0xffffff, 0xe4eddb, 0xfcfacc, 0xd5e8bb])
      const lean = .055 + .56 * h
      const leanX = Math.abs(s) * lean, leanZ = Math.abs(c) * lean
      const cx = x + (u + mid * c) * (1 - leanX / w) + s * lean / 2
      const cz = z + (v + mid * s) * (1 - leanZ / d) - c * lean / 2
      const scale = Math.min(1 - leanX / w, 1 - leanZ / d)
      spray(cx, y, cz, (left + right) * scale, h, a, lean, grass, tint)
    }
  }

  function plants(x, y, z, r, h) {
    const kind = rand()
    if (kind < (tropical ? .55 : .23)) {
      // Curve each blade out from a rosette. Older ones bend down near the tips.
      for (let i = 0; i < 14; i++) {
        const f = i / 14, a = i * 2.4 + rand() * .3
        const c = cos(a), s = sin(a), reach = r * (.2 + .76 * f)
        const w = r * (tropical ? .29 : .16) * (.7 + rand() * .3)
        const point = (u, t) => [
          x + c * reach * t - s * u * w,
          y + h * t * (1.03 - f * .78 * t),
          z + s * reach * t + c * u * w,
        ]
        const color = pick([0xf1ffcb, 0xc9efdd, 0xffffdf])
        for (let j = 0; j < 3; j++) {
          const a = j / 3, b = (j + 1) / 3
          poly([point(-1, a), point(1, a), point(1, b), point(-1, b)], color, mat,
            uv(540, 1018 - b * 240, 456, 80), [up, up, up, up])
        }
      }
    } else {
      const map = kind > .71 ? border : plumes
      for (let i = 0; i < 6; i++) {
        const a = i * 2.4 + rand() * .3
        const tilt = i < 3 ? .11 : .5
        spray(x, y, z, r * (1.56 + rand() * .15), h * (1 - tilt * .75), a, r * tilt, map, 0xffffff)
      }
    }
  }

  function tree(x, y, z, h) {
    // Open spreading shade trees, rounded street trees and upright, narrow
    // crowns have different fork heights, scaffolding and leaf cluster sizes.
    const shape = Math.floor(rand() * 3)
    const [forkHeight, spread, lower, size, limbs, tint] = [
      [.39, .25, .69, .35, 7, 0xffefb3],
      [.31, .16, .53, .36, 7, 0xedffe1],
      [.23, .085, .40, .257, 8, 0xb9e6d7],
    ][shape]
    const phase = rand() * 2 * PI
    const wood = pick([0x635241, 0x665746, 0x77634c])
    const trunk = t => [x + h * .041 * cos(phase) * t, y + h * t, z + h * .041 * sin(phase) * t]
    rod(trunk(0), trunk(forkHeight), .022 * h, wood, undefined, 8, .016 * h)
    const top = lower + .057
    rod(trunk(forkHeight), trunk(top), .016 * h, wood, undefined, 6, .008 * h)
    for (let i = 0; i < limbs; i++) {
      const t = i / (limbs - 1), a = phase + i * 2.4 + rand() * .47
      const d = spread * (.68 + rand() * .38) * (1 - t ** 4)
      const start = trunk(forkHeight + t * (top - forkHeight))
      const height = lower + t * (.84 - lower) + rand() * .04
      const mid = [start[0] + cos(a + .35) * d * h * .45,
        start[1] * .42 + (y + h * height) * .58, start[2] + sin(a + .35) * d * h * .45]
      const tip = [x + cos(a) * d * h, y + h * height, z + sin(a) * d * h]
      rod(start, mid, h * .009, wood, undefined, 4, h * .006)
      rod(mid, tip, h * .006, wood, undefined, 4, h * .003)
      for (let j = 0; j < 5; j++) {
        const w = size * (.82 + rand() * .31) * h
        const yaw = a + 2.4 * j, rise = .25 + j * .18, depth = Math.sqrt(1 - rise * rise)
        const length = w * (shape === 2 ? 1.37 : shape === 0 ? .83 : 1)
        spray(tip[0] + sin(yaw) * depth * w / 2, tip[1] - rise * length / 2,
          tip[2] - cos(yaw) * depth * w / 2, w, length * rise, yaw, w * depth, crown, tint)
      }
    }
  }
  return { meadow, plants, tree }
}
