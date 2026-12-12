import { Vector3, MathUtils } from 'three'

// A phone's vertical field of view can put the first pickup entirely off the
// left side of the screen. Use the chase camera, including its lag on turns.
export function createStarGuide(camera, state) {
  const cue = document.getElementById('starGuide')
  const coarse = matchMedia('(any-pointer: coarse)')
  const view = new Vector3()
  let enabled = false

  function resize() {
    enabled = coarse.matches || innerWidth <= 700 || innerHeight <= 530
    cue.hidden = true
    for (const { star } of state.pickups) star.scale.setScalar(1)
  }
  resize()

  function update() {
    if (!enabled) return
    camera.updateMatrixWorld()
    const focal = camera.projectionMatrix.elements[5] * innerHeight * 0.5
    let target = null
    let nearest = 36
    for (const { star, taken, x, z } of state.pickups) {
      if (taken) continue
      view.copy(star.position).applyMatrix4(camera.matrixWorldInverse)
      const depth = -view.z
      // Keep distant points recognisable at phone resolution. Return to real
      // scale up close so the rendered star still fits the pickup radius.
      const scale = MathUtils.clamp((36 * depth) / (1.35 * focal), 1, 2.3)
      star.scale.setScalar(scale)
      const distance = Math.hypot(x - state.x, z - state.z)
      if (distance >= nearest || depth <= 0) continue
      nearest = distance
      target = star
    }
    if (!target) {
      cue.hidden = true
      return
    }
    view.copy(target.position).project(camera)
    const x = ((1 + view.x) * innerWidth) / 2
    const y = ((1 - view.y) * innerHeight) / 2
    // Account for the score and minimap, not just the canvas boundary.
    const underMap = x < innerWidth * 0.03 + 136 && y < (innerHeight <= 530 ? 195 : 224)
    const underCounter = x > innerWidth * 0.97 - 94 && y < innerHeight * 0.035 + 82
    const clipped = x < 16 || x > innerWidth - 16 || y < 16 || y > innerHeight - 16
    cue.hidden = !clipped && !underMap && !underCounter
    if (cue.hidden) return
    const side = view.x < 0 ? 'left' : 'right'
    if (cue.dataset.side !== side) cue.dataset.side = side
    const metres = Math.round(nearest) + ' m'
    if (cue.lastElementChild.textContent !== metres) cue.lastElementChild.textContent = metres
  }
  return { update, resize }
}
