import { schoolHawks } from './schoolHawks.js'
import { roofTiles } from './roofTiles.js'
import { coachwork } from './vehicles.js'

// Bellwood High. Distances in metres. The spaces between the lines form
// four rows of buildings, with open east-west paths at each intersection.
export function school(kit) {
  const { box, rod, panel, rect, poly, solid, metal, slab, stripes, decal, canvas, lit, unlit,
    assets, posts, solids, rand, addRail, registerHeight } = kit
  const { PI, sin, cos } = Math
  const sides = [-1, 1]
  const navy = 0x14324a, teal = 0x147477, gold = 0xffb329, cream = 0xfff4da
  const steel = 0x6d7880, ink = 0x202637, brick = 0xb55e44
  const block = (x, z, w, d, h, vehicle = false) => {
    solids.push({ x, z, w, d, h, vehicle })
    rect(x, 0.016, z, w * 1.75, d * 1.45, 0x34252a, decal)
  }
  const uv = (x, y, w, h) => [[x, y + h], [x + w, y + h], [x + w, y], [x, y]]
    .map(([u, v]) => [u / 2048, 1 - v / 2048])

  // One print sheet for the campus. The window reflections, mini blinds and
  // locker vents remain legible up close without adding individual meshes.
  const labels = [
    'BELLWOOD HIGH', 'HOME OF THE HAWKS', 'CAFETERIA', 'GYMNASIUM',
    'VISUAL ARTS', 'SCIENCE LAB', 'LIBRARY', 'MUSIC HALL',
    'AUDITORIUM', 'STUDENT UNION', 'BELLWOOD USD', 'SCHOOL BUS',
    'HOME   78     04:23     72   GUEST', 'VARSITY', 'GO HAWKS!', 'CLASS OF 26',
  ]
  const print = lit(canvas(2048, 2048, (g) => {
    const fill = (color, x, y, w, h) => {
      g.fillStyle = color
      g.fillRect(x, y, w, h)
    }
    for (const [i, label] of labels.entries()) {
      const bus = i === 10 || i === 11
      const x = i % 2 * 1024, y = Math.floor(i / 2) * 128
      fill(bus ? '#ffac12' : i % 2 ? '#086360' : '#0f2d45', x, y, 1024, 128)
      if (!bus) for (const line of [5, 117]) fill('#ffbe37', x + 6, y + line, 1012, 6)
      g.font = 'italic 900 102px Anton, Impact, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = bus ? '#1a1e22' : i === 12 ? '#ff9d2f' : '#fff4d9'
      g.fillText(label, x + 512, y + 68, 955)
    }
    // Banks of paired sash windows, glazed doors and a band of school lockers.
    for (let j = 0; j < 2; j++) {
      const y = 1024 + j * 512
      fill('#433d3b', 0, y, 1024, 512)
      for (let i = 0; i < 8; i++) {
        const x = i * 128
        const pane = g.createLinearGradient(x, y, x + 80, y + 500)
        pane.addColorStop(0, '#132333')
        pane.addColorStop(0.28, '#6492a5')
        pane.addColorStop(0.62, '#365671')
        pane.addColorStop(1, '#1a3443')
        fill(pane, x + 5, y + 6, 117, 500)
        fill('#d8dcda', x + 1, y, 4, 512)
        fill('#9cb0b6', x, y + 133, 128, 9)
        if (j) {
          fill('#176061', x + 5, y + 319, 117, 183)
          fill('#ffce6b', x + (i % 2 ? 10 : 99), y + 253, 11, 56)
        } else {
          for (let k = 0; k < 9 + (i * 17) % 16; k++)
            fill(k % 2 ? '#cad6cf92' : '#e9ede696', x + 6, y + 8 + 11 * k, 116, 8)
          fill('#aca69a', x, y + 338, 128, 9)
        }
      }
      for (let i = 0; i < 18; i++) {
        const x = 1024 + i * 57
        fill('#102939', x, y, 57, 512)
        for (const k of [0, 256]) {
          const paint = g.createLinearGradient(x, 0, x + 54, 0)
          paint.addColorStop(0, '#61a5a8')
          paint.addColorStop(0.1, j ? '#226388' : '#297978')
          paint.addColorStop(1, j ? '#185376' : '#195c5e')
          fill(paint, x + 2, y + k + 3, 53, 249)
          for (const l of [28, 203])
            for (let t = 0; t < 4; t++) {
              fill('#83c6c6', x + 13, y + k + l + t * 6, 31, 4)
              fill('#0c3841', x + 13, y + k + l + t * 6, 31, 3)
            }
          fill('#182a35', x + 39, y + k + 97, 10, 33)
          fill('#afbab4', x + 40, y + k + 99, 8, 21)
          fill('#ffe5a7', x + 18, y + k + 11, 19, 7)
        }
      }
    }
    for (let i = 0; i < 28000; i++)
      fill(i % 2 ? '#ffefda21' : '#26151129', rand() * 2048, rand() * 2048, 1 + rand() * 4, 2)
  }))
  function sign(i, x, y, z, w, h, a = 0) {
    panel(x, y, z, w, h, a, 0xffffff, print, uv(i % 2 * 1024 + 4, Math.floor(i / 2) * 128 + 3, 1016, 122))
  }
  const brickwork = lit(canvas(512, 512, (g) => {
    g.fillStyle = '#bf9981'
    g.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 32; j++)
      for (let i = -1; i < 10; i++) {
        g.fillStyle = 'hsl(' + (12 + rand() * 6) + ' 44% ' + (39 + rand() * 12) + '%)'
        g.fillRect((i + j % 2 / 2) * 51.2, j * 16, 50, 14.8)
      }
  }, true))
  function masonry(x, y, z, w, h, a) {
    panel(x, y, z, w, h, a, 0xffffff, brickwork, [[0, 0], [w / 3, 0], [w / 3, h / 3], [0, h / 3]])
  }
  const bulletin = lit(canvas(512,384,g => {
    g.fillStyle = '#554633'
    g.fillRect(0,0,512,384)
    for (let i=0;i<7;i++) {
      g.save()
      g.translate(74+i%4*114,105+Math.floor(i/4)*157)
      g.rotate(.085*Math.sin(i*8))
      g.fillStyle = ['#fff9d8','#e4ae4a','#7abaca'][i%3]
      g.fillRect(-52,-80,105,148)
      g.fillStyle = '#132839'
      g.font = 'bold 22px sans-serif'
      g.textAlign = 'center'
      g.fillText(['CLUBS','TRYOUTS','JAZZ','EXAMS','ART','HAWKS','GAMES'][i],0,-46,91)
      for (let j=0;j<7;j++) g.fillRect(-39,12*j-18,65+12*Math.cos(j),5)
      g.fillStyle = '#b0231a'
      g.fillRect(-5,-78,10,10)
      g.restore()
    }
  }))
  function wing(x, z, floors, id, d = 24) {
    const h = floors * 4 + 0.8
    const paint = id % 2 ? teal : navy
    block(x, z, 8.5, d, h)
    box(x, h / 2, z, 8.4, h, d, 0xe3d1b6, slab)
    box(x, 0.23, z, 8.55, 0.46, d + 0.08, 0x766358)
    box(x, h - 0.3, z, 8.67, 0.55, d + 0.24, paint)
    box(x, h + 0.03, z, 8.9, 0.15, d + 0.38, cream)
    for (const s of sides) {
      const a = -s * PI / 2
      const front = z + s * (d / 2 + 0.03)
      masonry(x, h / 2, front, 8.4, h - 0.7, s < 0 ? PI : 0)
      panel(x, 1.42, front + s * 0.04, 4, 2.84, 0, 0xffffff, print, uv(1, 1538, 510, 507))
      const b = (u,y,v,w,h,d,c,m) => box(x+u,y,front+s*v,w,h,d,c,m)
      // A projecting portal with bronze pulls, sidelights and a notice case.
      b(0,2.971,.435,5.9,.229,1.19,paint)
      b(0,2.94,1.04,5.91,.057,.05,gold)
      b(0,3.687,.071,7.42,1.08,.19,ink)
      sign(id,x,3.687,front+s*.177,7.25,1,s<0?PI:0)
      for (let j=-2;j<=2;j++) b(j,1.42,.079,.062,2.84,.095,steel)
      for (const t of sides) {
        b(t*2.098,1.42,.081,.159,2.84,.27,cream)
        b(t*2.58,2.14,.102,.273,.508,.187,ink)
        b(t*2.58,2.14,.204,.195,.373,.054,cream,kit.light)
        b(t*3.776,h/2,.044,.312,h,.223,0x9e4e35)
        rod([x+2.78*t,2.456,front],[x+2.78*t,2.88,front+s*.942],.042,paint)
        for (const m of sides) b(t+m*.116,1.263,.129,.045,.368,.107,gold)
      }
      b(-s*3.194,1.58,.07,.889,.782,.148,steel)
      panel(x-s*3.194,1.58,front+s*.153,.818,.709,s>0?0:PI,0xffffff,bulletin)
      if (id % 3 !== 1) {
        // Stepped masonry parapet and a slatted attic vent.
        for (let j=0;j<3;j++) b(0,h+.23+j*.28,-.32,7.81-j*1.637,.326,.664,brick)
        b(0,h+.985,-.32,4.73,.128,.826,cream)
        for (let j=0;j<4;j++) b(0,h+.313+j*.156,.044,2.816,.092,.129,paint)
      }
      for (let k = 1; k < floors; k++) {
        const y = 2.12 + k*4
        panel(x,y,front+s*.05,6.6,2.3,0,0xffffff,print,uv(3,1027,1018,506))
        b(0,y-1.188,.139,6.93,.154,.387,cream)
        b(0,y+1.223,.28,7.1,.158,.645,paint)
        for (let j=-2;j<=2;j++) b(j*1.65,y,.118,.082,2.32,.204,cream)
      }
      for (let j = -1; j <= 1; j++) {
        const v = z + j * d / 3
        for (let k = 0; k < floors; k++) {
          const locker = k === 0 && (j || id === 2)
          const door = !k && !j
          const span = d/3-.72
          if (locker) {
            for (const y of [.305,2.693]) box(x+s*4.268,y,v,.146,.114,span+.12,steel)
            for (let n=-3;n<=3;n++) box(x+s*4.28,1.49,v+n*span/6,.089,2.35,.047,ink)
          } else if (k) {
            box(x+s*4.323,4*k+.894,v,.47,.12,span+.24,cream)
            box(x+s*4.454,4*k+3.226,v,.73,.131,span+.34,paint)
            for (let n=-2;n<=2;n++)
              box(x+s*4.335,4*k+2.047,v+n*span/4,.255,2.24,.088,cream)
          }
          panel(x + s * 4.24, 2.04 + 4 * k - (locker ? 0.55 : door ? 0.52 : 0), v, d / 3 - 0.72,
            locker ? 2.33 : door ? 3.04 : 2.23, a, 0xffffff, print,
            uv(locker ? 1028 : 3, 1028 + (locker ? id % 2 : +door) * 512, 1016, 504))
        }
      }
      for (let k = 1; k < floors; k++)
        box(x + s * 4.27, 4 * k + 0.18, z, 0.34, 0.44, d, paint)
      for (let j = 0; j <= 3; j++)
        box(x + s * 4.21, h / 2 - 0.3, z + (j / 3 - 0.5) * (d - 0.43), 0.37, h - 0.6, 0.42, brick)
      box(x + s * 4.46, 3.24, z, 0.96, 0.2, d, paint)
      box(x + s * 4.94, 3.24, z, 0.02, 0.07, d, gold)
    }
    box(x - 0.75, h + 0.53, z - 4, 3.5, 0.89, 2.98, steel)
    for (let k = -2; k <= 2; k++)
      box(x - 0.75, h + 0.57 + k * 0.14, z - 2.49, 2.95, 0.066, 0.07, ink)
  }

  wing(-25, 0, 2, 2)
  wing(-25, -60, 4, 6, 27)
  wing(25, -60, 4, 5, 27)
  wing(75, 60, 2, 3)
  wing(-75, 60, 3, 8)
  wing(-25, 120, 1, 4)
  wing(75, -120, 3, 7)
  wing(-75, 0, 1, 9)
  wing(25, 120, 2, 13)
  // Elevated link between the lab and library. Its soffit is 14 metres
  // above the stair line. The clock can be seen from either approach.
  const clock = lit(canvas(512, 512, g => {
    g.translate(256, 256)
    g.fillStyle = '#123548'
    g.fillRect(-256, -256, 512, 512)
    g.fillStyle = '#fff5d5'
    g.beginPath()
    g.arc(0, 0, 238, 0, 2 * PI)
    g.fill()
    for (let i = 0; i < 60; i++) {
      g.rotate(PI / 30)
      g.fillStyle = '#15344a'
      if (i % 5) g.fillRect(-2, -221, 4, 18)
      else g.fillRect(-8, -225, 16, 49)
    }
    g.rotate(PI * 0.58)
    g.fillRect(-12, -130, 24, 160)
    g.rotate(PI * 1.2)
    g.fillRect(-7, -177, 14, 200)
  }))
  box(0, 15.58, -50, 41.66, 3.16, 4.3, navy)
  box(0, 17.25, -50, 42, 0.25, 4.65, cream)
  box(0, 20.09, -50, 6.66, 5.45, 4.3, brick)
  box(0, 22.91, -50, 7.2, 0.34, 4.7, cream)
  for (const s of sides) {
    sign(s > 0 ? 0 : 1, 0, 15.58, -50 + s * 2.19, 26, 3.1, s < 0 ? PI : 0)
    panel(0, 20.04, -50 + s * 2.19, 5.23, 5.23, s < 0 ? PI : 0, 0xffffff, clock)
    for (const k of sides)
      panel(k * 16.8, 15.58, -50 + s * 2.2, 7.26, 2.48, 0, 0xffffff, print, uv(3, 1027, 1018, 506))
    poly([[-3.6, 23.08, -50 + s * 2.35], [3.6, 23.08, -50 + s * 2.35], [0, 26.6, -50]], teal)
    poly([[s * 3.6, 23.08, -52.35], [s * 3.6, 23.08, -47.65], [0, 26.6, -50]], navy)
  }
  rod([0, 26.4, -50], [0, 28.5, -50], 0.095, gold, metal)
  schoolHawks(kit)
  // Homecoming pennants hang between the clock walk and the two roofs.
  // Keep even the bottom of the cable high above a charged stair pop.
  function bunting(a, b, count, sag) {
    const point = (t, drop = 0) => [
      a[0] + (b[0] - a[0]) * t + drop * 0.15,
      a[1] + (b[1] - a[1]) * t - 4 * t * (1 - t) * sag - drop,
      a[2] + (b[2] - a[2]) * t + drop * 0.19,
    ]
    for (let j = 0; j < count; j++) {
      rod(point(j / count), point((j + 1) / count), 0.027, ink, solid, 4)
      const color = [gold, navy, cream, teal][j % 4]
      poly([point((j + 0.1) / count), point((j + 0.5) / count, 1.2), point((j + 0.9) / count)], color)
    }
  }
  bunting([-21, 14.2, -47.9], [21, 14.2, -47.9], 28, 1.8)
  for (const s of sides) {
    const x = s * 24
    rod([x, s > 0 ? 6.79 : 8.8, -10], [x, 13.6, -10], 0.1, steel, metal)
    bunting([x, 13.5, -10], [x, 16.5, -46.55], 22, 2)
    rod([x, 16.8, -50], [x, 22.4, -50], 0.115, steel, metal)
    poly([[x, 22.28, -50], [x + 4.4, 21.38, -49.66], [x, 20.26, -50]], navy)
    poly([[x, 22.2, -49.97], [x + 3.14, 21.45, -49.71], [x, 21.3, -49.97]], gold)
  }

  // A worn varsity roundel at the main crossing and painted lane boundaries.
  const seal = lit(canvas(768, 768, g => {
    g.translate(384, 384)
    for (const [r, color] of [[380, '#15374b'], [362, '#fbbc26'], [348, '#15374b'],
      [255, '#fbbc26'], [244, '#14666b']]) {
      g.fillStyle = color
      g.beginPath()
      g.arc(0, 0, r, 0, 2 * PI)
      g.fill()
    }
    g.textAlign = 'center'
    g.font = 'bold 72px Georgia, serif'
    g.fillStyle = '#fff0c2'
    for (const [side, caption] of [[-1, 'BELLWOOD HIGH'], [1, 'H A W K S']])
      for (let i = 0; i < caption.length; i++) {
        g.save()
        g.rotate(-side * (i - (caption.length - 1) / 2) * 0.205)
        g.fillText(caption[i], 0, side * 300 + 25)
        g.restore()
      }
    g.font = '900 448px Georgia, serif'
    g.lineWidth = 21
    g.strokeStyle = '#112e45'
    g.strokeText('B', 0, 147)
    g.fillText('B', 0, 147)
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.4
    for (let i = 0; i < 24000; i++) g.fillRect(rand() * 768 - 384, rand() * 768 - 384, rand() * 6, 2)
  }))
  seal.transparent = true
  seal.opacity = 0.86
  seal.depthWrite = false
  rect(0, 0.012, -29, 11.5, 11.5, 0xffffff, seal)
  for (const s of sides) {
    rect(13 * s, 0.006, -29, 16, 0.9, navy, stripes)
    rect(13 * s, 0.006, -29.88, 16, 0.36, gold, stripes)
    for (const k of sides) {
      rect(s * 16.12, 0.007, 0, 0.33, 39, navy, stripes)
      rect(s * 16.52, 0.007, 0, 0.16, 39, gold, stripes)
      rect(s * 10.4, 0.007, k * 19.34, 11.2, 0.3, navy, stripes)
      rect(s * 10.65, 0.007, k * 19.68, 11.9, 0.15, gold, stripes)
    }
  }

  const { wheel, body, finish, windshield } = coachwork(kit)
  const stop = lit(canvas(256,256,g => {
    g.fillStyle = '#bd1c13'
    g.fillRect(0,0,256,256)
    g.fillStyle = 'white'
    g.textAlign = 'center'
    g.font = '900 78px sans-serif'
    g.fillText('STOP',128,157,222)
    g.strokeStyle = 'white'
    g.lineWidth = 8
    g.beginPath()
    for (let j=0;j<=8;j++) g.lineTo(128+130*cos(PI*(j+.5)/4),128+130*sin(PI*(j+.5)/4))
    g.stroke()
  }))
  function bus(x, z) {
    const yellow = 0xffaf12
    block(x, z - 0.76, 2.58, 10.26, 3.18, true)
    solids.push({ x, z: z + 5.1, w: 2.52, d: 1.46, h: 2.05, vehicle: true })
    const p = (u, y, v) => [x - v, y, z + u]
    const { skin, deck } = body(p, 2.58, 11.8)
    skin([[.39, -5.66, 5.65, 1.1, .31, -.62], [.64, -5.84, 5.8, 1.23, .24],
      [.93, -5.84, 5.8, 1.23, .24], [1.12, -5.84, 4.36, 1.25, .16],
      [1.79, -5.84, 4.36, 1.25, .16], [2.87, -5.84, 4.32, 1.235, .16, .07],
      [3.046, -5.81, 4.29, 1.208, .21, .36], [3.145, -5.74, 4.21, 1.08, .28, 1.24],
      [3.18, -5.68, 4.15, .89, .24, 1.56]], i => i >= 7 ? cream : i < 2 ? ink : yellow)
    // The crown of the hood remains at the rideable height, with rolled
    // fenders beside a narrower, forward-sloping engine cover.
    skin([[.88, 4.01, 5.82, 1.24, .27], [1.35, 4.03, 5.79, 1.24, .27, .27],
      [1.54, 4.03, 5.735, 1.1, .24, 1.2], [1.58, 4.03, 5.715, .813, .23, .84],
      [1.916, 4.03, 5.644, .732, .18, .52], [2.05, 4.03, 5.44, .585, .15, 1.56]], yellow)
    for (const s of sides) {
      for (const dz of [-3.82, 4.538]) {
        wheel(p, dz, s, 1.27, .52, ink, 0, deck)
        rect(x + s * 1.085, .018, z + dz, 1.31, 1.69, ink, decal)
      }
      const face = z + (s > 0 ? 4.328 : -5.846)
      sign(11, x, 2.938, face + s * .017, 1.52, .235, s < 0 ? PI : 0)
      box(x,2.44,face+s*.006,2.215,.813,.04,ink)
      for (const k of sides) {
        panel(x + k * .558, 2.445, face + s * .03, 1.065, .744, 0, 0xffffff, windshield())
        for (let j = 0; j < 2; j++) {
          const lens = y => [x + k * (.867 + j * .18), 2.936, face + s * y]
          rod(lens(-.044), lens(.044), .089, ink, solid, 12)
          rod(lens(.044), lens(.07), .073, j ? 0xd62512 : 0xff8b12, finish, 12, 0)
        }
      }
      for (const y of [1.16, 1.78, 1.98]) box(x + s * 1.25, y, z - .77, .04, .074, 9.89, ink)
      for (let i = 0; i < 11; i++) {
        const v = z - 5.248 + i * .894
        if (s < 0 && i === 9) {
          box(x - 1.26, 1.676, v, .09, 2.37, .892, ink)
          for (const k of sides) for (const y of [1.3, 2.344])
            box(x - 1.31, y, v + k * .21, .026, .862, .329, 0x24435d, finish)
        } else {
          box(x+s*1.246,2.446,v,.048,.92,.867,ink)
          panel(x+s*1.277,2.45,v,.804,.83,PI/2,0xffffff,windshield())
          box(x+s*1.279,2.018,v,.037,.042,.868,steel,finish)
          if (i % 3 === 0) box(x+s*1.262,.805,v,.035,.065,.181,0xff811a,kit.light)
          panel(x + s * 1.284, 2.606, v, .803, .037, PI / 2, ink, finish)
        }
      }
      sign(10, x + s * 1.272, 1.5, z, 3.6, .43, -s * PI / 2)
      rod(p(4.34, 2.07, s * .72), p(4.36, 2.327, s * .208), .018, ink)
      rod(p(4.03, 2.73, s * 1.18), p(4.42, 2.77, s * 1.498), .027, ink)
      box(...p(4.42, 2.54, s * 1.49), .162, .5, .11, ink)
      box(...p(4.364, 2.54, s * 1.49), .139, .461, .013, 0x849ba8, finish)
      box(...p(5.763, 1.22, s * .932), .413, .286, .085, ink)
      for (const k of sides) {
        const lamp = t => p(t,1.23,s*(.932+.09*k))
        rod(lamp(5.8),lamp(5.836),.083,0xcbd0ca,finish,12,.065)
        rod(lamp(5.836),lamp(5.84),.065,cream,kit.light,12,0)
      }
      // Emergency exit, hinge straps and stacked marker lenses.
      box(x+s*.491,1.59,z-5.86,.036,1.329,.043,ink)
      box(x+s*.471,1.58,z-5.889,.087,.098,.04,steel,finish)
      for (let j=0;j<3;j++) {
        const pt = t => p(t,1.154+j*.269,s*.89)
        rod(pt(-5.837),pt(-5.89),.127,ink,solid,12)
        rod(pt(-5.89),pt(-5.916),.107,[cream,0xdf2711,0xff8e12][j],kit.light,12,0)
      }
      for (let j=0;j<4;j++)
        box(x+s*.786,1.714,z+4.756+.096*j,.036,.144,.04,ink)
      for (const dz of [-3.82,4.538]) box(x+s*1.088,.485,z+dz-.57,.389,.64,.053,ink)
      for (let j=0;j<8;j++)
        box(x+s*1.257,1.48,z-4.49+.091*j,.028,.326,.045,ink)
      for (const q of [-2.86,-1.32,1.18,2.71]) {
        box(x+s*1.251,.891,z+q,.016,.45,.021,0x865017)
        box(x+s*1.264,1.033,z+q-.162,.029,.054,.153,ink)
      }
      box(x, .74, z + s * 5.869, 2.56, .26, .216, ink)
      registerHeight(x, z + s * 5.869, 2.56, .216, 0, () => .87)
      rect(x + s * 1.96, .017, z, .12, 14, gold, stripes)
    }
    box(x,1.481,z-5.853,.98,1.19,.03,ink)
    box(x,1.481,z-5.875,.915,1.13,.027,yellow)
    panel(x,1.366,z-5.894,.71,.606,0,0xffffff,windshield())
    box(x+.267,1.816,z-5.914,.201,.053,.046,ink)
    box(x-.763,.754,z-5.989,.42,.18,.022,cream)
    // Folded stop paddle on the driver's side. Triangles clip the lettering
    // to the octagon without adding a transparent material to the bus.
    box(x+1.29,1.633,z+2.923,.094,.428,.18,ink)
    const oct = j => [cos(PI*(j+.5)/4),sin(PI*(j+.5)/4)]
    for (let j=0;j<8;j++) {
      const pts = [[0,0],oct(j),oct(j+1)]
      poly(pts.map(([u,v])=>[x+1.325,1.615+v*.394,z+2.517+u*.394]),0xffffff,stop,
        pts.map(([u,v])=>[.5-u*.5,.5+v*.5]))
    }
    box(x, 1.389, z + 5.804, 1.376, 1.036, .095, steel, finish)
    registerHeight(x, z + 5.804, 1.376, .095, 0, () => 1.907)
    box(x, 1.389, z + 5.855, 1.26, .929, .042, ink)
    registerHeight(x, z + 5.855, 1.26, .042, 0, () => 1.8535)
    registerHeight(x, z + 5.89, 1.2, .04, 0, () => 1.787)
    for (let i = -4; i <= 4; i++) box(x, 1.39 + .094 * i, z + 5.89, 1.2, .042, .04, steel, finish)
    box(x, .76, z + 5.984, .443, .176, .022, cream)
  }
  for (const x of [-77.2, -72.8]) bus(x, 120 + (x + 75) * 1.7)
  bus(75, -57)
  bus(25, -121)
  bus(25, 62)

  function hoop(x, z, side) {
    posts.push({ x, z })
    const pole = z + side * 0.94
    rect(x, 0.014, z, 1.6, 1.6, ink, decal)
    box(x, 1.86, z, 0.16, 3.72, 0.16, steel, metal)
    box(x, 0.8, z, 0.32, 1.6, 0.32, teal)
    rod([x, 2.42, z], [x, 3.27, pole], 0.075, steel, metal)
    box(x, 3.64, z + side * 0.47, 0.15, 0.12, 1.02, steel, metal)
    box(x, 3.48, pole, 1.88, 1.16, 0.07, navy)
    for (const s of sides) {
      box(x, 3.48, pole + s * 0.04, 1.74, 1.02, 0.016, cream)
      box(x, 3.31, pole + s * 0.053, 0.65, 0.49, 0.012, 0xb32c22)
      box(x, 3.31, pole + s * 0.062, 0.55, 0.39, 0.012, cream)
    }
    const rim = (i, h = 0) => [x + sin(i * PI / 8) * (0.24 - h * 0.1), 3.05 - h * 0.4,
      pole + side * 0.3 + cos(i * PI / 8) * (0.24 - h * 0.1)]
    for (let i = 0; i < 16; i++) {
      rod(rim(i), rim(i + 1), 0.025, 0xed3815, solid, 5)
      for (const s of sides) rod(rim(i), rim(i + s * 3, 1), 0.008, cream, solid, 3)
    }
  }
  const court = lit(canvas(1024, 2048, (g) => {
    g.translate(512, 1024)
    g.scale(64, 64)
    g.fillStyle = '#296f71'
    g.fillRect(-8, -16, 16, 32)
    g.lineWidth = 0.095
    g.strokeStyle = '#fff3c7'
    g.strokeRect(-7.5, -14, 15, 28)
    g.strokeRect(-7.5, 0, 15, 0.04)
    const circle = (z, r, a = 0, b = 2 * PI) => {
      g.beginPath()
      g.arc(0, z, r, a, b)
      g.stroke()
    }
    circle(0, 1.84)
    for (const s of sides) {
      g.rotate(PI)
      g.fillStyle = '#b96338'
      g.fillRect(-2.4, -14, 4.8, 5.8)
      g.strokeRect(-2.4, -14, 4.8, 5.8)
      circle(-8.2, 1.8)
      circle(-12.6, 6.75, -0.2, PI + 0.2)
      circle(-12.6, 1.25, 0, PI)
    }
    g.font = '900 2.8px Georgia, serif'
    g.textAlign = 'center'
    g.fillStyle = '#ffe294'
    g.fillText('B', 0, 0.95)
    for (let i = 0; i < 26000; i++) {
      g.fillStyle = i % 2 ? '#33282030' : '#bac09e32'
      g.fillRect(rand() * 16 - 8, rand() * 32 - 16, rand() * 0.16, 0.04)
    }
  }))
  rect(50, 0.005, 60, 16, 32, 0xffffff, court)
  for (const s of sides) {
    hoop(50, 60 + s * 14, -s)
    hoop(13 * s, -14, 1)
    // Short practice keys beside the lunch tables.
    rect(13 * s, 0.004, -11.1, 4.8, 5.8, 0xb96240, slab)
    for (const k of sides) rect(13 * s + k * 2.4, 0.01, -11.1, 0.1, 5.8, cream)
    rect(13 * s, 0.01, -8.2, 4.8, 0.1, cream)
  }
  // Low bleacher runs. Each tread and each edge uses the same measurements
  // for the rider's wheels, the grind solver and the visible plank.
  function bleachers(x, z) {
    for (let i = 0; i < 7; i++) {
      const h = 0.27 * (i + 1), u = x - 2.7 + i * 0.9
      box(u, (h - 0.092) / 2, z, 0.9, h - 0.092, 19, i % 2 ? navy : teal)
      box(u, h - 0.046, z, 0.9, 0.092, 19.02, i === 6 ? gold : 0xd6c5ab, metal)
      registerHeight(u, z, 0.9, 19, 0, () => h)
      solids.push({ x: u, z, w: 0.9, d: 19, h })
      if (!(i % 3)) addRail([u - 0.41, h + 0.06, z - 9.48], [u - 0.41, h + 0.06, z + 9.48])
    }
  }
  bleachers(-25, 60)
  bleachers(75, 0)
  bleachers(-25, -120)
  box(70.7, 5.45, 60, 0.43, 2.66, 9, navy)
  sign(12, 70.45, 5.12, 60, 8.85, 1.8, PI / 2)
  sign(14, 70.45, 6.35, 60, 4.25, 0.78, PI / 2)

  // Running lanes wrap around the athletics wing, leaving the central
  // approaches open. The border walls continue past the chase camera.
  for (let i = 0; i < 5; i++) {
    const z = 88 + i * 1.2
    rect(45, 0.005, z, 144, 1.2, i % 2 ? 0xa84d39 : 0xba6548, slab,
      [[0, 0], [24, 0], [24, 0.2], [0, 0.2]])
    rect(45, 0.011, z - 0.57, 144, 0.075, cream)
  }
  // Outside the walls, stagger the classroom ranges and turn the shorter
  // wings towards the track. A tile repeat spans 3.2 m on each roof pitch.
  const tile = roofTiles(kit)
  const sash = uv(2, 1027, 1020, 505)
  function perimeter(x, z, side, across, height, id) {
    // Local u runs along the boundary and v increases towards the rider.
    const p = (u, y, v) => across ? [x + u, y, z - side * v] : [x - side * v, y, z + u]
    const b = (u, y, v, w, h, d, c) => box(...p(u, y, v), across ? w : d, h, across ? d : w, c)
    const angle = across ? 0 : PI / 2
    const end = id % 2 ? 1 : -1
    const finish = [0xe6bd91, 0xe9d8bc, 0xd99770, 0xf1dfc1][id % 4]
    const paint = id % 3 ? teal : navy
    const floors = Math.max(2, Math.round(height / 3.8))
    const span = (across ? 38 : 36) - id % 3
    const short = 9 + (id * 3) % 7
    function range(mid, front, w, d, levels, cross) {
      const h = levels * 3.8 + .35, centre = front - d / 2
      const bays = Math.round(w / 6.5), pitch = w / bays
      b(mid, h / 2 - .03, centre, w, h + .06, d, cross ? 0xf3dfbd : finish)
      for (let j = 0; j < levels; j++) {
        const y = j * 3.8 + 2.05
        for (let i = 0; i < bays; i++) {
          const u = mid - w / 2 + (i + .5) * pitch
          panel(...p(u, y, front + .04), pitch - .94, 2.1, angle, 0xffffff, print, sash)
        }
        b(mid, y - 1.13, front + .13, w - .5, .17, .38, cream)
        if (j < levels - 1) b(mid, y + 1.21, front + .25, w, .18, .77, paint)
        const flank = mid + (cross ? end : -end) * (w / 2 + .04)
        for (const s of sides)
          panel(...p(flank, y, centre + s * d / 4), d / 2 - 1.32, 2.1, angle + PI / 2, 0xffffff, print, sash)
      }
      for (let i = 0; i <= bays; i++)
        b(mid + (i - bays / 2) * (w - .46) / bays, h / 2, front + .12, .45, h, .34, cross ? brick : cream)
      b(mid, h, centre, w + 1.2, .32, d + 1.2, 0x7c4938)
      b(mid, h - .22, centre, w + .88, .12, d + .88, cream)

      // Ridge coordinates. The cross wing can end in a gable or a hip.
      const a = (cross ? d : w) / 2 + .6, r = (cross ? w : d) / 2 + .6
      const gable = cross && id % 3 !== 1
      const ridge = gable ? a : a - r * .82
      const rise = r * (gable ? .47 : .34), run = Math.hypot(rise, r)
      const roof = (u, v, lift) => p(mid + (cross ? v : u), h + .16 + lift, centre + (cross ? u : v))
      for (const s of sides) {
        poly([roof(-a, s * r, 0), roof(a, s * r, 0), roof(ridge, 0, rise), roof(-ridge, 0, rise)],
          0xffffff, tile, [[-a, 0], [a, 0], [ridge, run], [-ridge, run]].map(([u, v]) => [u / 3.2, v / 3.2]))
        const cap = [roof(s * a, -r, 0), roof(s * a, r, 0), roof(s * ridge, 0, rise)]
        if (gable) poly(cap, cream)
        else poly(cap, 0xffe3cd, tile, [[-r / 3.2, 0], [r / 3.2, 0], [0, Math.hypot(a - ridge, rise) / 3.2]])
        for (const k of sides)
          rod(roof(s * a, k * r, 0), roof(s * ridge, 0, rise), .14, brick, solid, 5)
      }
      rod(roof(-ridge, 0, rise), roof(ridge, 0, rise), .17, brick, solid, 5)
      if (gable) {
        for (let i = 0; i < 4; i++)
          b(mid, h + .6 + i * .27, front + .64, 3.2 - .42 * i, .16, .14, paint)
      } else if (!cross && id % 3) {
        const u = mid - end * w * .29, y = h + rise + 1
        b(u, (h + y) / 2, centre - 1.8, 1.45, y - h, 1.14, brick)
        b(u, y, centre - 1.8, 1.76, .25, 1.44, cream)
      }
    }
    range(-end * short / 2, 0, span - short, 13 + id % 4, floors, false)
    range(end * (span - short) / 2, 3.5 + id % 4, short, 17, floors + (floors === 2 || id % 4 === 1 ? 1 : -1), true)
  }
  for (const s of sides) {
    rect(0, -0.045, s * 184, 380, 64, 0x668058)
    rect(s * 151, -0.036, 0, 52, 307, 0x708555)
    box(s * 139, 2.1, 0, 0.9, 4.2, 339, 0xb57658)
    box(0, 2.1, s * 167, 280, 4.2, 0.9, 0xb57658)
    for (let j = -3; j <= 3; j++) {
      const h = 7 + rand() * 10, id = j + 3 + (s > 0 ? 7 : 0)
      perimeter(s * 151, j * 50, s, false, h, id)
      perimeter(j * 44, s * 179, s, true, h, id + 14)
    }
  }
  const palm = unlit(assets.palms, { alphaTest: 0.48 })
  for (const s of sides) {
    for (let i = -12; i <= 12; i++) {
      const u = (i + 12) % 3 / 3, h = 11 + rand() * 10
      const tex = [[u, 0], [u + 1 / 3, 0], [u + 1 / 3, 1], [u, 1]]
      for (const [x, z] of [[s * (133 + rand() * 3), i * 13 + rand() * 3],
        [i * 11 + rand() * 4, s * (161 + rand() * 3)]])
        panel(x, h / 2 - 0.65, z, h * 0.45, h, Math.atan2(x, -z), 0xf6eed9, palm, tex)
    }
  }
}
