import { spotAt } from './districts.js'

// Glass Reef. All three obstacles are built in the same metres as their
// contact surfaces. The rail joints are also the spine of the luminous inlay.
const { PI, cos, sin, abs, hypot, max, min } = Math
const tau = 2 * PI
const teal = 0x08384b, pearl = 0xd7f3e6, mango = 0xffb442, mint = 0x55ffda, red = 0xff6043

export function reefLines(k) {
  const { box, rod, poly, rect, metal, light, slab, registerHeight, addRail, ride, spot, chevron } = k
  const vents = [], hulls = []
  const crests = new Set()
  Object.assign(ride, {clock:0, ping:-10, direction:-1})
  ride.getFrame = () => [ride.clock,ride.ping,ride.direction,...vents.flatMap(v => [v.last,v.armed])]
  ride.setFrame = frame => {
    ;[ride.clock,ride.ping,ride.direction] = frame
    vents.forEach((v,i) => {
      v.last = frame[3+2*i]
      v.armed = frame[4+2*i]
    })
  }
  ride.reset = () => {
    ride.ping = -10
    ride.direction = -1
    for (const v of vents) {
      v.last = -10
      v.armed = true
    }
  }
  ride.goalSpot = s => {
    // A long manual can bank on the other side of a district boundary.
    for (const p of s.trickPositions) {
      if (!p.subDeck) continue
      const id = spotAt(p.subDeck.x,p.subDeck.z)
      if (!s.cleared.has(id)) return id
    }
  }
  ride.act = (s, dt, { jump, add }) => {
    ride.clock = s.time
    if (s.mode === 'grind' && s.time-ride.ping > 3 && crests.has(s.railContact)) {
      ride.ping = s.time
      // Physics yaw follows the tangent, including switch and boardslides.
      // Only the rendered deck rotates away from the rail.
      ride.direction = cos(s.yaw) >= 0 ? 1 : -1
    }
    if (s.mode !== 'ride' && s.mode !== 'manual') return
    // The setup manual often begins before the bow. Tie contact to the
    // combo's own trick record so bails and resets discard it automatically.
    if (s.mode === 'manual') {
      for (const hull of hulls) {
        if (abs(s.x-hull.x) > 3.8 || abs(s.z-hull.z) > 8 || abs(s.y-2.05) > .03) continue
        const manual = s.tricks.findLastIndex(name => name.endsWith('Manual'))
        if (manual < 0) continue
        const p = s.trickPositions[manual]
        p.subDistance = (p.subDistance ?? 0) + s.speed*dt
        if (p.subDistance >= 4) p.subDeck = hull
      }
    }
    for (const v of vents) {
      // A stationary landing is not a new approach, even after cooldown.
      const distance = hypot(s.x-v.x,s.z-v.z)
      if (distance > 3.6) v.armed = true
      if (!v.armed || distance > 3 || s.time - v.last < 1.8) continue
      v.armed = false
      v.last = s.time
      jump(13.6, false)
      add('Blowhole', 450)
    }
  }

  // The track starts within one grind catch of centre and sweeps over a
  // glass pool. Staying on the ground leaves a clear line under the crest.
  function rayrail(x, z) {
    const P = t => [x + .68 + 4.82 * sin(PI*t)**2, .54 + 3.25*sin(PI*t)**2, z + 15 - 31*t]
    // The sonar pulse runs outwards under both trucks and down the rail.
    const inlay = k.unlit(null)
    const sweep = {value:100}
    inlay.customProgramCacheKey = () => 'manta-inlay'
    inlay.onBeforeCompile = shader => {
      shader.uniforms.sweep = sweep
      shader.vertexShader = 'varying float railZ;\n' + shader.vertexShader.replace(
        '#include <begin_vertex>', '#include <begin_vertex>\nrailZ = position.z;')
      shader.fragmentShader = 'varying float railZ; uniform float sweep;\n' + shader.fragmentShader.replace(
        '#include <color_fragment>', `#include <color_fragment>
        float d = abs(railZ)-sweep;
        diffuseColor.rgb += vec3(.31,1.2,.86)*exp(-.23*d*d);`)
    }
    k.animated.push(() => { sweep.value = 21*(ride.clock-ride.ping) })
    const samples = 48, first = k.rails.length
    for (let j = 0; j < samples; j++) {
      const a = P(j / samples), b = P((j+1) / samples)
      addRail(a, b)
      for (const s of [-1, 1]) {
        const offset = p => [p[0] + .098*s, p[1] - .135, p[2]]
        rod(offset(a), offset(b), .055, j % 8 < 2 ? mango : mint, inlay)
      }
      if (j % 6 === 0 || j === samples - 1) {
        const [u,h,v] = j === samples-1 ? b : a
        if (h>1) k.solids.push({x:u,z:v,w:.31,d:.31,h:h-.15,radius:.155})
        rod([u, 0, v], [u, h - .1, v], .155, teal, metal, 8, .081)
        rod([u, .04, v], [u, .12, v], .35, mint, light, 12, .24)
        rod([u, .12, v], [u, .22, v], .24, teal, metal, 12, .12)
      }
    }
    // Matching scalloped banks on either side, tapering at both ends.
    for (const s of [-1, 1]) {
      const mid = x + s * 13
      const width = 11, length = 29, rows = 20, cols = 10
      const point = (i, j) => {
        const u = i/cols, v = j/rows
        return [mid + width*(u-.5), (1.8 + s*.3)*sin(PI*u)*sin(PI*v)**2, z + length*(v-.5)]
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const q = [point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j)]
        const edge = !i || i === cols-1
        poly(q, edge ? teal : j===5 || j===14 ? red : pearl, slab)
        if (edge && j % 5) rod(q[0], q[1], .034, mint, light)
      }
      // Follow the same 0–2 diagonal as the triangle batch above.
      registerHeight(mid, z, width, length, 0, (u,v) => {
        const a = cols*(u/width+.5), b = rows*(v/length+.5)
        const i = min(cols-1, Math.floor(a)), j = min(rows-1, Math.floor(b))
        const du = a-i, dv = b-j
        return (1-max(du,dv))*point(i,j)[1] + min(du,dv)*point(i+1,j+1)[1]
          + abs(du-dv)*point(i+Number(du>dv),j+Number(du<=dv))[1]
      })
    }
    for (let i = 0; i < 4; i++) chevron(P(i*1.15/31)[0], .024, z+14.9-i*1.15, mango)
    const crest = k.rails.slice(first+20, first+28)
    crest.forEach(r=>crests.add(r))
    return { ...spot('rayrail',x,z,-4.5,-4), goalRails:crest }
  }

  function vent(x,z) {
    const nozzle = { x, z, last:-10, armed:true }
    vents.push(nozzle)
    const P = (r, a, y) => [x + r*cos(a), y, z + r*sin(a)]
    // Keep the bevel below the physics auto-pop threshold at 15 m/s.
    // The grate starts flat and the painted inner ring marks the trigger.
    const h = .32
    const ring = (r, y, end, top, c, m) => {
      // A rod needs a non-zero axis. Build actual horizontal annuli here,
      // with a triangle fan over the centre and no seams in the flat grate.
      for (let i=0; i<72; i++) {
        const a = tau*i/72, b = tau*(i+1)/72
        const face = [P(r,b,y), P(r,a,y), P(end,a,top)]
        if (end) face.push(P(end,b,top))
        poly(face,c,m)
      }
    }
    ring(9,0,6.4,h,pearl,slab)
    ring(6.4,h,6,h,teal,metal)
    ring(6,h,5.7,h,red,light)
    ring(5.7,h,3,h,teal,metal)
    ring(3,h,2.7,h,mint,light)
    ring(2.7,h,0,h,0x14515f,light)
    registerHeight(x,z,18,18,0,(u,v) => min(h, max(0, (9-hypot(u,v))*h/2.6)))
    for (let i=0; i<48; i++) {
      const a = tau*i/48, arc = tau/48
      const blade = (r,t) => P(r,a+arc*t,h+.015)
      poly([blade(3.12,0),blade(5.52,.35),blade(5.52,.91),blade(3.12,.56)], i%4 ? 0x709caa : mango, metal)
      if (i%2 === 0) rod(P(2.65,a,h+.02),P(.15,a,h+.02),.045,pearl,metal)
    }
    for (const s of [-1,1]) {
      for (let j=0; j<4; j++) chevron(x, .02, z+s*(11+j*1.5), mint, light, 1, s===1 ? 0 : PI)
      const u = x+s*13
      k.road(u,5,[[z-16,0],[z-9,1.6],[z+9,1.6],[z+16,0]],pearl)
      addRail([u,2.18,z+8],[u,2.18,z-8])
      for (const t of [-7,0,7]) box(u,1.87,z+t,.11,.54,.11,teal,metal)
    }
    const signal = k.unlit(null)
    ring(3.08,h+.012,3,h+.012,mint,signal)
    k.animated.push(() => {
      const ready = nozzle.armed && ride.clock-nozzle.last >= 1.8
      const wave = hypot(x,z)-38*(ride.clock-ride.ping)
      signal.color.setScalar(ready ? 1 + .65*sin(ride.clock*5) + 3*Math.exp(-.025*wave*wave) : .09)
    })
    // Break the surface in concentric waves. Replaying a take rewinds the splash.
    for (let j=0; j<3; j++) {
      const bubbles = k.group(() => {
        for (let i=0; i<32; i++) {
          const a = tau*i/32, r = 1.55+.32*sin(i*23+j)
          const p = [cos(a)*r, .18*sin(11*i), sin(a)*r]
          rod(p,[p[0],p[1]+.1,p[2]],.074, i%4 ? mint : pearl,light,5,.029)
        }
      }, part => {
        const age = ride.clock - nozzle.last
        const burst = age < 1.25
        const t = burst ? max(0,age-.1*j) : (ride.clock*.72+j/3)%1
        part.position.set(x,h+.12+(burst ? 7*t : .87*t),z)
        part.scale.setScalar(burst ? max(0,1.38-t) : .83-.59*t)
      })
      bubbles.name = 'Overhead'
    }
    return spot('vent',x,z,0,-10)
  }

  // A retired research sub doubles as a long manual pad. The ribbed saddle
  // is broad enough to roll over without climbing the instrument rails.
  function hull(x,z) {
    const profile = [[z-16,0],[z-12,1.65],[z-8,2.05],[z+8,2.05],[z+12,1.65],[z+16,0]]
    k.road(x,7.6,profile, mango,metal,mint)
    for (const s of [-1,1]) {
      const u = x+s*3.8
      for (let i=-3; i<=3; i++) {
        const lens = (a,b,r,c,m,r2) => rod([u+s*a,1.15,z+2.25*i],[u+s*b,1.15,z+2.25*i],r,c,m,20,r2)
        lens(0,.075,.57,teal,metal,.54)
        lens(.075,.095,.54,pearl,metal,.43)
        lens(.095,.096,.43,0x136277,light,0)
        lens(.096,.097,.39,mint,light,.365)
      }
      addRail([u,2.28,z+8],[u,2.28,z-8])
      for (let j=-4;j<=4;j++) box(u,2.14,z+j*1.95,.085,.24,.085,teal,metal)
      k.road(x+s*10,5,[[z-12,0],[z-5,1.3],[z+5,1.3],[z+12,0]],pearl,slab,red)
      for (const j of [-1,1]) rect(x+s*2.38,2.064,z+j*5,.13,4,teal,metal)
    }
    const hatch = (r,end,c) => rod([x,2.063,z],[x,2.064,z],r,c,metal,36,end)
    hatch(2.6,2.5,teal)
    hatch(2.5,2.23,pearl)
    hatch(2.23,0,teal)
    rect(x,2.08,z,2.85,.26,red,light)
    rect(x,2.08,z,.26,2.85,red,light)
    const deck = spot('hull',x,z,0,-7)
    hulls.push(deck)
    return deck
  }
  return { rayrail, vent, hull }
}
