const clamp = (v) => Math.max(0, Math.min(1, v))
function ease(v) {
  const t = clamp(v)
  return t * t * (3 - 2 * t)
}

// A longer recovery at cruising speed leaves time to extend the pushing leg.
export const cadence = (speed) => 1.03 + 0.39 * clamp(speed / 15)

// Transition to two feet as soon as the board starts climbing or dropping.
export const pushWeight = (slope) => 1 - ease((Math.abs(slope) - 0.035) / 0.18)

// Phase 0.415 is mid-stance. During contact the foot travels backward at
// road speed. Ease out of contact over a fixed distance, then let the hip
// extend into a longer, slower backswing before returning to the tail.
export function footPlant(phase, speed) {
  const rate = cadence(speed)
  const t = (phase - 0.415) / rate
  const d = Math.abs(t) * speed
  const u = clamp((d - 0.225) / 0.32)
  const stroke = Math.min(d, 0.225) + 0.32 * (u - 0.5 * u * u)
  const weight = (1 - ease(2 * u)) * (1 - ease((Math.abs(t) - 0.051) / 0.042))
  const half = Math.min(0.051, 0.225 / Math.max(1, speed)) * rate
  return { z: 0.06 + Math.sign(t) * stroke, weight, start: 0.415 - half, end: 0.415 + half }
}
