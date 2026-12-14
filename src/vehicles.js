import { DoubleSide, MeshStandardMaterial } from 'three'

const { sin, cos, PI, floor, min, max } = Math
const sides = [-1, 1]
const rubber = 0x17191c, black = 0x111621, chrome = 0xced3d6, glass = 0x172c43

// Project the same two triangles per quad as parks.poly. Only upward faces
// can support wheels. Half-metre bins keep the hot height query local, even
// where the hood meets the windshield or a wheel arch overlaps the body.
function vehicleDeck(registerHeight, x, z, w, d) {
  const bins = new Map()
  const key = (i, j) => i + j * 64
  function triangle(a, b, c, trim) {
    const u = b[0] - a[0], v = b[2] - a[2], r = c[0] - a[0], s = c[2] - a[2]
    const det = u * s - v * r
    if (Math.abs(det) < 1e-9 || (!trim && det > 0)) return
    const sample = (X, Z) => {
      const dx = X - a[0], dz = Z - a[2]
      const i = (dx * s - dz * r) / det, j = (dz * u - dx * v) / det
      return i >= -1e-7 && j >= -1e-7 && i + j <= 1.0000001
        ? a[1] + i * (b[1] - a[1]) + j * (c[1] - a[1]) : 0
    }
    const right = floor(2 * max(a[0], b[0], c[0])), far = floor(2 * max(a[2], b[2], c[2]))
    for (let i = floor(2 * min(a[0], b[0], c[0])); i <= right; i++)
      for (let j = floor(2 * min(a[2], b[2], c[2])); j <= far; j++) {
        const id = key(i, j)
        if (!bins.has(id)) bins.set(id, [])
        bins.get(id).push(sample)
      }
  }
  registerHeight(x, z, w, d, 0, (u, v) => {
    const X = x + u, Z = z + v
    const bin = bins.get(key(floor(2 * X), floor(2 * Z)))
    let h = 0
    if (bin) for (const sample of bin) h = max(h, sample(X, Z))
    return h
  })
  return ([a, b, c, e], trim = false) => {
    triangle(a, b, c, trim)
    if (e) triangle(a, c, e, trim)
  }
}

// Local axes are nose, up, passenger side. Each course batches the bodywork
// into the same spatial chunks as the surrounding buildings. Skip the worn
// rail shader here so the park panorama reads in the lacquer and windows.
export function coachwork({ poly, rod, solid, register, canvas, index, registerHeight }) {
  const finish = register(new MeshStandardMaterial({ side: DoubleSide, metalness: .42, roughness: .2 }))
  finish.userData.vehicle = true
  let glazing
  function windshield() {
    if (glazing) return glazing
    const map = canvas(512, 128, g => {
      const grad = g.createLinearGradient(0, 0, 0, 128)
      const sky = [
        ['#87b7cf', '#3a5f77', '#172738'],
        ['#9c7f83', '#535576', '#231e35'],
        ['#7370ad', '#243853', '#100d23'],
      ][index]
      grad.addColorStop(0, sky[0])
      grad.addColorStop(.61, sky[1])
      grad.addColorStop(.69, sky[2])
      grad.addColorStop(1, '#0d1018')
      g.fillStyle = grad
      g.fillRect(0, 0, 512, 128)
      // Keep the tint neutral. The park environment supplies the moving reflection.
      const glare = g.createLinearGradient(0,0,512,0)
      for (const [v, c] of [[0,'#05071880'],[.22,'#91b1be14'],[.65,'#7e9ab611'],[1,'#0a0a2260']])
        glare.addColorStop(v,c)
      g.fillStyle = glare
      g.fillRect(0,0,512,128)
      g.fillStyle = '#0a0e1d8a'
      g.fillRect(0,0,512,7)
      g.fillStyle = '#adcfe814'
      g.transform(1,0,.59,1,0,0)
      for (const x of [-8,27,68,267,370]) g.fillRect(x,0,x%2 ? 8 : 28,128)
    })
    glazing = register(new MeshStandardMaterial({ map, side: DoubleSide, roughness: .105, metalness: .32, envMapIntensity: 2.3 }))
    glazing.userData.vehicle = true
    return glazing
  }

  // Loft horizontal sections [height, rear, front, half-width, corner radius,
  // normal elevation]. The corner tangents meet both flat sides exactly.
  function shell(p, sections, color, offset = 0, steps = 4, deck) {
    const origin = p(0, 0, 0)
    let last
    for (const [level, [y, rear, front, w, r, slope = 0]] of sections.entries()) {
      const next = []
      for (let i = 0; i < 4; i++) {
        const u = i === 0 || i === 3 ? front - r : rear + r
        const v = offset + (i < 2 ? w - r : r - w)
        for (let j = 0; j <= steps; j++) {
          const a = (i + j / steps) * PI / 2
          const point = p(u + r * cos(a), y, v + r * sin(a))
          const normal = p(cos(a) * cos(slope), sin(slope), sin(a) * cos(slope)).map((n, k) => n - origin[k])
          next.push({ point, normal })
        }
      }
      if (last) for (let j = 0; j < next.length; j++) {
        const k = (j + 1) % next.length
        const strip = [last[j], next[j], next[k], last[k]]
        const c = typeof color === 'function' ? color(level, j % (steps + 1), Math.floor(j / (steps + 1))) : color
        const window = c === glass
        // Compress the reflected street on short, curved corner segments.
        const extent = j % (steps+1) === steps ? 1 : .037
        const points = strip.map(v => v.point)
        deck?.(points)
        poly(points, window ? 0xffffff : c, window ? windshield() : finish,
          window ? [[0, 0], [0, 1], [extent, 1], [extent, 0]] : undefined, strip.map(v => v.normal))
      }
      last = next
    }
    const center = p((sections.at(-1)[1] + sections.at(-1)[2]) / 2, sections.at(-1)[0], offset)
    for (let j = 0; j < last.length; j++) {
      const cap = [center, last[(j + 1) % last.length].point, last[j].point]
      deck?.(cap)
      poly(cap, typeof color === 'function' ? color(0) : color, finish)
    }
  }

  function body(p, w, d) {
    const [x, , z] = p(0, 0, 0)
    // Include the narrow overhang of the sidewalls and lamp covers.
    const deck = vehicleDeck(registerHeight, x, z, w + .3, d + .3)
    const skin = (sections, color) => shell(p, sections, color, 0, 4, deck)
    return { skin, deck }
  }

  // Recessed wheel well, rolled fender lip, rounded tire, dished rim and
  // swept alloy spokes. Radius is also the axle height in metres.
  function wheel(p, x, side, w, r, color, spokes, deck) {
    const point = (a, radius, depth) => p(x + cos(a) * radius * r, r + sin(a) * radius * r, side * (w + depth * r))
    const axis = (d) => point(0, 0, d)
    const ring = (a, b, inner, outer, c, mat = solid) => {
      rod(axis(a), axis(b), inner * r, c, mat, 16, outer * r)
      // Only the top half of the exposed tire and rim can carry a board.
      if (deck && b > 0) for (let i = 0; i < 8; i++) {
        const u = PI * i / 8, v = PI * (i + 1) / 8
        deck([point(u, inner, a), point(v, inner, a), point(v, outer, b), point(u, outer, b)], true)
      }
    }
    for (let i = 0; i < 10; i++) {
      const a = PI * i / 10, b = PI * (i + 1) / 10
      const arch = [point(a, 1.04, .03), point(b, 1.04, .03), point(b, 1.16, -.12), point(a, 1.16, -.12)]
      poly(arch, color, finish)
      deck?.(arch, true)
    }
    ring(-.06, -.05, 1.08, 0, black)
    ring(-.56, .005, 1, 1, rubber)
    ring(.005, .064, 1, .87, 0x242529)
    ring(.064, .065, .87, .66, rubber)
    ring(.065, .086, .66, .59, chrome, finish)
    ring(.086, .035, .59, .535, 0x4a5360, finish)
    ring(.035, .036, .535, 0, 0x141822)
    ring(.038, .045, .485, .285, 0x606570, finish)
    if (spokes === 0) {
      ring(.063, .096, .575, .372, 0x81858a, finish)
      ring(.096, .131, .372, .262, 0x373943)
      ring(.131, .177, .262, 0, chrome, finish)
      for (let i = 0; i < 8; i++) {
        const a = i*PI/4
        const vent = [point(a-.103,.432,.097), point(a+.103,.432,.097),
          point(a+.149,.53,.083),point(a-.149,.53,.083)]
        poly(vent,black,finish)
        deck?.(vent,true)
      }
      return
    }
    for (let i = 0; i < spokes; i++) {
      const a = 2 * PI * i / spokes
      poly([point(a - .42, .12, .13), point(a + .42, .12, .13),
        point(a + .21, .63, .09), point(a - .02, .63, .09)], chrome, finish)
    }
    ring(.104,.154,.222,.179,0x8d939d,finish)
    ring(.154,.155,.179,0,0x343d4a,finish)
    for (let i=0;i<5;i++) {
      const a = 2*PI*i/5
      poly([point(a-.26,.092,.158),point(a+.26,.092,.158),
        point(a+.17,.159,.158),point(a-.17,.159,.158)],chrome,finish)
    }
  }
  return { shell, body, wheel, finish, windshield }
}

export function parkedCars(kit) {
  const { poly, rect, rod, solid, decal, light } = kit
  const { shell, body, wheel, finish } = coachwork(kit)
  const plate = kit.lit(kit.canvas(256, 112, g => {
    g.fillStyle = '#f0e9cf'
    g.fillRect(0, 0, 256, 112)
    g.fillStyle = '#c9372c'
    g.fillRect(5, 6, 246, 10)
    g.fillStyle = '#183053'
    g.font = 'bold 76px monospace'
    g.textAlign = 'center'
    g.fillText('HF-88', 128, 93)
  }))
  return function car(x, z, color, taxi = false, stripes = false) {
    const p = taxi ? (u, y, v) => [x + v, y, z - u] : (u, y, v) => [x + u, y, z + v]
    const shadow = (u, v, w, d, y) => rect(...p(u, y, v), taxi ? d : w, taxi ? w : d, 0x100e1b, decal)
    const length = taxi ? 2.46 : 2.265, axle = taxi ? 1.55 : 1.415, width = taxi ? .97 : .945
    const base = taxi ? .895 : .92, top = taxi ? 1.58 : stripes ? 1.375 : 1.49
    shadow(0, 0, length * 3.05, 3.4, .012)
    shadow(0, 0, length * 2.25, 2.5, .013)
    const w = taxi ? 1.97 : 4.53, d = taxi ? 5 : 1.89
    kit.solids.push({ x, z, w, d, h: base, vehicle: true })
    const { skin, deck } = body(p, w, d)
    skin([
      [.16, -length + .17, length - .17, width - .13, .24, -.7],
      [.245, -length + .025, length - .025, width - .042, .29, -.26],
      [.32, -length, length, width - .03, .32],
      [.45, -length, length, width - .035, .3],
      [.52, -length + .024, length - .026, width - .048, .33, .21],
      [.62, -length + .034, length - .034, width - .016, .31, -.23],
      [.76, -length + .084, length - .084, width, .38, .21],
      [base - .05, -length + .159, length - .18, width - .043, .42, .79],
      [base, -length + .268, length - .335, width - .145, .37, 1.5],
    ], i => i === 1 ? black : color)
    const rear = taxi ? -1.79 : stripes ? -1.93 : -1.68
    const front = taxi ? 1.53 : stripes ? 1.285 : 1.4
    const sweep = taxi ? .88 : stripes ? 1.235 : .715
    const rake = taxi ? .955 : stripes ? 1.08 : .96
    const cabin = (t, inset, slope) => [base + t * (top - base),
      rear + sweep * t + inset, front - rake * t - inset,
      width - .134 - .202 * t - inset, .35 - t * .131, slope]
    skin([cabin(0, 0, .26), cabin(.055, 0, .29), cabin(.758, -.028, .622),
      cabin(.808, -.021, .717), cabin(.932, .045, 1.16), cabin(1, .145, 1.55)],
    (i, j, corner) => {
      if (i > 3 || i === 0) return color
      if (i === 1 || i === 3) return black
      if (j === 4) return glass
      // Broader C-pillars than the windscreen surround.
      return corner === 1 || corner === 2 || j === (corner === 0 ? 2 : 1) ? color : glass
    })
    if (taxi) {
      shell(p, [[1.565,-.227,.227,.37,.07], [1.62,-.223,.223,.364,.067],
        [1.765,-.17,.17,.332,.059], [1.795,-.142,.142,.303,.05]],
        i => i===1 ? black : 0xffe1a4, 0, 3, deck)
    }
    for (const s of sides) {
      const at = (u, y, d) => p(u, y, s * d)
      const trim = (points, c, material = finish) => poly(points.map(a => at(...a)), c, material)
      for (const k of sides) {
        wheel(p, k * axle, s, width + .009, .34, color, taxi ? 8 : 5, deck)
        shadow(k * axle, s * (width - .065), 1.09, .69, .014)
        const f = (y, v, inset) => p(k * (length - inset), y, s * v)
        // Lamp lenses follow the rolled ends of the fenders.
        const lens = (a, b, ya, yb, c, mat, lift = .009) => {
          const pt = (v, y) => f(y + Math.max(0, v - .45) * .108, v,
            .034 + (y - .62) * .275 + Math.max(0, v - .611) * .22 + Math.max(0, v - .73) * .47 - lift)
          for (const end of [.61, .73, b]) {
            if (a >= b || end <= a || end > b) continue
            const points = [pt(a, ya), pt(end, ya), pt(end, yb), pt(a, yb)]
            deck(points, true)
            poly(points, c, mat)
            a = end
          }
        }
        lens(.393,.83,.55,.716,black,solid,.015)
        lens(.41,.765,.569,.696,k > 0 ? 0x363e49 : 0x981019,finish,.02)
        lens(.777,.811,.568,.691,0xff932c,light,.021)
        if (k > 0) {
          // Paired projector bowls inside a single swept running light.
          lens(.423,.762,.669,.688,0xfff7e3,light,.029)
          for (const v of [.502,.66]) {
            const center = d => f(.616+(v-.45)*.108,v,(v-.611)*.22+.034-d)
            rod(center(.012),center(.036),.055,0xcad7dc,finish,10,.048)
            rod(center(.036),center(.04),.048,0x536377,finish,10,.031)
            rod(center(.04),center(.045),.031,0xfff2ce,light,10,0)
          }
        } else {
          for (let i=0;i<6;i++) lens(.424+i*.056,.466+i*.056,.593,.68,0xff3021,light,.024)
          lens(.41,.763,.57,.59,0xe6b89b,light,.026)
        }
        const vent = (v, y) => f(y, v, -.006)
        poly([vent(.442, .312), vent(.583, .34), vent(.612, .45), vent(.493, .45)], black, finish)
      }
      trim([[-axle + .34, .246, width - .03], [axle - .34, .246, width - .03],
        [axle - .34, .321, width - .018], [-axle + .34, .321, width - .018]], black)
      trim([[-axle + .34, .313, width - .017], [axle - .34, .313, width - .017],
        [axle - .34, .332, width - .024], [-axle + .34, .332, width - .024]], chrome)
      const pillar = taxi ? -.12 : stripes ? -.46 : -.32
      const end = taxi ? 1.045 : stripes ? .765 : .876
      const window = (u, t) => {
        const [y, , , w] = cabin(t, -.028 * max(0,(t-.055)/.703))
        return at(u, y, w + .004)
      }
      poly([window(pillar - .065, .05), window(pillar + .048, .05),
        window(pillar + .015, .758), window(pillar - .096, .758)], black, finish)
      // A swept rear quarter light and black window seals. The tips
      // follow the sloping cabin instead of extending past the roof.
      const edge = (frontSide,t) => {
        const [,back,nose,,r] = cabin(t,-.028*(t-.055)/.703)
        return window(frontSide ? nose-r : back+r,t)
      }
      const seal = (a,b,r,c) => rod(a,b,r,c,finish,5,r,face => deck(face,true))
      for (const side of [true,false])
        seal(edge(side,.055),edge(side,.758),.021,black)
      seal(edge(false,.758),edge(true,.758),.016,chrome)
      const wiper = (v, t) => at(front - t * rake + .013, base + (top - base) * t, v)
      rod(wiper(.02, .084), wiper(.514, .128), .012, black, solid, 5)
      seal(window(rear + .33, .045), window(front - .355, .045), .012, chrome)
      for (const u of [end, pillar - .09, ...(taxi ? [-1.05] : [])]) {
        const path = [[.285, -.031], [.45, -.029], [.52,-.042], [.624, -.01], [.761, .005], [.849, taxi ? -.039 : -.026]]
        for (let i = 1; i < path.length; i++) {
          const [a, wa] = path[i - 1], [b, wb] = path[i]
          trim([[u, a, width + wa], [u + .01, a, width + wa], [u + .01, b, width + wb], [u, b, width + wb]], black)
        }
      }
      for (const u of taxi ? [-.92, 0] : [-.115])
        rod(at(u - .078, .78, width + .002), at(u + .077, .78, width + .002), .018, chrome, finish, 6)
      for (const k of sides) {
        const x = k*axle
        const y = .34
        for (let j=0;j<12;j++) {
          const pt = (n,r,v) => at(x+r*cos(n*PI/12), y+r*sin(n*PI/12), width+v)
          const arch = [pt(j,.353,.026),pt(j+1,.353,.026),pt(j+1,.412,-.004),pt(j,.412,-.004)]
          poly(arch,color,finish)
          deck(arch,true)
        }
      }
      if (taxi) for (let i = -8; i < 9; i++) {
        const u = i * .119, y = .648 + (i % 2 ? .061 : 0), w = width + (y - .76) * .117 + .004
        trim([[u, y, w], [u + .119, y, w], [u + .119, y + .061, w + .007], [u, y + .061, w + .007]], black)
      }
      rod(at(end, .931, width - .162), at(end - .055, 1.005, width + .09), .034, black, solid)
      shell(p, [[.958, end - .173, end + .016, .094, .065, -.6],
        [1.038, end - .18, end + .038, .131, .09, .17],
        [1.083, end - .151, end - .018, .093, .059, 1.34]], i => i === 1 ? black : color, s * (width + .07), 2)
      if (stripes) for (const [u, v, y] of [[rear - .008, -length + .27, base], [front + .02, length - .338, base],
        [rear + sweep + .156, front - rake - .156, top]]) {
        trim([[u, y + .003, .152], [v, y + .003, .152], [v, y + .003, .302], [u, y + .003, .302]], 0xe5ddc9)
      }
      const face = (w0, w1, y0, y1, a, b, c) => {
        const f = (w, y, d) => p(s * (length + d), y, w)
        const points = [f(-w0, y0, a), f(w0, y0, a), f(w1, y1, b), f(-w1, y1, b)]
        deck(points, true)
        poly(points, c, finish)
      }
      face(.45, .36, .288, .439, .004, .004, black)
      face(.606,.641,.262,.285,-.008,.006,0x434953)
      for (let i=0;i<3;i++)
        face(.397-i*.024,.389-i*.024,.313+i*.041,.323+i*.041,.01,.012,0x505257)
      if (s > 0) {
        face(.378,.424,.523,.749,-.011,-.061,chrome)
        face(.353,.407,.534,.735,-.006,-.054,black)
        for (let i = 0; i < 3; i++) face(.344, .344, .569 + .05 * i, .58 + .05 * i, -.012 * i, -.012 * i, chrome)
      } else {
        face(.401, .401, .639, .703, -.022, -.046, 0x620f12)
        face(.07, .055, .592, .653, -.013, -.024, chrome)
        for (const k of sides) {
          const exhaust = t => p(-length-t,.373,k*.532)
          rod(exhaust(-.018), exhaust(.022), .046, chrome, finish, 12)
          rod(exhaust(.022), exhaust(.023), .046, chrome, finish, 12, .035)
          rod(exhaust(.015), exhaust(.016), .036, 0x06090d, light, 12, 0)
        }
      }
      const tag = (v, h) => p(s * (length + .013), h, -s * v)
      poly([tag(-.174, .367), tag(.174, .367), tag(.174, .511), tag(-.174, .511)], 0xffffff, plate)
    }
  }
}
