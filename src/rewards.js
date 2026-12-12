// A single landing can bank a line, clear a goal and break a record.
// Compose one accent for the whole frame so those hits don't compete.
const layer = (name, volume, delay = 0, rate = 1) => ({ name, volume, delay, rate })
const cue = (size, ...layers) => ({ size, layers })

export function rewardCue(events) {
  const { trick, bank, goal, ready, personalBest, pickup, secret, finish, record } = events
  const bigStar = pickup && pickup.stars % 5 === 0
  const complete = goal?.goals === 25 || pickup?.stars === 25
  if (complete || record) {
    return cue(4, layer('snap', .49), layer('windup', .58), layer('flash', .64, .2),
      layer('crowd', .63, .26), layer('crew', .35, .42, .91))
  }
  if (goal || bigStar) {
    const layers = goal
      ? [layer('snap', .55), layer('flash', .74, .035), layer('crew', .48, .15)]
      : [layer('cut', .59), layer('flash', .68, .105, 1.16), layer('crowd', .43, .22, 1.15)]
    if (ready || personalBest) layers.push(layer(goal ? 'crowd' : 'crew', .34, .28))
    return cue(3, ...layers)
  }
  if (personalBest) return cue(3, layer('windup', .68), layer('snap', .48, .28), layer('crew', .47, .31))
  if (secret) return cue(3, layer('windup', .61, 0, .82), layer('flash', .62, .25, .9))
  if (ready) return cue(3, layer('snap', .46), layer('windup', .64, .065, 1.22))
  if (finish) return cue(2, layer('windup', .65, 0, .75))
  if (pickup) return cue(1, layer('cut', .48, 0, 1.36))
  if (bank) {
    if (bank.points >= 5000 || bank.multiplier >= 6)
      return cue(2, layer('snap', .5), layer('flash', .61, .018), layer('crowd', .36, .14, 1.23))
    if (bank.points >= 1000 || bank.multiplier >= 3)
      return cue(2, layer('snap', .5), layer('cut', .52, .042))
    return cue(1, layer('snap', .54))
  }
  if (trick) {
    const level = Math.min(trick.multiplier - 1, 10)
    return cue(0, layer('link', .24 + level * .015, 0, .85 * 2 ** (level / 12)))
  }
}
