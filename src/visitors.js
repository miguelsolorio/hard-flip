const { PI, sin } = Math
const ink = 0x20202a,
  white = 0xf9f3e6
const shirts = [
  0xb94532, 0xf0bf49, 0x288985, 0x343e62, 0xe7dfce, 0xc56674, 0x5682b5, 0x64704a, 0x27212a, 0xe78341,
  0x78c6c1,
]
const trousers = [0x252435, 0x46597b, 0x374352, 0x262c39, 0x8c715c, 0xb6a88c]
const hair = [0x20181a, 0x412d26, 0xc39459, 0x522e22, 0x18151b, 0x968e87]
const skin = [0x925334, 0xc47e57, 0xefba92, 0x724333, 0xe1a47a]

export function population({ index, path }) {
  // Keep clothing and spacing stable when unrelated scenery changes.
  let seed = 8192 + index
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (options) => options[Math.floor(rand() * options.length)]
  const people = []
  function add(activity, start, offset, velocity = 0, facing = 0) {
    const person = {
      shirt: pick(shirts.filter((color) => color !== people.at(-1)?.shirt)),
      accent: pick(shirts),
      pants: pick(trousers),
      hair: pick(hair),
      skin: pick(skin),
      style: Math.floor(rand() * 6),
      shorts: activity === 'jog' || rand() < (index === 0 ? 0.51 : 0.22),
      shoe: pick([white, ink, 0x942e23]),
      height: 0.88 + rand() * 0.22,
      build: 0.83 + rand() * 0.38,
      cycle: rand() * 2 * PI,
      activity,
      start,
      offset,
      velocity,
      facing: velocity < 0 ? PI : facing,
    }
    if (activity === 'dog') {
      person.coat = pick([0xb36d32, 0x382c29, 0xe1b674, 0xeee1ca, 0x26252a])
      person.size = 0.64 + rand() * 0.5
    }
    people.push(person)
  }

  // Deal a different permutation along each stretch. Check both ends so
  // two of the same activity never follow each other, even at the join.
  function lane(offset, velocity, sets, mix) {
    const count = sets * mix.length
    const origin = rand() * path.length
    let first, previous
    for (let j = 0; j < sets; j++) {
      const bag = [...mix]
      for (let i = bag.length - 1; i > 0; i--) {
        const k = Math.floor(rand() * (i + 1))
        ;[bag[k], bag[i]] = [bag[i], bag[k]]
      }
      first ??= bag[0]
      if (bag[0] === previous) [bag[0], bag[1]] = [bag[1], bag[0]]
      if (j === sets - 1 && bag.at(-1) === first) {
        const last = bag.length - 1
        ;[bag[last], bag[1]] = [bag[1], bag[last]]
      }
      previous = bag.at(-1)
      for (const [k, activity] of bag.entries()) {
        const start = origin + ((j * mix.length + k + rand() * 0.62) * path.length) / count
        add(activity, start, offset, velocity)
      }
    }
  }

  const walkers = ['walk', 'pack', 'dog', 'coffee', 'phone']
  const wheels = ['bike', 'skate', 'jog']
  lane(-0.99, 1.27, 10, walkers)
  lane(-0.04, -1.49, 9, walkers)
  lane(0.99, 3.82, 10, wheels)
  lane(1.96, -3.35, 9, wheels)

  // Leave some lookouts empty and others occupied by a lone visitor.
  for (const half of [0, path.length / 2]) {
    for (const middle of [path.north, path.east]) {
      const spacing = middle === path.north ? 50 : 60
      for (const n of [-1.5, -0.5, 0.5, 1.5]) {
        const at = half + middle + spacing * n + (rand() - 0.5) * 7
        const kind = rand()
        if (kind < 0.33) continue
        if (kind < 0.65) add(pick(['phone', 'pack', 'coffee']), at, -1.99, 0, PI / 2)
        else {
          add('talk', at - 0.68, -1.99, 0, 0.18)
          add(pick(['coffee', 'talk', 'pack']), at + 0.68, -2.02, 0, PI - 0.18)
        }
      }
    }
  }
  // A second, much quieter trail follows the wet sand in Pacific Park.
  if (index === 0) {
    for (let i = 0; i < 14; i++) {
      add(i % 4 === 1 ? 'pack' : 'walk', ((i + rand() * 0.5) * beachLength) / 14, 0, 1.15)
      const walker = people.at(-1)
      walker.beach = true
      walker.shorts = true
    }
  }
  return people
}

const beachStraight = 370
const turnRadius = 0.74
const beachHalf = beachStraight + PI * turnRadius
const beachLength = 2 * beachHalf

function alongBeach(p) {
  const d = (p.start + p.travel) % beachLength
  const side = d < beachHalf ? 1 : -1
  const u = d % beachHalf
  const turn = Math.max(0, u - beachStraight) / turnRadius
  p.z = side * (Math.min(u, beachStraight) - beachStraight / 2 + turnRadius * sin(turn))
  p.x = -157.45 + side * turnRadius * Math.cos(turn) + 0.22 * sin(p.z * 0.15)
  p.y = -0.37
  p.yaw = (side < 0 ? PI : 0) - turn
}

// Bounded pace changes let people speed up and slow down without catching
// the next person. Distance drives gait, rolling wheels and pedals.
export function locate(path, p, time) {
  p.travel = p.velocity * (time + 0.38 * sin(time * 0.31 + p.cycle))
  if (p.beach) return alongBeach(p)
  path.sample(p.start + p.travel, p.offset, p)
  p.yaw += p.facing
}
