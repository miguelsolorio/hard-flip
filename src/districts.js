import { fairPlan, fairGuide } from './skyFairPlan.js'
import { tiltPlan, tiltGuide } from './tiltPlan.js'
import { lineFrame, buildTurned } from './layouts.js'

const reefPlan = {
  names: [
    'Seagrass|Nautilus|Deep Blue|Sea Fan|Anemone',
    'Rock Pool|Shipwreck|Blowhole|Cuttlefish|Salvage',
    'Lagoon|Rip Current|Manta Run|Starboard|Shipyard',
    'Compass|High Water|Kelpie|Shell Game|Slack Tide',
    'Bathysphere|Grotto|Whitewater|The Shelf|Lookout',
  ],
  plan: [
    'snake hull bowl stairs pump',
    'cradle deck vent rainbow spine',
    'pipe loop rayrail wave hull',
    'pyramid bowl ditch fountain snake',
    'vent pipe mega volcano stairs',
  ].map(row => row.split(' ')),
}

// Rows run north to south. Each entry selects a line built in local metres.
const districts = [
  {
    names: [
      'Pelican Pier|Breaker Bay|The Jetty|Sail Loft|North Point',
      'Sand Dollar|High Tide|Fish Market|Blue Lagoon|Wind Tunnel',
      'Surf Club|Long Beach|Boardwalk|The Marina|Shipyard',
      'Dry Dock|The Wash|Seaglass|Foam Pit|South Steps',
      'Sunset Strip|Tidal Pool|Lost Cove|The Break|Lighthouse',
    ],
    plan: [
      'deck bowl wave pipe stairs'.split(' '),
      'snake mega loop car picnic'.split(' '),
      'spine pump start rooftop volcano'.split(' '),
      'rainbow ditch cradle fountain container'.split(' '),
      'pyramid twins cross stairway rollers'.split(' '),
    ],
  },
  {
    names: [
      'The Summit|Switchyard|Glassworks|Union Square|The Lookout',
      'Water Tower|Eastbound|The Exchange|Freight Line|Upper Deck',
      'West Station|Sixth Street|Midtown|The Viaduct|Foundry',
      'Ironworks|Fire Escape|Brick Lane|Grand Central|South Plaza',
      'The Reservoir|Clock Tower|Canal Street|High Line|Terminal',
    ],
    plan: [
      'mega rainbow rooftop stairs cross'.split(' '),
      'bowl snake car loop deck'.split(' '),
      'stairway rollers start wave container'.split(' '),
      'pipe ditch picnic fountain pyramid'.split(' '),
      'twins cradle spine pump volcano'.split(' '),
    ],
  },
  {
    names: [
      'After Hours|Pulse Alley|Moon Gate|North Arcade|Laser Dome',
      'Karaoke Row|Light Rail|Voltage|Speaker Stack|Night Market',
      'West Gate|The Junction|Platform 13|Nova Court|Lantern Row',
      'Pixel Plaza|Supernova|The Cabinet|The Loop|Vinyl Vault',
      'Last Train|Rush Hour|Backstage|Midnight Run|South Gate',
    ],
    plan: [
      'cross wave stairs pipe bowl'.split(' '),
      'deck rainbow loop mega picnic'.split(' '),
      'twins car start volcano stairway'.split(' '),
      'fountain pump rooftop cradle snake'.split(' '),
      'container pyramid ditch spine rollers'.split(' '),
    ],
  },
  {
    names: [
      'West Gym|Arts Annex|Scholarship|Senior Lot|Study Hall',
      'Varsity Row|Field House|Front Steps|Flagpole|Hall Pass',
      'Swim Team|Gym Courts|Lunch Break|Homecoming|Alumni Lawn',
      'Science Wing|Track Meet|Book Return|Hoop Dreams|East Gym',
      'The Aquatics|Backlot|Bus Stop|Drama Club|Dean’s List',
    ],
    plan: [
      'pipe pyramid rooftop car deck',
      'bleachers bowl stairs fountain hurdles',
      'twins wave picnic bleachers pump',
      'snake hurdles stairway court spine',
      'cradle ditch car pipe volcano',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'Dock One|Cold Press|The Pit|Heavy Lift|Dispatch',
      'Packing Line|Slag Heap|Flywheel|Dead Freight|The Kiln',
      'Iron Ribs|Switchback|Main Depot|Assembly|Dock Two',
      'Outbound|Timber Yard|High Bay|Oil Drum|Weigh Station',
      'Welding Bay|Sorting Line|Steel Mill|Night Train|The Furnace',
    ],
    plan: [
      'container girders bowl mega pallets',
      'conveyor pyramid loop rooftop volcano',
      'spine snake container conveyor deck',
      'mega pallets pipe cradle wave',
      'rainbow pump girders ditch cross',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'East Market|Taxi Rank|Broad Street|Viaduct|Rooftop Row',
      'Canal Cut|Fire Lane|City Hall|Union Square|The Banks',
      'Courthouse|Sidewalk Sale|Rush Hour|Metropolitan|Waterfront',
      'Bank Street|Last Stop|Overpass|Crash Course|Corner Deli',
      'The Yard|Construction|Crosstown|Service Alley|Grand Plaza',
    ],
    plan: [
      'picnic car subway rainbow rooftop',
      'ditch hydrants stairs fountain pyramid',
      'stairway curb car subway bowl',
      'deck curb rooftop hydrants picnic',
      'pipe container wave snake fountain',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'Sea Lion|Jet Stream|The Sandbar|Shipwreck|North Break',
      'Riptide|Midway|Surf Gap|Wild Mouse|Ticket Row',
      'Sea Legs|Game Over|Wonder Wheel|Sideshow|Carousel',
      'Fairground|Kettle Corn|Electric Ave|Prize Counter|Foam Party',
      'Bumper Cars|Blue Lagoon|Sunset Pier|Last Light|South Gate',
    ],
    plan: [
      'bowl spine wave picnic ditch', 'snake pyramid surf loop stairs',
      'cradle arcade wheel rainbow bowl', 'pump picnic deck stairs wave',
      'car volcano container fountain pipe',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'Canyon Rim|Track 02|Locomotive|Sandstorm|Dry Creek',
      'Crossing|Overpass|Boxcar|Rolling Stock|Bank Run',
      'Freight Co.|The Yard|Change Trains|Outrider|Dune',
      'Badlands|Tunnel West|Pony Express|Sidewinder|Iron Horse',
      'Long Haul|Summer Heat|Tail Lights|Engine House|Caboose',
    ],
    plan: [
      'deck conveyor container wave pipe', 'ditch girders boxcar pallets bowl',
      'pyramid container convoy mega cradle', 'spine rooftop boxcar snake stairs',
      'pipe pump container rainbow volcano',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'Level One|Treble|Cassette|Amplifier|Monitor',
      'Feedback|Equalizer|Crossfader|Headphones|Midnight Club',
      'Mute|Side B|Side A|Sub Bass|Reverb',
      'Cue Point|Needle Drop|Patch Cable|Bass Boost|Dubplate',
      'Radio Tower|Track 22|Master Out|Studio 88|Silent Disco',
    ],
    plan: [
      'wave ditch pipe deck pyramid', 'bowl stairs fader cable pump',
      'spine vinyl vinyl woofer loop', 'cradle woofer cable picnic volcano',
      'pipe snake rainbow bowl wave',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'On Press|Photocopy|Negative|Spine|Gallery',
      'Paste Up|High Contrast|Back Page|Staples|Bleed',
      'Issue One|Dog Ear|Centerfold|Perfect Bind|Insert',
      'Wordmark|Newsprint|Crease|Contact Sheet|Fine Print',
      'Pacific|Skyline|Neon Yard|Bellwood|Freight 88',
    ],
    plan: [
      'deck car stairs spine wave', 'bleachers pyramid paper staple bowl',
      'pump paper tear staple snake', 'curb pipe paper rooftop volcano',
      'picnic mega loop court container',
    ].map(row => row.split(' ')),
  },
  {
    names: [
      'Heliport|Sun Dogs|Solar Crown|Cloud Nine|Beacon',
      'Overclock|Light Well|Afterburn|Daybreak|Firewire',
      'Sky Lobby|Zero Point|Mag Line|Antenna|Voltage Drop',
      'Dynamo|Cold Fusion|Sky Ferry|Crystal|Current',
      'Black Ice|Reactor|Ignition|Side Chain|Substation',
    ],
    plan: [
      'cradle stairs pipe spine bowl',
      'wave volcano booster deck snake',
      'bowl pump flux stairs pipe',
      'deck cradle ferry wave volcano',
      'snake stairs pulse bowl spine',
    ].map(row => row.split(' ')),
  },
  reefPlan,
  fairPlan,
  tiltPlan,
]
export const spirePlan = districts[10]
export function firstSpot(location, type) {
  return districts[location].plan.flat().indexOf(type)
}

const variants = { start: 'pipe', cross: 'pipe', twins: 'bowl', stairway: 'stairs', rollers: 'wave' }
const grab = (name) => ['Indy', 'Nosegrab', 'Tailgrab', 'Melon', 'Method', 'Rocket Air'].includes(name)
const flip = (name) => /flip|shove-it|impossible/i.test(name)
const manual = (name) => name.endsWith('Manual')
const spin = (name) => name.endsWith('°')
const landed = (name) => ({ tricks }) => tricks.includes(name)
const grind = ({ grindRails }, targets) => targets.rails.some((rail) => grindRails.has(rail))

// Use the trick position, not where the rider rolls after banking. Leave a
// short lead-in so a pop at the edge of the obstacle also counts.
const onTerrain = (move) => ({ tricks, trickPositions }, targets) =>
  tricks.some((name, i) => {
    if (!move(name)) return false
    const { x, z } = trickPositions[i]
    return targets.features.some((f) => {
      // Separate belts and pallet ramps have open lanes between them. Keep
      // credit on the riding surfaces, including each bank up to its toe.
      if (f.runs) return f.runs.some(r => Math.abs(x-r.x) <= r.w/2 && Math.abs(z-r.z) <= r.d/2)
      const c = Math.cos(f.angle), s = Math.sin(f.angle)
      const u = (x - f.x) * c + (z - f.z) * s
      const v = (z - f.z) * c - (x - f.x) * s
      return Math.abs(u) <= f.w / 2 + 2 && Math.abs(v) <= f.d / 2 + 2
    })
  })

function loopExit({ tricks }) {
  const loop = tricks.lastIndexOf('Full Loop')
  return loop >= 0 && tricks.slice(loop + 1).some((name) => flip(name) || grab(name))
}

// An unassisted cruise is 7.6 m/s. Reward an accelerated approach or a
// trick in the same line, keeping the base gap score on a passive clear.
const gapGoal = (gap) => ({ tricks, trickPositions }) => {
  const clear = tricks.indexOf(gap)
  return clear >= 0 && (trickPositions[clear].speed >= 10 || tricks.length > 1)
}

// Keep each feature's hint, objective and scoring rule together. The opening
// halfpipe teaches a three-move line instead of a wall trick.
export const guide = {
  ...fairGuide,
  ...tiltGuide,
  rayrail: ['Ray rail', 'Hold Grind to the crest of the glowing rail.', 'Grind to the crest', grind],
  vent: ['Blowhole', 'Ride into the bubbling grate. Grab on the way up.', 'Grab above the vent',
    ({ tricks, trickPositions }, { features }) => {
      const launch = tricks.lastIndexOf('Blowhole')
      if (launch < 0 || !tricks.slice(launch+1).some(grab)) return false
      const p = trickPositions[launch]
      return features.some(f => Math.hypot(p.x-f.x,p.z-f.z) <= 3)
    }],
  hull: ['Sub deck', 'Balance a manual for 4 m on top of the gold sub.', 'Manual 4 m on the sub',
    ({trickPositions}, {features}) => trickPositions.some(p => p.subDeck && features.includes(p.subDeck))],
  pulse: ['Pulse pad', 'Roll straight over the cyan arrows to launch up a floor.', 'Land the pulse launch', landed('Pulse Launch')],
  ferry: ['Sky lift', 'Ride onto the gold platform. It carries you upstairs.', 'Ride the sky lift', landed('Sky Lift')],
  flux: ['Mag rail', 'Hold Grind on the pink rail all the way to the next floor.', 'Grind up a floor', landed('Mag Climb')],
  booster: ['Roof boost', 'Ride the pink arrows and trick above the roof.', 'Land the roof boost', landed('Roof Boost')],
  wheel: ['Ferris wheel', 'Board the gondola. Hold Grind from the roof to the beach.', 'Wheel to beach', landed('Pier to Beach')],
  surf: ['Surf gap', 'Push north over the water.', 'Clear the surf', landed('Surf Transfer')],
  arcade: ['Arcade', 'Grab between the cabinets.', 'Grab in the arcade', onTerrain(grab)],
  convoy: ['Train transfer', 'Push across the striped ramp when the green car lines up.', 'Change trains', landed('Change Trains')],
  boxcar: ['Boxcar', 'Grind inside the cargo car.', 'Grind a cargo rail', grind],
  vinyl: ['Turntable', 'Grind the tonearm beside the label.', 'Grind the tonearm', grind],
  woofer: ['Speaker', 'Grab as the cone throws you up.', 'Grab over the cone', onTerrain(grab)],
  fader: ['Crossfader', 'Catch the slider as it passes.', 'Launch off the fader', landed('Crossfade')],
  cable: ['Patch cable', 'Follow the glowing wire.', 'Grind the cable', grind],
  paper: ['Paper folds', 'Flip along a crease.', 'Flip on paper', onTerrain(flip)],
  staple: ['Staples', 'Grind a staple.', 'Grind a staple', grind],
  tear: ['Cover jump', 'Push up the fold and burst through your cover.', 'Tear the cover', landed('Cover Story')],
  bleachers: ['Bleachers', 'Ride the bank onto a seat and hold Grind.', 'Grind a bleacher', grind],
  hurdles: ['Hurdles', 'Flip over the striped hurdles.', 'Flip on the track', onTerrain(flip)],
  court: ['Ball court', 'Grind a bench on either sideline.', 'Grind a bench', grind],
  conveyor: ['Conveyor', 'Manual on the belt between its guard rails.', 'Manual the belt', onTerrain(manual)],
  pallets: ['Pallets', 'Take a pallet ramp and grab off the stack.', 'Grab off pallets', onTerrain(grab)],
  girders: ['I-beams', 'Catch one of the sloping steel beams.', 'Grind a girder', grind],
  curb: ['Curbs', 'Aim along the painted curb.', 'Grind a curb', grind],
  subway: ['Subway', 'Grind the subway entrance handrails.', 'Grind the subway', grind],
  hydrants: ['Roadworks', 'Flip along the barricades.', 'Flip at roadworks', onTerrain(flip)],
  start: ['Halfpipe', 'Link a flip, manual and grab.', 'Land a 3× combo', ({ multiplier }) => multiplier >= 3],
  pipe: ['Halfpipe', 'Coast up a wall and trick in the air.', 'Land a vert air', landed('Vert Air')],
  bowl: ['Bowl', 'Coast up the inner wall, then grab.', 'Land a vert air', landed('Vert Air')],
  wave: ['Rollers', 'Hold Manual on a crest.', 'Manual the rollers', onTerrain(manual)],
  stairs: ['Stair set', 'Hold Grind along a stair rail.', 'Grind a handrail', grind],
  deck: ['Funbox', 'Aim for a raised side rail.', 'Grind the funbox', grind],
  volcano: ['Volcano', 'Grab as you launch over the crater.', 'Grab at the crater', onTerrain(grab)],
  snake: ['Snake run', 'Flip as you carve a bend.', 'Flip in the run', onTerrain(flip)],
  spine: ['Spine', 'Grab as you cross the ridge.', 'Grab at the spine', onTerrain(grab)],
  cradle: ['Cradle', 'Coast up the curved wall, then flip.', 'Land a vert air', landed('Vert Air')],
  pump: ['Pump track', 'Hold Manual through a roller.', 'Manual the track', onTerrain(manual)],
  picnic: ['Picnic tables', 'Grind a table. Try a grab off the end.', 'Grind a table', grind],
  rooftop: ['Roof gap', 'Clear the alley at speed or with a trick.', 'Push or do a trick', gapGoal('Roof Transfer')],
  fountain: ['Fountain', 'Catch the rim or a plaza table.', 'Grind rim or table', grind],
  container: ['Cargo bridge', 'Grind an edge on the bridge.', 'Grind the bridge', grind],
  car: ['Car jump', 'Clear the car at speed or with a trick.', 'Push or do a trick', gapGoal('Car Hop')],
  rainbow: ['Rainbow rail', 'Balance along an arched rail.', 'Grind the arch', grind],
  mega: ['Mega ramp', 'Push straight up the launch ramp.', 'Clear the gap', landed('Mega Gap')],
  loop: ['360° loop', 'Flip or grab as the loop ends.', 'Loop → flip or grab', loopExit],
  pyramid: ['Pyramid hip', 'Steer in the air, then let go.', 'Spin at the hip', onTerrain(spin)],
  ditch: ['Storm drain', 'Hold Manual between the banks.', 'Manual the drain', onTerrain(manual)],
}

export function spotAt(x, z) {
  return (
    Math.max(0, Math.min(4, Math.round(z / 60) + 2)) * 5 + Math.max(0, Math.min(4, Math.round(x / 50) + 2))
  )
}

export function buildDistricts(kit, terrain, rails, fun, bar) {
  const { index, style, features, poly, canvas, lit, unlit } = kit
  const location = kit.location ?? index
  const { names, plan } = districts[location]
  const spots = names
    .join('|')
    .split('|')
    .map((name, i) => {
      const frame = lineFrame(location, i)
      const { x, z, angle: yaw, at } = frame
      const line = plan[Math.floor(i / 5)][i % 5]
      const [sx, sz] = at(0, line === 'start' ? 20 : 22)
      const spawn = { x: sx, z: sz, yaw }
      const type = variants[line] || line
      const [kind, hint, goal, check] = guide[line] || guide[type]
      const targets = { features: [], rails: [] }
      const spot = { x, z, name, type, kind, hint, spawn, goal, meetsGoal: (state) => check(state, targets) }
      // Only credit rails made by the named obstacle. Nearby street rails
      // and separate connecting banks in the same cell are not part of it.
      function build(key, ...args) {
        const first = rails.length
        const feature = args.length ? terrain[key](...args) : yaw ? buildTurned(kit, key, frame) : terrain[key](x, z)
        if (type === key) targets.rails.push(...(feature?.goalRails ?? rails.slice(first)))
        return feature
      }
      const side = (i + index) % 2 === 0 ? 1 : -1
      const extra = ((i * 7 + index * 5) % 5) * 0.5
      const across = Math.PI / 2
      const firstFeature = features.length
      function shape(type, a, b, w, d, h, angle = 0) {
        const [cx, cz] = at(a, b)
        build(type, cx, cz, w, d, h, angle + yaw, line === 'start')
        features.push({ x: cx, z: cz, w, d, h, angle: angle + yaw, type })
      }
      const bank = (a, b, w, d, h, r, t = 0, rail = false, accent = false) =>
        fun(...at(a, b), w, d, h, r, t + yaw, rail, accent)
      const rail = (a, b, d, t = 0) => bar(...at(a, b), d, t + yaw)
      const star = (a, b) => (spot.star = at(a, b))
      // Keep a continuous lane between neighboring spots. Side lines lead back to it.
      switch (line) {
        case 'start':
          // Tall vert walls frame the first line from the opening camera.
          shape('pipe', 0, -2, 32, 39, 4.6)
          rail(-18.4, 3, 21)
          rail(18.4, -4, 15)
          star(-10.6, -7)
          break
        case 'bowl':
          shape('bowl', 0, -1, 27 + extra, 33 + extra * 2, 2.45 + extra * 0.32)
          for (const s of [-1, 1]) rail(17 * s, -1, 24 + extra)
          rail(0, -22, 19, across)
          star(0, -1)
          break
        case 'pipe':
          shape('pipe', 0, -1, 25 + extra, 30 + extra * 2, 2.75 + extra * 0.25)
          for (const s of [-1, 1]) bank(s * 16.7, -6 * s, 2.5, 9, 1, 3, 0, true, s === side)
          rail(0, -22, 18, across)
          star(8.5 * side, -6)
          break
        case 'wave':
          for (const s of [-1, 0, 1]) {
            shape('wave', s * 12, 3 * s * side, 10, 30 + extra, 1.5 + s * 0.15)
            rail(s * 12, -21 + s * side * 2, 7, 0.2 * s)
          }
          rail(6 * side, 1, 26)
          star(-12 * side, 0)
          break
        case 'stairs':
          shape('stairs', 0, -2, 15, 22 + extra, 1.55 + 0.16 * extra)
          shape('deck', -13 * side, 1, 9, 29, 1.45)
          bank(13 * side, -6, 3.5, 12, 1.3, 3, 0.09 * side, true, true)
          rail(12 * side, 14, 10, -0.24 * side)
          rail(0, -20, 19, across)
          star(0, -5)
          break
        case 'deck':
          shape('deck', 0, 0, 14, 32, 2.05)
          for (const s of [-1, 1]) {
            shape('stairs', 13 * s, s * side * 8, 10, 18 + extra, 1.35)
            rail(13 * s, -s * side * 12, 12)
          }
          star(0, -11)
          break
        case 'twins':
          for (const s of [-1, 1]) {
            shape('bowl', 8 * s, 10 * s * side, 21, 26, 2.2 + 0.15 * extra)
            rail(-10 * s, 11 * s * side, 18, s * 0.16)
            rail(-16 * s, 11 * s * side, 12)
          }
          star(8 * side, 10)
          break
        case 'rollers':
          shape('wave', 0, 0, 11, 30, 1.15)
          for (const s of [-1, 1]) {
            bank(12 * s, 10 * s, 4, 6, 1.55, 3, s * 0.4, true, true)
            rail(11 * s, -11 * s, 16, side * 0.19)
            rail(17 * s, -11 * s, 10)
          }
          star(0, 0)
          break
        case 'cross':
          shape('pipe', 0, 0, 24, 34, 2.5 + 0.2 * extra, across)
          bank(4 * side, -19, 3, 13, 1.35, 3, across, true, true)
          rail(-5 * side, 16, 22, across)
          rail(12 * side, 20, 10, across)
          star(0, -8)
          break
        case 'stairway':
          for (const s of [-1, 1]) {
            shape('stairs', 9 * s, s * 4, 13, 24, 1.8 + s * 0.2, 0.17 * side)
            rail(18 * s, -7 * s, 15)
          }
          rail(0, 0, 32)
          star(9, 4)
          break
        default: {
          const feature = build(type)
          features.push(feature)
          spot.star = feature.star
          if (feature.spawn) Object.assign(spawn, feature.spawn)
          // Loading bays belong on the flat side, opposite the bank.
          if (['container', 'rooftop', 'car'].includes(type)) spot.loadingSide = -side
          // Build connecting lines through the unused shoulders, leaving the
          // main feature and its exit clear.
          if (
            [
              'picnic',
              'rooftop',
              'container',
              'car',
              'volcano',
              'fountain',
              'pyramid',
              'snake',
              'spine',
              'loop',
              'mega',
              'rainbow',
              'cradle',
              'ditch',
            ].includes(type)
          ) {
            for (const k of [-1, 1]) {
              if (type === 'loop' && k === -1) continue
              const space = ['car', 'rooftop', 'fountain', 'container'].includes(type)
              if (space && k === side) bank(k * 16, -3, 2.2, 11, 1.28, 3.5, k * 0.11, true, true)
              else rail(k * 18.7, k * side * 7, 10 + (i % 4) * 3, 0.055 * side)
            }
          }
          break
        }
      }
      targets.features = features.slice(firstFeature).filter((f) => f.type === type)
      return spot
    })
  // One atlas for all painted wayfinding. Asphalt shows through worn pigment.
  const paint = canvas(2560, 640, (g, w, h) => {
    spots.forEach(({ kind }, i) => {
      const x = (i % 5) * 512,
        y = Math.floor(i / 5) * 128
      g.fillStyle = ['#214558', '#f4bb55', '#5beafe'][index]
      g.fillRect(x + 8, y + 16, 98, 96)
      g.font = 'italic bold 65px sans-serif'
      g.fillStyle = index === 0 ? '#fff' : '#161c36'
      g.fillText(String(i + 1).padStart(2, '0'), x + 17, y + 86, 78)
      g.fillStyle = index === 0 ? '#214558' : '#fff'
      g.font = 'italic 900 53px sans-serif'
      g.fillText(kind.toUpperCase(), x + 124, y + 84, 372)
      g.fillRect(x + 126, y + 100, 369, 7)
    })
    g.globalCompositeOperation = 'destination-out'
    g.globalAlpha = 0.45
    for (let n = 0; n < 60000; n++) g.fillRect((n * 71.33) % w, (n * n * 13.51) % h, 3, 2)
  })
  const mark = index === 2 ? unlit(paint) : lit(paint)
  mark.transparent = true
  mark.opacity = 0.78
  mark.depthWrite = false
  spots.forEach((_, i) => {
    const { point } = lineFrame(location, i)
    const u = (i % 5) / 5,
      v = 1 - Math.floor(i / 5) / 5
    const stripe = (u, v, w, d, y, ...args) => poly([
      [u - w/2, y, v + d/2], [u + w/2, y, v + d/2],
      [u + w/2, y, v - d/2], [u - w/2, y, v - d/2],
    ].map(point), ...args)
    stripe(0, 18.2, 9, 2.25, 0.014, 0xffffff, mark, [
      [u, v - 0.2],
      [u + 0.2, v - 0.2],
      [u + 0.2, v],
      [u, v],
    ])
    // Short run-in stripes follow the approach instead of boxing in each spot.
    for (const s of [-1, 1])
      for (const v of [17.5, 20.5]) stripe(s * 5.2, v, 0.14, 2, 0.009, style.line)
  })
  return spots
}
