import assert from 'node:assert/strict'
import clips from '../src/radio/cues.json' with { type: 'json' }
import { rewardCue } from '../src/rewards.js'

const pitch = (multiplier) => rewardCue({ trick: { multiplier } }).layers[0].rate
for (let n = 1; n < 11; n++) assert.ok(pitch(n) < pitch(n + 1))
assert.equal(pitch(100), pitch(11))

const small = { bank: { points: 220, multiplier: 1 } }
const triple = { bank: { points: 930, multiplier: 3 } }
const huge = { bank: { points: 5100, multiplier: 4 } }
const counts = [small, triple, huge].map((events) => rewardCue(events).layers.length)
assert.ok(counts[0] < counts[1] && counts[1] < counts[2])
const goal = { goal: { goals: 1 } }
assert.deepEqual(rewardCue({ ...goal, ...small }), rewardCue(goal))
assert.ok(rewardCue(goal).size > rewardCue(huge).size)
assert.ok(rewardCue({ ...triple, ...goal, ready: {} }).layers.length > rewardCue(goal).layers.length)
assert.ok(rewardCue({ personalBest: {}, ...small }).size > rewardCue(small).size)
assert.ok(rewardCue({ record: {}, ...small }).size > rewardCue({ finish: {} }).size)
const stars = (stars) => rewardCue({ pickup: { stars } }).size
assert.ok(stars(4) < stars(5) && stars(5) < stars(25))
assert.equal(rewardCue({ goal: { goals: 25 } }).size, stars(25))
assert.equal(rewardCue({ bail: {} }), undefined)
const seen = new Set()
for (const events of [small, triple, huge, goal, { pickup: { stars: 5 } }, { ready: {} },
  { trick: { multiplier: 8 } }, { personalBest: {} }, { secret: {} }, { record: {} }]) {
  const { layers } = rewardCue(events)
  for (const { name, volume, rate, delay } of layers) {
    assert.ok(clips[name] && volume > 0 && volume < 1 && rate > 0 && delay >= 0)
  }
  const signature = JSON.stringify(layers)
  assert.ok(!seen.has(signature), 'Every reward tier should have a distinct mix')
  seen.add(signature)
}
console.log('Multiplier, bank, goal, star and record cue progression passed')
