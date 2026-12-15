import { cinema } from './mercerMarquee.js'
import { windClock } from './windArt.js'
import { parkedCars } from './vehicles.js'
import { Group, DoubleSide, MeshStandardMaterial } from 'three'

const sides = [-1, 1]
const pi = Math.PI
const charcoal = 0x232636, cream = 0xffebbd, ochre = 0xffac08, steel = 0x405359
const uv = (a, b, x = 0, y = 0) => [[x, y], [x + a, y], [x + a, y + b], [x, y + b]]

// A shop occupies one tile. Keep the paired door, sign, shelves and reflections
// together so repeating the bays never crops a word or leaves half an entrance.
const shops = [
  ['CROSSFADE', 'RECORDS   •   TAPES   •   HI-FI', '#cb3733'],
  ['NIGHT OWL', 'COFFEE   /   ALL DAY BREAKFAST', '#047677'],
  ['MERCER DELI', 'HEROES    ★    BAGELS    ★    OPEN 24H', '#377449'],
  ['CINEMA 88', 'DOUBLE BILL    /    7PM   +   9PM', '#bc2927'],
  ['SWITCH', 'SKATEBOARDS   +   REPAIRS', '#282233'],
  ['SUN WASH', 'LAUNDRY    •    WASH & FOLD', '#175c99'],
  ['SLICE JOINT', 'HOT FROM THE BRICK OVEN', '#c14820'],
  ['BODEGA', 'FRESH PRODUCE    /    FLOWERS', '#865127'],
]
function materials({ canvas, lit, unlit, rand, register }) {
  const air = new Set()
  const walls = lit(canvas(1024, 1024, (g, w, h) => {
    g.fillStyle = '#b3a595'
    g.fillRect(0, 0, w, h)
    for (let y = 0; y < h; y += 8)
      for (let x = -((y / 8) % 2) * 8; x < w; x += 16) {
        g.fillStyle = 'rgba(87,49,40,' + (0.16 + rand() * 0.38) + ')'
        g.fillRect(x, y, 15, 7)
      }
    for (let row = 0; row < 8; row++)
      for (let col = 0; col < 8; col++) {
        g.save()
        g.translate(128 * col, 128 * row)
        g.fillStyle = '#47383889'
        g.fillRect(0, 0, 128, 5)
        g.fillRect(20, 18, 91, 96)
        g.fillStyle = '#322934'
        g.fillRect(24, 14, 80, 92)
        const warm = rand() < 0.21
        const glass = g.createLinearGradient(0, 22, 9, 109)
        glass.addColorStop(0, warm ? '#ffe3a7' : '#8796a3')
        glass.addColorStop(1, warm ? '#d7824a' : '#241f33')
        g.fillStyle = glass
        g.fillRect(29, 19, 70, 83)
        g.fillStyle = '#ece3d177'
        g.fillRect(29, 19, 70, Math.floor(rand() ** 3 * 76))
        // Blinds, reflected rooflines and the shadow of the upper reveal.
        const shade = g.createLinearGradient(0, 18, 0, 100)
        shade.addColorStop(0, '#110f21c9')
        shade.addColorStop(.19, '#20142522')
        shade.addColorStop(1, '#100b1740')
        g.fillStyle = shade
        g.fillRect(29, 18, 70, 85)
        for (let i = 0; i < 7; i++) {
          g.fillStyle = warm ? '#742e283b' : '#10152556'
          const h = 8 + (i * 19 + col * 4 + row * 11) % 31
          g.fillRect(29 + i * 10, 102 - h, 10, h)
        }
        g.fillStyle = '#211f2d'
        g.fillRect(62, 18, 4, 85)
        for (const y of [45, 73]) g.fillRect(27, y, 73, 3)
        g.fillStyle = '#e4cfb4'
        g.fillRect(17, 105, 94, 5)
        g.fillRect(18, 9, 92, 6)
        if (rand() < 0.23) {
          air.add(row * 8 + col)
          g.fillStyle = '#ded9cb'
          g.fillRect(31, 83, 42, 23)
          g.fillStyle = '#665b54'
          for (let x = 34; x < 69; x += 3) g.fillRect(x, 85, 1, 17)
        }
        g.restore()
      }
  }, true))
  const store = lit(canvas(2048, 2048, (g) => {
    shops.forEach(([name, caption, color], i) => {
      g.save()
      g.translate((i % 2) * 1024, Math.floor(i / 2) * 512)
      g.fillStyle = '#242330'
      g.fillRect(0, 0, 1024, 512)
      g.fillStyle = color
      g.fillRect(6, 6, 1012, 142)
      g.strokeStyle = '#ffefb4'
      g.lineWidth = 3
      g.strokeRect(13, 13, 998, 128)
      g.fillStyle = '#fff4cf'
      g.textAlign = 'center'
      g.font = 'italic 900 97px sans-serif'
      g.fillText(name, 512, 102, 937)
      g.font = 'bold 24px sans-serif'
      g.fillText(caption, 512, 131)
      for (let j = 0; j < 5; j++) {
        g.save()
        g.translate(19 + j * 200, 166)
        const glass = g.createLinearGradient(0, 0, 0, 285)
        glass.addColorStop(0, '#7096ad')
        glass.addColorStop(0.44, '#29344b')
        glass.addColorStop(1, '#121625')
        g.fillStyle = glass
        g.fillRect(0, 0, 185, 277)
        g.fillStyle = '#ffdc9b'
        g.fillRect(23, 20, 140, 5)
        if (j === 2) {
          g.strokeStyle = '#c9b7a2'
          g.lineWidth = 9
          g.strokeRect(0, 24, 185, 310)
          g.fillStyle = '#eadac5'
          g.fillRect(144, 140, 8, 60)
          g.fillStyle = '#da3823'
          g.fillRect(43, 88, 98, 37)
          g.fillStyle = '#ffead6'
          g.fillText('OPEN', 92, 115)
        } else if (i === 0 || i === 4 || i === 3) {
          g.fillStyle = ['#b13e35', '#ec9e46', '#1f6a65', '#253555'][j % 4]
          g.fillRect(27, 57, 132, 182)
          g.fillStyle = '#141a22'
          g.beginPath()
          if (i === 3 && j % 2) {
            for (const k of [0,1,2]) g.rect(39+k*33, 122-k*16, 31, 88+k*16)
          } else g.arc(92, 138, 54, 0, 2 * pi)
          g.fill()
          g.fillStyle = '#ffdd8e'
          g.font = 'italic bold 18px sans-serif'
          g.fillText(i === 0 ? 'NEW LP' : i === 3 ? 'TONIGHT' : 'DECKS', 92, 145)
          g.fillRect(37, 211, 109, 3)
          g.font = 'bold 10px monospace'
          g.fillText(['SIDE A','SIDE B','','VOL. 03','VOL. 04'][j], 92, 81)
          g.font = 'bold 11px sans-serif'
          g.fillText(i === 3 ? ['NIGHT BUS','CASCADE','','SUN CITY','LAST TRAIN'][j] :
            i === 4 ? 'MERCER SUPPLY' : 'STEREO  /  33 RPM', 92, 230, 117)
          for (let n = 0; n < 12; n++) {
            g.fillStyle = n % 3 ? '#fdd29677' : '#fefcd644'
            g.fillRect(50+n*7, 198, 4, -5-((n+2)*(j+5)*11%26))
          }
        } else if (i === 5) {
          g.fillStyle = '#b3bac2'
          g.fillRect(7, 102, 172, 165)
          g.fillStyle = '#485464'
          g.beginPath()
          g.arc(92, 181, 64, 0, 2 * pi)
          g.fill()
        } else {
          for (let shelf = 0; shelf < 3; shelf++) {
            const y = 153 + shelf * 48
            for (let x = 6; x < 168; x += 18) {
              g.fillStyle = ['#b86041', '#ddd090', '#6a9894', '#a73434'][Math.floor(rand() * 4)]
              const h = 15 + rand() * 21
              g.fillRect(x, y, 13, -h)
              g.fillRect(x+3, y-h-5, 7, 6)
              g.fillStyle = '#f8e5bbbe'
              g.fillRect(x+1, y-14, 11, 8)
              g.fillStyle = '#090f2366'
              g.fillRect(x+8, y-h, 5, h)
            }
            g.fillStyle = '#938674'
            g.fillRect(0, y, 185, 5)
          }
        }
        const reflection = g.createLinearGradient(0, 0, 185, 0)
        reflection.addColorStop(0, '#a7ccf12d')
        reflection.addColorStop(.4, '#d1ebff08')
        reflection.addColorStop(1, '#11203255')
        g.fillStyle = reflection
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(55, 0)
        g.lineTo(185, 217)
        g.lineTo(185, 277)
        g.fill()
        g.restore()
      }
      g.restore()
    })
  }))
  const display = register(new MeshStandardMaterial({
    side: DoubleSide, map: store.map, emissiveMap: store.map, emissive: 0x595959,
    metalness: .22, roughness: .145, envMapIntensity: 1.45,
  }))
  const reflection = register(new MeshStandardMaterial({
    map: canvas(256,256,g => {
      g.fillStyle = '#3b5370'
      g.fillRect(0,0,256,256)
      g.transform(1,0,.43,1,0,0)
      for (const i of [-88, 28, 122]) {
        g.fillStyle = '#b4cfdb'
        g.fillRect(i,0,35,256)
        g.fillRect(i+38,0,4,256)
      }
    }),
    transparent: true, opacity: .17, side: DoubleSide, depthWrite: false,
    roughness: .08, metalness: .48, envMapIntensity: 6,
  }))
  reflection.userData.facade = true
  store.emissiveMap = store.map
  store.emissive.setScalar(0.26)
  const signs = unlit(canvas(1024, 1024, (g) => {
    for (const [i, text] of ['Mercer St', 'Prince St', 'Crosstown', 'East 10 St', 'ONE WAY  ➜', 'TAXI', 'MERCER ST   /   LOCAL', 'UPTOWN   ↑'].entries()) {
      g.fillStyle = i < 4 ? '#006b51' : i < 6 ? '#f9e8b1' : '#151f31'
      g.fillRect(0, i * 128, 1024, 128)
      g.textAlign = 'center'
      g.font = 'bold 96px sans-serif'
      g.fillStyle = i === 4 || i === 5 ? '#171921' : '#fffdef'
      g.fillText(text, 512, i * 128 + 99, 940)
      if (i < 4) {
        g.strokeStyle = '#fff'
        g.lineWidth = 4
        g.strokeRect(8, 128 * i + 7, 1008, 114)
      }
    }
  }))
  return { walls, store, signs, air, display, reflection }
}

export function city(kit) {
  const { rod, panel, rect, box, poly, light, metal, slab, stripes, solid, mural, decal, glow,
    scene, flush, rand, solids, posts, registerHeight, addRail } = kit
  const { walls, store, signs, air, display, reflection } = materials(kit)
  function sign(x, y, z, w, h, a, i) {
    panel(x, y, z, w, h, a, 0xffffff, signs, uv(0.99, 0.121, 0.005, (7 - i) / 8 + 0.002))
  }

  // Three broad avenues meet four narrower cross streets. Disjoint asphalt
  // quads avoid z-fighting through the junctions and leave raised pads intact.
  // Receive object shadows without placing a second shadow caster millimetres
  // above the concrete, which would cause moiré on the long approach.
  const road = kit.register(slab.clone()), marking = kit.register(stripes.clone())
  const asphalt = (x, z, w, d) => rect(x, 0.002, z, w, d, 0x63626a, road, uv(w / 5, d / 5))
  const paint = (x, z, w, d, c = cream) => rect(x, 0.006, z, w, d, c, marking, uv(w / 5, d / 5))
  for (const x of [-100, 0, 100]) {
    for (let j = 0; j < 16; j++) asphalt(x, -142.5 + j * 19, 22, 19)
    for (let z = -120; z <= 120; z += 60) {
      for (const s of sides) {
        paint(x + s * 0.15, z, 0.1, 43, ochre)
        paint(x + s * 10.3, z, 0.16, 44)
        for (let v = -18; v <= 18; v += 6) paint(x + s * 5.6, z + v, 0.15, 2.8)
      }
    }
    for (const z of [-90, -30, 30, 90])
      for (const s of sides) {
        for (let i = -10; i <= 10; i++) paint(x + i * 0.94, z + 8.7 * s, 0.46, 3.1)
        paint(x + s * 5.3, z + s * 10.96, 9.86, 0.26)
      }
  }
  for (const z of [-90, -30, 30, 90]) {
    for (const s of sides) {
      asphalt(s * 50, z, 78, 14)
      asphalt(s * 118, z, 14, 14)
      for (const n of sides) {
        paint(s * 50, z + n * 0.15, 68, 0.1, ochre)
        paint(s * 50, z + n * 6.58, 68, 0.13)
        for (let i = -6; i <= 6; i++) paint(s * 50 + n * 36.7, z + i * 0.95, 3.45, 0.45)
      }
    }
  }

  // Concrete fills only the city blocks. A single concrete sheet underneath
  // the asphalt can win the depth test as the camera pitches on a jump.
  for (const s of sides) for (const [x,w] of [[50,78],[118,14]]) {
    for (const [z,d] of [[-124.5,55],[-60,46],[0,46],[60,46],[124.5,55]])
      rect(s*x, .002, z, w, d, 0xffffff, kit.floor, uv(w/6, d/6))
  }

  const bricks = [0xffb296, 0xe28462, 0xd7e3ec, 0xfed9ac, 0xa9bfcb, 0xda9778]
  function tower(x, y, z) {
    for (const i of sides)
      for (const j of sides) box(x + i, y + 1.3, z + j, 0.18, 2.6, 0.18, charcoal)
    const tank = (a, b, r, color, end = r) => rod([x, y + a, z], [x, y + b, z], r, color, solid, 16, end)
    tank(2.4, 6.3, 1.8, 0x88523a)
    for (let i = 0; i < 5; i++) tank(i * 0.9 + 2.4, i * 0.9 + 2.51, 1.85, charcoal)
    tank(6.3, 7.62, 2.03, steel, 0.02)
  }

  let lamps
  function block(x, z, w, d, floors, id, theater) {
    if (theater) lamps = cinema(kit, x-w/2, z+d/2, reflection)
    const height = floors * 3.32 + 4.5
    const tint = bricks[id % bricks.length]
    const frame = id % 2 ? 0x4d3e3c : 0x95816e
    solids.push({ x, z, w, d, h: height + 0.64 })
    // The slightly inset core casts to the ground. Bricks, lintels and windows
    // share a repeating atlas with a different floor and bay offset per wall.
    box(x, height / 2, z, w - .58, height, d - .58, frame)
    box(x, height, z, w + 0.45, 0.5, d + 0.45, charcoal)
    box(x, height + 0.36, z, w + 0.68, 0.22, d + 0.68, frame)
    box(x, 4.46, z, w + 0.46, 0.28, d + 0.46, frame)
    if (id % 4 === 0) tower(x, height + 0.42, z)
    else if (id % 4 === 1) {
      // A steep folded zinc roof with a raised ridge, set back from the cornice.
      const y = height + .46
      for (const k of sides) {
        const point = (end, ridge) => [x + k * (ridge ? .52 : w/2), y + ridge*2.8, z + end*(d/2-ridge*1.8)]
        poly([point(-1,0), point(1,0), point(1,1), point(-1,1)], steel)
        const end = (side, ridge) => [x + side*(ridge ? .52 : w/2), y+ridge*2.8, z+k*(d/2-ridge*1.8)]
        poly([end(-1,0), end(1,0), end(1,1), end(-1,1)], 0x566269)
        for (let j = -2; j <= 2; j++)
          rod(point(j*.37,0), point(j*.37,1), .052, 0x899392, solid, 4)
      }
      box(x, y+2.82, z, 1.19, .15, d-3.5, charcoal)
    } else {
      const u = x+w*.16, v = z-d*.21
      box(u, height+1.51, v, 3.15, 2.16, 4.1, frame)
      box(u, height+2.61, v, 3.45, .18, 4.4, steel)
      box(u, height+1.53, v+2.06, 1.3, 2.05, .08, charcoal)
      for (const k of sides) {
        const ax = x + k*1.31, az = z + d*.18
        box(ax, height+.99, az, 1.86, 1.05, 2.17, 0x8a9698)
        for (let n = -2; n <= 2; n++)
          box(ax, height+1+n*.15, az+1.1, 1.62, .079, .064, charcoal)
        rod([ax,height+1.51,az],[ax,height+1.61,az],.76,steel,solid,12)
        rod([ax,height+1.61,az],[ax,height+1.62,az],.72,charcoal,solid,12,0)
        for (let n=-2;n<=2;n++) box(ax+n*.23,height+1.636,az,.055,.037,1.45,steel)
      }
    }
    for (const k of sides) {
      const u = x + k*(w/2-.74), v = z+d*.38, y = height+1.23
      box(u,y,v,.69,1.62,1.05,0x864c35)
      box(u,y+.86,v,.85,.17,1.23,0xb8a082)
      for (const t of sides) rod([u,y+.92,v+.248*t],[u,y+1.31,v+.248*t],.18,0x733724,solid,8)
    }
    for (let face = 0; face < 4; face++) {
      const a = face * pi / 2, c = Math.round(Math.cos(a)), s = Math.round(Math.sin(a))
      const width = c ? w : d, front = (c ? d : w) / 2
      const p = (u, y, offset) => [x + c * u - s * (front + offset), y, z + s * u + c * (front + offset)]
      const beam = (u, y, offset, l, h, b, color) => box(...p(u, y, offset), c ? l : b, h, c ? b : l, color)
      panel(...p(0, height / 2 + 2.25, 0), width, height - 4.5, a, tint, walls,
        uv(Math.round(width / 2.6) / 8, floors / 8, ((face + id) % 8) / 8, (id % 8) / 8))
      // Match the atlas in pixel space, including its bottom-up UV rows.
      // Only build exposed faces of the cast-stone hoods and sills.
      const bays = Math.round(width / 2.6), bay = width / bays
      const stone = [0xd9bfa1, 0xb58c72, 0xcac4b8][id % 3]
      for (let j = 0; j < floors; j++) for (let i = 0; i < bays; i++) {
        const u = (i + .5) * bay - width / 2
        if (theater && face === 0 && (j < 2 || (i === 1 && j < 6))) continue
        if (theater && face === 1 && u > 0 && j < 2) continue
        const y = 4.5 + 3.32 * j
        const sill = y + .48, head = y + 2.94
        const half = bay * .365
        for (const k of sides) {
          const pt = (v, d) => p(u + k * (half - .14 + d), v, d)
          poly([pt(sill, 0), pt(sill, .105), pt(head, .105), pt(head, 0)], 0x745946)
        }
        const ledge = (v, h, depth) => {
          const pt = (k, rise, d) => p(u + k * half, v + rise, d)
          for (const k of sides) {
            const t = k > 0 ? h : 0
            poly([pt(-1,t,0),pt(1,t,0),pt(1,t,depth),pt(-1,t,depth)], k > 0 ? stone : frame)
            poly([pt(k,0,0),pt(k,h,0),pt(k,h,depth),pt(k,0,depth)], stone)
          }
          panel(...p(u,v+h/2,depth), 2*half, h, a, stone)
        }
        ledge(sill, .13, .25)
        ledge(head, .18, .18)
        const cell = (7 - (id+j)%8)*8 + (face+id+i)%8
        if (air.has(cell)) {
          const center = u - .094*bay
          beam(center, y + .89, .174, bay*.329, .55, .38, 0x938e84)
          for (const k of sides)
            panel(...p(center + k*bay*.167, y+.9, .195), .29, .36, a+pi/2, 0xbeb8ae, walls,
              uv(30/1024, 16/1024, (cell%8*128+35)/1024, 1-(Math.floor(cell/8)*128+102)/1024))
          beam(center, y+.625, .19, bay*.335, .065, .38, charcoal)
          panel(...p(center, y+.89, .371), bay*.32, .5, a, 0xffffff, walls,
            uv(41/1024, 21/1024, (cell%8*128+31)/1024, (Math.floor(cell/8)*128+104)/-1024+1))
        }
      }
      const count = Math.max(1, Math.round(width / 8))
      const span = width / count
      for (let i = 0; i < count; i++) {
        if (theater && (face === 0 || (face === 1 && i === count-1))) continue
        const k = (id * 3 + face * 2 + i) % 8
        const u = -width / 2 + span * (i + 0.5)
        // Re-use the printed shop tile on separate planes, with a recessed
        // entry and display glazing that reflects the sky as the camera turns.
        const tile = (lo, hi, bottom, top, offset, material) => {
          panel(...p(u + (lo+hi-1)*span/2, (bottom+top)/2, offset),
            (hi-lo)*span, top-bottom, a, 0xffffff, material,
            uv(.496*(hi-lo), .247*(top-bottom)/4.4, k%2/2+.002+lo*.496,
              (3-Math.floor(k/2))/4+.0015+bottom*.247/4.4))
        }
        const dark = 0x263138, brass = 0xe5bd77
        beam(u - span/2, 2.23, 0, .26, 4.46, .28, frame)
        beam(u, 3.74, .065, span-.12, 1.32, .29, dark)
        tile(.01,.99,3.1,4.38,.219,store)
        beam(u, 3.086, .152, span-.14, .064, .23, brass)
        tile(0,.4,0,3.1,-.196,display)
        tile(.6,1,0,3.1,-.196,display)
        tile(.4,.6,0,3.1,-.215,display)
        beam(u, .04, -.075, span*.2, .08, .37, 0x867765)
        beam(u + span*.05, 1.39, -.146, .04, .58, .054, brass)
        for (const h of [1.14,1.64]) beam(u+span*.05,h,-.175,.04,.04,.092,brass)
        for (const side of sides) {
          const center = u+side*span*.3
          beam(u+side*(span/2-.16),1.55,-.112,.113,3.09,.329,dark)
          panel(...p(center,1.842,.027), span*.4-.08,2.53,a,0xffffff,reflection)
          beam(center, .537, -.072, span*.4, .078, .31, brass)
          if ([1,2,6,7].includes(k)) for (const v of [1.41,1, .595])
            beam(center,v,-.1,span*.4-.54,.057,.219,0xb3a889)
          beam(u+side*span*.1, 1.54, -.074, .094, 3.08, .36, dark)
          beam(u+side*span*.298, 1.58, .043, .077, 3, .125, dark)
          beam(u+side*span*.3, .278, .044, span*.4, .55, .105, frame)
          beam(u+side*span*.3, .56, .069, span*.4, .048, .133, brass)
          beam(u+side*span*.3, 2.695, .038, span*.4, .051, .105, dark)
        }
        if ((face + id + i) % 3 === 0) {
          const color = parseInt(shops[k][2].slice(1), 16)
          for (let j = -6; j <= 6; j++) {
            const edge = (n, t) => p(u + (j + n) * span / 13, 3.11 - t * 0.34, t * 0.96)
            poly([edge(-0.5, 0), edge(0.5, 0), edge(0.5, 1), edge(-0.5, 1)], j % 2 ? color : cream)
          }
          beam(u, 2.7, 0.95, span, 0.16, 0.05, color)
          for (const side of sides) {
            const end = u + side * (span/2 - .09)
            rod(p(end,2.39,.046),p(end,2.72,.94),.022,steel,solid,4)
            rod(p(end,3.08,.16),p(end,2.72,.94),.022,steel,solid,4)
          }
        }
      }
      beam(0,height+.67,-.06,width,.44,.26,frame)
      beam(0,height+.92,-.06,width+.15,.085,.38,0xc8b29a)
      if (id % 2) for (let j=0;j<width-1;j++)
        beam(j+.6-width/2,height-.07,.269,.24,.29,.21,0xa08673)
      if ((id + face) % 3 === 0 && !(theater && face === 0)) {
        // Multi-storey fire escapes stop above the shop canopy.
        for (let j = 0; j < Math.min(floors, 5); j++) {
          const y = 4.97 + j * 3.32
          beam(0, y, 0.48, 4.9, 0.11, 1.06, charcoal)
          beam(0, y + 1.04, 1, 4.9, 0.08, 0.08, charcoal)
          for (let n = -4; n <= 4; n++) beam(n * 0.59, y + 0.51, 1, 0.047, 1.04, 0.047, charcoal)
          if (!j) continue
          for (const k of [.4, .88]) rod(p(-1.93,y,k),p(1.93,y-3.32,k),.071,charcoal,solid,4)
          for (let n = 1; n < 14; n++) {
            const u = 3.86 * (n/14 - .5), v = y - 3.32*n/14
            poly([p(u-.15,v,.36),p(u+.15,v,.36),p(u+.15,v,.93),p(u-.15,v,.93)],steel)
          }
        }
      }
    }
  }

  // Parked checker cabs have a rideable bonnet, sloping glass and roof, sharing
  // the same profile as the panels. A continuous lower box handles side impacts.
  const drawCar = parkedCars(kit)
  function cab(x, z) {
    drawCar(x, z, 0xffb010, true)
    for (const s of sides) {
      const pt = (k,t) => [x+s*k*(.307-t*.025),1.622+t*.138,z+s*(.229-t*.05)]
      poly([pt(-1,0),pt(1,0),pt(1,1),pt(-1,1)],0xffffff,signs,uv(.78,.121,.11,.252))
    }
  }

  function signal(x, z, side, id) {
    posts.push({ x, z })
    const base = [x, 0, z], top = [x, 6.6, z]
    rod(base, top, 0.106, steel, metal, 8, 0.077)
    rod(base, [x, 0.79, z], 0.235, steel, metal, 8, 0.15)
    rod(top, [x + side * 6.35, 6.6, z], 0.09, steel, metal, 8)
    rod([x, 5.55, z], [x + side * 2.51, 6.6, z], 0.053, steel, metal)
    box(x, 3.56, z, 2.6, 0.58, 0.28, charcoal)
    box(x, 2.77, z, 1.55, 0.41, 0.29, charcoal)
    for (const s of sides) {
      sign(x, 3.56, z + s * 0.15, 2.56, 0.54, s < 0 ? pi : 0, id)
      sign(x, 2.77, z + s * 0.16, 1.49, 0.35, s < 0 ? pi : 0, 4)
    }
    const u = x + side * 6.13
    box(u, 5.82, z, 0.61, 1.61, 0.42, ochre)
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        const y = 5.82 + j * 0.47, lit = j === (id % 2 ? 1 : -1)
        const color = lit ? j === 1 ? 0xff241d : 0x2bffb7 : 0x281d22
        rod([u, y, z + s * 0.205], [u, y, z + s * 0.32], 0.212, charcoal, solid, 10)
        rod([u, y, z + s * 0.317], [u, y, z + s * 0.322], 0.181, color, lit ? light : solid, 10, 0)
        if (lit) panel(u, y, z + s * 0.35, 1.26, 1.26, 0, color, glow)
      }
    }
  }

  let id = 0
  for (const z of [-120, -60, 0, 60, 120])
    for (const x of [-75, -25, 25, 75]) {
      if ((x === 25 && z === 0) || (x === -75 && z === 120)) continue
      const i = id++
      const taxi = i % 3 === 0
      const w = [7.5, 7.9, 8.1, 7.2][i % 4]
      const d = taxi ? 16 : 21 + (i % 4)
      const floors = [5, 7, 3, 6, 4, 2, 8][i % 7]
      block(x, z + (taxi ? -4 : 0), w, d, floors, i, x === 25 && z === -60)
      if (taxi) cab(x + 1.85, z + 9.3)
      else if (i % 4 === 0) {
        const u = x + 4.47
        // Steel sidewalk ledges on the hydrant side of the block.
        box(u, 0.24, z, 0.79, 0.48, 9, 0xa4978b, slab)
        solids.push({ x: u, z, w: 0.79, d: 9, h: 0.48 })
        registerHeight(u, z, 0.79, 9, 0, () => 0.48)
        addRail([u + 0.38, 0.52, z - 4.5], [u + 0.38, 0.52, z + 4.5])
      }
      const a = x - 2.9, b = z + 13.35
      solids.push({ x: a, z: b, w: .56, d: .414, h: 1.12 })
      const red = 0xbb2a19
      rod([a, 0, b], [a, 0.94, b], 0.166, red, metal, 8)
      rod([a, 0.93, b], [a, 1.12, b], 0.19, red, metal, 8, 0.047)
      rod([a - 0.28, 0.66, b], [a + 0.28, 0.66, b], 0.091, red, metal, 8)
      for (const h of [0.09, 0.84]) rod([a, h, b], [a, h + 0.064, b], 0.207, charcoal, metal, 8)
    }
  for (const s of sides) {
    signal(11.44 * s, -13, -s, 0)
    for (const z of [-120, -60, 60, 120])
      signal(s * 24.8, z - 13.5, -s, z < 0 ? 1 : 3)
  }

  // Face the nearest street. Each lot has an independent arrangement based
  // on its address, so adding a detail never shifts another building or prop.
  function streetscape(x, z, w, d, floors, id) {
    const side = Math.abs(x) > Math.abs(z)
    const c = side ? 0 : -Math.sign(z), s = side ? Math.sign(x) : 0
    const width = side ? d : w, depth = side ? w : d
    const p = (u, y, v) => [x + c*u - s*v, y, z + s*u + c*v]
    const beam = (u,y,v,a,h,b,color) => box(...p(u,y,v), side ? b : a,h,side ? a : b,color)
    const deco = floors >= 8 && (floors > 10 || id % 3 !== 1)
    const stone = [0xccaf90, 0xc4a48b, 0xc7c1b6][id % 3]
    const outer = side ? Math.abs(x) > 190 : Math.abs(z) > 210
    const curb = side ? Math.abs(x) - (outer ? 190 : 140.5) : Math.abs(z) - (outer ? 211 : 167)
    const paving = width + (outer ? .86 : side ? 2.95 : 1.01)
    beam(0,.03,curb/2,paving,.18,curb,0xa29a94)
    beam(0,.08,curb,paving,.23,.27,0xdac4a9)
    const pw = side ? curb : paving, pd = side ? paving : curb
    rect(...p(0,.132,curb/2),pw,pd,0xb5a999,slab,uv(pw/4,pd/4))

    // The corner windows wrap the actual masonry returns. The same polygon
    // carries the projecting cornice, sloping metal roof and closed top.
    function tier(u, v, span, length, base, rows, seed, top) {
      const a = span/2, b = length/2, y = base + rows*3.32
      const cut = deco ? Math.min(3.95, span*.18) : 1.69
      const tint = bricks[seed % bricks.length]
      const mansard = !deco && seed % 3 === 1
      const rise = mansard ? 2.84 : top && deco ? [0,4.8,2.25,0,3.84][id%5] : 0
      const cap = deco ? [steel,0x4b7672,0x624d43,steel,0x4e5968][id%5] : 0x4b5260
      const edge = deco ? stone : seed % 2 ? 0x965f45 : 0x847366
      const corners = deco
        ? [[-a+cut,b],[a-cut,b],[a,b-cut],[a,-b+cut],[a-cut,-b],[-a+cut,-b],[-a,-b+cut],[-a,b-cut]]
        : seed % 2
          ? [[-a,b-cut],[-a+cut,b],[a-cut,b],[a,b-cut],[a,-b],[-a,-b]]
          : [[-a,b-1.38],[-a*.61,b-1.38],[-a*.32,b],[a*.32,b],[a*.61,b-1.38],[a,b-1.38],[a,-b],[-a,-b]]
      // A solid core for the shadow map, tucked behind the angled glazing.
      const bottom = base === 4.5 ? -.08 : base
      beam(u,(bottom+y)/2,v,span-cut-.25,y-bottom,length-Math.max(cut+.35,2.91),charcoal)
      for (let i=0; i<corners.length; i++) {
        const [l,f] = corners[i], [r,g] = corners[(i+1) % corners.length]
        const run = Math.hypot(r-l,g-f)
        const point = (t,h,out=0) => {
          const scale = 1 + (deco || out < 0 ? out : out*.32) / Math.min(a,b)
          return p(u+(l+(r-l)*t)*scale,h,v+(f+(g-f)*t)*scale)
        }
        const band = (lo,hi,left=0,right=1,inset=0,out=inset) =>
          [point(left,lo,inset),point(right,lo,inset),point(right,hi,out),point(left,hi,out)]
        const bays = Math.max(1,Math.round(run / (deco ? 2.34 : 2.65)))
        poly(band(base,y),tint,walls,uv(bays/8,rows/8,(seed+i)%8/8,seed%8/8))
        if (bottom < 0) {
          // Carry a single shop around a bay, keeping the entrance centred.
          // Side streets retain their own shop signs and angled corner glass.
          if (!deco && r > l) {
            const k = seed % 8, start = (l+a)/span
            poly(band(.12,base),0xffffff,store,
              uv(.496*(r-l)/span,.247,k%2/2+.002+.496*start,(3-Math.floor(k/2))/4+.0015))
          } else {
            const count = Math.max(1,Math.round(run / 7.8))
            for (let j=0; j<count; j++) {
              const k = (seed*3 + 3*i + j) % 8
              const face = band(bottom,base,j/count,(j+1)/count)
              if (run/count > 5.4) poly(face,0xffffff,store,uv(.496,.247,k%2/2+.002,(3-Math.floor(k/2))/4+.0015))
              else poly(face,0x989da5,walls,uv(.125,.125,k/8,.375))
            }
          }
          poly(band(4.27,4.61,0,1,0,.18),stone)
          poly(band(4.61,4.61,0,1,.18,0),edge)
        }
        // Broad vertical piers between pairs of windows break the continuous
        // grid on loft façades, especially when seen down a cross street.
        if (deco && bays >= 3 && i !== 4) {
          for (let j=1; j<bays; j+=2) {
            const t = j/bays, half = .19/run
            poly(band(base,y,t-half,t+half,.21),stone)
            for (const k of sides) {
              const e = t+k*half
              poly([point(e,base),point(e,y),point(e,y,.21),point(e,base,.21)],edge)
            }
          }
        }
        poly(band(y-.23,y+.07,0,1,0,.31),charcoal)
        poly(band(y+.07,y+.38,0,1,.31,.33),edge)
        if (rise) poly(band(y+.38,y+.38+rise,0,1,.33,-1.45),cap)
        const h = y+.38+rise, inset = rise ? -1.45 : .33
        poly([point(0,h,inset),point(1,h,inset),p(u,h,v)],steel)
      }
      return y+.38+rise
    }

    if (deco) {
      // Deep shoulders and a narrow, sometimes off-centre lantern.
      const shift = ((id % 3)-1)*width*.095
      const setback = Math.floor(floors*(.41 + id%4*.068))
      const mid = Math.ceil((floors-setback)*.62)
      const shoulder = tier(0,0,width,depth,4.5,setback,id,false)
      const neck = tier(shift,-.58,width*.71,depth*.73,shoulder,mid,id,false)
      const h = tier(shift,-.58,width*.43,depth*.46,neck,floors-setback-mid,id,true)
      const tank = id % 5 === 0 || id % 5 === 3
      if (tank) tower(...p(shift,h,-.58))
      else beam(shift,h+.21,-.58,width*.43-2.34,.43,depth*.46-2.34,stone)
      if (!tank && id % 2 && floors > 10) {
        rod(p(shift,h,-.58),p(shift,h+7,-.58),1.31,steel,solid,8,.32)
        rod(p(shift,h+7,-.58),p(shift,h+13,-.58),.26,ochre,solid,6,.05)
      }
      return
    }
    // A party wall often separates three narrow lots with quite different
    // depths. Keep their highest ridge close to the original street envelope.
    const count = width > 25 && id % 3 ? 3 : 2
    const span = width/count
    for (let j=0; j<count; j++) {
      const seed = id*7 + j*5, u = span*(j+.5) - width/2
      const recess = (seed % 4)*.83
      const rows = Math.max(2, floors - ((j + id) % count))
      const h = tier(u,-recess/2,span-.24,depth-recess,4.5,rows,seed,true)
      if (seed % 6 === 0) tower(...p(u,h,-recess/2))
      else {
        const stack = u + span*.22
        beam(stack,h+.89,-2,1.15,1.83,2.18,0x844e39)
        beam(stack,h+1.86,-2,1.39,.21,2.36,stone)
      }
    }
  }

  // Row houses frame the horizon with long views down the avenues.
  for (const s of sides) {
    rect(s * 205, -.06, 0, 160, 304, 0x49444b, slab, uv(21, 40))
    rect(0, -.06, s * 218.5, 570, 133, 0x49444b, slab, uv(76, 18))
    // The perimeter streets sit below the three existing avenues and
    // their crossing paint. Keep all new kerbs outside the playable banks.
    const street = (x,z,w,d) => rect(x,-.032,z,w,d,0x68646a,road,uv(w/5,d/5))
    const line = (x,z,w,d,color=cream) => rect(x,-.021,z,w,d,color,marking,uv(w/5,d/5))
    street(134.5*s,0,12,310)
    street(0,161*s,344,12)
    street(181*s,0,18,422)
    street(0,199*s,344,24)
    for (const k of sides) {
      for (let j=-2; j<=2; j++) line(s*134.5+k*.13,j*60,.1,40,ochre)
      for (const x of [50,-50]) line(x,s*161+k*.13,75,.1,ochre)
      line(s*134.5+k*5.63,0,.12,310)
    }
    for (const z of [-90,-30,30,90]) {
      street(s*126.75,z,3.5,14)
      for (let j=-6; j<=6; j++) line(s*134.5+j*.87,z-8,.43,2.9)
    }
    for (const z of [-123,-63,3,63,123]) {
      const x = s*141.14
      rod([x,.11,z],[x,6.17,z],.12,steel,metal,6,.081)
      rod([x,6.17,z],[x-2.74*s,6.76,z],.085,steel,metal)
      box(x-2.74*s,6.76,z,1.47,.27,.53,charcoal)
      box(x-2.74*s,6.57,z,1.36,.12,.44,cream,light)
    }
  }
  for (const s of sides) {
    for (let i = -5; i <= 5; i++) {
      if (i !== 0 && Math.abs(i) !== 4)
        streetscape(25 * i, s * (180 + rand() * 6), 23, 19, 3 + Math.floor(rand() * 6), id++)
      if (i !== -1) streetscape(s * (154 + rand() * 4), i * 29, 20, 26, 4 + Math.floor(rand() * 7), id++)
    }
    for (let i = -4; i <= 4; i++)
      streetscape(s * 206, i * 44, 23, 32, 6 + Math.floor(rand() * 13), id++)
    // Continue the avenues beyond the boundary quarter pipes. A second,
    // offset row of buildings closes the distant gap beneath the skyline
    // even when the camera rises above the roof of a shop.
    for (let j = -5; j <= 5; j++) {
      const x = j * 29
      streetscape(x, s * (231 + 5 * Math.sin(j)), 28, 24, 3 + (j + 6) * 7 % 8, id++)
    }
    for (const x of [-100, 0, 100]) {
      asphalt(x, s * 184, 21, 64)
      for (const k of sides) {
        paint(x + k * .15, s * 184, .1, 64, ochre)
        paint(x + k * 9.8, s * 184, .15, 64)
        for (let j = 0; j < 10; j++) paint(x + k * 4.95, s * (155 + 6*j), .15, 3)
        for (const z of [170, 193]) {
          const u = x + k * 10.8
          rod([u,0,s*z], [u,6.4,s*z], .106, steel, metal)
          rod([u,6.4,s*z], [u-k*2.3,6.4,s*z], .086, steel, metal)
          box(u-k*2.3,6.36,s*z,1.2,.21,.4,cream,light)
        }
        box(x + k * 12, .075, s * 184, 3, .15, 64, 0xb7a597)
      }
      for (let j = -10; j <= 10; j++) paint(x + j * .95, s * 159, .5, 3)
    }
    for (let i = -6; i <= 6; i++) {
      box(s * 125.55, 0.45, 23 * i, 0.95, 0.9, 23, steel)
      box(19 * i, 0.45, s * 152.55, 19, 0.9, 0.95, steel)
      if (i % 3 !== 0) {
        panel(s * 125.055, 0.44, 23 * i, 19, 0.86, s * pi / 2, 0xffffff, mural)
        panel(19 * i, 0.44, s * 152.055, 16, 0.86, s > 0 ? pi : 0, 0xffffff, mural)
      }
    }
  }
  flush()

  // The crosstown local runs above the first crossing. Its braced cantilevers
  // reach back to the buildings, keeping the crosswalk open to skaters.
  const overhead = new Group()
  overhead.name = 'Overhead'
  overhead.position.y = -2.25
  scene.add(overhead)
  const z = -24
  box(0, 15.74, z, 450, 0.29, 5.84, charcoal)
  for (const s of sides) {
    const v = z + s * 2.75
    box(0, 15.23, v, 450, 1.42, 0.46, steel)
    for (const y of [14.54, 15.93]) box(0, y, v, 450, 0.2, 0.8, 0x223e40)
    for (let i = -40; i <= 40; i++) {
      box(5 * i, 15.26, v, 0.21, 1.33, 0.74, charcoal)
      box(5 * i, 16.66, v, 0.081, 1.61, 0.084, steel)
    }
    for (const y of [16.5, 17.4]) box(0, y, v, 441, 0.09, 0.09, steel)
    box(0, 16.07, z + 0.82 * s, 450, 0.31, 0.12, charcoal)
    box(0, 14.83, z + 3.18 * s, 18, 2.26, 0.22, charcoal)
    sign(0, 14.86, z + 3.31 * s, 17.8, 2.07, s > 0 ? 0 : pi, 6)
    box(0, 15.96, z + 3.35 * s, 18, 0.1, 0.12, ochre, light)
  }
  for (const x of [-75, -25, 25, 75]) {
    for (const s of sides) {
      const a = x + 2.89 * s
      box(a, 7.26, -12.7, 0.51, 14.52, 0.65, steel)
      solids.push({ x: a, z: -12.7, w: 0.51, d: 0.65, h: 12.27 })
      box(a, 14.06, -19.72, 0.72, 0.83, 15.15, steel)
      rod([a, 8.48, -12.7], [a, 14.1, z - 0.8], 0.45, steel, solid, 4)
    }
  }
  for (let i = -40; i <= 40; i++) box(i * 5, 15.1, z, 0.28, 0.56, 5.4, steel)
  flush(overhead)
  const coachGlass = kit.lit(kit.canvas(512,256,g => {
    const pane = g.createLinearGradient(0,0,0,256)
    pane.addColorStop(0,'#242637')
    pane.addColorStop(.14,'#85736b')
    pane.addColorStop(.38,'#e1bb8b')
    pane.addColorStop(1,'#584850')
    g.fillStyle = pane
    g.fillRect(0,0,512,256)
    g.fillStyle = '#ffefc7'
    g.fillRect(14,32,484,9)
    for (let j=0;j<2;j++) {
      const x = 256*j
      g.fillStyle = '#262838ad'
      g.fillRect(x+38,64,167,139)
      g.fillStyle = '#92bbd34e'
      g.fillRect(x+45,72,152,120)
      g.fillStyle = '#e4b774'
      g.fillRect(x+103,38,7,220)
      g.fillStyle = '#272a3b'
      g.fillRect(x+11,207,211,49)
    }
    g.fillStyle = '#aeceed3b'
    g.transform(1,0,.4,1,0,0)
    for (const x of [-20,58,211,397]) g.fillRect(x,0,51,256)
  }))
  coachGlass.emissiveMap = coachGlass.map
  coachGlass.emissive.setScalar(.64)
  const train = new Group()
  train.name = 'Mercer express'
  overhead.add(train)
  for (let i = -2; i <= 2; i++) {
    const x = i * 17.82
    box(x, 18.09, z, 17.49, 3.14, 3.32, 0xc2c6c7, metal)
    for (let j = -4; j < 4; j++) {
      const pt = (side, n) => [x+side*8.74,19.65+.45*Math.cos(n*pi/8),z+1.66*Math.sin(n*pi/8)]
      poly([pt(-1,j),pt(-1,j+1),pt(1,j+1),pt(1,j)],0x939ea5,metal)
      for (const s of sides) poly([pt(s,j),pt(s,j+1),[x+s*8.74,19.65,z]],0x939ea5)
    }
    for (const s of sides) {
      box(x+s*5.27,20.16,z,3.42,.375,1.8,steel)
      for (let j=-2;j<=2;j++) box(x+s*5.27+j*.6,20.35,z,.32,.045,1.41,charcoal)
    }
    box(x, 16.42, z, 17.8, 0.57, 2.79, charcoal)
    for (const s of sides) {
      const v = z + s * 1.675
      for (let j = 0; j < 4; j++) box(x,16.64+j*.14,v,17.47,.042,.053,steel)
      box(x, 17.32, v, 17.47, 0.21, 0.045, 0x175991)
      for (let j = -5; j <= 5; j++) {
        const a = x + j * 1.52
        const door = j % 4 === 0
        if (door) {
          box(a,18.09,v+s*.033,1.39,3,.065,steel)
          box(a,17.15,v+s*.088,.041,1.12,.043,charcoal)
          box(a,19.36,v+s*.088,.041,.45,.043,charcoal)
        }
        box(a, 18.44, v + s * 0.041, 1.27, 1.34, 0.053, charcoal)
        panel(a,18.44,v+s*.082,1.12,1.15,0,door ? 0x9fb5bd : j%3 ? 0xffffff : 0xc4b6aa,coachGlass)
        for (const k of sides) box(a,18.44+k*.604,v+s*.09,1.22,.05,.066,0x8a9599,metal)
        box(a, 18.44, v + s * 0.095, 0.045, 1.21, 0.03, charcoal)
      }
      box(x + s * 8.76, 18.57, z, 0.068, 1.55, 3.28, charcoal)
      for (const t of sides) box(x + s * 8.78, 17.35, z + t * 1.16, 0.08, 0.21, 0.32, s > 0 ? cream : 0xf93025, light)
    }
  }
  flush(train)
  // Evaluate both the express and the marquee at Pocket Filmer’s playhead.
  windClock(kit, time => {
    train.position.x = (261 + time * 14.5) % 550 - 275
    lamps?.(time)
  })
}
