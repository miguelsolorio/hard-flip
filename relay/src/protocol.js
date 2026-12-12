// The relay accepts only the pose used by createSkater, never chat, scores or player IDs.
const modes = new Set(['ride', 'air', 'manual', 'grind', 'loop', 'bail'])
const tricks = new Set([
  '', 'Kickflip', 'Heelflip', 'Pop Shove-It', 'Hardflip', 'Varial Flip',
  'Indy', 'Nosegrab', 'Tailgrab', 'Melon', 'Method', 'Laser Flip', 'Rocket Air', 'Impossible',
  '50-50', 'Nosegrind', '5-0', 'Boardslide', 'Lipslide', 'Left Edge', 'Right Edge', 'Manual', 'Nose Manual',
])
const limits = [
  [0, 1e9, ['time']],
  [0, 100, ['speed', 'clearance']],
  [-100, 100, ['vy', 'launchSpeed']],
  [-2, 2, ['slope', 'turn', 'spinning', 'balance', 'fallSide']],
  [0, 60, ['impactAge', 'airTime', 'fallTime']],
  [0, 1, ['crouch', 'push', 'trickProgress', 'airProgress', 'impact', 'landing', 'flail', 'fallImpact', 'bailProgress']],
]
const fields = limits.reduce((n, [, , keys]) => n + keys.length, 4)
const inRange = (n, low, high) => Number.isFinite(n) && n >= low && n <= high
const counter = (n) => Number.isSafeInteger(n) && n >= 0
const record = (obj, size) => obj !== null && typeof obj === 'object' && !Array.isArray(obj) && Object.keys(obj).length === size

export function parsePose(message) {
  if (typeof message !== 'string' || message.length > 2048) return null
  let frame
  try {
    frame = JSON.parse(message)
  } catch {
    return null
  }
  if (!record(frame, 3) || frame.type !== 'pose' || !counter(frame.seq) || !record(frame.pose, 6)) return null
  const { x, y, z, q, epoch, p } = frame.pose
  if (!inRange(x, -130, 130) || !inRange(y, -40, 100) || !inRange(z, -157, 157) || !counter(epoch)) return null
  if (!Array.isArray(q) || q.length !== 4 || !q.every(Number.isFinite) || Math.abs(Math.hypot(...q) - 1) > 0.01) return null
  if (!record(p, fields) || !modes.has(p.mode) || !tricks.has(p.trick)) return null
  if (typeof p.popped !== 'boolean' || typeof p.switched !== 'boolean') return null
  for (const [low, high, keys] of limits) {
    for (const key of keys) if (!inRange(p[key], low, high)) return null
  }
  return frame
}
