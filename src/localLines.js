import { railSound } from './railSound.js'
import { Vector3 } from 'three'

// In narrow aisles the chase lens can pass behind a façade. Cut only the
// scenery between the board and the eye, preserving the rest of the block,
// the actual collision surface, and its shadow. No cutaway in map captures.
export function protectSightline(materials) {
  const focus = { value: new Vector3(0, -1000, 0) }
  for (const mat of materials) {
    if (!mat.isMeshStandardMaterial && !mat.isMeshBasicMaterial && !mat.isMeshLambertMaterial) continue
    const key = mat.customProgramCacheKey()
    const compile = mat.onBeforeCompile
    mat.customProgramCacheKey = () => key + '-sightline'
    mat.onBeforeCompile = function (shader, renderer) {
      compile.call(this, shader, renderer)
      shader.uniforms.focusPoint = focus
      shader.vertexShader = 'varying vec3 worldPoint;\n' + shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\nworldPoint=(modelMatrix*vec4(transformed,1.)).xyz;')
      shader.fragmentShader = 'uniform vec3 focusPoint; varying vec3 worldPoint;\n' +
        shader.fragmentShader.replace('#include <clipping_planes_fragment>', `
        #include <clipping_planes_fragment>
        vec3 ray = cameraPosition - focusPoint;
        vec3 q = worldPoint - focusPoint;
        float t = dot(ray.xz, q.xz) / max(.001, dot(ray.xz, ray.xz));
        if (t > .035 && t < 1.12 && q.y > -.81 && abs(q.y-ray.y*t) < 1.45 &&
            length(q.xz-ray.xz*t) < 1.18) discard;
        `)
    }
  }
  return (rider) => focus.value.set(rider.x, rider.y + .91, rider.z)
}

const sides = [-1, 1]
const ivory = 0xfff0ce, black = 0x212930, steel = 0x929da4, yellow = 0xffb014
export function createLocalLines(kit) {
  const { box, rect, rod, panel, poly, style, metal, slab, stripes, addRail, solids, registerHeight, lit, canvas } = kit
  const { edge, accent } = style
  const feature = (type, x, z, w, d, u, v) => ({ type, x, z, w, d, angle: 0, star: [x + u, z + v] })
  function platform(x, z, w, d, h, color, mat, thickness = h) {
    box(x, h - thickness / 2, z, w, thickness, d, color, mat)
    solids.push({ x, z, w, d, h })
    registerHeight(x, z, w, d, 0, () => h)
  }
  function bank(x, z, w, h, run, sign) {
    const p = (u, v, lift = 0) => [x + u * w / 2, h * (1 - v) + lift, z + sign * v * run]
    registerHeight(x, z + sign * run / 2, w, run, 0, (_, v) => h * (.5 - sign * v / run))
    poly([p(-1, 0), p(1, 0), p(1, 1), p(-1, 1)], 0xbec3c2, metal)
    for (const s of sides) {
      poly([p(s, 0), p(s, 1), p(s, 0, -h)], edge)
      const paint = (u, v) => p(s * u, v, .009)
      poly([paint(.9, 0), paint(1, 0), paint(1, 1), paint(.9, 1)], yellow, stripes)
    }
  }
  function trim(x, z, w, d, h, surface = 'metal') {
    for (const s of sides) {
      const u = x + s * (w / 2 - .04)
      addRail([u, h + .055, z + d / 2], [u, h + .055, z - d / 2])
      railSound.set(kit.rails.at(-1),surface)
    }
  }
  function bleachers(x, z) {
    const seats = []
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const u = x + s * (3 + i * 1.04), h = .44 + .39 * i
        platform(u, z, 1.03, 20, h, i % 2 ? edge : accent, metal, .12)
        for (let j = -4; j <= 4; j++) {
          box(u, h / 2 - .06, z + j * 2.36, .14, h - .12, .15, black)
          box(u, h - .16, z + j * 2.36, 1, .13, .12, steel)
        }
        for (const k of sides) bank(u, z + k * 10, 1.03, h, 1.35 + h * 1.72, k)
        addRail([u - s * .46, h + .054, z + 10], [u - s * .46, h + .054, z - 10])
        seats.push(kit.rails.at(-1))
        for (let j = -9; j <= 9; j += 2) rect(u, h + .005, z + j, .82, .055, ivory)
      }
      kit.addRail([x + 12 * s, .74, z + 10], [x + 12 * s, .74, z - 10])
      for (let j = -9; j <= 9; j += 3) box(x + 12 * s, .34, z + j, .095, .68, .095, black)
    }
    return { ...feature('bleachers', x, z, 16, 30, 6.12, -4), goalRails: seats }
  }
  function hurdles(x, z) {
    rect(x, .005, z, 24, 36, 0xb95a3d, stripes)
    for (let lane = -3; lane <= 3; lane++) {
      const u = x + lane * 3.3
      for (const s of sides) rect(u + s * 1.61, .01, z, .065, 36, ivory)
      for (let j = -1; j <= 1; j++) {
        const v = z + j * 10 + (Math.abs(lane) % 2 ? 3 : -1)
        const h = .55 + Math.abs(lane) * .09
        addRail([u - 1.14, h, v], [u + 1.14, h, v])
        box(u, h - .083, v, 2.34, .13, .085, ivory)
        for (const s of sides) {
          box(u + s * 1.085, h / 2, v, .082, h, .09, edge)
          box(u + s * 1.085, .035, v + .21, .155, .07, .65, steel)
          for (const a of [.3, .91]) box(u + s * a, h - .083, v, .27, .132, .09, accent)
        }
      }
    }
    return feature('hurdles', x, z, 24, 33, 3.3, -4)
  }
  function court(x, z) {
    for (const s of sides) for (const k of sides) {
      const u = x + 6 * s, v = z + 5 * k
      platform(u, v, .65, 7, .53, edge, metal, .125)
      trim(u, v, .65, 7, .53)
      for (const j of [-3, 0, 3]) box(u, .21, v + j, .52, .42, .14, steel)
    }
    return feature('court', x, z, 14, 20, -6, 5)
  }
  function conveyor(x, z) {
    const runs = []
    for (const s of [-1, 0, 1]) {
      const u = x + 8 * s, h = s ? 1.75 : .92, v = z + 3 * s
      platform(u, v, 4, 18, h, black, metal, .36)
      runs.push({ x: u, z: v, w: 4, d: 18 + 2 * 3.9 })
      for (let i = -22; i <= 22; i++) {
        const a = v + i * .4
        box(u, h - .009, a, 3.65, .03, .365, 0x535f64)
        for (const k of sides) box(u + 1.89 * k, h, a, .18, .045, .36, i%4 ? yellow : black)
      }
      for (const k of sides) {
        bank(u, v + 9 * k, 4, h, 3.9, k)
        for (let j = -8; j <= 8; j += 4) box(u + 1.7 * k, h / 2, v + j, .28, h, .36, accent)
      }
      trim(u, v, 4, 18, h)
    }
    return { ...feature('conveyor', x, z, 20, 32, -8, -6), runs }
  }
  function pallets(x, z) {
    const runs = []
    for (const s of [-2, -1, 0, 1, 2]) {
      const u = x + s * 5.5, v = z + (s % 2) * 6, levels = 4 + Math.abs(s) * 2, h = levels * .225
      platform(u, v, 3.6, 6, h, 0xb7814c, undefined, .08)
      runs.push({ x: u, z: v, w: 3.6, d: 6 + 2 * 3.4 })
      for (let i = 0; i < levels; i++) {
        const y = i * .225
        for (const j of [-1, 0, 1]) box(u + j * 1.62, y + .085, v, .23, .16, 6, 0x89502a)
        if (i !== levels - 1) box(u, y + .186, v, 3.6, .073, 6, 0xd69d65)
      }
      for (let j = -7; j <= 7; j++) rect(u, h + .006, v + .393 * j, 3.58, .38, j%3 ? 0xdca76d : 0xe6b989)
      for (const k of sides) {
        bank(u, v + k * 3, 3.6, h, 3.4, k)
        box(u + k * 1.11, h / 2, v, .072, h + .025, 6.035, 0x287581)
      }
      trim(u, v, 3.6, 6, h)
    }
    return { ...feature('pallets', x, z, 26, 25, 5.5, 6), runs }
  }
  function girders(x, z) {
    for (const i of [-2, -1, 0, 1, 2]) {
      const u = x + 5 * i, peak = 1.4 + .45 * (i + 2)
      const points = [[u, .62, z + 13], [u, peak, z + 4], [u, peak, z - 4], [u, .62, z - 13]]
      for (const [a,h,v] of points) {
        box(a, h / 2 - .1, v, .16, h - .2, .16, edge)
        box(a, .065, v, .83, .13, .7, accent)
      }
      for (let j = 1; j < points.length; j++) {
        const a = points[j-1], b = points[j]
        addRail(a, b)
        const p = ([x,y,z], dx, dy) => [x + dx, y - dy, z]
        for (const dy of [.04, .31])
          poly([p(a,-.19,dy), p(b,-.19,dy), p(b,.19,dy), p(a,.19,dy)], yellow, metal)
        poly([p(a,0,.04), p(b,0,.04), p(b,0,.31), p(a,0,.31)], accent)
      }
    }
    return feature('girders', x, z, 21, 26, -10, 10)
  }
  function curb(x, z) {
    for (const s of sides) for (let i = -1; i <= 1; i++) {
      const u = x + s * (3.5 + 1.7 * i), v = z + i * 10, h = .28 + .12 * (i + 1)
      platform(u, v, 2.6, 8.5, h, 0xb7b5aa, slab)
      trim(u, v, 2.6, 8.5, h, 'concrete')
      for (const k of sides) {
        bank(u, v + k * 4.25, 2.6, h, 1, k)
        rect(u + 1.16 * k, h + .01, v, .27, 8.5, i === 0 ? yellow : accent, stripes)
      }
    }
    return feature('curb', x, z, 14, 31, 3.5, 0)
  }
  function subway(x, z) {
    const sign = lit(canvas(512, 128, g => {
      g.fillStyle = '#111821'; g.fillRect(0,0,512,128)
      g.fillStyle = '#fff'; g.font = 'bold 74px sans-serif'; g.fillText('Subway', 16, 91)
      for (const [i,line] of ['6','F'].entries()) {
        g.fillStyle = i ? '#ff6413' : '#19944a'
        g.beginPath(); g.arc(356+i*99,64,44,0,2*Math.PI); g.fill()
        g.fillStyle = '#fff'; g.font = 'bold 58px sans-serif'; g.fillText(line,339+i*99,84)
      }
    }))
    for (const s of sides) {
      const u = x + s * 5
      platform(u, z, 4.8, 15, 1.3, 0x86857f, slab)
      for (const k of sides) {
        bank(u, z + k * 7.5, 4.8, 1.3, 5, k)
        const a = u + k * 2.18
        const stops = [[a,.8,z+12.5],[a,2.1,z+7.5],[a,2.1,z-7.5],[a,.8,z-12.5]]
        for (let i=1;i<4;i++) addRail(stops[i-1],stops[i])
        for (let j=-12;j<=12;j++) {
          const y = 1.3 * Math.min(1,(12.5-Math.abs(j))/5)
          box(a,y+.38,z+j,.077,.76,.08,0x15513e)
        }
        for (const f of sides) panel(a+f*.06,1.67,z,2.9,.69,-f*Math.PI/2,ivory,sign)
      }
      for (let j=-15;j<=15;j++) rect(u,1.31,z+j*.47,3.5,.067,black)
    }
    return feature('subway', x, z, 16, 25, -5, -4)
  }
  function hydrants(x, z) {
    for (const s of sides) for (let j = -1; j <= 1; j++) {
      const u = x + s * (3 + (j + 1) * 1.7), v = z + 10 * j
      platform(u, v, .64, 6, .79, 0xc94f1a)
      for (let i = -3; i <= 3; i++) box(u, .54, v + i * .87, .665, .26, .44, ivory, stripes)
      trim(u, v, .64, 6, .79)
      for (const k of sides) {
        const a = u + 3.9 * s, b = v + k * 2.8
        box(a,.044,b,.58,.088,.58,black)
        rod([a,.085,b],[a,.74,b],.235,accent,undefined,10,.052)
        rod([a,.39,b],[a,.53,b],.156,ivory,undefined,10,.118)
        solids.push({x:a,z:b,w:.44,d:.44,h:.74})
      }
    }
    return feature('hydrants', x, z, 20, 28, 3.2, 3)
  }
  return { bleachers, hurdles, court, conveyor, pallets, girders, curb, subway, hydrants }
}
