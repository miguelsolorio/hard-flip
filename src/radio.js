import punk1 from './radio/punk1.mp3'
import punk2 from './radio/punk2.mp3'
import punk3 from './radio/punk3.mp3'
import hip1 from './radio/hip1.mp3'
import hip2 from './radio/hip2.mp3'
import hip3 from './radio/hip3.mp3'

import tracks from './radio/tracks.json'

const stations = [
  [{ ...tracks.punk1, file: punk1 }, { ...tracks.punk2, file: punk2 }, { ...tracks.punk3, file: punk3 }],
  [{ ...tracks.hip1, file: hip1 }, { ...tracks.hip2, file: hip2 }, { ...tracks.hip3, file: hip3 }],
]

let player, station = 0, enabled = true, active = false
const positions = [0, 0]
const track = () => stations[station][positions[station]]

function connect(ctx, bus) {
  player = new Audio()
  ctx.createMediaElementSource(player).connect(bus)
  player.addEventListener('ended', skip)
}

function sync() {
  if (!player) return
  if (!active || !enabled) {
    player.pause()
    return
  }
  if (player.ended) return skip()
  if (!player.hasAttribute('src')) player.src = track().file
  if (player.paused) {
    player.play().catch((err) => {
      // Switching cuts cancels an in-flight play. A blocked gamepad start
      // can be retried from the next keyboard or touch gesture.
      if (err.name !== 'AbortError' && err.name !== 'NotAllowedError') console.warn('Radio:', err)
    })
  }
}

function tune() {
  if (player) player.src = track().file
  radio.onChange?.()
  sync()
}

function skip() {
  positions[station] = (positions[station] + 1) % stations[station].length
  tune()
}

function configure(on, index) {
  enabled = on
  if (station !== index) {
    station = index
    tune()
  } else sync()
}

function play() {
  active = true
  sync()
}
function stop() {
  active = false
  sync()
}

export const radio = { connect, sync, play, stop, skip, track, configure }
