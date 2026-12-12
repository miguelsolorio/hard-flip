// One continuous public walkway outside the fences and rooftop equipment.
// Use the same centreline and grade for the mesh, moving lanes and lookouts.
const { PI, sin, cos, abs, min, max } = Math
const radius = 6
const halfWidth = 2.5

export function promenadeRoute(index, bounds) {
  const coast = index === 0
  const x = bounds.maxX + 15 - radius
  const z = bounds.maxZ + (coast ? 22 : 17) - radius
  const turn = (radius * PI) / 2
  const half = 2 * (x + z) + 2 * turn
  const length = 2 * half

  // Track clockwise from the northwest corner. The second half is the
  // reflection through the origin of the first two straights and turns.
  function sample(distance, offset = 0, out = {}) {
    const d = ((distance % length) + length) % length
    const sign = d < half ? 1 : -1
    const u = d % half
    const angle = min(turn, max(0, u - 2 * x)) / radius + max(0, u - half + turn) / radius
    const a = min(2 * x, u) - x
    const b = min(2 * z, max(0, u - 2 * x - turn)) - z
    out.x = sign * (a + (radius + offset) * sin(angle))
    out.z = sign * (b - (radius + offset) * cos(angle))
    out.yaw = PI / 2 - angle + (sign < 0 ? PI : 0)
    // Descend to beach level along the ocean so the water stays visible.
    const descent = coast && out.x < 0 ? min(1, max(0, (z - abs(out.z)) / 56)) : 0
    out.y = coast ? 2.8 - 2.73 * descent : 3.15
    return out
  }

  return { length, sample, north: x, east: 2 * x + turn + z }
}

export function addPromenade({ index, bounds, poly, box, rod, lit, light, panel, glow, canvas }) {
  const path = promenadeRoute(index, bounds)
  const coast = index === 0,
    night = index === 2
  const frame = lit(null)
  // Planks run across the path, with weathered edges and recessed fasteners.
  const boards = coast
    ? lit(
        canvas(
          512,
          512,
          (g) => {
            for (let i = 0; i < 16; i++) {
              const x = i * 32
              g.fillStyle = ['#e4ded6', '#f1e7dd', '#fff9f0', '#eee7e1', '#dad7d5'][i % 5]
              g.fillRect(x, 0, 32, 512)
              g.fillStyle = '#6b6056'
              g.fillRect(x, 0, 1.5, 512)
              for (let k = 0; k < 75; k++) {
                g.fillStyle = k % 2 ? '#61433016' : '#ffffff2b'
                g.fillRect(x + ((k * 47) % 31), ((i * 321 + k * 113) % 560) - 48, 0.9, 88)
              }
              for (const j of [7, 24]) for (const y of [11, 501]) g.fillRect(x + j, y, 3, 2)
            }
          },
          true,
        ),
      )
    : frame
  const structure = [0x765442, 0x473e40, 0x262640][index]
  const deck = [0xc8996d, 0x96847d, 0x626880][index]
  const rail = [0xeee0c0, 0x918682, 0x617aa0][index]
  const lamp = night ? 0x85edff : 0xffdc9a
  const point = (p, dy) => [p.x, p.y + dy, p.z]
  const spans = Math.ceil(path.length / 2.8)
  const edge = (i, side) => path.sample((i * path.length) / spans, side * halfWidth)
  for (let i = 0; i < spans; i++) {
    const inside = edge(i, -1),
      outside = edge(i, 1)
    const nextInside = edge(i + 1, -1),
      nextOutside = edge(i + 1, 1)
    poly([point(inside, 0), point(nextInside, 0), point(nextOutside, 0), point(outside, 0)], deck, boards)
    // Inset guidance lights under the curb, leaving gaps between fittings.
    if (night && i % 4 === 1) {
      rod(point(inside, -0.18), point(nextInside, -0.18), 0.055, 0x69badd, light, 4)
    }
    for (const [a, b] of [
      [inside, nextInside],
      [outside, nextOutside],
    ]) {
      poly([point(a, 0), point(b, 0), point(b, -0.38), point(a, -0.38)], structure, frame)
      // The low beach section is open to the sand.
      if (a.y < 0.2 && b.y < 0.2) continue
      box(a.x, a.y + 0.48, a.z, 0.084, 1.02, 0.084, rail, frame)
      for (const y of [0.45, 0.98]) rod(point(a, y), point(b, y), y > 0.5 ? 0.048 : 0.023, rail, frame, 4)
      if (i % 4 === 0) {
        const base = coast ? -0.37 : -26
        box(a.x, (base + a.y) / 2, a.z, 0.36, a.y - base, 0.36, structure, frame)
        rod(point(a, -1.73), point(b, -0.2), 0.105, structure, frame, 4)
      }
    }
    if (i % 9 === 0) {
      const { x, y, z, yaw } = outside
      box(x, y + 1.85, z, 0.094, 3.7, 0.094, structure, frame)
      box(x, y + 3.72, z, 0.4, 0.45, 0.4, lamp, light)
      box(x, y + 3.98, z, 0.58, 0.09, 0.58, structure, frame)
      if (!coast)
        panel(x - cos(yaw) * 0.32, y + 3.72, z + sin(yaw) * 0.32, 2.8, 2.8, PI / 2 - yaw, lamp, glow)
    }
  }
  return path
}
