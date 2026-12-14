import './map.css'
import { spotAt } from './districts.js'

const blue = '#14dcfa'
const gold = '#ffcb23'
const ink = '#0c0c0e'
const clamp = (x, min, max) => Math.min(max, Math.max(min, x))
const number = (i) => String(i + 1).padStart(2, '0')

// Baked from createPark by scripts/render-map.mjs. Decode only the active
// park's plan at drop-in. The photo sheet is needed only when opening the map.
const art = import.meta.glob('./maps/*.webp', { eager: true, query: '?url', import: 'default' })
export async function loadMap(index) {
  const base = new Image()
  base.src = art['./maps/plan' + index + '.webp']
  await base.decode()
  return { base, sheet: art['./maps/spots' + index + '.webp'] }
}

const star = new Path2D()
for (let i = 0; i < 10; i++) {
  const angle = (i * Math.PI) / 5
  const r = i % 2 ? 2.1 : 4.8
  star.lineTo(Math.sin(angle) * r, -Math.cos(angle) * r)
}
star.closePath()
const arrow = new Path2D('M0 -7 L5 5 L0 3 L-5 5 Z')

// Keep the local arrow and nearby guest numbers separate, even at a shared spawn.
function drawGuests(ctx, guests, state, left, top, mini) {
  const placed = [state]
  const size = mini ? 12 : 14
  const right = left + (mini ? 90 : 250)
  const bottom = top + (mini ? 60 : 304)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 ' + size * 0.9 + 'px "Barlow Condensed", sans-serif'
  ctx.lineWidth = 1.3
  ctx.strokeStyle = ink
  for (const guest of guests) {
    if (guest.x < left || guest.x > right || guest.z < top || guest.z > bottom) continue
    // Start along the actual bearing, so a close guest ahead never appears behind you.
    const bearing = Math.atan2(guest.z - state.z, guest.x - state.x)
    let x, z
    for (let i = 0; i <= 16; i++) {
      const angle = bearing + (i - 1) * Math.PI / 4
      const dx = Math.cos(angle), dz = Math.sin(angle)
      const r = Math.ceil(i / 8) * (size + 3) / Math.max(Math.abs(dx), Math.abs(dz))
      x = clamp(guest.x + dx * r, left + size / 2, right - size / 2)
      z = clamp(guest.z + dz * r, top + size / 2, bottom - size / 2)
      if (!placed.some((p) => Math.abs(p.x - x) < size + 1 && Math.abs(p.z - z) < size + 1)) break
    }
    placed.push({ x, z })
    if (x !== guest.x || z !== guest.z) {
      ctx.beginPath()
      ctx.moveTo(guest.x, guest.z)
      ctx.lineTo(x, z)
      ctx.stroke()
    }
    ctx.fillStyle = '#c2ff6b'
    ctx.fillRect(x - size / 2, z - size / 2, size, size)
    ctx.strokeRect(x - size / 2, z - size / 2, size, size)
    ctx.fillStyle = ink
    ctx.fillText(guest.id, x, z)
  }
  ctx.restore()
}

function draw(canvas, base, state, mini, guests, stars = true) {
  const ctx = canvas.getContext('2d')
  const left = mini ? clamp(state.x - 45, -133, 43) : -125
  const top = mini ? clamp(state.z - 30, -160, 100) : -152
  const scale = canvas.width / (mini ? 90 : 250)
  ctx.setTransform(scale, 0, 0, scale, -scale * left, -scale * top)
  if (mini) ctx.clearRect(left, top, 90, 60)
  ctx.drawImage(base, -125, -152, 250, 304)
  for (const { x, z, w, d, window } of state.discovered) {
    ctx.lineWidth = 1.25
    ctx.strokeStyle = blue
    ctx.fillStyle = '#14dcfa55'
    ctx.fillRect(x - w / 2, z - d / 2, w, d)
    ctx.beginPath()
    ctx.moveTo(x - w / 2, z + d / 2)
    ctx.lineTo(x - w / 2, z - d / 2)
    if (window.broken) ctx.moveTo(x + w / 2, z - d / 2)
    else ctx.lineTo(x + w / 2, z - d / 2)
    ctx.lineTo(x + w / 2, z + d / 2)
    ctx.stroke()
  }
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.lineWidth = 2.2
  ctx.fillStyle = gold
  for (const { x, z, taken } of stars ? state.pickups : []) {
    if (taken || (mini && (x < left - 8 || x > left + 98 || z < top - 8 || z > top + 68))) continue
    ctx.save()
    ctx.translate(x, z)
    if (!mini) ctx.scale(1.22, 1.22)
    ctx.stroke(star)
    ctx.fill(star)
    ctx.restore()
  }
  if (guests.length) drawGuests(ctx, guests, state, left, top, mini)
  if (!mini) return
  ctx.translate(state.x, state.z)
  ctx.rotate(state.yaw)
  ctx.beginPath()
  ctx.arc(0, 0, 7.5, 0, Math.PI * 2)
  ctx.fillStyle = ink
  ctx.fill()
  ctx.strokeStyle = '#fff'
  ctx.lineWidth = 0.7
  ctx.stroke()
  ctx.scale(0.86, 0.86)
  ctx.fillStyle = blue
  ctx.fill(arrow)
}

const layers = ['Spots', 'Stars', 'Aerial']
// On the shortest screens a district can be only 42px wide. The selected
// spot and its accessible name always retain the full name.
const shortNames = {
  stairs: 'Stairs', snake: 'Snake', pump: 'Pump', picnic: 'Picnic', rooftop: 'Gap',
  container: 'Cargo', car: 'Cars', rainbow: 'Rail', loop: 'Loop', pyramid: 'Hip',
  ditch: 'Drain', mega: 'Mega',
}

export function createMap(park, state, { base, sheet }) {
  const floorLabel = i => park.deckHeight ? 'F' + (5 - Math.floor(i / 5)) + ' · ' : ''
  const mini = document.getElementById('miniMap') || document.createElement('button')
  mini.id = 'miniMap'
  mini.dataset.action = 'map'
  mini.title = 'Park map (M)'
  mini.innerHTML = `<canvas width="360" height="240"></canvas><kbd>M</kbd><b></b><span></span><small></small>
    <output id="parkStatus" hidden></output>`
  document.getElementById('hud').append(mini)
  const canvas = mini.querySelector('canvas')
  const hint = mini.querySelector('kbd')
  const terrain = mini.querySelector('b')
  const location = mini.querySelector('span')
  const challenge = mini.querySelector('small')
  let current = -1,
    room,
    cleared,
    lastDraw = -Infinity,
    selected,
    grid,
    mode = 0,
    travel
  let pausedGuests = []
  function snapshot(markers) {
    pausedGuests = markers.map(({ id, x, z }) => ({ id, x, z }))
  }
  function update(pad, touch, guests = []) {
    const here = spotAt(state.x, state.z)
    const key = pad ? 'R3' : touch ? '' : 'M'
    if (hint.textContent !== key) hint.textContent = key
    if (current !== here || cleared !== state.cleared.has(here) || room !== state.room) {
      room = state.room
      current = here
      cleared = state.cleared.has(here)
      terrain.textContent = room ? 'Secret room' : park.spots[here].kind
      location.textContent = room?.name || floorLabel(here) + park.spots[here].name
      challenge.textContent = (cleared ? '✓ ' : '') + park.spots[here].goal
      challenge.classList.toggle('cleared', cleared)
      mini.setAttribute(
        'aria-label',
        'Open park map. Currently at ' + location.textContent + ', ' + terrain.textContent,
      )
    } else if (state.time - lastDraw < 1 / 30) return
    hint.classList.toggle('west', state.x > 95 && state.z < -122)
    draw(canvas, base, state, true, guests)
    lastDraw = state.time
  }

  function select(i) {
    const spot = park.spots[i]
    const buttons = grid.querySelectorAll('button')
    if (selected != null) {
      buttons[selected].classList.remove('selected')
      buttons[selected].removeAttribute('aria-pressed')
      buttons[selected].tabIndex = -1
    }
    selected = i
    buttons[i].classList.add('selected')
    buttons[i].setAttribute('aria-pressed', 'true')
    buttons[i].tabIndex = 0
    buttons[i].focus({ preventScroll: true })
    travel.dataset.idx = i
    const preview = document.getElementById('mapPreview')
    preview.style.translate = -(i % 5) * 20 + '% ' + -Math.floor(i / 5) * 20 + '%'
    preview.alt = spot.kind + ' at ' + spot.name
    document.getElementById('mapNumber').textContent = floorLabel(i) + 'Spot ' + number(i)
    document.getElementById('mapStatus').textContent =
      i === current ? 'You are here' : state.visited.has(i) ? 'Visited' : 'Unvisited'
    document.getElementById('mapName').textContent = spot.name
    document.getElementById('mapTerrain').textContent = spot.kind
    document.getElementById('mapStar').textContent = state.pickups[i].taken ? '★ Collected' : '★ Available'
    const goal = document.getElementById('mapGoal')
    goal.textContent = (state.cleared.has(i) ? '✓ ' : 'Goal · ') + spot.goal
    goal.classList.toggle('cleared', state.cleared.has(i))
  }

  function layer(i = (mode + 1) % layers.length) {
    mode = i
    grid.dataset.layer = layers[i]
    document.querySelectorAll('.mapLayers button').forEach((b, j) => {
      b.setAttribute('aria-pressed', j === i)
    })
    draw(document.querySelector('#parkMap canvas'), base, state, false, pausedGuests, i === 1)
    grid.children[selected].focus({ preventScroll: true })
  }

  function open(show, name, pad, touch) {
    current = spotAt(state.x, state.z)
    const cells = park.spots
      .map(({ name, kind, type }, i) => {
        // Hover labels sit at the cell edge even when its obstacle is off-centre.
        const x = (i % 5 - 2) * 50, z = (Math.floor(i / 5) - 2) * 60
        // Move labels out of the rider's path, even along district boundaries.
        const north = Math.abs(state.x - x) < 32 && Math.abs(state.z - z - 23) < 20
        const classes = [i === current && 'here', north && 'north', state.cleared.has(i) && 'cleared']
        return `<button data-action="spot" data-idx="${i}" tabindex="-1"
          aria-label="${floorLabel(i)}${kind} · ${name}${i === current ? ', you are here' : ''}"
          class="mapSpot ${classes.filter(Boolean).join(' ')}"><span data-short="${shortNames[type] || kind}">${kind}</span></button>`
      })
      .join('')
    const hint = pad
      ? 'D-pad Select &nbsp; RB View &nbsp; A Travel'
      : touch ? '' : 'Arrows Select &nbsp; E View &nbsp; Enter Travel'
    const modes = layers.map((title, i) =>
      `<button data-action="layer" data-idx="${i}"><i data-icon="${['MapPin', 'Star', 'Layers'][i]}"></i>${title}</button>`,
    ).join('')
    show(
      name,
      `
      <div class="mapColumn">
        <div id="parkMap">
          <canvas width="1250" height="1520"></canvas>
          <div class="mapGrid">${cells}</div>
          <div class="mapRider" aria-hidden="true" style="--x:${(state.x + 125) / 2.5}%;--z:${(state.z + 152) / 3.04}%;transform:rotate(${state.yaw}rad)">
            <i data-icon="Navigation2"></i>
          </div>
        </div>
        <div class="mapLayers" role="group" aria-label="Map view">
          ${modes}
          <span><i data-icon="Navigation2"></i>You</span>
        </div>
      </div>
      <div class="mapInfo">
        <div class="mapLegend">
          <span><b>${state.visited.size} / ${park.spots.length}</b> Visited</span>
          <span><b>${state.stars} / ${state.pickups.length}</b> Stars</span>
          <span><b>${state.cleared.size} / ${park.spots.length}</b> Goals</span>
          <span><b>${state.discovered.size} / ${park.props.rooms.length}</b> Secret rooms</span>
        </div>
        <div class="mapPhoto"><img id="mapPreview" alt=""></div>
        <div class="mapDetail" aria-live="polite">
          <div class="mapLocation"><span id="mapNumber"></span> / <span id="mapName"></span></div>
          <div id="mapTerrain"></div>
          <div class="mapProgress"><span id="mapStatus"></span> <span id="mapStar"></span></div>
          <div id="mapGoal"></div>
        </div>
        <div class="mapActions">
          ${state.combo > 0 ? '<div class="mapWarning">Travel ends combo</div>' : ''}
          <button class="play" data-action="travel">Fast travel<i data-icon="ChevronsRight"></i></button>
          <div class="mapHint">${hint}</div>
        </div>
      </div>`,
      false,
      pausedGuests.length ? 'Park map <span class="mapSnapshot">· Guests at pause</span>' : 'Park map',
    )
    document.getElementById('mapPreview').src = sheet
    grid = document.querySelector('#parkMap .mapGrid')
    travel = document.querySelector('button[data-action="travel"]')
    selected = null
    select(current)
    layer(mode)
  }

  function navigate(code) {
    if (code === 'KeyU') layer()
    else if (code === 'Enter' && grid.contains(document.activeElement)) travel.click()
    else if (code === 'ArrowUp') select((selected + 20) % 25)
    else if (code === 'ArrowDown') select((selected + 5) % 25)
    else if (code === 'ArrowLeft') select(selected % 5 ? selected - 1 : selected + 4)
    else if (code === 'ArrowRight') select(selected % 5 === 4 ? selected - 4 : selected + 1)
    else return false
    return true
  }
  return { update, open, select, navigate, layer, snapshot }
}
