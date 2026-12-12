// Draw in the visitor's local frame (+Z forward), using the crowd's shared
// instance buffers. Attachments and joints use the same units as the rider.
const { sin, cos, PI } = Math
const ink = 0x20202a,
  alloy = 0xb5bcc0
const sides = [-1, 1]
export const crankZ = 0.14,
  crankY = 0.33,
  crankRadius = 0.173
export const gripY = 1.09,
  gripZ = 0.59

export function pathActivities({ part, bone, link, wheel, block, round, contact }) {
  function bicycle(p, distance, crank, detail) {
    const paint = p.accent
    for (const k of sides) {
      const z = k * 0.535 + 0.088
      part(wheel, ink, 0, 0.342, z, 1, 1, 1, 0, PI / 2)
      if (detail) {
        part(wheel, alloy, 0, 0.342, z, 0.91, 0.91, 0.38, 0, PI / 2)
        for (let i = 0; i < 6; i++) {
          part(block, 0x797a7d, 0, 0.342, z, 0.009, 0.624, 0.009, distance / 0.342 + (i * PI) / 6)
        }
        part(round, alloy, 0, 0.342, z, 0.09, 0.076, 0.076)
      }
      bone(paint, 0, 0.342, z, crankY, crankZ, 0.042)
      const dy = k * crankRadius * cos(crank),
        dz = k * crankRadius * sin(crank)
      bone(alloy, k * 0.082, crankY, crankZ, crankY + dy, crankZ + dz, 0.026)
      part(block, ink, k * 0.111, crankY + dy, crankZ + dz, 0.115, 0.03, 0.088)
    }
    bone(paint, 0, 0.342, -0.447, 0.77, 0.036, 0.034)
    bone(paint, 0, crankY, crankZ, 0.91, 0, 0.049)
    bone(paint, 0, 0.77, 0.036, 0.81, 0.53, 0.043)
    bone(paint, 0, crankY, crankZ, 0.71, 0.54, 0.057)
    bone(ink, 0, 0.342, 0.623, 0.94, 0.5, 0.046)
    bone(alloy, 0, 0.94, 0.5, gripY, gripZ, 0.036)
    part(block, ink, 0, gripY, gripZ, 0.58, 0.036, 0.043)
    part(round, ink, 0, 0.905, 0.03, 0.198, 0.082, 0.256)
    part(round, alloy, 0, crankY, crankZ, 0.046, 0.186, 0.186)
  }

  function dog(p, distance, wristX, wristY, wristZ, detail) {
    const { size, coat, accent } = p
    const phase = (distance * 7.6) / size + p.cycle
    const x = 0.355 + 0.046 * sin(distance * 1.35)
    const z = 1.09 + 0.135 * sin(distance * 1.8)
    const y = (0.387 + 0.021 * cos(phase * 2)) * size
    const fur = coat === 0xeee1ca ? 0x754230 : 0xffe8c8
    const collarY = y + 0.115 * size,
      collarZ = z + 0.236 * size
    const midZ = (wristZ + collarZ) * 0.5
    const midY = (wristY + collarY) * 0.5 - 0.14
    link(ink, wristX, wristY, wristZ, x, midY, midZ, 0.021)
    bone(ink, x, midY, midZ, collarY, collarZ, 0.021)
    if (!detail) {
      part(round, coat, x, y, z, 0.26 * size, 0.3 * size, 0.78 * size)
      part(round, coat, x, collarY + 0.07 * size, collarZ + 0.08 * size, 0.23 * size, 0.33 * size, 0.3 * size)
      for (const end of sides) {
        const hip = z + end * 0.213 * size
        bone(coat, x, y, hip, 0.044, hip + end * cos(phase) * 0.13 * size, 0.089 * size)
      }
      return
    }
    part(contact, ink, x, 0.017, z, 0.58 * size, 1, 1.18 * size)
    part(round, coat, x, y, z, 0.235 * size, 0.292 * size, 0.67 * size)
    part(round, fur, x, y, collarZ, 0.216 * size, 0.268 * size, 0.21 * size)
    part(round, coat, x, collarY, collarZ, 0.215 * size, 0.37 * size, 0.2 * size, 0.46)
    part(round, accent, x, collarY, collarZ, 0.243 * size, 0.071 * size, 0.227 * size, 0.46)
    const head = collarY + 0.115 * size
    part(round, coat, x, head, z + 0.315 * size, 0.232 * size, 0.236 * size, 0.26 * size)
    part(round, fur, x, head - 0.038 * size, z + 0.433 * size, 0.135 * size, 0.113 * size, 0.173 * size)
    part(round, ink, x, head - 0.012 * size, z + 0.5 * size, 0.075 * size, 0.066 * size, 0.062 * size)
    for (const k of sides) {
      const ear = x + k * 0.1 * size
      part(
        round,
        ink,
        ear,
        head + (size > 0.82 ? -0.02 : 0.108) * size,
        z + 0.275 * size,
        0.074 * size,
        0.194 * size,
        0.102 * size,
        -0.31 + sin(phase * 2) * 0.14,
      )
      part(round, ink, x + k * size * 0.073, head + size * 0.023, z + 0.41 * size, 0.028, 0.029, 0.025)
      for (const end of sides) {
        const legX = x + k * 0.07 * size
        const hip = z + end * 0.213 * size
        const foot = hip + k * end * cos(phase) * 0.151 * size
        const lift = (0.034 + Math.max(0, -k * end * sin(phase)) * 0.106) * size
        const bend = (foot + hip) / 2 - end * 0.056 * size
        bone(coat, legX, y, hip, y * 0.51 + lift / 2, bend, 0.094 * size)
        bone(coat, legX, y * 0.51 + lift / 2, bend, lift, foot, 0.055 * size)
        if (detail) part(round, fur, legX, lift, foot + size * 0.02, size * 0.068, size * 0.065, size * 0.103)
      }
    }
    const tail = x + 0.121 * size * sin(phase * 1.23)
    link(coat, x, y, z - size * 0.25, tail, y + size * 0.108, z - size * 0.48, size * 0.079)
    bone(fur, tail, y + size * 0.108, z - size * 0.48, y + size * 0.24, z - size * 0.544, size * 0.054)
  }
  return { bicycle, dog }
}
