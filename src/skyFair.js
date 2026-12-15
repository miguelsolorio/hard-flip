// Sky Fair • Balloon fiesta on the high mesa. Local units are metres.
import { dawn, launchField } from './skyFairDawn.js'
import { fleet } from './skyFairBalloons.js'
import { festival } from './skyFairFestival.js'

const { PI, sin, cos, abs, hypot } = Math
const sides = [-1, 1]
const scarlet = 0xf94b32,
  gold = 0xffb727,
  teal = 0x016a75,
  cream = 0xffecc0,
  indigo = 0x322535
const ring = { y: 7.1, z: -5.5, radius: 3.05, lane: 2.65 }

// A fan of trapezoids, with one height for every concentric seam. The
// sampler folds into the same polygon sector that contains the wheels.
function billow(k, x, z, width, depth, height, colors) {
  const count = 32,
    bands = 16,
    step = (2 * PI) / count
  const lift = i => height * 0.5 * (1 + cos((PI * i) / bands))
  const p = (i, j) => [
    x + ((width * 0.5 * i) / bands) * sin(j * step),
    lift(i),
    z + ((depth * 0.5 * i) / bands) * cos(j * step),
  ]
  for (let j = 0; j < count; j++) {
    for (let i = 0; i < bands; i++) {
      const a = p(i, j),
        b = p(i + 1, j),
        c = p(i + 1, j + 1),
        d = p(i, j + 1)
      const color =
        i < 2 ? indigo : i === 2 || i === 13 ? cream : colors[((j >> 1) + (i > 9 + (j % 2) ? 1 : 0)) % colors.length]
      const points = i ? [a, b, c, d] : [a, b, c]
      k.poly(points, color, k.solid)
      const sewn = (a, b) => a.map((v, n) => v + (n === 1 ? 0.006 : 0) + (b[n] - v) * 0.045)
      const seamA = a.slice(),
        seamB = b.slice()
      seamA[1] += 0.006
      seamB[1] += 0.006
      k.poly([seamA, seamB, sewn(b, c), sewn(a, d)], indigo, k.solid)
    }
  }
  k.registerHeight(x, z, width, depth, 0, (u, v) => {
    const a = (2 * u) / width,
      b = (2 * v) / depth
    const sector = (Math.floor(Math.atan2(a, b) / step) + 0.5) * step
    const r = (bands * (a * sin(sector) + b * cos(sector))) / cos(step * 0.5)
    if (r >= bands) return 0
    const i = Math.floor(r)
    return lift(i) + (lift(i + 1) - lift(i)) * (r - i)
  })
  // Include a one-metre pop on approach from either end.
  return { inside: p => hypot((2 * (p.x - x)) / width, (2 * Math.max(0, abs(p.z - z) - 1)) / depth) <= 1 }
}

export function skyFairLines(k) {
  const { road, rect, rod, box, addRail, chevron, spot, stripes, solid, metal } = k

  function silk(x, z) {
    const domes = [
      billow(k, x, z, 13, 31, 2.9, [scarlet, gold, cream, teal]),
      billow(k, x - 12, z + 3, 9, 24, 2.05, [teal, indigo, cream, teal]),
      billow(k, x + 12, z - 3, 9, 24, 2.05, [scarlet, gold, cream, scarlet]),
    ]
    return { ...spot('silk', x, z, 12, -3), domes }
  }

  function tether(x, z) {
    const goalRails = []
    // Curved low cable with two flanking winch decks. At each shared knot
    // the grind can continue without asking the player to latch again.
    for (const s of [-1, 0, 1]) {
      const a = x + s * 9.4
      const point = i => {
        const t = i / 14
        return [a + 1.6 * sin(PI * t) ** 2, 0.63 + (s ? 1.6 : 0.85) * sin(PI * t) ** 2, z + 14 - t * 28]
      }
      for (let i = 0; i <= 14; i++) {
        const [u, h, v] = point(i)
        if (i) {
          const a = point(i - 1),
            b = point(i)
          addRail(a, b)
          const crest = i === 7 || i === 8
          if (crest) goalRails.push(k.rails.at(-1))
          // Double helix under the steel crown, with the same pitch at
          // each joint. Its outside diameter stays within the rail guide.
          for (const side of sides) {
            const line = (t, offset) => [
              a[0] + (b[0] - a[0]) * t + 0.066 * side * cos(t * 4 * PI + offset),
              a[1] + (b[1] - a[1]) * t - 0.059 + 0.066 * side * sin(t * 4 * PI + offset),
              a[2] + (b[2] - a[2]) * t,
            ]
            for (let j = 0; j < 16; j++) {
              const lo = j / 16,
                hi = (j + 1) / 16
              k.poly(
                [line(lo, -0.57), line(lo, 0.57), line(hi, 0.57), line(hi, -0.57)],
                crest ? gold : side > 0 ? cream : scarlet,
                crest ? k.light : solid,
              )
            }
          }
        }
        if (i % 2) continue
        const end = i === 0 || i === 14
        rod([u, 0, v], [u, h - 0.06, v], end ? 0.14 : 0.052, indigo, metal, 8)
        rod([u, h - 0.22, v], [u, h - 0.1, v], end ? 0.15 : 0.067, gold, metal, 8)
        box(u, 0.038, v, 0.42, 0.076, 0.42, teal)
      }
      if (!s) continue
      road(
        a + 0.8,
        5,
        [
          [z + 12, 0],
          [z + 7, 0.78],
          [z - 7, 0.78],
          [z - 12, 0],
        ],
        cream,
        k.planks,
        scarlet,
      )
      for (const d of sides) {
        const u = a + 0.8 + d * 2.5
        for (const t of sides) {
          const v = z + t * 5
          const axis = offset => [u + d * offset, 0.395, v]
          rod(axis(0), axis(0.06), 0.353, indigo, metal, 16)
          rod(axis(0.061), axis(0.067), 0.34, scarlet, solid, 16, 0.2)
          rod(axis(0.061), axis(0.069), 0.2, gold, metal, 16, 0)
          rod(axis(0.07), axis(0.091), 0.081, indigo, metal, 8, 0)
        }
      }
    }
    for (const v of [15.6, 16.7]) chevron(x, 0.014, z + v, gold, stripes)
    return { ...spot('tether', x, z, -4.5, -7), goalRails }
  }

  function thermal(x, z) {
    // At speed the striped takeoff catches a thermal. The landing runs out
    // flat before the cross street and is also a low bank from the far side.
    const profile = knots => knots.map(([v, h]) => [z + v, h])
    const takeoff = [
      [12, 0],
      [7, 0.48],
      [4, 1.32],
      [3.2, 1.32],
      [0.2, 0],
    ]
    road(x, 8.4, profile(takeoff), 0xffe6bf, k.planks, null)
    road(
      x,
      10,
      profile([
        [-8, 0],
        [-12, 1.2],
        [-17, 1.2],
        [-24, 0],
      ]),
      0xffcf8d,
      k.planks,
      teal,
    )
    for (const s of sides) {
      const a = x + s * 10.5
      road(
        a,
        5.6,
        profile([
          [14, 0],
          [9, 1.3],
          [5, 1.3],
          [0, 2.25],
          [-10, 2.25],
          [-18, 0],
        ]),
        teal,
        k.slab,
        gold,
      )
      for (const [v, h, u, g] of [
        [10, 1.04, 9, 1.3],
        [9, 1.3, 5, 1.3],
        [5, 1.3, 0, 2.25],
        [0, 2.25, -10, 2.25],
        [-10, 2.25, -16, 0.5625],
      ]) {
        const b = a - s * 2.41
        addRail([b, h + 0.55, z + v], [b, g + 0.55, z + u])
        for (let w = v; w > u; w -= 2.5) {
          const H = h + ((g - h) * (w - v)) / (u - v)
          rod([b, H, z + w], [b, H + 0.52, z + w], 0.049, indigo, metal)
        }
      }
      const b = a - s * 2.41
      rod([b, 0.5625, z - 16], [b, 1.08, z - 16], 0.049, indigo, metal)
      const stripe = x + s * ring.lane
      for (let i = 1; i < takeoff.length; i++) {
        const [v, h] = takeoff[i - 1],
          [w, g] = takeoff[i]
        k.poly(
          [
            [stripe, h + 0.01, z + v],
            [stripe + s * 0.19, h + 0.01, z + v],
            [stripe + s * 0.19, g + 0.01, z + w],
            [stripe, g + 0.01, z + w],
          ],
          scarlet,
          stripes,
        )
      }
      for (const u of [0.65, 1.47, 2.26]) rect(x + u * s, 1.33, z + 3.62, 0.49, 0.8, scarlet, stripes)
      for (let i = 0; i < 3; i++) rect(stripe, 0.014, z + 12.85 + i * 1.03, 0.19, 0.57, cream, stripes)
    }
    for (const v of [13.1, 14.4]) chevron(x, 0.017, z + v, scarlet, stripes, 1.28)
    // Chevron faces lie on the incline itself, away from wheel seams.
    for (const v of [10.5, 9.15, 7.8, 6.3, 5.05])
      for (const s of sides) {
        const p = (u, w) => [x + s * u, 0.015 + (v > 7 ? (12 - v - w) * 0.096 : 0.48 + (7 - v - w) * 0.28), z + v + w]
        k.poly([p(0, -0.55), p(2, 0.04), p(2, 0.48), p(0, -0.11)], v > 7 ? teal : scarlet, stripes)
      }
    rect(x, 0.017, z + 16.18, 5.8, 1.2, 0xffffff, k.sign('PUSH   FOR   LIFT', '#0c424a', '#fff0b9', 5))
    return spot('thermal', x, z, 10.5, -3)
  }
  return { silk, tether, thermal }
}

// The target is light, so a near miss never hits an invisible collision wall.
function sunRing(k, x, z) {
  const disk = k.unlit(
    k.canvas(768, 768, (g, w, h) => {
      g.translate(w / 2, h / 2)
      const halo = g.createRadialGradient(0, 0, 168, 0, 0, 374)
      for (const [t, c] of [
        [0, '#ffba2300'],
        [0.28, '#ffd1264a'],
        [0.39, '#ffe245a0'],
        [0.5, '#ff9c164a'],
        [1, '#ff9c1000'],
      ])
        halo.addColorStop(t, c)
      g.fillStyle = halo
      g.fillRect(-w / 2, -h / 2, w, h)
      for (const [r, s, c] of [
        [248, 26, '#ff751f'],
        [248, 14, '#ffef74'],
        [248, 6, '#ffffed'],
        [222, 3, '#fff6ae'],
      ]) {
        g.strokeStyle = c
        g.lineWidth = s
        g.beginPath()
        g.arc(0, 0, r, 0, 2 * PI)
        g.stroke()
      }
      for (let i = 0; i < 48; i++) {
        g.fillStyle = i % 4 === 0 ? '#fffacc' : i % 2 ? '#ffd047' : '#ff7127'
        g.beginPath()
        g.moveTo(-8, 270)
        g.lineTo(0, i % 4 === 0 ? 350 : i % 2 ? 292 : 320)
        g.lineTo(8, 270)
        g.closePath()
        g.fill()
        g.rotate((2 * PI) / 48)
      }
    }),
    { transparent: true, depthWrite: false },
  )
  // Keep a strong sighting mark from the run-in, then open the lower arc
  // over the landing. Use camera distance and world height, independent of
  // texture rotation, so the same ramp stays legible in the filmer.
  disk.onBeforeCompile = shader => {
    const varying = 'varying vec2 ringView;\n'
    shader.vertexShader =
      varying +
      shader.vertexShader.replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        ringView = vec2(length(modelViewMatrix[3].xyz), (modelMatrix * vec4(position,0.)).y);`,
      )
    shader.fragmentShader =
      varying +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        float upperArc = smoothstep(-1.8, 2.3, ringView.y);
        float distanceFade = smoothstep(7., 20., ringView.x);
        diffuseColor.a *= mix(.065 + .51*upperArc, 1., distanceFade);`,
      )
  }
  const span = (ring.radius * 768) / 248
  const sun = k.group(() => k.panel(0, 0, 0, span, span, 0, 0xffffff, disk))
  sun.name = 'Overhead'
  sun.position.set(x, ring.y, z + ring.z)
  return (time, burst) => {
    // Four rays form one repeated motif. Two full motifs of spin keep
    // its phase continuous when the burst clock restarts.
    sun.rotation.z = time * 0.19 + Math.min(burst, 1) * (PI / 3)
    sun.scale.setScalar(1 + Math.sin(Math.min(burst, 1) * PI) * 0.57)
    disk.opacity = burst < 1 ? (1 - burst) ** 2 : Math.min(1, burst - 1)
  }
}

export function skyFair(k) {
  dawn(k)
  const { x, z } = k.spots.find(s => s.type === 'thermal')
  const wind = launchField(k, x, z),
    balloons = fleet(k),
    sun = sunRing(k, x, z),
    tissue = festival(k, x, z, ring)
  let time = 0,
    litAt = -10
  const { ride } = k
  function pose(dt) {
    time += dt
    k.skyUniforms.seconds.value = time
    wind(time)
    balloons(time, time - litAt)
    sun(time, time - litAt)
    tissue(time - litAt)
  }
  pose(0)
  k.animated.push(pose)
  ride.getFrame = () => [time, litAt]
  ride.setFrame = frame => {
    ;[time, litAt] = frame
  }
  // Keep live collision history independent of Pocket Filmer’s visual clock.
  let priorU,
    priorY,
    priorV = -Infinity,
    lastPass = -Infinity
  ride.reset = () => {
    priorV = lastPass = -Infinity
    litAt = -10
    tissue(-1)
  }
  ride.act = (s, dt, { jump, add }) => {
    const u = s.x - x,
      v = s.z - z
    // Catch the rider at the last chevron, half a metre before the flat.
    // A fast 120 Hz step can otherwise reach the generic lip pop first.
    if (
      (s.mode === 'ride' || s.mode === 'manual') &&
      s.speed >= 10 &&
      cos(s.yaw) >= 0.72 &&
      abs(u) <= ring.lane &&
      v <= 4.5 &&
      v >= 3.75
    )
      jump(14.8, false)

    if (s.mode !== 'air') {
      priorV = -Infinity
      return
    }
    // act runs before movement. Sweep the last completed air step, using
    // the actual direction through the hoop even when the board has turned.
    if (priorV >= ring.z && v < ring.z && s.time - lastPass > 1) {
      const fraction = (priorV - ring.z) / (priorV - v)
      const across = priorU + (u - priorU) * fraction
      const height = priorY + (s.y - priorY) * fraction + 0.76
      if (hypot(across, height - ring.y) < ring.radius) {
        lastPass = s.time
        litAt = time
        add('Dawn Patrol', 850)
      }
    }
    priorU = u
    priorV = v
    priorY = s.y
  }
}
