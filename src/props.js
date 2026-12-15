import { BackSide, FrontSide, Group } from 'three'
import { addBreakables } from './breakables.js'

const locations = [
  [[25, 0, 'Riptide'], [-75, -60, 'The Boathouse']],
  [[-25, 0, 'Pirate Radio'], [75, 60, 'The Foundry']],
  [[25, 0, 'Afterglow'], [-75, 120, 'Bonus Stage']],
  [[25, 0, 'Detention'], [-75, -60, 'Band Room']],
  [[-25, 0, 'Night Shift'], [75, 60, 'Cold Storage']],
  [[25, 0, 'Record Shop'], [-75, 120, 'The Bodega']],
  [[-25, 60, 'Prize Booth'], [75, -60, 'Lifeguard Shack']],
  [[-25, 0, 'Mail Car'], [75, 60, 'Signal Box']],
  [[25, 60, 'Tape Vault'], [-75, -60, 'Green Room']],
  [[-25, 0, 'The Darkroom'], [75, 60, 'Cutting Room']],
  [[-75, 120, 'Night Shift'], [75, 120, 'Blackout']],
  [[-25, 0, 'Dive Locker'], [75, -60, 'The Hatch']],
  [[-75, -60, 'Pilot Lounge'], [75, 60, 'Chase Crew']],
  [[-75, 60, 'Coin Op'], [75, -60, 'Replay']],
]
const sides = [-1, 1]
const cream = 0xfff2cc
const ink = 0x182031
const opening = 5.5

function muralArt(g, index, name, accent) {
  g.fillStyle = '#13192d'
  g.fillRect(0, 0, 1024, 256)
  g.fillStyle = accent
  g.beginPath()
  g.arc(760, 125, 112, 0, 2 * Math.PI)
  g.fill()
  if (index === 0) {
    for (let i = 0; i < 4; i++) {
      g.fillStyle = ['#f7eade', '#31c3c8', '#166b86', '#123447'][i]
      g.beginPath()
      g.moveTo(0, 256)
      for (let x = 0; x <= 1024; x += 4)
        g.lineTo(x, 135 + i * 28 + Math.sin(x / 74 + i) * 30 + Math.sin(x / 29) * 6)
      g.lineTo(1024, 256)
      g.fill()
    }
  } else if (index === 3) {
    for (const [j, color] of ['#854047','#cd5140','#ff954e','#ffc860'].entries()) {
      g.fillStyle = color
      g.beginPath()
      g.moveTo(0, 256)
      for (let x = 0; x <= 1024; x += 16) {
        const rim = Math.max(0, Math.sin(x/79 + j*2))
        g.lineTo(x, 138 + j*32 - Math.min(1, rim*4)*75 + 6*Math.sin(x/27))
      }
      g.lineTo(1024, 256)
      g.fill()
    }
  } else if (index === 1) {
    for (let i = 0; i < 34; i++) {
      const y = 48 + ((i * 83) % 143)
      g.fillStyle = i % 2 ? '#345069' : '#202940'
      g.fillRect(i * 31, y, 31, 256 - y)
      g.fillStyle = '#ffbc56'
      for (let j = 0; j < 9; j++)
        if ((j + i) % 3) g.fillRect(i * 31 + 6, y + 9 + j * 17, 8, 7)
    }
  } else {
    g.fillStyle = '#13192d'
    for (let y = 55; y < 256; y += 16) g.fillRect(0, y, 1024, y / 17)
    g.fillRect(0, 162, 1024, 94)
    g.strokeStyle = '#42edff'
    g.lineWidth = 2
    g.beginPath()
    for (let i = -12; i <= 12; i++) {
      g.moveTo(512 + i * 44, 162)
      g.lineTo(512 + i * 109, 256)
    }
    for (const y of [162, 172, 188, 211, 244]) {
      g.moveTo(0, y)
      g.lineTo(1024, y)
    }
    g.stroke()
  }
  g.translate(484, 131)
  g.rotate(-0.055)
  g.font = 'italic 134px Anton, Impact, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 18
  g.strokeStyle = '#131522'
  g.strokeText(name.toUpperCase(), 0, 0, 880)
  g.fillStyle = '#fff4db'
  g.fillText(name.toUpperCase(), 0, 0, 880)
}

function windowArt(g, outside) {
  if (outside) {
    g.fillStyle = '#1d334d'
    g.fillRect(0, 0, 512, 512)
  }
  const tint = g.createLinearGradient(0, 0, 0, 512)
  tint.addColorStop(0, '#98eeffbb')
  tint.addColorStop(0.5, '#2598c580')
  tint.addColorStop(1, '#06417bcc')
  g.fillStyle = tint
  g.fillRect(0, 0, 512, 512)
  g.fillStyle = '#dbfcff77'
  for (const [x, w] of [[-96, 56], [-20, 15], [245, 23], [282, 85]]) {
    g.beginPath()
    g.moveTo(x, 512)
    g.lineTo(x + 260, 0)
    g.lineTo(x + 260 + w, 0)
    g.lineTo(x + w, 512)
    g.fill()
  }
  g.fillStyle = '#edffffcb'
  for (const a of [2, 170, 340, 506]) g.fillRect(a, 0, 4, 512)
  for (const a of [2, 136, 506]) g.fillRect(0, a, 512, 4)
  if (outside) return
  g.translate(256, 210)
  g.rotate(-0.07)
  g.fillStyle = '#141827'
  g.fillRect(-110, -36, 220, 72)
  g.fillStyle = '#ffe05a'
  g.font = 'italic 46px Anton, Impact, sans-serif'
  g.textAlign = 'center'
  g.fillText('OLLIE OUT', 0, 20, 194)
}

export function addProps(kit) {
  const { index, style, scene, box, rect, panel, poly, light, slab, metal, stripes, canvas, unlit,
    addRail, rails, spots, tables, flush } = kit
  const stacks = []
  function stack(x, z, rows = 1, cols = 1) {
    const item = { x, z, rows, cols, w: cols * 1.1, d: 1.08, h: rows * 1.08, broken: false }
    stacks.push(item)
    return item
  }

  // Stencil a loading bay around each pair of stacks. Keep the connecting
  // lanes between districts open, even when the terrain there is flat.
  function loadingBay(x, z, side) {
    stack(x - side * 0.55, z)
    stack(x + side * 0.55, z, 2)
    for (const s of sides) {
      rect(x + s * 1.53, 0.016, z, 0.12, 2.48, cream, stripes)
      rect(x, 0.016, z + s * 1.05, 2.94, 0.38, ink, stripes)
      for (let i = -4; i <= 4; i++) {
        const p = (u, v) => [x + i * 0.31 + u + v * 0.1, 0.02, z + s * (1.05 + v * 0.19)]
        poly([p(-0.08, -1), p(0.08, -1), p(0.08, 1), p(-0.08, 1)], 0xffbc32, stripes)
      }
    }
  }
  for (const { x, z, type, loadingSide } of spots) {
    if (!loadingSide) continue
    for (const offset of [-10, 7]) loadingBay(x + loadingSide * 14, z + offset, loadingSide)
    if (type === 'container')
      for (const s of sides) loadingBay(x + s * 6.35, z + 14, s)
  }
  flush()
  // Fit the sheds inside the gap between district markings, away from the side banks.
  const rooms = locations[kit.location ?? index].map(([x, z, name]) => ({ x, z, name, w: 7.2, d: 22, walls: [] }))

  // Keep each wall in its own batch so the chase camera can see through it
  // when the rider enters, turns around inside, or skirts the building.
  function group(parent, paint) {
    const part = new Group()
    parent.add(part)
    paint()
    flush(part)
    return part
  }
  const glass = unlit(canvas(512, 512, (g) => windowArt(g, false)), {
    side: FrontSide, transparent: true, depthWrite: false,
  })
  const mirror = unlit(canvas(512, 512, (g) => windowArt(g, true)), { side: BackSide })
  const indoorRails = new Set()
  for (const [i, room] of rooms.entries()) {
    const { x, z, w, d, walls } = room
    const accent = i ? style.line : style.accent
    const color = '#' + accent.toString(16).padStart(6, '0')
    const neon = index === 2 ? 0x4affff : 0xffdb75
    const art = unlit(canvas(1024, 256, (g) => muralArt(g, kit.location === 11 ? 0 : kit.location === 12 ? 3 : index, room.name, color)))
    const placard = kit.lit(canvas(768,128,g => {
      g.fillStyle = '#142135'
      g.fillRect(0,0,768,128)
      g.fillStyle = color
      g.fillRect(6,6,121,116)
      g.fillStyle = '#fff8df'
      g.textAlign = 'center'
      g.font = 'bold 74px sans-serif'
      g.fillText('0'+(i+1),65,90)
      g.font = 'italic 900 82px sans-serif'
      g.fillText(room.name.toUpperCase(),444,94,576)
      for (const u of [151,742]) for (const v of [15,113]) g.fillRect(u,v,6,6)
    }))
    const beam = (u, y, v, ...args) => box(x + u, y, z + v, ...args)
    const entry = z + d / 2
    const exit = z - d / 2
    const door = stack(x, entry + 0.45, 3, 5)
    door.hasShutter = true
    const wing = (w - opening) / 2
    for (const s of sides) {
      const u = s * w / 2
      const side = group(scene, () => {
        beam(u, 3.3, 0, 0.24, 6.6, d, style.edge, slab)
        for (const v of [-10.8, -7, -3.5, 0, 3.5, 7, 10.8])
          beam(u + s * 0.14, 3.25, v, 0.18, 6.5, 0.21, ink)
        for (const y of [0.42, 5.7]) {
          beam(u, y, 0, 0.55, 0.38, d, accent, stripes)
          beam(u, y + 0.24, 0, 0.57, 0.068, d, neon, light)
        }
        panel(x + u - s * 0.14, 3.07, z, 17, 4.25, s * Math.PI / 2, 0xffffff, art)
        panel(x + u + s * 0.13, 3.1, z, 20, 4.5, s * Math.PI / 2, 0xffffff, kit.mural)
      })
      walls.push({ x: x + u, z, w: 0.36, d, part: side })
      const end = group(scene, () => {
        for (const k of sides) {
          const dx = k * (w - wing) / 2
          beam(dx, 3.3, s * d / 2, wing, 6.6, 0.3, style.edge, slab)
          beam(k * (opening / 2 + 0.1), 2.75, s * d / 2, 0.2, 5.5, 0.49, ink)
          beam(k * (opening / 2 + 0.11), 2.75, s * d / 2, 0.085, 5.5, 0.53, neon, light)
          beam(dx, 0.51, s * d / 2, wing, 1.02, 0.45, accent, stripes)
          walls.push({ x: x + dx, z: z + s * d / 2, w: wing, d: 0.36 })
        }
        beam(0, 6.05, s * d / 2, opening, 1.1, 0.31, ink)
        beam(0, 6.15, s * d / 2, w, 0.32, 0.47, accent)
        beam(0, 5.56, s * d / 2, opening, 0.12, 0.48, neon, light)
        beam(0,6.117,s*(d/2+.238),4.72,.812,.168,ink)
        panel(x,6.117,z+s*(d/2+.333),4.56,.764,s<0?Math.PI:0,0xffffff,placard)
        for (const k of sides) {
          const u = k*(w/2-.389)
          beam(u,4.62,s*(d/2+.166),.376,.817,.192,ink)
          beam(u,4.62,s*(d/2+.279),.208,.687,.103,neon,light)
          for (const h of [4.413,4.829]) beam(u,h,s*(d/2+.335),.346,.039,.046,ink)
          for (let j=0;j<5;j++) beam(u,1.64+j*.115,s*(d/2+.172),.407,.057,.087,0x657079,metal)
        }
      })
      if (s === -1) {
        const pane = group(end, () => {
          for (const face of [glass, mirror]) panel(x, 2.75, exit, opening, 5.5, 0, 0xffffff, face)
        })
        room.window = { x, z: exit, w: opening, d: 0.22, h: 5.5, pane, broken: false }
      } else {
        const shutter = group(end, () => {
          for (let j = 0; j < 14; j++)
            beam(0, 5.43 - j * 0.16, d / 2, opening, 0.154, 0.22, j === 13 ? accent : 0x687482, metal)
        })
        kit.animated.push((dt) => {
          if (door.broken) shutter.scale.y = Math.max(0, shutter.scale.y - dt * 5)
          shutter.position.y = 5.5 * (1 - shutter.scale.y)
          shutter.visible = shutter.scale.y > 0
        })
      }
      room[s === 1 ? 'front' : 'back'] = end
    }
    room.roof = group(scene, () => {
      beam(0, 6.7, 0, w + 0.64, 0.24, d + 0.6, ink)
      // The barrel roof, raised seams and clerestory share the original
      // cutaway group. Nothing projects into the shutter or wall-ride line.
      const rise = i ? 1.034 : 1.478
      const arch = (j,v,offset=0) => {
        const t = j/6
        return [x+t*(w/2+.26),6.805+rise*(1-t*t)+offset,z+v]
      }
      const length = d/2+.25
      for (let j=-6;j<6;j++) {
        poly([arch(j,length),arch(j+1,length),arch(j+1,-length),arch(j,-length)],0x778799,metal)
        for (const k of sides) {
          const v = k*length
          const left = arch(j,v), right = arch(j+1,v)
          poly([[left[0],6.795,left[2]],[right[0],6.795,right[2]],right,left],ink)
          if (j>=-4 && j<4) {
            const glass = (side,top) => {
              const t = j+side
              return [x+t*(w/2+.26)/6,top ? 6.65+rise*(1-(t/6)**2) : 6.926,z+v+k*.016]
            }
            poly([glass(.07,0),glass(.93,0),glass(.93,1),glass(.07,1)],index===2 ? 0xf4b36d : 0x548ba3,index===2 ? light : metal)
          }
        }
        for (let n=-5;n<=5;n++) {
          const v = length*n/5
          const pt = (t,b,h=.034) => arch(j+t,v+b*(n===5?-1:1),h)
          poly([pt(0,0),pt(1,0),pt(1,.085),pt(0,.085)],ink)
          for (const b of [0,.085])
            poly([pt(0,b,0),pt(1,b,0),pt(1,b),pt(0,b)],ink)
        }
      }
      for (const k of sides) beam(k*(w/2+.217),6.78,0,.227,.196,d+.61,0xabbaaf,metal)
      for (let v = -9; v <= 9; v += 4.5) {
        beam(0, 6.38, v, w, 0.32, 0.24, ink)
        beam(0, 6.19, v, 5.3, 0.07, 0.19, cream, light)
      }
    })
    function grindLine(points) {
      let last
      for (const [u, y, v] of points) {
        const point = [x + u, y, z + v]
        if (last) {
          addRail(last, point)
          indoorRails.add(rails.at(-1))
        }
        beam(u, (y - 0.06) / 2, v, 0.09, y - 0.06, 0.09, accent)
        last = point
      }
    }
    for (const s of sides) {
      rect(x + s * 2.6, 0.024, z, 0.14, d, accent, stripes)
      for (const v of [-7, -5.8, 5.8, 7, 14, 15.2]) {
        const p = (a, b) => [x + s * a, 0.027, z + v + a * 0.43 + b]
        poly([p(0, 0), p(1.5, 0), p(1.5, 0.28), p(0, 0.28)], neon, light)
      }
      if (!i) grindLine([-5, 0, 5].map((v) => [s * 1.9, 0.76, v]))
    }
    // The second room lets a single grind climb and drop across the centre.
    if (i) grindLine([[-1.4, 0.7, 6], [-1.4, 1.4, 2.5], [1.4, 1.4, -2.5], [1.4, 0.7, -6]])
    flush()
  }
  function cutaway(rider, camera) {
    for (const { x, z, w, d, walls, front, back, roof, window } of rooms) {
      // Intersect the sight line with the finite faces, including a margin for the board.
      function crosses(axis, plane, open = false) {
        const t = (plane - rider[axis]) / (camera[axis] - rider[axis])
        if (!(t >= 0 && t <= 1)) return false
        const dx = Math.abs(rider.x + t * (camera.x - rider.x) - x)
        const dz = Math.abs(rider.z + t * (camera.z - rider.z) - z)
        // Leave the window frame in view while the skater flies through it.
        if (open && dx < opening / 2 - 0.7 && Math.max(camera.y, rider.y + 1.8) < window.h - 0.25)
          return false
        return dx < w / 2 + 0.6 && dz < d / 2 + 0.6
      }
      for (const wall of walls) if (wall.part) wall.part.visible = !crosses('x', wall.x)
      front.visible = !crosses('z', z + d / 2, true)
      back.visible = !crosses('z', z - d / 2, window.broken)
      roof.visible = !crosses('y', 6.15)
    }
  }
  return { rooms, stacks, tables, indoorRails, cutaway, ...addBreakables(kit, stacks) }
}
