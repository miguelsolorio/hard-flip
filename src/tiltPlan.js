export const tiltPlan = {
  names: [
    'Orbit|Moon Walk|Rocket Alley|Replay|Wild Card',
    'Launch Bay|Satellite|Comet Tail|Meteor|Inlane',
    'Bonus Ball|Coin Return|Jackpot|Spaceman|Star Port',
    'Galaxy|Hot Wire|Warp Speed|Magnet|Slingshot',
    'Outlane|Milky Way|Supernova|Ballyhoo|High Score',
  ],
  plan: [
    'cradle stairs mega volcano bowl',
    'snake loop orbit deck wave',
    'pipe flipper jackpot pyramid spine',
    'ditch rainbow pump flipper stairs',
    'bowl deck orbit pipe cradle',
  ].map(row => row.split(' ')),
}
export const tiltGuide = {
  jackpot: ['Rollover', 'Push straight over all three numbered lights to fire the launcher.',
    'Light 1, 2, 3 and land', ({tricks}) => tricks.includes('Jackpot')],
  orbit: ['Wireform', 'Ride the chrome rail around the long bend.',
    'Grind around the bend', ({grindRails}, {rails}) => rails.some(r=>grindRails.has(r))],
  flipper: ['Flippers', 'Grind one of the two red flippers.',
    'Grind a flipper', ({grindRails}, {rails}) => rails.some(r=>grindRails.has(r))],
}
