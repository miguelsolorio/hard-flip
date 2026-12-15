export const fairPlan = {
  names: [
    'Tent Rocks|Flight School|North Rim|Skyhook|Deep Blue',
    'High Road|Cloud Nine|Silk Road|Caldera|Double Eagle',
    'Arroyo|Flight Crew|Dawn Patrol|Inversion|Coyote',
    'Headwind|Red Mesa|Rio Grande|Ground School|Cloudburst',
    'Tailwind|Red Chile|South Rim|The Wash|First Light',
  ],
  plan: [
    'cradle stairs pipe rainbow bowl',
    'mega pump silk volcano snake',
    'ditch tether thermal loop pyramid',
    'wave spine bowl deck silk',
    'pipe picnic tether stairs cradle',
  ].map(row => row.split(' ')),
}

export const fairGuide = {
  thermal: [
    'Sun ring',
    'Push straight up the striped ramp and fly through the sun.',
    'Fly through the sun',
    ({ tricks }) => tricks.includes('Dawn Patrol'),
  ],
  tether: [
    'Mooring line',
    'Hold Grind to the gold crest of a cable.',
    'Grind a cable crest',
    ({ grindRails }, { rails }) => rails.some(r => grindRails.has(r)),
  ],
  silk: [
    'Silk waves',
    'Grab over a striped balloon.',
    'Grab over silk',
    ({ tricks, trickPositions }, { features }) =>
      tricks.some(
        (name, i) =>
          /^(Indy|Nosegrab|Tailgrab|Melon|Method|Rocket Air)$/.test(name) &&
          features.some(f => f.domes.some(d => d.inside(trickPositions[i]))),
      ),
  ],
}
