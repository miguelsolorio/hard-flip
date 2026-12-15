// Cinema 88 occupies the two storefronts on the corner by the checker cab.
// All of the cinema's prints and lightboxes share a single local texture.
const tau = 2 * Math.PI
const gilt = 0xd19248,
  ink = 0x212032,
  red = 0xab1834,
  cream = 0xffe8a2,
  aqua = 0x52e5d6
const blade = [0, 0, 320, 984],
  title = [336, 0, 1184, 256],
  corner = [336, 272, 480, 256]
const premiere = [832, 272, 688, 256],
  posters = [
    [336, 544, 294, 464],
    [646, 544, 294, 464],
  ]
const transom = [956, 544, 294, 464],
  lobby = [1266, 544, 254, 464]

// The title sorts are hand-cut elongated capitals. Repeat the drawing on
// paper and on the lightbox with a small offset between the two inks.
function titleType(g, x, y, width, height, ink, shadow) {
  const paths = {
    C: 'M77 45H51V24H27V112H51V87H77V118L61 136H16L0 118V17L16 0H61L77 17Z',
    U: 'M0 0H27V112H50V0H77V118L62 136H15L0 118Z',
    R: 'M0 0H60L77 17V62L62 76L80 136H52L38 82H27V136H0Z M27 24V58H50V24Z',
    B: 'M0 0H61L77 17V55L65 67L77 79V118L61 136H0Z M27 23V56H50V23Z M27 79V113H50V79Z',
    F: 'M0 0H77V24H27V56H66V80H27V136H0Z',
    E: 'M0 0H77V24H27V56H66V80H27V112H77V136H0Z',
    V: 'M0 0H28L40 93L52 0H80L57 136H23Z',
  }
  g.save()
  g.translate(x, y)
  g.scale(width / 871, height / 136)
  g.transform(1, 0, -0.095, 1, 13, 0)
  for (const ch of 'CURB FEVER') {
    if (ch === ' ') {
      g.translate(36, 0)
      continue
    }
    const path = new Path2D(paths[ch])
    g.translate(3, 4)
    g.fillStyle = shadow
    g.fill(path, 'evenodd')
    g.translate(-3, -4)
    g.fillStyle = ink
    g.fill(path, 'evenodd')
    g.translate(94, 0)
  }
  g.restore()
}

function artwork(g, w, h) {
  const night = '#170f27',
    gold = '#ffc354',
    paper = '#fff6b2',
    mint = '#80fff4'
  const pie = (x, y, r, c) => {
    g.fillStyle = c
    g.beginPath()
    g.arc(x, y, r, 0, tau)
    g.fill()
  }
  function type(text, x, y, size, color, width, face = 'Anton') {
    g.font = size + 'px ' + face
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = color
    g.fillText(text, x, y, width)
  }
  function frame(rect, bg, paint) {
    const [x, y, a, b] = rect
    g.save()
    g.translate(x, y)
    g.fillStyle = bg
    g.fillRect(-5, -5, a + 10, b + 10)
    g.beginPath()
    g.rect(0, 0, a, b)
    g.clip()
    paint(a, b)
    g.restore()
  }
  function star(x, y, r, c) {
    g.beginPath()
    for (let i = 0; i < 16; i++) {
      const a = (i * tau) / 16,
        d = i % 2 ? 0.23 : i % 4 ? 0.52 : 1
      g.lineTo(x + r * d * Math.cos(a), y + r * d * Math.sin(a))
    }
    g.fillStyle = c
    g.fill()
  }
  function bulb(x, y, r) {
    const flare = g.createRadialGradient(x, y, 0, x, y, 3 * r)
    flare.addColorStop(0, '#ffffcc')
    flare.addColorStop(0.34, '#ffb847')
    flare.addColorStop(1, '#ff4b2400')
    pie(x, y, r * 3, flare)
    pie(x, y, 0.83 * r, '#ffffdf')
  }
  g.fillStyle = night
  g.fillRect(0, 0, w, h)
  frame(blade, '#8a122e', () => {
    const gradient = g.createLinearGradient(48, 0, 272, 0)
    gradient.addColorStop(0, '#c8212b')
    gradient.addColorStop(0.52, '#f04137')
    gradient.addColorStop(1, '#bd1124')
    g.fillStyle = gradient
    g.fillRect(38, 0, 244, 984)
    for (const x of [22, 298]) for (let i = 0; i < 37; i++) bulb(x, 18 + i * 26.3, 9)
    for (const x of [45, 269]) {
      g.fillStyle = '#ffe36c'
      g.fillRect(x, 0, 6, 984)
    }
    for (const [i, c] of [...'CINE'].entries()) {
      const y = 114 + i * 175
      type(c, 169, y + 7, 181, '#700b23', 171)
      type(c, 158, y, 181, paper, 171)
    }
    pie(160, 840, 130, night)
    pie(160, 840, 122, mint)
    pie(160, 840, 114, '#113547')
    type('88', 160, 845, 163, '#ff5020', 166)
    type('88', 160, 841, 163, paper, 166)
  })
  frame(title, '#911632', (a, b) => {
    g.fillStyle = '#ffebb0'
    g.fillRect(22, 32, a - 44, b - 64)
    for (const y of [15, 241]) for (let i = 0; i < 40; i++) bulb(18 + i * 29.4, y, 9)
    for (const y of [52, 92, 132, 172, 212]) {
      g.fillStyle = '#c79873'
      g.fillRect(24, y, a - 48, 2)
    }
    for (const x of [95, a - 95]) star(x, 128, 59, '#b61527')
    titleType(g, 165, 59, 854, 134, night, '#ee763d')
  })
  frame(corner, '#b51235', (a, b) => {
    for (let j = -13; j <= 13; j++) {
      g.beginPath()
      g.moveTo(a / 2, b / 2)
      g.lineTo(a / 2 + j * 46, 0)
      g.lineTo(a / 2 + j * 46 + 22, 0)
      g.fillStyle = '#f5552a'
      g.fill()
    }
    for (const y of [15, 241]) for (let i = 0; i < 16; i++) bulb(18 + i * 29.6, y, 9)
    type('CINEMA', a / 2, 120, 116, paper, a - 62)
    type('★  8 8  ★', a / 2, 199, 35, mint, 260)
  })
  frame(premiere, '#102e3e', (a, b) => {
    for (const x of [27, 35, a - 27, a - 35]) {
      g.fillStyle = gold
      g.fillRect(x, 0, 3, b)
    }
    type('SKATE  PREMIERE', a / 2, 85, 76, paper, a - 110)
    type('7 : 30   ★   9 : 15', a / 2, 174, 57, mint, a - 116)
  })
  posters.forEach((box, i) =>
    frame(box, night, (a, b) => {
      const tint = i ? mint : '#ff5236'
      for (let n = 0; !i && n < 26; n++) {
        const t = (tau * n) / 26
        g.beginPath()
        g.moveTo(147, 188)
        for (const r of [t, t + 0.125]) g.lineTo(147 + 410 * Math.cos(r), 188 + 410 * Math.sin(r))
        g.fillStyle = '#983431'
        g.fill()
      }
      if (i) {
        pie(156, 163, 108, tint)
        pie(116, 144, 94, night)
        for (const [x, y] of [
          [54, 98],
          [258, 68],
          [93, 175],
          [145, 63],
        ])
          star(x, y, 14, paper)
      } else {
        pie(147, 188, 125, tint)
        pie(147, 188, 109, night)
      }
      for (let n = 0; n < 9; n++) {
        const x = 61 + 20 * n
        g.fillStyle = tint
        g.fillRect(x, 278, 18, -37 - 53 * Math.cos(n * 12.7 + 1) ** 2)
      }
      g.save()
      g.translate(i ? 158 : 144, i ? 178 : 139)
      g.rotate(i ? 0.28 : -0.65)
      if (i) g.scale(0.72, 0.72)
      g.fillStyle = paper
      g.beginPath()
      g.roundRect(-106, -19, 212, 38, 19)
      g.fill()
      for (const x of [-67, 67]) pie(x, 28, 10, gold)
      star(0, 0, 24, night)
      g.restore()
      g.fillStyle = night
      g.fillRect(0, 278, a, b - 278)
      type('★  CINEMA 88  ★', 147, 29, 28, paper, 240)
      if (i) type('NIGHT RAIL', 147, 346, 60, tint, 264)
      else titleType(g, 14, 311, 266, 63, tint, '#601139')
      type(i ? 'MIDNIGHT  •  16 MM' : 'TODAY  •  35 MM', 147, 414, 29, paper, 227)
    }),
  )
  frame(transom, night, (a, b) => {
    const backlight = g.createRadialGradient(a / 2, b, 18, a / 2, b, 473)
    backlight.addColorStop(0, '#ffc754')
    backlight.addColorStop(0.29, '#932b2d')
    backlight.addColorStop(0.82, night)
    g.fillStyle = backlight
    g.fillRect(0, 0, a, b)
    for (let j = -10; j <= 10; j++) {
      const x = a / 2 + j * 44
      g.beginPath()
      g.moveTo(a / 2, b)
      g.lineTo(x, 0)
      g.lineTo(x + 7, 0)
      g.fillStyle = gold
      g.fill()
    }
    for (let n = 0; n < 5; n++) {
      g.beginPath()
      g.arc(a / 2, b, 94 + n * 20, 0, tau)
      g.strokeStyle = n % 2 ? gold : mint
      g.lineWidth = 6
      g.stroke()
    }
    star(a / 2, b, 91, paper)
  })
  frame(lobby, night, (a, b) => {
    const windows = g.createLinearGradient(0, 0, 0, b)
    windows.addColorStop(0, '#814722')
    windows.addColorStop(0.39, '#e4a44e')
    windows.addColorStop(0.51, '#72312b')
    windows.addColorStop(1, '#150e22')
    g.fillStyle = windows
    g.fillRect(0, 0, a, b)
    g.fillStyle = '#211631'
    for (let i = 0; i < 6; i++) {
      g.fillRect(i * 48 + 6, 92, 37, 244)
      g.fillRect(i * 48 + 4, 359, 40, 5)
    }
    for (const x of [35, 127, 219]) {
      g.fillStyle = night
      g.fillRect(x - 2, 0, 4, 50)
      pie(x, 54, 13, paper)
    }
    type('8 8', a / 2, 186, 53, paper, 120)
    g.fillStyle = '#efba77'
    g.fillRect(0, 256, a, 6)
    g.fillRect(0, 366, a, 6)
  })
}

export function cinema(kit, west, south, reflection) {
  const { box, panel, canvas, unlit, metal, light, glow, rect } = kit
  const face = unlit(canvas(1536, 1024, artwork))
  const roll = { value: 0 }
  face.customProgramCacheKey = () => 'cinema-88'
  face.onBeforeCompile = shader => {
    shader.uniforms.roll = roll
    shader.fragmentShader =
      'uniform float roll;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec2 p = vec2(vMapUv.x, 1.-vMapUv.y)*vec2(1536.,1024.);
      bool edge = p.x<39. || (p.x>281. && p.x<320.);
      bool border = p.x>=336. && (abs(p.y-15.)<15. || abs(p.y-241.)<15.);
      bool side = p.x>=336. && p.x<816. && (abs(p.y-287.)<15. || abs(p.y-513.)<15.);
      if (edge || border || side) {
        float track = edge ? p.y : p.x;
        float pool = .5+.5*cos(.029*track-6.*roll);
        diffuseColor.rgb *= .56+pool*pool*1.64;
      }
    `,
      )
  }
  function uv([x, y, w, h]) {
    const u = (x + 1) / 1536,
      v = (y + 1) / 1024,
      r = (x + w - 1) / 1536,
      b = (y + h - 1) / 1024
    return [
      [u, 1 - b],
      [r, 1 - b],
      [r, 1 - v],
      [u, 1 - v],
    ]
  }
  // A charged pop off the cab can reach the upper windows. Keep even the
  // high neon and brass inside the original stone trim's 23 cm projection.
  // panel() runs left to right along +z when facing the west facade.
  for (const front of [true, false]) {
    const span = front ? 8.1 : 8,
      center = span / 2
    const p = (u, y, d) => [west + (front ? u : -d), y, south + (front ? d : u - 8)]
    const trim = (x, y, d, w, h, t, color, mat = metal) =>
      box(...p(x, y, d), front ? w : t, h, front ? t : w, color, mat)
    const print = (x, y, d, w, h, tile) =>
      panel(...p(x, y, d), w, h, front ? 0 : Math.PI / 2, 0xffffff, face, uv(tile))
    // Recess the ticket lobby behind the wall line, including the handles.
    trim(center, 2.2, -0.323, span - 0.55, 4.4, 0.115, ink)
    trim(center, 6.55, -0.044, span, 3.8, 0.108, ink)
    for (const u of [0.26, 2.28, 5.72, 7.74]) {
      trim(u, 2.2, -0.186, 0.28, 4.4, 0.13, gilt)
      trim(u, 2.2, -0.12, 0.059, 4.4, 0.02, cream, light)
      trim(u, 6.4, -0.049, 0.3, 3.85, 0.129, gilt)
      trim(u, 6.4, 0.023, 0.059, 3.85, 0.018, cream, light)
    }
    for (let j = 0; j < 4; j++) {
      const u = 2.81 + 0.79 * j
      print(u, 1.66, -0.247, 0.73, 3.13, [lobby[0] + j * 63, lobby[1], 63, lobby[3]])
      panel(...p(u, 1.66, -0.234), 0.74, 3.16, front ? 0 : Math.PI / 2, 0xffffff, reflection)
      for (const d of [-0.358, 0.358]) trim(u + d, 1.66, -0.17, 0.054, 3.27, 0.056, gilt)
      for (const y of [0.23, 1.13, 3.24]) trim(u, y, -0.2, 0.75, 0.12, 0.098, gilt)
      const grip = u + (j % 2 ? -0.22 : 0.22)
      trim(grip, 1.41, -0.145, 0.056, 0.49, 0.05, cream)
      for (const y of [1.2, 1.62]) trim(grip, y, -0.18, 0.056, 0.046, 0.12, gilt)
    }
    for (const [j, u] of [1.23, 6.77].entries()) {
      trim(u, 1.85, -0.235, 1.68, 2.74, 0.14, gilt)
      print(u, 1.85, -0.155, 1.53, 2.59, posters[j])
      print(u, 6.5, 0.018, 1.72, 3.51, transom)
      for (const y of [3.61, 3.82, 4.03]) trim(u, y, -0.2, 1.42, 0.05, 0.04, gilt)
    }
    rect(...p(4, 0.021, 0.49), front ? 8 : 2.6, front ? 2.6 : 8, 0x955117, glow)
    print(4, 3.82, -0.121, 3.1, 1.05, premiere)
    print(4, 6.51, 0.018, 3.1, 3.48, transom)
    trim(4, 3.25, -0.087, 7.93, 0.078, 0.153, gilt)
    trim(4, 8.06, 0.019, 7.93, 0.078, 0.025, gilt)
    // The lightboxes wrap around the corner. The brass steps sit outside
    // the image area so the whole chase pattern reads from the sidewalk.
    const mid = 9.44,
      half = 0.88
    trim(center, mid, 0.06, span, 2.31, 0.23, red)
    print(center, mid, 0.185, front ? span : 3.3, 2 * half, front ? title : corner)
    if (!front) {
      for (const side of [-1, 1])
        for (let j = -2; j <= 2; j++) {
          const length = 2.29 - 0.29 * Math.abs(j)
          const u = center + side * (1.65 + length / 2)
          trim(u, mid + j * 0.32, 0.193, length, 0.19, 0.047, gilt)
          trim(u, mid + j * 0.32, 0.22, length, 0.062, 0.012, j === 0 ? aqua : cream, light)
        }
    }
    for (const sign of [-1, 1]) {
      const y = mid + sign * half
      trim(center, y + sign * 0.053, 0.169, span + 0.14, 0.1, 0.097, gilt)
      trim(center, y + sign * 0.134, 0.192, span + 0.194, 0.059, 0.062, aqua, light)
      trim(center, y + sign * 0.208, 0.153, span + 0.11, 0.082, 0.095, gilt)
    }
  }
  // Return the brass moulding around the exposed outside corner.
  box(west + 0.22, 4.13, south - 0.22, 0.16, 8.26, 0.16, gilt, metal)
  box(west - 0.072, 9.44, south + 0.072, 0.2, 2.32, 0.2, gilt, metal)
  box(west - 0.162, 9.44, south + 0.162, 0.067, 2.3, 0.067, cream, light)
  // The tower masks one stack of windows. Build the fluted backing,
  // stepped crown and three luminous fins as actual relief.
  const cx = west + 4.05
  const beam = (u, y, d, w, h, t, c, m = metal) => box(cx + u, y, south + d, w, h, t, c, m)
  beam(0, 16.05, 0.044, 3.26, 11.17, 0.119, red)
  panel(cx, 16.05, south + 0.113, 3.04, 10.95, 0, 0xffffff, face, uv(blade))
  for (const side of [-1, 1]) {
    beam(side * 1.566, 16.05, 0.113, 0.098, 11.18, 0.15, gilt)
    beam(side * 1.638, 16.05, 0.092, 0.042, 11.07, 0.058, aqua, light)
    for (let i = 0; i < 3; i++) {
      const w = 0.79 - i * 0.218
      beam(side * (1.58 + w / 2), 10.63 + i * 0.203, 0.064, w, 0.188, 0.112, gilt)
      beam(side * (1.58 + w / 2), 10.67 + i * 0.203, 0.127, w, 0.047, 0.034, cream, light)
    }
  }
  for (let n = 0; n < 4; n++) {
    const width = 3.33 - 0.68 * n,
      y = 21.61 + 0.228 * n
    beam(0, y, 0.075, width, 0.231, 0.17, n % 2 ? red : gilt)
    beam(0, y + 0.066, 0.168, width + 0.052, 0.044, 0.038, cream, light)
  }
  for (const side of [-1, 0, 1]) {
    const h = 1.34 - Math.abs(side) * 0.46
    beam(side * 0.22, 22.11 + h / 2, 0.066, 0.158, h, 0.145, gilt)
    beam(side * 0.22, 22.11 + h / 2, 0.147, 0.067, h, 0.037, aqua, light)
  }
  return time => {
    roll.value = time
  }
}
