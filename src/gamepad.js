// Gamepad API standard layout. Keep the keyboard codes shared by the physics,
// map and menus. The Xbox logo button is reserved for the system.
const buttons = [
  'Space', 'KeyK', 'KeyJ', 'KeyL', // A, B, X, Y
  'KeyI', 'KeyU', 'KeyH', 'KeyQ',      // LB, RB, LT, RT
  'KeyR', 'Escape', 'KeyT', 'KeyM', // View, Menu, LS, RS
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
]

function readButtons(pad, previous) {
  const down = new Set()
  for (let i = 0; i < buttons.length; i++)
    if (buttons[i] && pad.buttons[i]?.pressed) down.add(buttons[i])
  // Hysteresis keeps a held stick from stepping through menus on small jitters.
  for (let i = 0; i < 2; i++) {
    const value = pad.axes[i]
    const code = buttons[(i ? 12 : 14) + Number(value > 0)]
    if (Math.abs(value) > (previous?.has(code) ? 0.31 : 0.45)) down.add(code)
  }
  return down
}

export function createGamepadReader() {
  const slots = new Map()
  let active, hadInput = false
  return function poll(source, playing, focused) {
    let pads
    try {
      pads = source.getGamepads?.()
    } catch {
      // Embeds can deny access. Drop held input and allow later recovery.
    }
    const available = (pad) => pad && pad.connected !== false &&
      (pad.mapping === 'standard' || pad.mapping === undefined)
    for (const [index, slot] of slots) {
      const pad = pads?.[index]
      if (!available(pad) || pad.id !== slot.id) slots.delete(index)
    }
    const lost = active !== undefined && !slots.has(active)
    const lostInput = lost && hadInput
    if (lost) active = undefined
    let pressed = []
    let unsupported = false
    for (let i = 0; i < (pads?.length || 0); i++) {
      const pad = pads[i]
      if (!available(pad)) {
        if (pad?.connected) unsupported = true
        continue
      }
      const slot = slots.get(i) || { id: pad.id, blocked: new Set() }
      const down = readButtons(pad, slot.down)
      const fresh = []
      for (const code of slot.blocked) if (!down.has(code)) slot.blocked.delete(code)
      for (const code of down) {
        if (!slot.down?.has(code)) fresh.push(code)
        // A used for Select and B used for Back must never become tricks.
        if (!focused || !playing || lost) slot.blocked.add(code)
      }
      slot.down = down
      slots.set(i, slot)
      if (fresh.length && focused && !lost) {
        active = i
        pressed = fresh
      }
    }
    const slot = slots.get(active)
    const held = new Set()
    if (slot) for (const code of slot.down) if (!slot.blocked.has(code)) held.add(code)
    hadInput = held.size > 0
    const connected = slots.size > 0
    const id = (slot || slots.values().next().value)?.id
    const status = connected ? (/xbox/i.test(id) ? 'Xbox connected' : 'Controller connected')
      : !pads ? 'Controller access unavailable'
      : unsupported ? 'Unsupported controller layout' : 'Press a controller button'
    // Menu input stays separate from held gameplay buttons, which must
    // remain blocked until release when a dialog closes.
    const horizontal = focused && slot ? Number(slot.down.has('ArrowRight')) - Number(slot.down.has('ArrowLeft')) : 0
    return { held, pressed, horizontal, lost, lostInput, connected, status, actuator: pads?.[active]?.vibrationActuator }
  }
}
