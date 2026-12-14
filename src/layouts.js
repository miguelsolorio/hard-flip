import { createFlow } from './flow.js'
import { createStunts } from './stunts.js'

// East and south offsets (metres) and approach yaw (degrees), in map order.
// Leave the opener, the loop entrances and the Skyline gap sequence in line.
// The 50 x 60 m grid remains the address system for goals and fast travel.
const layouts = [
  [ // Pacific Park: opposing banks and sweeping lines around the pools.
    [3, 4, 15], [-5, -5, -32], [2, 5, 24], [-2, -4, -18], [-5, 6, -25],
    [-1, -3, -17], [4, 7, 0], [0, 0, 0], [4, -6, 0], [-3, 5, 0],
    [5, 6, 28], [-5, -3, -19], [0, 0, 0], [3, 6, 0], [-6, -4, 21],
    [3, -6, 0], [-2, 5, 18], [-5, -7, 0], [4, 5, 0], [-3, -5, 0],
    [5, 5, 34], [-3, -2, -14], [-5, -3, 0], [2, 5, -34], [-5, -4, -20],
  ],
  [ // Skyline: diagonal street lines interspersed with straight loading bays.
    [4, 5, 0], [-3, -4, 0], [0, 0, 0], [3, 5, 31], [-4, -6, 0],
    [5, -6, 37], [-4, 5, -24], [0, 0, 0], [-5, -5, 0], [-4, 5, -16],
    [4, 5, 23], [-6, -3, -35], [0, 0, 0], [-2, 3, -17], [-4, -6, 0],
    [3, -3, 21], [1, 5, -20], [-5, -7, 0], [-4, 5, 0], [1, -5, 15],
    [1, 3, 12], [-4, -8, 0], [6, 6, -38], [-3, -3, -29], [-6, 5, 13],
  ],
  [ // Neon Yard: fan the ramps out from the train line.
    [4, -6, 0], [-1, 5, -21], [3, -4, 25], [-2, 5, 16], [-4, -5, -40],
    [4, 4, 17], [-3, -4, 0], [0, 0, 0], [5, 5, 0], [-4, -5, 0],
    [1, -2, 14], [-4, 6, 0], [0, 0, 0], [6, -8, 33], [-5, 5, -30],
    [4, 4, 0], [-3, -3, 34], [3, 6, 0], [-6, -7, 0], [-5, 5, -28],
    [-2, -4, 0], [4, 6, -31], [3, -5, 25], [3, 6, 42], [-4, -5, -18],
  ],
]

export function lineFrame(index, i) {
  // The new routes run between buildings. Keep wide shoulders at x ±20
  // and stagger the approaches longitudinally between the cross streets.
  const [east, south, degrees] = index < 3 ? layouts[index][i] :
    [0, index >= 6 && i % 5 === 2 || i === 12 || i === 7 || i === 18 ? 0 : ((i * 7 + index) % 9) - 4, 0]
  const x = (i % 5 - 2) * 50 + east
  const z = (Math.floor(i / 5) - 2) * 60 + south
  const angle = degrees * Math.PI / 180
  const c = Math.cos(angle), s = Math.sin(angle)
  const at = (u, v) => [x + u * c - v * s, z + u * s + v * c]
  const point = ([u, y, v]) => [x + u * c - v * s, y, z + u * s + v * c]
  return { x, z, angle, at, point }
}

// Curved sweeps and the drain/hip are authored in local coordinates. Transform
// once during construction so their meshes, rail endpoints and height samplers
// share a frame. The sweep's triangle bins remain in their original local space.
export function buildTurned(kit, type, { at, point, angle }) {
  const local = {
    ...kit,
    poly: (points, ...args) => kit.poly(points.map(point), ...args),
    rod: (a, b, ...args) => kit.rod(point(a), point(b), ...args),
    addRail: (a, b) => kit.addRail(point(a), point(b)),
    registerHeight: (u, v, w, d, yaw, sample) => kit.registerHeight(...at(u, v), w, d, angle + yaw, sample),
    rect(u, y, v, w, d, ...args) {
      local.poly([
        [u - w / 2, y, v + d / 2], [u + w / 2, y, v + d / 2],
        [u + w / 2, y, v - d / 2], [u - w / 2, y, v - d / 2],
      ], ...args)
    },
  }
  const builders = type === 'ditch' || type === 'pyramid' ? createStunts(local) : createFlow(local)
  const feature = builders[type](0, 0)
  const [x, z] = at(feature.x, feature.z)
  return { ...feature, x, z, angle, star: at(...feature.star) }
}
