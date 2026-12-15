// Physical sets for the four After Hours issues. Everything, including the
// map photography, uses these builders. Distances and velocities are metres.
import * as T from 'three'
import { glassReef } from './glassReef.js'
import { reefLines } from './reefLines.js'
import { tiltCabinet } from './tiltCabinet.js'
import { tiltLines } from './tiltLines.js'
import { skyFair, skyFairLines } from './skyFair.js'
import { pier, pierLines } from './pier.js'
import { freight, freightLines } from './train.js'
import { studio, studioLines } from './studio.js'
import { presses, pressLines } from './foldout.js'

const { abs, cos, sin, PI } = Math
const sides = [-1, 1]

function tools(k) {
  const { canvas, lit, unlit, rod, box, panel, poly, rect, metal, registerHeight, style, scene, flush, animated } = k
  const spot = (type, x, z, dx = 0, dz = -5) =>
    ({ type, x, z, angle: 0, w: 38, d: 40, star: [x + dx, z + dz] })

  // Each profile is a series of [z, height] knots. Triangles, road paint and
  // the physics sampler use the same interpolation, including downhill banks.
  function road(x, width, profile, color, material = k.slab, edge = style.line, across = false) {
    for (let j = 1; j < profile.length; j++) {
      const [a, h] = profile[j - 1], [b, f] = profile[j]
      const P = (side, t, lift = 0) => {
        const u = x + side * width / 2, v = a + (b - a) * t
        return [across ? v : u, h + (f - h) * t + lift, across ? u : v]
      }
      const strip = (lo, hi, y, c, m) => poly([P(lo, 0, y), P(hi, 0, y), P(hi, 1, y), P(lo, 1, y)],
        c, m, [[0,0],[width/5,0],[width/5,(a-b)/5],[0,(a-b)/5]])
      strip(-1, 1, 0, color, material)
      for (const s of sides) {
        if (edge) strip(.94*s, .985*s, .009, edge, k.index === 2 ? k.light : k.stripes)
        poly([P(s, 0), P(s, 1), P(s, 1, -f), P(s, 0, -h)], style.edge, metal)
      }
      const mid = (a + b) / 2
      registerHeight(across ? mid : x, across ? x : mid, width, abs(b - a), across ? -PI/2 : 0,
        (_, v) => h + (f - h) * ((v + mid - a) / (b - a)))
    }
  }
  function sign(title, bg = '#141b2e', ink = '#fff7cd', ratio = 4) {
    return unlit(canvas(768, 768 / ratio, (g,w,h) => {
      g.fillStyle = bg
      g.fillRect(0, 0, w, h)
      g.strokeStyle = g.fillStyle = ink
      g.lineWidth = 5
      g.strokeRect(9, 9, w - 18, h - 18)
      g.font = 'italic ' + Math.round(h * .67) + 'px Anton, Impact, sans-serif'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillText(title, w/2 - 4, h*.52, w - 56)
    }))
  }
  function chevron(x, y, z, c, m = k.light, size = 1, a = 0) {
    for (const s of sides) {
      const p = (u,v) => [x + size*(s*u*cos(a)-v*sin(a)), y, z + size*(v*cos(a)+s*u*sin(a))]
      poly([p(0,-.68), p(1,0), p(1,.33), p(0,-.35)], c, m)
    }
  }
  function wall(x, z, w, h, d, c, m = metal) {
    box(x, h/2, z, w, h, d, c, m)
    k.solids.push({ x, z, w, d, h })
  }
  // Close the preceding static batch before allowing a transform on a prop.
  function group(build, tick) {
    flush()
    const part = new T.Group()
    build()
    flush(part)
    scene.add(part)
    if (tick) animated.push(dt => tick(part, dt))
    return part
  }
  function surround(c, accent) {
    for (const s of sides) {
      box(125.5*s,.35,0,.9,.8,306,c)
      box(0,.35,152.5*s,252,.8,.9,c)
      box(125.5*s,.8,0,1,.08,306,accent,k.light)
      box(0,.8,152.5*s,252,.08,1,accent,k.light)
    }
  }
  function surface(x, z, w, d, map, scale = 6, y = -.003) {
    rect(x, y, z, w, d, 0xffffff, map, [[0,0],[w/scale,0],[w/scale,d/scale],[0,d/scale]])
  }
  function floorArt(paint) {
    return lit(canvas(1024,1024,(g,w,h) => {
      paint(g,w,h)
      for (let n=0; n<25000; n++) {
        g.fillStyle = n%2 ? '#291e2020' : '#ffeed822'
        g.fillRect(k.rand()*w,k.rand()*h,1+k.rand()*4,1+k.rand()*3)
      }
    },true))
  }
  return { ...k, spot, road, sign, chevron, wall, group, surround, surface, floorArt }
}

// Use permanent destination IDs. Ion Spire (10) has its own multi-floor builder.
const sets = {
  6: [pier, pierLines],
  7: [freight, freightLines],
  8: [studio, studioLines],
  9: [presses, pressLines],
  11: [glassReef, reefLines],
  12: [skyFair, skyFairLines],
  13: [tiltCabinet, tiltLines],
}

export function afterLines(kit) {
  const set = sets[kit.location]
  return set ? set[1](tools(kit)) : {}
}

export function afterPark(kit) {
  sets[kit.location][0](tools(kit))
}
