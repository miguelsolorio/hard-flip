import cueUrl from './radio/cues.mp3?inline'
import clips from './radio/cues.json'
import { radio } from './radio.js'
import { rewardCue } from './rewards.js'

let ctx, effects, backing, wheels, rumble, scrape, noise
let bank, pending
let sfx = true
const musicLevel = 0.36

// Inline for file:// play. Decode once, away from the render loop.
async function loadClips() {
  const bytes = atob(cueUrl.slice(cueUrl.indexOf(',') + 1))
  bank = await ctx.decodeAudioData(Uint8Array.from(bytes, (c) => c.charCodeAt(0)).buffer)
}
function clip(name, volume, delay = 0, rate = 1) {
  if (!bank) return
  const [offset, duration] = clips[name]
  const source = ctx.createBufferSource()
  source.buffer = bank
  source.playbackRate.value = rate
  source.connect(gain(effects, volume * 1.5)) // Restore the headroom left for MP3 encoding.
  source.start(ctx.currentTime + delay, offset, duration)
}

function gain(output, value) {
  const node = ctx.createGain()
  node.gain.value = value
  node.connect(output)
  return node
}
function filter(output, type, freq, q = 0.5) {
  const node = ctx.createBiquadFilter()
  node.type = type
  node.frequency.value = freq
  node.Q.value = q
  node.connect(output)
  return node
}
function hiss(output) {
  const node = ctx.createBufferSource()
  node.buffer = noise
  node.loop = true
  node.connect(output)
  return node
}
function unlock() {
  if (!window.AudioContext) return
  if (!ctx) {
    ctx = new AudioContext()
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -9
    limiter.knee.value = 10
    limiter.ratio.value = 6
    limiter.connect(ctx.destination)
    effects = gain(limiter, sfx ? 0.62 : 0)
    backing = gain(limiter, musicLevel)
    radio.connect(ctx, backing)
    loadClips().catch((err) => console.warn('Could not decode skate sounds', err))
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const buffer = noise.getChannelData(0)
    for (let i = 0; i < buffer.length; i++) buffer[i] = Math.random() * 2 - 1
    wheels = gain(effects, 0)
    rumble = filter(wheels, 'bandpass', 290, 1.5)
    hiss(rumble).start()
    scrape = gain(effects, 0)
    hiss(filter(scrape, 'bandpass', 3400, 3)).start()
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {})
  radio.sync()
}
function envelope(bus, t, duration, volume, attack = 0.003) {
  const env = gain(bus, 0)
  env.gain.setValueAtTime(0, t)
  env.gain.linearRampToValueAtTime(volume, t + attack)
  env.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  return env
}
function tone(bus, t, type, freq, duration, volume, end = freq) {
  const osc = ctx.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(freq, t)
  if (freq !== end) osc.frequency.exponentialRampToValueAtTime(end, t + duration)
  osc.connect(envelope(bus, t, duration, volume))
  osc.start(t)
  osc.stop(t + duration + 0.01)
}
function noiseHit(bus, t, freq, duration, volume, q = 1) {
  const src = hiss(filter(envelope(bus, t, duration, volume), 'bandpass', freq, q))
  src.start(t, Math.random())
  src.stop(t + duration + 0.01)
}
function playReward() {
  const { layers, size } = rewardCue(pending)
  pending = null
  if (!sfx || !bank) return
  if (size) {
    // Briefly make room for the impact. Let the song return under the cheers.
    const t = ctx.currentTime
    const depth = [1, .88, .69, .48, .38][size]
    const hold = [0, .055, .16, .29, .48][size]
    backing.gain.cancelScheduledValues(t)
    backing.gain.setTargetAtTime(musicLevel * depth, t, .012)
    backing.gain.setTargetAtTime(musicLevel, t + hold, size >= 3 ? .2 : .085)
  }
  for (const { name, volume, delay, rate } of layers) clip(name, volume, delay, rate)
}

function effect(name, detail, state) {
  if (!ctx || !sfx) return
  const t = ctx.currentTime
  const ping = (f, d, v, dt = 0) => tone(effects, t + dt, 'triangle', f, d, v)
  switch (name) {
    case 'click':
      noiseHit(effects, t, 4500, 0.05, 0.19)
      ping(440, 0.08, 0.09)
      break
    case 'jump':
      clip('pop', .51, 0, .96 + Math.random() * .1)
      break
    case 'land':
    case 'bump':
      clip('land', name === 'bump' ? .36 : .54, 0, .92 + Math.random() * .14)
      break
    case 'trick':
    case 'goal':
    case 'pickup':
    case 'bank':
    case 'secret':
    case 'ready':
    case 'personalBest':
    case 'finish':
    case 'record':
      if (!pending) {
        pending = {}
        queueMicrotask(playReward)
      }
      pending[name] = {
        points: detail?.points,
        multiplier: detail?.multiplier ?? state?.multiplier,
        stars: state?.stars,
        goals: state?.cleared.size,
      }
      break
    case 'grind':
      clip('lock', .55)
      break
    case 'bail':
      noiseHit(effects, t, 530, 0.55, 1.2)
      tone(effects, t, 'sine', 150, 0.46, 0.32, 34)
      for (let i = 0; i < 4; i++) noiseHit(effects, t + 0.17 + i * 0.095, 1450, 0.073, 0.35 / (i + 1))
      break
    case 'crate':
      noiseHit(effects, t, 720, 0.24, 0.95)
      tone(effects, t, 'triangle', 170, 0.18, 0.36, 48)
      for (let i = 0; i < 5; i++) noiseHit(effects, t + i * 0.046, 1850 - i * 210, 0.09, 0.42)
      break
    case 'glass':
      noiseHit(effects, t, 6100, 0.46, 0.9)
      for (let i = 0; i < 15; i++) ping(1600 + (i * 937) % 4100, 0.29, 0.082, i * 0.027)
      break
    case 'tick':
      ping(650, 0.075, 0.12)
      break
    case 'special':
      clip('windup', .59, 0, 1.24)
      break
    case 'start':
      clip('pop', .45, 0, .81)
      break
  }
}
function stop() {
  radio.stop()
  if (ctx) for (const node of [wheels, scrape]) node.gain.setTargetAtTime(0, ctx.currentTime, 0.025)
}
function roll({ mode, speed, time }) {
  if (!ctx || !sfx) return
  const rolling = mode === 'ride' || mode === 'manual' || mode === 'loop'
  rumble.frequency.setTargetAtTime(145 + speed * 21, ctx.currentTime, 0.07)
  wheels.gain.setTargetAtTime(
    rolling ? speed * (0.009 + 0.003 * Math.sin(time * 40)) : 0,
    ctx.currentTime,
    0.04,
  )
  scrape.gain.setTargetAtTime(
    mode === 'grind' ? 0.22 + 0.065 * Math.cos(time * 55) : 0,
    ctx.currentTime,
    0.025,
  )
}
function configure(soundOn) {
  sfx = soundOn
  if (ctx) effects.gain.setTargetAtTime(sfx ? 0.62 : 0, ctx.currentTime, 0.01)
}
export const audio = { unlock, configure, stop, roll, effect }
