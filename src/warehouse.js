import { windClock } from './windArt.js'
import { freightAir } from './freightAir.js'
import { coachwork } from './vehicles.js'
import { Group, AdditiveBlending } from 'three'

const ink = 0x1c2832, steel = 0x4d6871, yellow = 0xffb425, orange = 0xd95120
const mainCraneZ = -47
const sides = [-1, 1], white = 0xffffff
const tile = (u, v) => [[0, 0], [u, 0], [u, v], [0, v]]

// A rail-served transit shed. The crane beams share their column grid with
// the storage aisles. Only the ceiling layer is hidden for the overhead map.
export function warehouse(kit) {
  const { canvas, lit, unlit, panel, rect, box, rod, poly, solid, metal, light, decal, glow,
    scene, flush, rand, solids, heightAt, registerHeight, addRail } = kit
  const ribs = lit(canvas(512, 512, (g) => {
    g.fillStyle = '#a7b4b5'
    g.fillRect(0, 0, 512, 512)
    for (let x = 0; x < 512; x += 32) {
      g.fillStyle = '#36424a'
      g.fillRect(x, 0, 7, 512)
      g.fillStyle = '#dbe1d8'
      g.fillRect(x + 7, 0, 4, 512)
      for (const y of [8, 252, 502]) {
        g.fillStyle = '#51565a'
        g.fillRect(x + 18, y, 3, 3)
      }
    }
    for (let i = 0; i < 12000; i++) {
      g.fillStyle = i % 2 ? '#38221f10' : '#fffaee14'
      g.fillRect(rand() * 512, rand() * 512, rand() * 6, rand() * 40)
    }
  }, true))
  const glass = unlit(canvas(1024, 256, (g) => {
    g.fillStyle = '#283540'
    g.fillRect(0, 0, 1024, 256)
    const sky = g.createLinearGradient(0, 0, 0, 256)
    sky.addColorStop(0, '#b5e7fb')
    sky.addColorStop(0.5, '#f4ffff')
    sky.addColorStop(1, '#ffd4a5')
    for (let x = 0; x < 1024; x += 64) {
      for (let y = 0; y < 256; y += 64) {
        g.fillStyle = sky
        g.globalAlpha = rand() < 0.08 ? 0.27 : 0.69 + rand() * 0.31
        g.fillRect(x + 2, y + 2, 60, 60)
      }
    }
    g.globalAlpha = 1
    for (let i = 0; i < 22000; i++) {
      g.fillStyle = i % 2 ? '#19373d11' : '#fffbea1c'
      g.fillRect(rand() * 1024, rand() * 256, 3, rand() * 17)
    }
  }, true))
  const labels = ['FREIGHT   88', 'RECEIVING', 'DISPATCH', 'NO ENTRY', 'OVERHEAD CRANE', 'LIFT ZONE']
  for (let i = 1; i <= 10; i++) labels.push('DOCK  ' + String(i).padStart(2, '0'))
  const signs = unlit(canvas(2048, 2048, (g) => {
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const [i, label] of labels.entries()) {
      g.save()
      g.translate((i % 2) * 1024, Math.floor(i / 2) * 256)
      g.fillStyle = i === 3 ? '#b93b21' : i === 4 || i === 5 ? '#ffb81e' : '#132837'
      g.fillRect(0, 0, 1024, 256)
      g.fillStyle = i === 4 || i === 5 ? '#172632' : '#fff6db'
      g.font = 'italic 191px Anton, Impact, sans-serif'
      g.fillText(label, 512, 139, i ? 908 : 776)
      if (i === 0) {
        g.fillStyle = '#ffad16'
        for (const x of [21, 78, 924, 981]) g.fillRect(x, 16, 23, 224)
      }
      for (let j = 0; j < 2500; j++) {
        g.fillStyle = j % 2 ? '#211f1940' : '#faf3dd25'
        g.fillRect(rand() * 1024, rand() * 256, rand() * 12, rand() * 4)
      }
      g.restore()
    }
  }))
  function sign(i, x, y, z, w, angle = 0, h = w / 4) {
    const u = i % 2 / 2, v = 1 - Math.floor(i / 2) / 8
    panel(x, y, z, w, h, angle, white, signs, [
      [u + .002, v - .123], [u + .498, v - .123], [u + .498, v - .002], [u + .002, v - .002],
    ])
  }
  const hazard = lit(canvas(256, 64, (g) => {
    g.fillStyle = '#191c20'
    g.fillRect(0, 0, 256, 64)
    g.fillStyle = '#ffb824'
    g.transform(1, 0, -.68, 1, 0, 0)
    for (let i = 0; i <= 4; i++) g.fillRect(i * 64, 0, 32, 64)
  }, true))
  // Orient all wall artwork towards the floor. Leave space outside the
  // playable bounds for the chase camera when a skater reverses at a lip.
  for (const s of sides) for (const side of [false, true]) {
    const a = side ? s * Math.PI / 2 : s > 0 ? Math.PI : 0
    const L = side ? 320 : 264, count = side ? 16 : 12, w = L / count
    const at = (u, y, inset) => side ? [s * (132 - inset), y, u * s] : [-u * s, y, s * (160 - inset)]
    const wall = (u, y, v, width, h, c, m, uv) => panel(...at(u, y, v), width, h, a, c, m, uv)
    const beam = (u, y, v, width, h, depth, c) =>
      box(...at(u, y, v), side ? depth : width, h, side ? width : depth, c)
    wall(0, 14.5, 0, L, 31, 0x718891, ribs, tile(count * 4, 4))
    wall(0, 3.3, .06, L, 7.4, 0x315866)
    beam(0, 7, .18, L, .4, .4, orange)
    beam(0, 17.7, .25, L, .5, .55, ink)
    beam(0, 24.8, .25, L, .55, .5, ink)
    // A service walk links the dock doors below the clerestory.
    beam(0, 14.32, 1.63, L, .52, 3.25, ink)
    for (const h of [14.58, 15.23, 15.87]) beam(0, h, 3.2, L, .097, .09, yellow)
    beam(0, 13.94, 2.65, L, .22, .22, orange)
    for (let j = 0; j < count; j++) {
      const u = -L / 2 + w * (j + .5)
      beam(u - w / 2, 14.8, .29, .72, 30, .73, ink)
      for (let n = -2; n < 2; n++) beam(u + n * w / 4, 15.21, 3.2, .12, 1.38, .12, yellow)
      for (const k of sides) {
        rod(at(u + k * w / 4, 11.8, .23), at(u + k * w / 4, 14.25, 3.05), .18, steel, solid, 4)
        wall(u + k * w / 4, 13.85, 2.92, 2.7, .19, 0xffebc4, light)
        wall(u + k * w / 4, 13.85, 2.95, 6.5, 4.4, 0xe7a756, glow)
      }
      wall(u, 21.3, .23, w - 1, 6.4, white, glass)
      if ((j + Number(side)) % 3 === 0) {
        wall(u, 10.6, .2, w - 1, 6.2, 0xb5b9aa, kit.mural)
        wall(u, 3.6, .2, w - 1, 5.6, 0xe9a066, ribs, tile(4, 1))
        continue
      }
      beam(u, 4, .31, 10.4, 8.25, .55, ink)
      wall(u, 3.8, .61, 9.6, 7.55, 0x9dabb3, ribs, [[0, 0], [0, 1], [2.6, 1], [2.6, 0]])
      wall(u, 7.61, .67, 10, .35, white, hazard, tile(6, 1))
      for (const k of sides) {
        beam(u + 5.2 * k, 1.25, .62, .51, 2.5, .66, yellow)
        wall(u + 4.97 * k, 5.96, .71, .19, .46, k < 0 ? 0xff4927 : 0x6effab, light)
      }
      sign(6 + j % 10, ...at(u, 10.3, .37), 10.2, a)
    }
  }
  // Cast pools of cool window light onto the concrete, including the
  // diagonal shadow of the window bars. Keep these off raised features.
  const spill = unlit(canvas(512, 512, (g) => {
    g.filter = 'blur(6px)'
    g.fillStyle = '#deefff'
    for (let x = 16; x < 480; x += 80)
      for (let y = 16; y < 480; y += 120) g.fillRect(x, y, 70, 109)
  }), { transparent: true, depthWrite: false, blending: AdditiveBlending, opacity: .2 })
  for (let z = -135; z <= 135; z += 30) {
    for (let x = -105; x <= 105; x += 50) {
      const base = x + (z % 60 === 15 ? 8 : -4)
      poly([[base - 7, .003, z + 5], [base + 8, .003, z + 5],
        [base + 15, .003, z - 5], [base, .003, z - 5]], white, spill)
    }
  }
  for (const z of [-90, -30, 30, 90]) {
    for (const s of sides) rect(0, .006, z + 3.75 * s, 250, .14, yellow, kit.stripes, tile(35, 1))
    for (let x = -120; x <= 120; x += 6) rect(x, .007, z, 2.7, .13, 0xc9b48e)
  }
  const cartons = lit(canvas(512, 512, (g) => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = i * 128, y = j * 128
      g.fillStyle = ['#b88252', '#c59367', '#ca9d70', '#d6ab7b'][Math.floor(rand() * 4)]
      g.fillRect(x, y, 128, 128)
      g.fillStyle = '#432f21'
      g.fillRect(x, y, 3, 128)
      g.fillRect(x, y, 128, 3)
      g.fillStyle = '#fee99290'
      g.fillRect(x + 54, y, 19, 128)
      g.fillStyle = '#fff7dc'
      g.fillRect(x + 12, y + 22, 34, 45)
      g.fillStyle = '#23252a'
      for (let k = 0; k < 11; k++) g.fillRect(x + 14 + k * 2.7, y + 29, 1 + rand(), 18)
      g.fillRect(x + 14, y + 50, 28, 2)
      g.fillRect(x + 14, y + 56, 15, 2)
    }
  }))
  function rack(x, z, levels) {
    const h = levels * 2.38
    solids.push({ x, z, w: 3.3, d: 14.2, h })
    rect(x, .008, z, 9, 24, 0x100b08, decal)
    for (const s of sides) {
      for (let i = -2; i <= 2; i++) {
        box(x + 1.54 * s, h / 2, z + 3.5 * i, .17, h, .15, 0x236187)
        box(x + 1.54 * s, .36, z + 3.5 * i, .22, .72, .2, yellow)
      }
      rect(x + s * 2.32, .009, z, .13, 15.5, yellow)
      rect(x, .009, z + 7.8 * s, 4.72, .35, white, hazard, tile(3, 1))
    }
    for (let n = 0; n < levels; n++) {
      const y = .22 + n * 2.38
      box(x, y - .11, z, 3.21, .22, 14, orange)
      for (let i = 0; i < 4; i++) {
        if (n && rand() < .15) continue
        const v = z + (i - 1.5) * 3.5, depth = rand() < .6 ? 1.97 : 1.42
        box(x, y + .07, v, 2.92, .14, 3.22, 0x97633c)
        box(x, y + .14 + depth / 2, v, 2.83, depth, 3.11, white, cartons)
      }
    }
  }
  // A low bundle of strapped timbers doubles as a manual pad with two
  // grindable steel runners. Leave both ends open for a timed ollie.
  function bundle(x, z) {
    const h = .6, w = 2, d = 6.8
    box(x, h / 2, z, w, h, d, 0xcc9357)
    for (let i = -3; i <= 3; i++) rect(x + i * .28, h + .004, z, .27, d, 0xecbb75, kit.planks)
    for (const s of sides) {
      box(x, h / 2, z + s * 2.28, w + .014, h + .02, .075, 0x2c4b4e)
      addRail([x + s, h + .052, z - d / 2], [x + s, h + .052, z + d / 2])
    }
    solids.push({ x, z, w, d, h })
    registerHeight(x, z, w, d, 0, () => h)
  }
  const { shell, wheel, finish } = coachwork(kit)
  function forklift(x, z, side) {
    const p = (u, y, v) => [x + u, y, z + v * side]
    const b = (u, y, v, ...args) => box(...p(u, y, v), ...args)
    solids.push({ x, z: z + .23 * side, w: 1.68, d: 2.52, h: 2.53 })
    solids.push({ x, z: z - 1.36 * side, w: 1.47, d: .66, h: 2.86 })
    registerHeight(x, z + .06 * side, 1.59, 1.95, 0, () => 2.53)
    rect(x, .008, z, 4.4, 6, 0x150b04, decal)
    const body = (u, y, v) => p(-v * side, y, u)
    shell(body, [[.16, -1.26, 1.24, .666, .226, -.4], [.46, -1.39, 1.435, .743, .25],
      [.62, -1.39, 1.44, .757, .27], [.938, -1.37, 1.44, .766, .29, .26],
      [1.014, -1.19, 1.403, .69, .276, 1.56]], i => i <= 2 ? ink : yellow)
    shell(body, [[.966, .49, 1.434, .756, .26], [1.226, .476, 1.402, .738, .242, .313],
      [1.36, .588, 1.27, .63, .236, 1.54]], yellow)
    shell(body, [[1.019, -.394, .39, .388, .118], [1.206, -.334, .31, .35, .118, 1.08]], ink)
    shell(body, [[1.11, .187, .454, .377, .114], [1.725, .272, .509, .346, .1],
      [1.79, .311, .47, .307, .075, 1.44]], ink)
    shell(body, [[2.354, -.882, .988, .765, .079], [2.465, -.915, 1.034, .79, .09],
      [2.53, -.874, .981, .734, .107, 1.47]], i => i === 1 ? ink : yellow)
    rod(p(.45, 2.53, .79), p(.45, 2.59, .79), .112, ink, solid, 10)
    rod(p(.45, 2.59, .79), p(.45, 2.738, .79), .091, 0xff9b0c, light, 10, .067)
    rod(p(.45, 2.738, .79), p(.45, 2.761, .79), .067, 0xffd172, light, 10, 0)
    b(0, .79, 1.443, .96, .24, .039, ink)
    panel(x, .79, z + side * 1.47, .91, .18, 0, white, hazard, tile(1, 1))
    for (let j = 0; j < 4; j++) b(0, 1.09 + .06 * j, 1.432 - .011 * j, .64, .03, .036, ink)
    rod(p(0, 1.02, -.81), p(0, 1.54, -.55), .043, ink)
    const rim = a => p(.226 * Math.cos(a), 1.55 + .105 * Math.sin(a), -.55 - .2 * Math.sin(a))
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6
      rod(rim(a), rim(a + Math.PI / 6), .023, ink, solid, 5)
      if (i % 4 === 0) rod(p(0, 1.54, -.55), rim(a), .022, steel, finish, 5)
    }
    for (const u of [.347, .459]) {
      rod(p(u, 1.003, -.762), p(u, 1.44, -.69), .019, steel, finish)
      rod(p(u, 1.44, -.69), p(u, 1.53, -.69), .04, ink)
    }
    // Strapped transverse cylinder, protective guard, tread step and mast rams.
    const tank = u => p(u,1.584,1.078)
    rod(tank(-.518),tank(.518),.225,0xc9ced0,finish,16)
    for (const k of sides) {
      rod(tank(k*.518),tank(k*.586),.225,0x9aa8b1,finish,16,.137)
      rod(tank(k*.586),tank(k*.597),.137,steel,finish,16,0)
      rod(tank(k*.302),tank(k*.365),.234,ink,solid,16)
      b(k*.33,1.394,1.076,.064,.21,.465,ink)
      b(k*.756,.57,0,.156,.092,.904,steel,finish)
      for (let i=-3;i<=3;i++) b(k*.778,.621,i*.108,.104,.024,.033,ink)
      b(k*.764,.785,.047,.037,.231,.726,ink)
      panel(...p(k*.789,.787,.047),.65,.154,Math.PI/2,white,hazard,tile(1,1))
      rod(p(k*.312,.41,-1.33),p(k*.312,1.7,-1.33),.085,yellow,finish,8)
      rod(p(k*.312,1.7,-1.33),p(k*.312,2.762,-1.33),.049,0xc2c7ce,finish,8)
      b(k*.59,2.264,-.912,.28,.162,.205,steel)
      b(k*.59,2.267,-1.019,.228,.118,.019,0xffefc6,light)
      rod(p(k*.68,1.22,.704),p(k*.68,1.901,.62),.031,steel,finish,6)
      rod(p(k*.68,1.901,.62),p(k*.64,1.901,.77),.031,steel,finish,6)
    }
    b(0, 2.77, -1.5, 1.47, .18, .15, steel)
    b(0, .47, -1.52, 1.45, .59, .16, ink)
    for (const s of sides) {
      b(.62 * s, 1.45, -1.5, .17, 2.7, .22, steel)
      b(.44 * s, 1.43, -1.51, .09, 2.47, .12, ink)
      b(.45 * s, .16, -2.13, .15, .08, 1.17, ink)
      b(.47 * s, 1.17, 1.418, .17, .106, .038, 0xfb4323, light)
      for (const k of sides) {
        rod(p(.644 * s, .97, k * .91), p(.633 * s, 2.424, k * .74), .079, ink, solid, 8)
        wheel(body, k * .946, s, .792, .378, ink, 0)
        rect(x + s * .705, .014, z + k * .946, .83, 1.12, ink, decal)
      }
    }
    // The fork tips run into a loaded pallet, covering their full footprint.
    const v = z - side * 2.29
    box(x, .13, v, 1.42, .26, 1.24, 0x966539)
    box(x, .94, v, 1.28, 1.36, 1.14, white, cartons)
    solids.push({ x, z: v, w: 1.42, d: 1.24, h: 1.62 })
    registerHeight(x, v, 1.28, 1.14, 0, () => 1.62)
  }
  const open = (x, z, w, d) => {
    for (let a = -w / 2; a <= w / 2; a += .5)
      for (let b = -d / 2; b <= d / 2; b += .5)
        if (heightAt(x + a, z + b) > .01) return false
    return true
  }
  for (let row = 0; row < 5; row++) for (let col = 0; col < 4; col++) {
    const x = col * 50 - 75, z = row * 60 - 120
    if ((x === -25 && z === 0) || (x === 75 && z === 60)) continue
    const i = row * 4 + col
    if ([2, 4, 7, 8, 11, 13, 18].includes(i)) {
      if (open(x, z, 3, 9)) bundle(x, z)
      continue
    }
    if (!open(x, z, 4, 16)) continue
    rack(x, z, 3 + (row + col) % 3)
    if ([1, 5, 10, 12, 17].includes(i) && open(x, z + 10.7, 2, 6)) forklift(x, z + 10.8, 1)
    if (i % 3 === 0) continue
    box(x, 13, z - 7.77, 1, 26, .94, ink)
    box(x, 1, z - 7.77, 1.18, 2, 1.12, yellow)
    solids.push({ x, z: z - 7.77, w: 1.18, d: 1.12, h: 26 })
    for (const s of sides) {
      panel(x, 1, z - 7.77 + s * .57, 1.17, 1.03, 0, white, hazard, tile(.6, 1))
      sign(i % 2 + 1, x + s * 1.64, 6.1, z, 7.5, -s * Math.PI / 2)
    }
  }
  flush()
  const roof = new Group()
  roof.name = 'Overhead'
  scene.add(roof)
  // A row of long roof lights in each span. Dark tie beams and diagonal
  // lattice braces break up the silhouette even at the lowest quality tier.
  rect(0, 30, 0, 264, 320, 0x63717f, ribs, tile(44, 28))
  for (let x = -100; x <= 100; x += 50) {
    for (const s of sides) {
      rect(x + s * 11, 29.89, 0, 6.4, 320, white, glass, [[0, 0], [0, 1], [14, 1], [14, 0]])
      for (const k of sides) box(x + s * 11 + k * 3.2, 29.61, 0, .37, .57, 320, ink)
    }
  }
  for (let x = -75; x <= 75; x += 50) {
    box(x, 26.1, 0, 1.15, .94, 320, ink)
    box(x, 25.5, 0, 1.44, .33, 320, steel)
  }
  for (let z = -148; z <= 152; z += 20) {
    box(0, 29.48, z, 264, .65, .77, ink)
    box(0, 26.95, z, 264, .51, .65, steel)
    for (let j = 0; j < 44; j++) {
      const x = -132 + 6 * j
      const a = j % 2 ? 29.4 : 27, b = j % 2 ? 27 : 29.4
      rod([x, a, z], [x + 6, b, z], .18, ink, solid, 4)
    }
    for (let x = -100; x <= 100; x += 50) {
      box(x, 25.87, z, .09, 1.8, .09, ink)
      box(x, 24.9, z, 4.8, .47, 1.25, ink)
      box(x, 24.62, z, 4.53, .15, 1.19, 0xfff3cb, light)
      panel(x, 24.55, z, 14, 6, 0, 0xc9873f, glow)
    }
  }
  for (const [x, z, label] of [[0, mainCraneZ, 0], [-50, 65, 1], [50, -104, 2], [100, 82, 4], [-100, -100, 5]]) {
    for (const s of sides) {
      box(x + 24.45 * s, 24.9, z, 1.8, .9, 4.5, orange)
      box(x, 23.35, z + s * 1.35, 50, 2.21, .55, yellow)
      box(x, 22.26, z + s * 1.35, 50, .28, .81, ink)
      box(x + 8.8 * s, 21.37, z, .14, 3.4, .14, ink)
      panel(x, 23.34, z + 1.64 * s, 49.9, .65, 0, white, hazard, tile(16, 1))
      sign(label, x, 18.88, z + s * .26, 20, s === 1 ? 0 : Math.PI, 4.95)
      for (const k of sides) {
        box(x + 23.9 * s, 22.9, z + k * 1.73, .42, .42, .13, 0xff4a08, light)
        panel(x + 23.9 * s, 22.9, z + k * 1.82, 3, 3, 0, 0xff6c19, glow)
      }
    }
    box(x, 18.88, z, 20.5, 5.33, .47, ink)
    if (label === 0 || label > 2) {
      const cx = x - 17.2
      box(cx, 22.18, z, 3.4, 1.4, 3.84, orange)
      box(cx, 17.89, z, 11.86, 2.65, 2.46, 0x077589)
      for (const s of sides) {
        panel(cx, 17.89, z + s * 1.247, 11.7, 2.51, 0, 0x29bdd0, ribs, tile(2.3, 1))
        box(cx, 17.89 + 1.29 * s, z, 12.1, .17, 2.54, steel)
        box(cx + s * 5.91, 17.89, z, .21, 2.59, 2.57, steel)
        for (const k of sides) {
          rod([cx + 1.5 * k, 21.78, z + 1.34 * s], [cx + 5.82 * k, 19.25, z + 1.13 * s], .065, ink)
        }
      }
    }
  }
  const ventilate = freightAir(kit, roof)
  // The motor trolley and its cable block run together on the crane tracks.
  const trolley = new Group()
  roof.add(trolley)
  box(0, 22.28, mainCraneZ, 3.4, 1.41, 3.86, orange)
  for (const s of sides) {
    box(0, 22.4, mainCraneZ + s * 1.97, 2.99, .46, .09, ink)
    rod([s * .66, 21.8, mainCraneZ], [s * .33, 18.55, mainCraneZ], .07, ink)
  }
  box(0, 18.45, mainCraneZ, 1.19, 1.1, .81, yellow)
  let last
  for (let i = 0; i <= 12; i++) {
    const t = i * .39
    const p = [-.49 * Math.sin(t), 17.41 + .5 * Math.cos(t), mainCraneZ]
    if (last) rod(last, p, .14, steel)
    last = p
  }
  flush(trolley)
  windClock(kit, time => {
    trolley.position.x = 16 + 4.5 * Math.sin(time * .49)
    ventilate(time)
  })
  roof.traverse((mesh) => { mesh.castShadow = false })
}
