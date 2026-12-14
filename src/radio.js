import tracks from './radio/tracks.json'

// Keep the running order in the manifest. Only the selected URL goes to the player.
const files = import.meta.glob(['./radio/punk*.mp3', './radio/hip*.mp3'], { eager: true, import: 'default' })
const stations = ['punk', 'hip'].map((prefix) =>
  Object.keys(tracks)
    .filter((id) => id.startsWith(prefix))
    .map((id) => ({ ...tracks[id], file: files[`./radio/${id}.mp3`] })),
)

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
