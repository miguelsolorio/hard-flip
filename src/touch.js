// Map the fixed stick to the same eight directions as the gamepad and trick list.
export function bindTouch(panel, playing) {
  const stick = panel.querySelector('#joystick')
  const thumb = stick.querySelector('.thumbstick')
  const buttons = new Map()
  const taps = new Set()
  const directions = new Set()
  let owner, centerX, centerY, radius

  function move(e) {
    if (e.pointerId !== owner) return
    const x = e.clientX - centerX
    const y = e.clientY - centerY
    const distance = Math.hypot(x, y)
    const scale = Math.min(1, (radius * 0.56) / distance)
    thumb.style.transform = `translate(${x * scale}px, ${y * scale}px)`

    directions.clear()
    if (distance < radius * 0.18) return
    const threshold = distance * Math.sin(Math.PI / 8)
    if (Math.abs(x) > threshold) directions.add(x < 0 ? 'ArrowLeft' : 'ArrowRight')
    if (Math.abs(y) > threshold) directions.add(y < 0 ? 'ArrowUp' : 'ArrowDown')
  }

  function center() {
    owner = undefined
    directions.clear()
    stick.classList.remove('held')
    thumb.style.transform = ''
  }

  panel.addEventListener('pointerdown', (e) => {
    const control = e.target.closest('#joystick, [data-code]')
    if (!control || !playing()) return
    e.preventDefault()
    if (control === stick && owner !== undefined) return
    control.setPointerCapture(e.pointerId)
    control.classList.add('held')
    if (control === stick) {
      owner = e.pointerId
      const rect = stick.getBoundingClientRect()
      radius = rect.width / 2
      centerX = rect.left + radius
      centerY = rect.top + radius
      move(e)
    } else {
      buttons.set(e.pointerId, control)
      taps.add(control.dataset.code)
    }
  })
  stick.addEventListener('pointermove', move)

  function release(e) {
    if (e.pointerId === owner) return center()
    const button = buttons.get(e.pointerId)
    if (!button) return
    buttons.delete(e.pointerId)
    if (![...buttons.values()].includes(button)) button.classList.remove('held')
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    panel.addEventListener(event, release)

  // Rotation or fullscreen changes can move the base out from under a finger.
  window.addEventListener('resize', () => {
    if (owner !== undefined) center()
  })

  return {
    clear() {
      center()
      for (const button of buttons.values()) button.classList.remove('held')
      buttons.clear()
      taps.clear()
    },
    apply(input) {
      for (const code of directions) input.add(code)
      for (const code of taps) input.add(code)
      for (const button of buttons.values()) input.add(button.dataset.code)
      taps.clear()
    },
  }
}
