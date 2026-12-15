// Cache the map's occupied area. Avoid a layout read every frame while tags move.
let mapRight = 0, mapBottom = 0
let mapObserver
function measureMap() {
  const status = document.getElementById('parkStatus')
  if (!status || status.hidden) return
  const panel = status.getBoundingClientRect()
  const map = status.parentElement.getBoundingClientRect()
  mapRight = Math.max(map.right, panel.right)
  mapBottom = Math.max(map.bottom, panel.bottom)
}

// Guest numbers are assigned by the park. No player-supplied text enters the HUD.
export function parkStatus({ state, count, id }) {
  const status = document.getElementById('parkStatus')
  if (!status) return
  if (status.hidden) {
    mapObserver ??= new ResizeObserver(measureMap)
    mapObserver.disconnect()
    mapObserver.observe(status)
    mapObserver.observe(status.parentElement)
    window.addEventListener('resize', measureMap)
  }
  status.hidden = false
  status.dataset.state = state
  status.dataset.id = id
  status.dataset.count = count
  status.textContent = {
    online: `Online · ${count} / 8`,
    connecting: 'Connecting…',
    full: 'Full · Solo',
    offline: 'Offline · Solo',
    solo: 'Solo',
  }[state]
  status.setAttribute('aria-label', state === 'online' ? `Guest ${id}. ${count} of 8 riders online` : status.textContent)
}

const labels = new Map()
const placed = []
export function drawGuests(markers) {
  if (!markers.length && !labels.size) return
  placed.length = 0
  for (const [id, label] of labels) {
    if (!markers.some((p) => p.id === id)) {
      label.remove()
      labels.delete(id)
    }
  }
  // Stagger tags at a common drop-in without moving any rider's actual position.
  for (const p of markers) {
    let label = labels.get(p.id)
    if (!p.visible || p.screenY < 40 || p.screenY > innerHeight - 12) {
      if (label) label.hidden = true
      continue
    }
    if (!label) {
      label = document.createElement('div')
      label.dataset.guest = p.id
      const number = document.createElement('b')
      number.textContent = p.id
      label.append('Guest ', number)
      document.getElementById('guestLabels').append(label)
      labels.set(p.id, label)
    }
    let x = Math.max(40, Math.min(innerWidth - 40, Math.round(p.screenX)))
    let y = Math.round(p.screenY)
    if (y < mapBottom + 24) x = Math.max(x, Math.ceil(mapRight) + 37)
    while (placed.some((other) => Math.abs(other.x - x) < 76 && Math.abs(other.y - y) < 23)) y -= 24
    label.hidden = y < Math.max(42, innerHeight * 0.12) || y < p.screenY - 52 ||
      x - p.screenX > 55 || (y < mapBottom + 24 && x < mapRight + 36)
    if (label.hidden) continue
    placed.push({ x, y })
    label.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%) skew(-6deg)`
    label.style.opacity = p.alpha ?? 1
  }
}

// Refresh only the numbers. Rebuilding the picker would steal focus and
// reset the scroll position while someone is choosing a park.
export function showPresence(counts) {
  const total = counts?.reduce((sum, n) => sum + n, 0)
  const players = total == null ? '' : total === 1 ? '1 player' : total + ' players'
  for (const el of document.querySelectorAll('[data-total]')) {
    el.hidden = !counts
    el.textContent = players
  }
  for (const el of document.querySelectorAll('[data-park-count]')) {
    const n = counts?.[el.dataset.parkCount]
    el.hidden = n == null
    if (el.hidden) continue
    const full = n === 8
    el.dataset.status = full ? 'full' : n ? 'busy' : 'empty'
    el.querySelector('em').textContent = full ? 'Full' : n + ' / 8'
    el.setAttribute('aria-label', n + ' of 8 players online' + (full ? ', park full' : ''))
  }
}
