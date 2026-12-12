import { pathActivities, crankZ, crankY, crankRadius, gripY, gripZ } from './pathActivities.js'
import { locate, population } from './visitors.js'
import * as T from 'three'

const { PI, sin, cos, sqrt, atan2, max } = Math
const sides = [-1, 1]
const ink = 0x20202a,
  white = 0xf9f3e6
const smooth = T.MathUtils.smoothstep

export function createPedestrians(kit) {
  const people = population(kit)
  const material = kit.lit(null)
  material.side = T.FrontSide
  // A touch of reflected sunset light separates silhouettes from the brickwork.
  if (kit.index === 1) material.emissive.setHex(0x291a12)
  const batches = []
  function batch(geometry, count, mat = material) {
    const mesh = new T.InstancedMesh(geometry, mat, people.length * count)
    mesh.name = 'Pedestrians'
    mesh.count = 0
    mesh.frustumCulled = false
    mesh.receiveShadow = mesh.castShadow = mat === material
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    kit.scene.add(mesh)
    batches.push(mesh)
    return mesh
  }
  const round = batch(new T.SphereGeometry(0.5, 8, 6), 34)
  const limb = batch(new T.CylinderGeometry(0.54, 0.4, 1, 8), 24)
  // A shaped shirt profile rounds the shoulders and tapers towards the
  // waist. Keep the same profile on the whole crowd in one instance batch.
  const profile = [
    [0, -0.06],
    [0.171, -0.055],
    [0.192, -0.036],
    [0.187, 0.035],
    [0.172, 0.157],
    [0.195, 0.32],
    [0.217, 0.409],
    [0.211, 0.451],
    [0.148, 0.493],
    [0.09, 0.515],
    [0, 0.517],
  ]
  const torso = batch(
    new T.LatheGeometry(
      profile.map(([r, h]) => new T.Vector2(r, h)),
      12,
    ),
    1,
  )
  const block = batch(new T.BoxGeometry(), 8)
  const contact = batch(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), 2, kit.decal)
  const wheel = batch(new T.TorusGeometry(0.318, 0.024, 5, 24), 1)
  const { bicycle, dog } = pathActivities({ part, bone, link, wheel, block, round, contact })
  const root = new T.Matrix4(),
    joint = new T.Object3D(),
    tint = new T.Color()
  function part(mesh, color, x, y, z, w, h, d, pitch = 0, yaw = 0, roll = 0) {
    joint.position.set(x, y, z)
    joint.rotation.set(pitch, yaw, roll, 'YXZ')
    joint.scale.set(w, h, d)
    joint.updateMatrix()
    mesh.setMatrixAt(mesh.count, joint.matrix.premultiply(root))
    mesh.setColorAt(mesh.count++, tint.setHex(color))
  }
  function bone(color, x, y, z, y2, z2, width, depth = width) {
    const dy = y - y2,
      dz = z - z2
    part(
      limb,
      color,
      x,
      (y + y2) / 2,
      (z + z2) / 2,
      width,
      sqrt(dy * dy + dz * dz) + 0.036,
      depth,
      atan2(dz, dy),
    )
  }

  // Local Y follows the segment. Rotate the cross-axis as well for
  // angled limbs, the leash and the dog's tail.
  function link(color, x, y, z, x2, y2, z2, width) {
    const dx = x2 - x,
      dy = y2 - y,
      dz = z2 - z
    part(
      limb,
      color,
      x + dx / 2,
      y + dy / 2,
      z + dz / 2,
      width,
      Math.hypot(dx, dy, dz) + width * 0.23,
      width,
      atan2(dz, dy),
      0,
      atan2(-dx, Math.hypot(dy, dz)),
    )
  }

  function pose(p, time, distanceSq) {
    const close = distanceSq < 36 ** 2
    const { shirt, pants, hair, skin, shoe, style, activity, build } = p
    const bike = activity === 'bike',
      skate = activity === 'skate',
      jog = activity === 'jog'
    const moving = p.velocity !== 0
    const stride = bike ? 4.68 : skate ? 5.26 : jog ? 2.32 : 1.38
    const distance = (p.travel * Math.sign(p.velocity)) / p.height
    const phase = (1 + distance / stride + p.cycle) % 1
    const crank = phase * 2 * PI
    const t = time + p.cycle
    const swing = moving ? cos(crank) : 0
    const hip = bike
      ? 1.023
      : skate
        ? 0.968 - 0.051 * swing ** 2
        : moving
          ? 0.964 - (jog ? 0.084 : 0.07) * swing ** 2
          : 0.967
    const shoulder = hip + (bike ? 0.394 : skate ? 0.44 : 0.48) + sin(t * 2.1) * 0.006
    const lean = bike ? 0.292 : skate ? 0.19 : jog ? 0.115 : 0.032
    const twist = swing * (bike ? 0.046 : 0.153) + 0.056 * sin(t * 1.25)
    const look =
      activity === 'phone'
        ? 0.41
        : activity === 'dog'
          ? 0.06 + 0.32 * smooth(sin(t * 1.29), 0.38, 1)
          : 0.055 * sin(t * 3)
    const head = shoulder + 0.225,
      chin = lean + 0.039 + look * 0.14
    root.makeRotationY(p.yaw).scale(joint.scale.setScalar(p.height))
    // Transfer weight to the gliding skate during each push.
    const shift = skate ? 0.079 * sin(crank) : 0
    root.setPosition(p.x + shift * cos(p.yaw), p.y, p.z - shift * sin(p.yaw))
    // Beyond 58m a face is only a few pixels wide. Keep gait and silhouette
    // while dropping the small joints and accessories from the instance buffers.
    const simple = distanceSq > 58 ** 2
    if (simple) {
      if (bike) bicycle(p, distance, crank, false)
      if (activity === 'dog') dog(p, distance, 0.216, hip, 0.17, false)
      part(limb, shirt, 0, hip + 0.212, lean * 0.5, 0.45 * build, 0.622, 0.29, lean * 2)
      part(round, skin, 0, head, chin, 0.209, 0.295, 0.22)
      part(round, hair, 0, head + 0.093, chin - 0.024, 0.218, 0.153, 0.23)
      for (const k of sides) {
        if (bike) {
          const pedal = crankY + k * crankRadius * swing
          const knee = (hip + pedal) / 2
          bone(pants, k * 0.099, hip, 0, knee, 0.31, 0.145)
          bone(pants, k * 0.099, knee, 0.31, pedal, crankZ + k * crankRadius * sin(crank), 0.109)
        } else {
          bone(pants, k * 0.097, hip, 0, 0.055, -k * swing * 0.34, 0.15)
        }
        const arm = k * 0.217 * build
        if (bike) bone(shirt, arm, shoulder, lean, gripY, gripZ, 0.12)
        else if (k > 0 && (activity === 'phone' || activity === 'coffee' || activity === 'talk')) {
          const lift = activity === 'phone' ? 0.24 : 0.1 + 0.1 * sin(t * 2)
          bone(shirt, arm, shoulder, lean, hip + 0.18, 0.05, 0.117)
          bone(skin, arm, hip + 0.18, 0.05, hip + 0.18 + lift, 0.31, 0.097)
        } else bone(shirt, arm, shoulder, lean, hip - 0.06, k * swing * 0.27, 0.117)
      }
      return
    }
    if (bike) bicycle(p, distance, crank, true)
    part(contact, 0x181224, 0, 0.018, 0, 0.94, 1, bike ? 2.34 : 1.12)
    part(round, pants, 0, hip, 0, 0.357 * build, 0.245, 0.274)
    const slope = atan2(lean, shoulder - hip)
    part(torso, shirt, 0, hip, 0, build, 1, 0.717, slope, twist)
    part(round, skin, 0, shoulder + 0.103, lean, 0.132, 0.235, 0.14)
    part(round, skin, 0, head, chin, 0.195, 0.263, 0.215, look)
    part(round, hair, 0, head + 0.069, chin - 0.024, 0.218, 0.174, 0.231, look)
    part(round, hair, 0, head + 0.026, chin - 0.067, 0.192, 0.183, 0.142, look)
    if (bike || (skate && style % 2 === 0)) {
      part(round, p.accent, 0, head + 0.079, chin - 0.014, 0.268, 0.202, 0.315, look)
      part(round, ink, 0, head + 0.043, chin - 0.016, 0.266, 0.061, 0.312, look)
      if (close)
        for (const k of sides) {
          part(round, ink, k * 0.055, head + 0.159, chin, 0.031, 0.023, 0.137, look)
          bone(ink, k * 0.092, head + 0.035, chin - 0.04, head - 0.09, chin + 0.028, 0.018)
        }
    } else if (style === 5) {
      part(round, hair, 0, head + 0.09, chin - 0.043, 0.309, 0.261, 0.302)
    } else if (style === 0 || jog) {
      part(round, shirt, 0, head + 0.105, chin, 0.237, 0.127, 0.252, look)
      part(round, shirt, 0, head + 0.081 - look * 0.15, chin + 0.13, 0.199, 0.023, 0.147, look)
    } else if (style < 3) {
      part(round, hair, 0, head - 0.028, chin - 0.091, 0.219, 0.294, 0.115, -0.14)
      if (style === 1) part(round, hair, 0, head + 0.128, chin - 0.069, 0.144, 0.15, 0.144)
    }
    if (close) {
      part(round, style === 4 ? shirt : ink, 0, shoulder + 0.055, lean, 0.19, 0.053, 0.17)
      if (style === 4) part(round, shirt, 0, shoulder + 0.04, lean - 0.115, 0.3, 0.196, 0.183)
      if (style === 3 || jog) {
        part(limb, p.accent, 0, hip + 0.305, lean * 0.67, 0.38 * build, 0.042, 0.284, slope, twist)
      }
      part(round, skin, 0, head - 0.013 - look * 0.114, chin + 0.1, 0.033, 0.049, 0.043, look)
      for (const k of sides) {
        part(round, ink, k * 0.042, head + 0.016 - look * 0.097, chin + 0.096, 0.022, 0.011, 0.009)
        part(round, skin, k * 0.096, head, chin - 0.01, 0.032, 0.063, 0.043)
      }
    }
    if (activity === 'pack') {
      part(round, ink, 0, hip + 0.28, lean - 0.21, 0.371, 0.533, 0.233, 0.1, twist)
      part(block, 0x98532c, 0, hip + 0.217, lean - 0.302, 0.24, 0.148, 0.066)
      for (const k of sides) bone(ink, k * 0.137, shoulder + 0.054, lean + 0.066, hip + 0.18, 0.115, 0.039)
    }
    for (const k of sides) {
      // The heel travels backwards at body speed during stance. Solve the
      // knee forward from the ankle and hip, lifting the heel during recovery.
      const x = k * 0.097 * build
      const f = (phase + (k > 0 ? 0.5 : 0)) % 1
      const duty = jog ? 0.38 : 0.52
      const recovery = max(0, (f - duty) / (1 - duty))
      const lift = moving ? sin(recovery * PI) : 0
      let foot = moving
        ? stride * duty * (f < duty ? 0.5 - f / duty : smooth(recovery, 0, 1) - 0.5)
        : 0.079 * k
      let ankle = 0.088 + lift * (jog ? 0.32 : 0.134)
      let footX = x
      if (bike) {
        foot = crankZ + k * crankRadius * sin(crank) - 0.061
        ankle = crankY + k * crankRadius * swing + 0.096
      } else if (skate) {
        // Push out on the edge, then tuck the free skate under the hip.
        foot = k * swing * 0.272
        footX += k * 0.202 * (0.5 - 0.5 * k * swing)
        ankle = 0.17 + 0.133 * max(0, -k * sin(crank))
      }
      const reach = hip - ankle
      const len = sqrt(reach * reach + foot * foot)
      const bend = sqrt(max(0, 0.442 ** 2 - (len * len) / 4)) / len
      const kneeY = (hip + ankle) / 2 + foot * bend,
        kneeZ = foot / 2 + reach * bend
      const kneeX = x + (footX - x) * 0.43
      link(pants, kneeX, kneeY, kneeZ, x, hip, 0, 0.184 * build)
      part(round, pants, kneeX, kneeY, kneeZ, 0.139 * build, 0.147, 0.146)
      link(
        p.shorts ? skin : pants,
        footX,
        ankle,
        foot,
        kneeX,
        kneeY,
        kneeZ,
        (p.shorts ? 0.118 : 0.144) * build,
      )
      const pitch = bike || skate ? 0 : lift * (jog ? 0.83 : 0.43)
      part(round, shoe, footX, ankle - 0.022, foot + 0.048, 0.122, 0.112, 0.274, pitch)
      if (close) part(block, white, footX, ankle - 0.067, foot + 0.051, 0.114, 0.032, 0.246, pitch)
      if (skate) {
        part(block, ink, footX, ankle - 0.095, foot + 0.04, 0.066, 0.037, 0.292)
        part(round, p.accent, footX, ankle + 0.022, foot, 0.135, 0.139, 0.143)
        for (let j = 0; j < 4; j++) {
          part(round, j % 2 ? ink : p.accent, footX, ankle - 0.13, foot - 0.079 + j * 0.08, 0.044, 0.08, 0.08)
        }
      }

      const arm = k * 0.205 * build
      if (bike) {
        const elbowY = shoulder - 0.264
        const elbowZ = lean + 0.076
        bone(shirt, arm, shoulder, lean, elbowY, elbowZ, 0.133)
        link(skin, arm, elbowY, elbowZ, k * 0.238, gripY, gripZ, 0.101)
        part(round, ink, k * 0.238, gripY, gripZ, 0.103, 0.097, 0.129)
        continue
      }
      const leash = k > 0 && activity === 'dog'
      const motion = leash ? 0.82 + 0.21 * swing : moving ? k * swing * (skate ? -1 : 1) : 0.09 * sin(t * 2.5)
      const hold = k > 0 && ['phone', 'coffee', 'talk'].includes(activity)
      const sip = activity === 'coffee' ? smooth(sin(t * 0.78), 0.62, 0.96) : 0
      const elbowAngle = hold ? 0.15 + 0.8 * sip : motion * (jog || skate ? 0.68 : 0.42) - 0.16
      const wristAngle = hold
        ? activity === 'phone'
          ? 2.12
          : activity === 'talk'
            ? 1.2 + 0.58 * sin(t * 3)
            : 1.47 + 0.87 * sip
        : elbowAngle + (jog ? 1.5 : 0.39)
      const elbowY = shoulder - 0.301 * cos(elbowAngle)
      const elbowZ = lean + 0.301 * sin(elbowAngle) - k * twist * 0.2
      const wristX = hold ? arm - 0.065 - sip * (arm - 0.125) : arm
      const wristY = elbowY - 0.285 * cos(wristAngle) + 0.031 * sip
      const wristZ = elbowZ + 0.285 * sin(wristAngle) - 0.245 * sip
      const long = style === 4 && !jog
      const startZ = lean - k * twist * 0.2
      const sleeve = shoulder - 0.035
      bone(long ? shirt : skin, arm, sleeve, startZ, elbowY, elbowZ, long ? 0.137 : 0.107)
      if (!long)
        bone(
          shirt,
          arm,
          sleeve,
          startZ,
          shoulder * 0.41 + elbowY * 0.59,
          startZ * 0.41 + elbowZ * 0.59,
          0.159,
        )
      part(round, shirt, arm, shoulder - 0.053, lean - k * twist * 0.2, 0.155, 0.164, 0.16)
      link(long ? shirt : skin, wristX, wristY, wristZ, arm, elbowY, elbowZ, 0.103)
      part(round, skin, wristX, wristY, wristZ, 0.086, 0.138, 0.085, -wristAngle)
      if (leash) dog(p, distance, wristX, wristY, wristZ, true)
      if (hold && activity === 'coffee') {
        part(limb, white, wristX - 0.054, wristY + 0.034, wristZ, 0.092, 0.157, 0.092, -sip * 0.56)
        part(round, ink, wristX - 0.054, wristY + 0.113, wristZ - sip * 0.044, 0.103, 0.029, 0.103)
      }
      if (hold && activity === 'phone') {
        part(block, ink, wristX - 0.05, wristY + 0.05, wristZ, 0.088, 0.156, 0.022, 0.49)
        part(block, 0x9ce5ef, wristX - 0.05, wristY + 0.058, wristZ - 0.012, 0.073, 0.134, 0.006, 0.49)
      }
    }
  }
  let time = 0
  return {
    update(dt, rider) {
      time += dt
      for (const mesh of batches) mesh.count = 0
      for (const p of people) {
        locate(kit.path, p, time)
        const distanceSq = (p.x - rider.x) ** 2 + (p.z - rider.z) ** 2
        if (distanceSq > 240 ** 2) continue
        pose(p, time, distanceSq)
      }
      for (const mesh of batches) {
        if (!mesh.count) continue
        for (const buffer of [mesh.instanceMatrix, mesh.instanceColor]) {
          buffer.clearUpdateRanges()
          buffer.addUpdateRange(0, mesh.count * buffer.itemSize)
          buffer.needsUpdate = true
        }
      }
    },
    dispose() {
      for (const mesh of batches) mesh.dispose()
    },
  }
}
