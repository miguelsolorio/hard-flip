const { abs, cos, sin, sign, PI, atan2 } = Math

// The two mouths of the helical track are 9 m apart and face opposite
// directions. Leave room for the board inside the 2.05 m half-width.
export function enterLoop(s, origin, brake) {
  if (!origin || (s.mode !== 'ride' && s.mode !== 'manual') || s.speed < 4 || brake) return null
  const [x, z] = origin
  const forward = cos(s.yaw)
  const dir = forward > 0 ? 1 : -1
  const entryX = x + (dir === 1 ? 0 : 9)
  const entryZ = z + (dir === 1 ? 2 : -6)
  if (abs(forward) < 0.86 || abs(s.x - entryX) > 1.62 || abs(s.z - entryZ) > 0.15) return null
  return { dir, x, z, t: 0, offset: s.x - entryX, energy: (24 + s.speed * 0.18) ** 2 }
}

// The ramps and braces between the two mouths aren't in the height field.
// If we miss the lock, slide along the face we crossed and carve out towards
// the shoulder. Leave the airborne trick and its vertical motion alone.
export function guardLoop(s, [x, z], prevX, prevZ, dt) {
  const dx = s.x - (x + 4.5)
  const dz = s.z - (z - 2)
  const halfWidth = 4.5 + 2.05 + 0.45
  const halfDepth = 4
  if (abs(dx) >= halfWidth || abs(dz) >= halfDepth) return

  const front = abs(prevZ - (z - 2)) >= halfDepth
  if (front) s.z = prevZ
  else if (abs(prevX - (x + 4.5)) >= halfWidth) s.x = prevX
  else return // Already inside on the final substep of a successful loop.

  // Keep the existing sideways momentum. For a head-on approach use the
  // nearer edge, independent of floating-point noise in sin(PI).
  const tangent = front ? sin(s.yaw) : -cos(s.yaw)
  const towards = abs(tangent) > 0.12 ? sign(tangent) : sign(front ? dx : dz) || 1
  const heading = front ? towards * PI / 2 : towards > 0 ? PI : 0
  const angle = heading - s.yaw
  const turn = atan2(sin(angle), cos(angle))
  s.yaw += sign(turn) * Math.min(abs(turn), 7 * dt)
}
