import { darkroom, issues, earnsIssue, printIssue } from './issues.js'
import { rack, briefing } from './press.js'
import { alias, leaderboardAvailable, loadScores, publishScore } from './leaderboard.js'
import { locations } from './locations.js'
import { createGamepadReader } from './gamepad.js'
import { onlineAvailable, onlineEnabled, setOnline, joinPark, leavePark, publishPose, watchPresence } from './network.js'
import { drawGuests, parkStatus, showPresence } from './onlineUI.js'
import { bindTouch } from './touch.js'
import { openPhoto } from './photo.js'
import { highlights, featureGallery, loadFeatureSheets, navigateGallery, featuredSpot } from './gallery.js'
import { createMap, loadMap } from './map.js'
import { spotAt } from './districts.js'
import './style.css'
import {
  createIcons,
  BookOpen,
  MapPin,
  Star,
  Layers,
  Navigation2,
  LayoutGrid,
  Gamepad2,
  UsersRound,
  Pause,
  Maximize,
  Minimize,
  Volume2,
  VolumeX,
  Guitar,
  Disc3,
  SkipForward,
  Trophy,
  Timer,
  Infinity as Endless,
  ChevronsRight,
  ChevronLeft,
  ChevronRight,
  X,
  Check,
} from 'lucide'
import { radio } from './radio.js'
import { audio } from './sound.js'
const $ = (id) => document.getElementById(id)
const icon = (name) => '<i data-icon="' + name + '"></i>'
const icons = () =>
  createIcons({
    nameAttr: 'data-icon',
    icons: {
      BookOpen,
      MapPin,
      Star,
      Layers,
      Navigation2,
      LayoutGrid,
      Gamepad2,
      UsersRound,
      Pause,
      Maximize,
      Minimize,
      Volume2,
      VolumeX,
      Guitar,
      Disc3,
      SkipForward,
      Trophy,
      Timer,
      Endless,
      ChevronsRight,
      ChevronLeft,
      ChevronRight,
      X,
      Check,
    },
  })
const fmt = (score) => score.toLocaleString('en-US')
const labels = ['Skater', 'Location', 'Mode']
const names = [
  ['Kai Reyes', 'Nova Brooks', 'Axel West', 'Luz', 'Echo'],
  locations.map((park) => park.name),
  ['2 Min Session', 'Free Skate'],
]
const stats = [
  ['All-rounder', 'Speed + Air', 'Balance + Flips', 'Night shift', 'Silver ghost'],
  locations.map((park) => park.detail.split(' · ').at(-1)),
]
const specials = ['Laser Flip', 'Rocket Air', 'Impossible', 'Clock Out', 'Afterimage']
const save = (key, value) => {
  try {
    localStorage.setItem('hf:' + key, JSON.stringify(value))
  } catch {}
}
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem('hf:' + key)) ?? fallback
  } catch {
    return fallback
  }
}
const press = darkroom()
const choices = read('setup', [0, 0, 0])
for (const i of [0,1,2]) if (!names[i][choices[i]] || press.locked(i,choices[i])) choices[i]=0
let distance = read('distance',1), reduced = read('reduced',matchMedia('(prefers-reduced-motion: reduce)').matches)
let vibration = read('vibration',true), actuator, assignment, qualityUntil = 0, printing = false, lineStart = 0
const savedRecords = read('scores', [])
const records = names[2].map((_, mode) => locations.map((_, i) => savedRecords[mode]?.[i] ?? 0))
const best = () => records[choices[2]][choices[1]]
const covers = import.meta.glob('./maps/cover*.webp', { eager: true, query: '?url', import: 'default' })
const portraits = import.meta.glob('./maps/rider*.webp',{eager:true,import:'default'})
if (import.meta.env.DEV) {
  for (const [i,{name}] of locations.entries()) {
    if (!issues[i] || !covers['./maps/cover'+i+'.webp']) throw Error('Missing issue art for '+name)
  }
}
const photo = (row, i, picker=false) => row === 0 && i>=3
  ? '<img alt="" class="photo" src="'+portraits['./maps/rider'+i+'.webp']+'">'
  : row === 1 && (picker || i >= 3)
  ? '<img alt="" class="photo" src="' + covers['./maps/cover' + i + '.webp'] + '">'
  : '<div class="photo" style="--x:' + i * 50 + '%;--y:' + row * 100 + '%"></div>'
const featureButton = document.querySelector('#home [data-action="features"]')
featureButton.title = featureButton.querySelector('span').textContent = highlights.length + ' features'
featureButton.setAttribute('aria-label', featureButton.title)
const dialog = $('dialog')
let parkMap, directMap, featuredType, previousSetup, lastDrop
let showCoach = !read('comboLearned', false)
let coachFading = false
let page = 'home',
  modal = '',
  cursor = 3,
  engine,
  seconds,
  timestamp,
  previousBest,
  lastClock,
  padActive = false
let soundOn = read('sound', true),
  musicOn = read('music', true),
  station = read('station', 0) === 1 ? 1 : 0
const keys = new Set(),
  taps = new Set()
function soundIcon() {
  document.querySelector('.sound').innerHTML = icon(soundOn || musicOn ? 'Volume2' : 'VolumeX') + '<span>Radio</span>'
}
let counts = null, stopPresence
const occupancy = park => onlineAvailable ? `<b class="occupancy" data-park-count="${park}" hidden>${icon('UsersRound')}<em></em></b>` : ''
function syncPresence() {
  if (!onlineAvailable) return
  if (onlineEnabled && !document.hidden && (page === 'home' || page === 'pause')) {
    stopPresence ??= watchPresence(locations.length, next => {
      counts = next
      showPresence(counts)
    })
    showPresence(counts)
  } else {
    stopPresence?.()
    stopPresence = undefined
  }
}
function drawMenu() {
  $('choices').innerHTML = choices
    .map(
      (n, i) => `
    <div class="row" data-row="${i}">
      <button class="pick" data-action="choose" data-idx="${i}">
        ${i < 2 ? '<div class="thumb">' + photo(i, n) + '</div>' : '<div class="modeIcon">' + icon(n ? 'Endless' : 'Timer') + '</div>'}
        <div class="copy"><small>${labels[i]}${i === 1 ? occupancy(n) : ''}</small><strong>${names[i][n]}</strong></div>
      </button>
      ${[-1, 1].map((d) => `<button class="arrow" data-action="change" data-idx="${i}" data-step="${d}" aria-label="${d === 1 ? 'Next' : 'Previous'} ${labels[i]}">${icon(d === 1 ? 'ChevronRight' : 'ChevronLeft')}</button>`).join('')}
    </div>`,
    )
    .join('')
  $('recordScore').textContent = fmt(best())
  syncOnline()
  soundIcon()
  icons()
}
function syncOnline() {
  const toggle = $('onlineToggle')
  toggle.hidden = !onlineAvailable
  if (!onlineAvailable) return
  syncPresence()
  const mode = onlineEnabled ? 'Online' : 'Solo'
  toggle.querySelector('span').textContent = mode
  toggle.setAttribute('aria-pressed', onlineEnabled)
  toggle.title = onlineEnabled ? 'Skate with other guests · Switch to solo' : 'Skate alone · Switch to online'
  const paused = dialog.querySelector('[data-action="online"]')
  if (paused) {
    paused.querySelector('span').textContent = mode
    paused.setAttribute('aria-pressed', onlineEnabled)
  }
}
function change(i, d) {
  choices[i] = (choices[i] + d + names[i].length) % names[i].length
  while (press.locked(i,choices[i])) choices[i] = (choices[i]+Math.sign(d)+names[i].length)%names[i].length
  save('setup', choices)
  drawMenu()
}
function show(title, content, small = false, label = 'Hard Flip', canClose = true) {
  dialog.className = small ? 'narrow' : ''
  dialog.innerHTML = `<div class="panel">${canClose ? '<button class="close" data-action="close" aria-label="Back">' + icon('X') + '</button>' : ''}<div class="eyebrow">${label}</div><h2>${title}</h2>${content}</div>`
  icons()
  if (!dialog.open) dialog.showModal()
  dialog.querySelector('.panel').scrollTop = 0
  const selected = dialog.querySelector('button.active,button.selected')
  selected?.focus({ preventScroll: true })
  if (selected?.matches('.card')) selected.scrollIntoView({block:'nearest'})
}
function hide() {
  dialog.close()
  modal = ''
}
function close() {
  if (modal === 'shareScore') return showResults()
  if (modal === 'sound') radio.stop()
  if (modal === 'featureGate') {
    const index = dialog.querySelector('[data-feature]').dataset.feature
    handlers.features()
    dialog.querySelector('.featureCard[data-idx="' + index + '"]').focus()
    return
  }
  if ((modal === 'unlocks' || modal === 'reveal') && unlockOrigin) {
    const {row,value} = unlockOrigin
    picker(row)
    dialog.querySelector('.card[data-value="' + value + '"]').focus()
    return
  }
  if (modal === 'issue' || modal === 'unlocks' || modal === 'reveal') return handlers.press()
  if (page === 'pause') {
    if (modal === 'pause' || (modal === 'map' && directMap)) resume()
    else pauseMenu()
  } else if (page === 'home') {
    hide()
    if (padActive) focusSetup()
  }
}
const option = (action, text, aside = '', active = false, attr = '') =>
  `<button class="option${active ? ' active' : ''}" data-action="${action}" ${attr}>${text}<small>${aside}</small></button>`
const stat = (label, text, current = false) => `<div class="stat"${current ? ' aria-current="true"' : ''}>${label}<b>${text}</b></div>`
function picker(i) {
  modal = 'picker'
  const cards = names[i]
    .map((name, j) =>
      i === 2
        ? option('set', name, j ? 'Unlimited' : '02:00', choices[i] === j, `data-idx="2" data-value="${j}"`)
        : `<button class="card ${press.locked(i,j)?'locked':''} ${choices[i] === j ? 'selected' : ''}" data-action="set" data-idx="${i}" data-value="${j}">${photo(i, j, true)}${i === 1 ? occupancy(j) : `<i class="proBoard" aria-hidden="true" style="--deck:${j*25}%"></i>`}<div class="check">${icon('Check')}</div><strong>${name}</strong><small>${stats[i][j]}</small><span>${press.locked(i,j) || (i === 0 ? '★ ' + specials[j] : 'Best &nbsp; ' + fmt(records[choices[2]][j]))}</span></button>`,
    )
    .join('')
  show(
    'Select ' + labels[i],
    '<div class="' + (i === 2 ? 'options' : i === 1 ? 'cards locations' : 'cards') + '">' + cards + '</div>',
    i === 2,
  )
  if (i === 1 && onlineAvailable) showPresence(counts)
}
function scores(global = false) {
  modal = 'scores'
  const tabs = leaderboardAvailable ? `
    <div class="tabs scoreTabs">
      <button data-action="records" class="${global ? '' : 'active'}" aria-pressed="${!global}">This device</button>
      <button data-action="global" class="${global ? 'active' : ''}" aria-pressed="${global}">Global · Top 25</button>
    </div>` : ''
  const local = '<div class="leaderboard">' + names[1].map((name,i) =>
    stat(name,fmt(records[choices[2]][i]),i===choices[1])).join('') + '</div>'
  const board = '<p class="scoreNote" role="status">Loading scores…</p><ol class="leaderboard globalScores"></ol>'
  show('High scores', tabs + (global ? board : local), true, global ? '2 Min Session' : names[2][choices[2]])
  if (global) loadScores(dialog.querySelector('.globalScores'), dialog.querySelector('.scoreNote'))
}
function guide(tab = padActive ? 2 : touchMode ? 3 : 0) {
  modal = 'guide'
  const controls = [
    ['Push / Brake', 'W', 'S'],
    ['Steer / Spin / Balance', 'A', 'D'],
    ['Ollie · hold & release', 'Space'],
    ['Flip', 'J'],
    ['Grab', 'K'],
    ['Grind · hold + direction', 'L'],
    ['Manual · hold', 'I'],
    [specials[choices[0]] + ' · full meter', 'U'],
    ['Reset position', 'R'],
    ['Retry last drop-in · Free Skate', 'T'],
    ['Park map / Fast travel', 'M'],
    ['Pause', 'Esc'],
  ]
  let body =
    '<div class="tabs">' +
    ['Keyboard', 'Trick list', 'Gamepad', 'Touch']
      .map(
        (t, i) =>
          `<button class="${tab === i ? 'active' : ''}" data-action="tab" data-idx="${i}">${t}</button>`,
      )
      .join('') +
    '</div>'
  if (tab === 0 || tab === 2) {
    const pad = [
      ['↑', '↓'],
      ['←', '→'],
      ['A'],
      ['X'],
      ['B'],
      ['Y'],
      ['LB'],
      ['RB'],
      ['View'],
      ['L3'],
      ['R3'],
      ['Menu'],
    ]
    if (tab === 2) body +=
      '<p class="padHelp"><strong id="padHelpStatus">' + $('controllerStatus').textContent + '</strong> · ' +
      '<span class="padSetup">Connect your Xbox controller by USB or Bluetooth. </span>' +
      'Use the left stick or D-pad to move, A to select and B to go back. On the home screen, X opens Controls, Y shows scores and Menu opens Radio.</p>'
    body +=
      '<div class="grid">' +
      controls
        .map(
          ([name, ...codes], i) =>
            `<div class="key">${name}<div>${(tab ? pad[i] : codes).map((c) => '<kbd>' + c + '</kbd>').join('')}</div></div>`,
        )
        .join('') +
      '</div><p>' +
      (tab ? 'L3 and R3 mean click the left and right sticks. LT dismisses the combo tip.' : 'Arrow keys also move. Press C for photo mode.') +
      ' Tap Flip or Grab to jump straight into a trick. Add a direction for variations.</p>'
  } else if (tab === 1) {
    body +=
      '<table><thead><tr><th>Direction</th><th>Flip</th><th>Grab</th><th>Grind</th></tr></thead><tbody>' +
      [
        ['Neutral', 'Kickflip', 'Indy', '50-50'],
        ['↑', 'Heelflip', 'Nosegrab', 'Nosegrind'],
        ['↓', 'Pop Shove-It', 'Tailgrab', '5-0'],
        ['←', 'Hardflip', 'Melon', 'Boardslide'],
        ['→', 'Varial Flip', 'Method', 'Lipslide'],
        ['↑ + ←', 'Hardflip', 'Melon', 'Left Edge'],
        ['↑ + →', 'Varial Flip', 'Method', 'Right Edge'],
      ]
        .map((row) => '<tr>' + row.map((col) => '<td>' + col + '</td>').join('') + '</tr>')
        .join('') +
      '</tbody></table><p>Hold Up with Manual for a nose manual. Spin left or right in the air and straighten the board before landing.</p>'
  } else
    body +=
      '<p>Drag the left joystick up to push, down to brake, or sideways to steer. Release to coast. Hold Ollie and release to jump. Tap Flip or Grab to pop a trick. Hold Grind as you roll up to a rail.</p><p>Hold Manual as you land to keep your combo going. Nudge the joystick left or right to balance. Tap the star when your special meter fills. Tap the map to travel.</p>'
  show(
    'Controls',
    body +
      '<p><strong>After Hours</strong> · Pause for Cover Shots, camera settings and Pocket Filmer (F). In Free Skate, press Q or RT while rolling to mark your approach, then T or L3 to retry. In the filmer use ← / → to scrub, ↑ / ↓ to select and A to confirm. Skate doubles to follow your last take. Match a trick nearby and bank it for 750.</p>' +
      '<p><strong>Darkslide</strong> · Hold Grind and Flip together at a rail. Let go of Grind to turn the board back over. <strong>Wallride</strong> · Jump at a shallow angle along a mural and hold Grind. Release to wallie, then catch the high rail.</p>' +
      '<p><strong>Big air</strong> · Build speed across the halfpipe. Hold Ollie up the wall or ramp to launch at the lip. Hold Grab in the air and steer to spin. Tap Flip or a charged Special during the grab to chain tricks. Release steering to line up the landing.</p>' +
      '<p><strong>First 3× combo</strong> · Flip, hold Manual as you land, then tap Grab. Release Manual during the grab and ride away. A fresh jump from flat ground banks the previous line.</p>' +
      '<p>After fast travel in Free Skate, pause and choose Retry last drop-in to practise the same line. You keep banked points and discoveries.</p>' +
      '<p><strong>Grinds</strong> · Line up and hold Grind. Use ↑ for the front truck, ↓ for the back, or ← / → to slide across the middle. Hold ↑ with ← or → for the left or right edge. No direction gives a 50-50.</p>' +
      '<p>You can also pick a direction just after a 50-50 starts. Keep holding Grind, release the direction, then tap left or right to balance. Steer as you let go of Grind to pick your landing side.</p>' +
      '<p>Try the tables at the picnic plaza or fountain. Smash the lightning-bolt crates in striped loading bays. Two shuttered entrances per park hide secret rooms behind crates. Ollie through the glass from inside to open a shortcut.</p>' +
      '<p>Coast, ollie or trick up a bowl or halfpipe wall to turn back in. Hold Push without jumping to fly out. Follow the painted arrows into the vertical loop. Hit the car, roof and mega jumps head-on for gap bonuses. Link tricks with manuals and grinds. Ride away to bank your combo and fill the special meter. Each spot has a star worth 500 points and a goal worth 1,000. Every fifth star adds 2,500 bonus points. Travel resets your active combo.</p>',
  )
}
function updateTrack() {
  if (modal !== 'sound') return
  const { title, artist, source } = radio.track()
  $('trackTitle').textContent = title
  $('trackArtist').textContent = artist
  $('trackSource').href = source
  $('trackSource').setAttribute('aria-label', title + ' on Free Music Archive (opens in a new tab)')
}
radio.onChange = updateTrack
function soundMenu() {
  modal = 'sound'
  const stations = ['Punk rock', 'Hip-hop'].map((name, i) =>
    `<button class="station" data-action="station" data-idx="${i}" aria-pressed="${station === i}">
      ${icon(i ? 'Disc3' : 'Guitar')}${name}${station === i ? icon('Check') : ''}
    </button>`,
  )
  show(
    'Hard Flip FM',
    `<div class="stations">${stations.join('')}</div>
    <div class="nowPlaying">
      <div aria-live="polite" aria-atomic="true"><small>${musicOn ? 'Now playing' : 'Music off'}</small>
        <strong id="trackTitle"></strong><span id="trackArtist"></span></div>
      <button data-action="skip" aria-label="Next track" title="Next track">${icon('SkipForward')}</button>
    </div>` +
      '<div class="options">' +
      option('music', 'Music', musicOn ? 'On' : 'Off', false, `aria-pressed="${musicOn}"`) +
      option('sfx', 'Effects', soundOn ? 'On' : 'Off', false, `aria-pressed="${soundOn}"`) +
      `</div>
      <div class="trackCredit">Radio edit ·
        <a id="trackSource" target="_blank" rel="noopener noreferrer">Source</a> ·
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer"
          aria-label="Creative Commons Attribution 4.0 (opens in a new tab)">CC BY 4.0</a>
      </div>`,
    true,
    'Sound',
  )
  updateTrack()
  dialog.querySelector('.station[aria-pressed=true]').focus({ preventScroll: true })
  radio.play()
}
function clearKeys() {
  // Clearing a held ollie on pause, in the map or in photo mode isn't a jump.
  engine?.cancelCharge()
  keys.clear()
  taps.clear()
  touch.clear()
}
function disconnect() {
  drawGuests([])
  leavePark()
}
function pauseHints() {
  if (padActive) return { resume:'Menu', marker:'RT', retry:'L3', map:'R3', photo:'', film:'', reset:'View' }
  return { resume:'Esc', marker:touchMode?'':'Q', retry:touchMode?'':'T', map:'M', photo:'C', film:'F', reset:'R' }
}
function pauseMenu() {
  const hints = pauseHints()
  if (page === 'play') {
    if (onlineAvailable) parkMap.snapshot(engine.peerMarkers())
    disconnect()
    page = 'pause'
    clearKeys()
    audio.stop()
  }
  modal = 'pause'
  show(
    'Paused',
    (lostPad ? '<div class="padLost" role="status">Controller disconnected · Press a button to reconnect</div>' : '') +
    '<div class="options">' +
      option('resume', 'Resume', hints.resume, true) +
      (choices[2] ? option('marker','Set session marker',hints.marker) : '') +
      (lastDrop || engine.state.marker ? option('retry', engine.state.marker ? 'Retry marker' : 'Retry last drop-in', hints.retry) : '') +
      option('map', 'Park map', hints.map) +
      option('photo', 'Photo mode', hints.photo) +
      option('film','Pocket filmer',hints.film) +
      option('press','Cover shots',press.covers.filter(Boolean).length+' / '+issues.length) +
      option('camera','Camera & vibration') +
      option('guide', 'Controls') +
      option('sound', 'Sound & radio') +
      (onlineAvailable ? option('online', 'Multiplayer',
        `<span>${onlineEnabled ? 'Online' : 'Solo'}</span><b data-total hidden></b>`, false,
        `aria-pressed="${onlineEnabled}"`) : '') +
      option('reset', 'Reset position', hints.reset) +
      option('start', 'Restart run') +
      option('end', 'End run') +
      '</div>',
    true,
    names[1][choices[1]] + occupancy(choices[1]),
  )
  syncPresence()
}
function resume() {
  lostPad = false
  hide()
  document.activeElement?.blur()
  page = 'play'
  syncPresence()
  if (document.hidden) return pauseMenu()
  if (onlineAvailable) joinPark(engine, choices[1], choices[0], parkStatus)
  // A queued frame may predate resume or include the first shader compilation.
  // Use the first fresh presentation timestamp as the new clock origin.
  timestamp = null
  resumeTime = performance.now()
  radio.play()
}
function home() {
  disconnect()
  hide()
  engine?.dispose()
  engine = parkMap = lastDrop = null
  page = 'home'
  lostPad = false
  if (previousSetup) {
    choices.splice(0, 3, ...previousSetup)
    previousSetup = featuredType = assignment = null
  }
  $('home').hidden = false
  $('game').hidden = true
  cursor = 3
  drawMenu()
}
function finish() {
  disconnect()
  clearKeys()
  audio.stop()
  audio.effect(engine.state.score > previousBest ? 'record' : 'finish')
  page = 'end'
  syncPresence()
  showResults()
}
function showResults(posting = false) {
  modal = 'end'
  const s = engine.state
  const canShare = leaderboardAvailable && choices[2] === 0 && seconds <= 0 && s.score > 0 && !posting
  show(
    s.score > previousBest ? 'New high score!' : 'Run complete',
    (posting ? '<p role="status" class="scoreNote postingScore">Publishing score…</p>' : '') +
      stat('Score', fmt(s.score)) +
      stat('Best combo', fmt(s.bestCombo)) +
      stat('Tricks landed', s.landed) +
      stat('Stars collected', s.stars + ' / 25') +
      stat('Spots visited', s.visited.size + ' / 25') +
      stat('Secret rooms', s.discovered.size + ' / ' + engine.park.props.rooms.length) +
      stat('Goals cleared', s.cleared.size + ' / 25') +
      stat('Bails', s.bails) +
      '<div class="options">' +
      option('start', 'Skate again', padActive ? 'A' : 'Enter', true) +
      option('home', 'Main menu') +
      (canShare ? option('shareScore', 'Share score', 'Global') : '') +
      '</div>',
    true,
    names[0][choices[0]] + ' / ' + names[1][choices[1]],
    false,
  )
}
function shareScore() {
  modal = 'shareScore'
  const s = engine.state
  show(
    'Share score',
    '<div class="scoreReview">' +
      option('shuffleAlias', '<span aria-live="polite">' + alias() + '</span>', 'New alias') +
      stat('Score', fmt(s.score)) +
      stat('Best combo', fmt(s.bestCombo)) +
      stat('Tricks landed', s.landed) +
      '<p class="scoreNote">Publishing makes this alias, these stats and today’s UTC date public on the global board for up to 365 days.</p>' +
      '<div class="options">' +
      option('close', 'Keep local', '', true) +
      option('publishScore', 'Publish publicly') +
      '</div></div>',
    true,
    '2 Min Session',
  )
}
async function start() {
  if (page === 'loading') return
  disconnect()
  clearKeys()
  lostPad = false
  page = 'loading'
  syncPresence()
  modal = 'loading'
  show(names[1][choices[1]], '<div class="loading"></div>', true, 'Dropping in…', false)
  try {
    const [{ createSession }, mapArt] = await Promise.all([import('./session.js'), loadMap(choices[1])])
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    engine?.dispose()
    engine = null
    engine = await createSession($('world'), choices, event, featuredType, press)
    if (assignment !== undefined && assignment !== null) {
      engine.park.spawn = engine.park.spots[issues[assignment][2]].spawn
      engine.resetPosition(engine.park.spawn)
    }
    qualityUntil = lineStart = 0
    printing = false
    if (distance !== 1 || reduced) engine.setCameraOptions(distance,reduced)
    parkMap = createMap(engine.park, engine.state, mapArt)
    previousBest = best()
    lastDrop = assignment != null ? engine.park.spots[issues[assignment][2]]
      : featuredType ? engine.park.spots[featuredSpot(choices[1], featuredType)] : null
    $('home').hidden = true
    $('game').hidden = false
    drawTips()
    seconds = 120
    lastClock = ''
    bankUntil = 0
    lastCombo = ''
    $('combo').innerHTML = ''
    banner(assignment != null ? issues[assignment][3] : names[1][choices[1]], assignment != null ? 4 : 1.7)
    updateHUD()
    if (lostPad) {
      page = 'play'
      pauseMenu()
    } else {
      resume()
      audio.effect('start')
    }
  } catch (err) {
    console.error(err)
    home()
    show(
      'Couldn’t drop in',
      '<p>Check that WebGL 2 and hardware acceleration are enabled, then reload this page.</p>',
      true,
    )
  }
}
let photoKey, bonusVolume = false, lastIssue, unlockOrigin
function publish(canvas) {
  const [r,i] = choices
  return press.publish(i, printIssue(canvas,i,names[0][r],names[1][i]))
}
function printLine() {
  printing = false
  const film = engine.film
  const rank = f => (f.p.trick ? 4 : 0) + (f.p.mode === 'air' ? 2 : 0) +
    Math.min(1,f.p.clearance) - Math.abs(f.p.trickProgress-.5)
  let best = film.frames.length-1
  for (const [i,f] of film.frames.entries()) {
    if (f.p.time >= lineStart-1.4 && rank(f)>rank(film.frames[best])) best=i
  }
  film.enter()
  let saved
  try { saved = publish(film.show(best,2)) } finally { film.leave() }
  if (!saved) return banner('Temporary cover · Save before leaving', 4)
  banner(choices[1]<6 && press.foldout ? 'The Foldout unlocked!' : 'Cover printed · '+issues[choices[1]][0], 3)
}
const handlers = {
  volume: () => { bonusVolume = !bonusVolume; lastIssue = undefined; handlers.press() },
  press: () => {
    if (modal === 'pause') {
      lastIssue = choices[1]
      bonusVolume = lastIssue >= 6
    } else if (modal === 'featureGate' || (modal === 'unlocks' && unlockOrigin)) {
      bonusVolume = false
      lastIssue = undefined
    }
    modal = 'press'
    show(bonusVolume?'Bonus issues':'Cover shots',rack(press,bonusVolume),false,'After Hours   /   '+press.covers.filter(Boolean).length+' of '+issues.length+' in print')
    const cards = [...dialog.querySelectorAll('.rack button')]
    const selected = cards.find(b => +b.dataset.idx === lastIssue) ||
      cards.find(b => !press.covers[+b.dataset.idx] && !press.locked(1,+b.dataset.idx)) || cards[0]
    selected.focus({preventScroll:true})
    if (padActive || selected.matches(':focus-visible')) selected.scrollIntoView({block:'nearest'})
  },
  issue: i => {
    lastIssue = i
    modal = 'issue'
    show(issues[i][0], briefing(press,i,page==='home'),false,'Issue '+String(i+1).padStart(2,'0')+'   /   '+names[1][i])
    if (padActive) dialog.querySelector('.briefing button').focus()
  },
  saveIssue: i => {
    const link = document.createElement('a')
    link.download = 'Hard-Flip-'+String(i+1).padStart(2,'0')+(press.covers[i].startsWith('data:image/png')?'.png':'.webp')
    link.href = press.covers[i]
    link.click()
  },
  unlocks: (row, button) => {
    if (modal !== 'reveal') unlockOrigin = modal === 'picker' ? {row, value:button.dataset.value} : null
    modal = 'unlocks'
    show('Darkroom',
      stat('Luz',press.luz?'Unlocked':'The night shift')+
      '<p>'+(press.shifts[0]?'✓ ':'')+'Bellwood High · Bank a grind inside a secret room.</p>'+
      '<p>'+(press.shifts[1]?'✓ ':'')+'Freight 88 · Ollie through a secret room window.</p>'+
      stat('Echo',press.echo?'Unlocked':press.negatives.filter(Boolean).length+' / 6 negatives')+
      '<p>Collect the glowing film strip in each issue’s hidden room, then develop the set here.</p>'+
      (press.negatives.every(Boolean)&&!press.echo?option('develop','Develop negatives','★ Echo',true):'')+
      stat('The Foldout',press.foldout?'Unlocked':'Print issues 01–06')+
      '<p>Pick a cover for directions and a shortcut to its assignment.</p>'+option('press','All issues'),true,'After Hours / Unlocks')
  },
  develop: () => {
    press.develop()
    if (!press.echo) return
    modal = 'reveal'
    show('Echo','<div class="briefing"><img class="developed" src="'+portraits['./maps/rider4.webp']+'" alt="Echo"><div>'+
      '<h3>Silver Ghost / Afterimage</h3><p>The same face is hiding in all six shots. It’s Ellis Vega, the night photographer who skated every line before the crew arrived.</p>'+
      '<p>Echo is now in your skater lineup. Fill the special meter to leave a sequence of frozen silhouettes.</p>'+
      option('unlocks','Darkroom','✓ Unlocked',true)+'</div></div>',false,'Film developed   /   06 of 06')
  },
  assignment: i => {
    previousSetup = choices.slice()
    choices[1] = assignment = i
    choices[2] = 1
    start()
  },
  camera: () => {
    modal = 'camera'
    show('Ride settings','<div class="options">'+
      option('distance','Camera distance',Math.round(distance*100)+'%')+
      option('motion','Reduced motion',reduced?'On':'Off')+
      option('rumble','Controller vibration',vibration?'On':'Off')+
      option('close','Back')+'</div>',true,'Camera & vibration')
  },
  distance: () => { distance = distance >= 1.5 ? .75 : distance + .25; save('distance',distance); tune('distance') },
  motion: () => { reduced=!reduced; save('reduced',reduced); tune('motion') },
  rumble: () => { vibration=!vibration; save('vibration',vibration); tune('rumble') },
  marker: () => {
    if (!choices[2]) return
    const ok = engine.setMarker()
    banner(ok ? (touchMode && !padActive ? 'Marker set' : 'Marker set · '+(padActive?'L3':'T')+' to retry') : 'Set marker while rolling',1.8)
    if (page==='pause') resume()
  },
  film: () => {
    disconnect()
    clearKeys()
    audio.stop()
    hide()
    page='film'
    syncPresence()
    const back = (doubles) => {
      if (doubles) {
        bankUntil = qualityUntil = 0
        lastCombo = ''
        banner('Doubles · Match a trick',2)
      }
      resume()
    }
    photoKey=engine.openFilmer(engine,back,choices[2],press.covers[choices[1]] ? publish : null)
  },
  photo: () => {
    disconnect()
    clearKeys()
    audio.stop()
    hide()
    page = 'photo'
    syncPresence()
    photoKey = openPhoto(engine, resume)
  },
  features: () => {
    // A browser history jump to #features can replace the preview directly.
    if (modal === 'sound') radio.stop()
    modal = 'features'
    show('Pick a feature', featureGallery(names[1],press), false, `Free skate · ${highlights.length} features`)
    loadFeatureSheets()
    dialog.querySelector('.featureCard').focus({preventScroll:true})
  },
  dropIn: (i) => {
    const [type, park] = highlights[i]
    if (press.locked(1,park)) {
      modal = 'featureGate'
      show(issues[park][0], '<div data-feature="'+i+'">'+briefing(press,park,false)+'</div>', false,
        'Issue ' + String(park+1).padStart(2,'0') + '   /   ' + names[1][park])
      dialog.querySelector('[data-action="press"]').focus({preventScroll:true})
      return
    }
    featuredType = type
    previousSetup = choices.slice()
    choices[1] = park
    choices[2] = 1
    start()
  },
  choose: picker,
  change: (i, b) => change(i, +b.dataset.step),
  set: (i, b) => {
    if (press.locked(i,+b.dataset.value)) return handlers.unlocks(i,b)
    change(i, +b.dataset.value - choices[i])
    close()
  },
  close,
  start,
  home,
  records: () => scores(),
  global: () => scores(true),
  shareScore,
  shuffleAlias: (_, button) => {
    const name = button.querySelector('span')
    name.textContent = alias(name.textContent)
  },
  publishScore: () => {
    if (modal !== 'shareScore') return
    const player = dialog.querySelector('[data-action=shuffleAlias] span').textContent
    // Replace the confirmation before sending. Never automatically retry a public write.
    showResults(true)
    publishScore(dialog.querySelector('.scoreNote'), player, engine.state)
  },
  guide: () => guide(),
  controller: () => guide(2),
  tab: guide,
  pause: pauseMenu,
  map: () => {
    if (modal === 'map' || modal === 'features') return close()
    if (page === 'home' && !dialog.open) return handlers.features()
    if (page !== 'play' && modal !== 'pause') return
    directMap = page === 'play'
    if (directMap) pauseMenu()
    modal = 'map'
    parkMap.open(show, names[1][choices[1]], padActive, touchMode)
  },
  spot: (i) => parkMap.select(i),
  layer: (i) => parkMap.layer(i),
  travel: (i) => {
    const destination = engine.park.spots[i]
    if (choices[2] === 1) lastDrop = destination
    engine.state.marker = null
    reset(destination.spawn)
    banner(destination.name, 1.1)
    updateHUD()
    resume()
  },
  retryMarker: () => { if (page==='play' && engine.state.marker) handlers.retry() },
  retry: () => {
    const marker = engine.state.marker
    if (!lastDrop && !marker) return
    clearKeys()
    reset(marker || lastDrop.spawn)
    banner(marker ? 'Session marker' : lastDrop.name, 1.1)
    updateHUD()
    if (page === 'pause') resume()
  },
  dismiss: () => {
    showCoach = false
    $('coach').hidden = true
  },
  resume,
  pauseGuide: () => {
    pauseMenu()
    guide()
  },
  end: finish,
  reset: () => {
    reset()
    resume()
  },
  sound: soundMenu,
  online: () => {
    setOnline(!onlineEnabled)
    syncOnline()
  },
  station: (i) => {
    station = i
    save('station', station)
    syncSound()
  },
  skip: radio.skip,
  music: () => {
    musicOn = !musicOn
    save('music', musicOn)
    syncSound('music')
  },
  sfx: () => {
    soundOn = !soundOn
    save('sound', soundOn)
    syncSound('sfx')
  },
  fullscreen: async () => {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  },
}
function tune(action) {
  engine.setCameraOptions(distance,reduced)
  handlers.camera()
  dialog.querySelector('[data-action="'+action+'"]').focus()
}
function syncSound(action) {
  audio.configure(soundOn)
  radio.configure(musicOn, station)
  soundIcon()
  soundMenu()
  if (action) dialog.querySelector('[data-action="' + action + '"]').focus()
}
document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]')
  if (btn) {
    if (btn.dataset.action === 'choose') cursor = +btn.dataset.idx
    audio.unlock()
    handlers[btn.dataset.action]?.(+btn.dataset.idx, btn)
    audio.effect('click')
  } else if (e.target === dialog) close()
})
dialog.addEventListener('cancel', (e) => {
  e.preventDefault()
  close()
})
document.addEventListener('fullscreenchange', () => {
  document.querySelector('.full').innerHTML = icon(document.fullscreenElement ? 'Minimize' : 'Maximize')
  icons()
})
document.querySelector('.full').hidden = !document.fullscreenEnabled
audio.configure(soundOn)
radio.configure(musicOn, station)
drawMenu()

let bankUntil = 0,
  bannerUntil = 0,
  lastCombo = ''
function banner(text, t) {
  bannerUntil = engine.state.time + t
  $('banner').classList.toggle('long',text.length > 19)
  $('banner').textContent = text
}
function reset(target) {
  qualityUntil = 0
  engine.resetPosition(target || (assignment!=null ? engine.park.spawn : undefined))
  bankUntil = 0
  lastCombo = ''
  banner('Back on deck', 0.8)
}
function trickList(list) {
  const recent = list.slice(-2).join(' + ')
  if (list.length<=2) return recent
  const prefix = (list.length > 5 ? '… + ' : '') + list.slice(-5,-2).join(' + ')
  return '<i class="earlier">'+prefix+' + </i><i class="earlierCount">+'+(list.length-2)+' · </i>'+recent
}
function event(name, detail) {
  const s = engine.state
  const i = choices[1]
  if (name === 'land' && detail.quality) {
    qualityUntil = s.time+.88
    $('quality').textContent = detail.quality
    if (vibration && padActive && actuator?.playEffect) {
      try {
        actuator.playEffect('dual-rumble',{duration:detail.quality==='Bolts'?60:175,
          strongMagnitude:Math.min(1,detail.impact*.8),weakMagnitude:detail.quality === 'Bolts' ? .2 : .7})?.catch(()=>{})
      } catch {}
    }
  }
  if (name==='trick' && s.tricks.length===1 && !printing) lineStart=s.time
  if (name==='bank') {
    engine.film.bank()
    if (!press.covers[i] && earnsIssue(i,engine.park,s)) printing = true
  }
  if (name==='negative') {
    press.collect(i)
    banner(press.negatives.every(Boolean)?'Develop your film in Darkroom':'Negative found · '+press.negatives.filter(Boolean).length+' / 6',2)
    audio.effect('pickup',{},s)
  }
  if (name==='doubles') banner('Doubles +750',1.8)
  if (name !== 'bail' || !detail.airborne)
    audio.effect(name === 'fallImpact' ? 'bail' : name, detail, s)
  if (name === 'bank' || name === 'bail') {
    const failed = name === 'bail'
    bankUntil = s.time + (failed ? 1.8 : 1.4)
    $('combo').className = failed ? 'bail' : 'bank'
    $('combo').innerHTML =
      '<b>' +
      (failed ? 'Bail!' : '+' + fmt(detail.points)) +
      '</b><span>' +
      (failed ? detail.reason : trickList(detail.tricks)) +
      '</span>'
    lastCombo = ''
  }
  if (name === 'goal') {
    banner('Goal cleared +1,000', 1.4)
    if (detail.spot === 12 && choices[1] < 3) {
      save('comboLearned', true)
      showCoach = false
      if (!$('coach').hidden) {
        coachFading = true
        $('coach').animate([{ opacity: 1 }, { opacity: 0 }], 200).onfinish = () => {
          coachFading = false
          $('coach').hidden = true
        }
      }
    }
  }
  if (name === 'pickup') banner((s.stars === 25 ? 'All stars!' : '★') + ' +' + fmt(detail.points), 1)
  if (name === 'crate') banner('Crate smash +' + fmt(detail.points), 0.75)
  if (name === 'glass') banner('Glass break +' + fmt(detail.points), 1.2)
  if (name === 'secret') banner(detail.name + ' +' + fmt(detail.points), 1.5)
  if (['bank', 'pickup', 'crate', 'glass', 'secret'].includes(name)) {
    if (s.score > best()) {
      if (previousBest > 0 && best() === previousBest) audio.effect('personalBest')
      records[choices[2]][choices[1]] = s.score
      save('scores', records)
    }
  }
  if (name === 'ready') banner('Special ready!', 1.2)
  if ((i===3 && name==='bank' && [...s.grindRails].some(r=>engine.park.props.indoorRails.has(r))) ||
      (i===4 && name==='glass')) {
    if (!press.shifts[i-3]) {
      press.shift(i)
      banner(press.luz?'Luz unlocked!':'Night shift · 1 / 2',2.6)
    }
  }
}
let coachInput = ''
function updateCoach(s) {
  if (coachFading) return
  const coach = $('coach')
  const visible = showCoach && choices[1] < 3 && !featuredType && spotAt(s.x, s.z) === 12 && !s.room && s.mode !== 'bail'
  if (coach.hidden === visible) coach.hidden = !visible
  const hideTips = visible || (touchMode && !padActive)
  if ($('tips').hidden !== hideTips) $('tips').hidden = hideTips
  if (!visible) return
  const input = padActive ? 'pad' : touchMode ? 'touch' : 'keys'
  if (input !== coachInput) {
    coachInput = input
    const [flip, manual, grab] = padActive ? ['X', 'LB', 'B'] : ['J', 'I', 'K']
    const steps = input === 'touch'
      ? ['Tap Flip', 'Hold Manual as you land', 'Tap Grab', 'Release Manual']
      : [`<kbd>${flip}</kbd>Flip`, `Hold <kbd>${manual}</kbd>as you land`, `<kbd>${grab}</kbd>Grab`, `Release <kbd>${manual}</kbd>`]
    $('steps').innerHTML = steps.map((text) => '<span>' + text + '</span>').join('')
    coach.querySelector('button').textContent = padActive ? 'LT ×' : '×'
  }
  const step = s.multiplier >= 3 ? 3 : s.mode === 'manual' ? 2 : s.combo ? 1 : 0
  if (coach.dataset.step !== String(step)) coach.dataset.step = step
}
function updateHUD() {
  const markers = onlineAvailable ? engine.peerMarkers() : []
  parkMap.update(padActive, touchMode, markers)
  drawGuests(markers)
  const s = engine.state
  const clock = choices[2]
    ? 'Free skate'
    : seconds <= 0
      ? 'Last combo'
      : Math.floor(Math.ceil(seconds) / 60) + ':' + String(Math.ceil(seconds) % 60).padStart(2, '0')
  if (clock !== lastClock) {
    $('clock').textContent = lastClock = clock
    $('clock').classList.toggle('red', seconds <= 10)
    if (seconds <= 10) audio.effect('tick')
  }
  if ($('score').textContent !== fmt(s.score)) $('score').textContent = fmt(s.score)
  $('specialFill').style.transform = 'scaleX(' + s.special + ')'
  $('specialFill').parentNode.classList.toggle('ready', s.special >= 1)
  const specialLabel =
    s.special >= 1 ? (padActive ? 'RB' : touchMode ? '★' : 'U') + ' · ' + specials[choices[0]] : 'Special'
  if ($('specialText').textContent !== specialLabel) $('specialText').textContent = specialLabel
  $('banner').hidden = s.time > bannerUntil
  $('quality').hidden = s.time >= qualityUntil || s.mode==='bail'
  $('markerRetry').hidden = !touchMode || padActive || !s.marker
  const stars = $('stars').querySelector('b')
  if (stars.textContent !== s.stars + ' / 25') stars.textContent = s.stars + ' / 25'
  const active = s.combo > 0
  $('combo').hidden = !active && s.time >= bankUntil
  const comboKey = s.combo + '/' + s.tricks.at(-1)
  if (active && lastCombo !== comboKey) {
    $('combo').className = ''
    $('combo').innerHTML =
      '<b>' + fmt(s.base) + ' <em>× ' + s.multiplier + '</em></b><span>' + trickList(s.tricks) + '</span>'
    lastCombo = comboKey
  }
  const meter = $('meter')
  meter.hidden = s.mode !== 'manual' && s.mode !== 'grind' && !s.charge
  meter.classList.toggle('charging', !!s.charge)
  if (!meter.hidden) {
    meter.querySelector('i').style.left = 100 * (s.charge || (s.balance + 1) * 0.5) + '%'
    meter.querySelector('span').textContent = s.charge ? 'Ollie' : 'Balance'
  }
  updateCoach(s)
}
let touchMode = matchMedia('(pointer:coarse)').matches
const touch = bindTouch($('touch'), () => page === 'play')
$('touch').hidden = !touchMode
window.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'touch') {
    touchMode = true
    usePad(false)
    $('touch').hidden = false
  }
})
function navigate(code) {
  const grid = dialog.open && dialog.querySelector('.cards,.rack,.options:has([data-action=resume])')
  const stride = grid && ['ArrowUp', 'ArrowDown'].includes(code)
    ? getComputedStyle(grid).gridTemplateColumns.split(' ').length : 1
  const delta = ['ArrowUp', 'ArrowLeft'].includes(code) ? -stride : stride
  if (dialog.open) {
    if (code === 'Escape') {
      close()
      return
    }
    if (modal === 'scores' && (code === 'ArrowUp' || code === 'ArrowDown')) {
      dialog.querySelector('.panel').scrollBy(0, code === 'ArrowUp' ? -150 : 150)
      return
    }
    if (modal === 'map' && parkMap.navigate(code)) return
    if (modal === 'features' && navigateGallery(code)) return
    const buttons = [...dialog.querySelectorAll('button:not(.close)')]
    if (code === 'Enter') {
      ;(dialog.querySelector('button:focus, a:focus') || buttons[0])?.click()
      return
    }
    if (!buttons.length && (code === 'ArrowUp' || code === 'ArrowDown')) {
      dialog.querySelector('.panel').scrollBy(0,code === 'ArrowUp' ? -150 : 150)
      return
    }
    if (buttons.length && code.startsWith('Arrow')) {
      const index = buttons.indexOf(document.activeElement)
      // Keep vertical moves in their column, including an incomplete last row.
      if (stride>1 && index>=0 && grid.classList.contains('cards')) {
        const column = index % stride
        const last = column + Math.floor((buttons.length-1-column)/stride)*stride
        const next = index + delta
        buttons[next<0 ? last : next>last ? column : next].focus()
      } else buttons[index < 0 ? 0 : (index + buttons.length + delta) % buttons.length].focus()
    }
    return
  }
  if (page !== 'home') return
  if (code === 'Enter' || code === 'Space') {
    const focused = document.activeElement
    if (!padActive && focused.tagName === 'BUTTON' && focused.matches(':focus-visible')) focused.click()
    else if (cursor === 3) start()
    else picker(cursor)
    return
  }
  if (code === 'ArrowDown' || code === 'ArrowUp') cursor = (cursor + delta + 4) % 4
  else if (code === 'ArrowLeft' || code === 'ArrowRight') {
    if (cursor === 3) cursor = 0
    change(cursor, delta)
  } else return
  audio.effect('click')
  focusSetup()
}
function focusSetup() {
  const next = cursor === 3 ? document.querySelector('.play') : document.querySelectorAll('.pick')[cursor]
  next.focus()
}
window.addEventListener('keydown', (e) => {
  const code = e.code
  if (e.ctrlKey || e.altKey || e.metaKey || code === 'Tab') return
  usePad(false)
  audio.unlock()
  if (page === 'film') {
    e.preventDefault()
    if (!e.repeat || code.startsWith('Arrow')) photoKey(code)
    return
  }
  if (page === 'photo') {
    if (!e.repeat) photoKey(code)
    return
  }
  if (code === 'KeyQ' && !e.repeat && (page==='play'||modal==='pause')) return handlers.marker()
  if (code === 'KeyF' && !e.repeat && (page==='play'||modal==='pause')) return handlers.film()
  if (code === 'KeyC' && !e.repeat && (page === 'play' || modal === 'pause')) return handlers.photo()
  if (code === 'KeyM' && !e.repeat) return handlers.map()
  if (modal === 'map' && code === 'KeyE' && !e.repeat) return parkMap.layer()
  if ((page === 'play' || modal === 'pause') && code === 'KeyT' && !e.repeat) return handlers.retry()
  if (page === 'pause' && modal === 'pause' && code === 'KeyR') {
    reset()
    resume()
    return
  }
  if (page === 'play') {
    e.preventDefault()
    if (e.repeat) return
    if (['Escape', 'KeyP'].includes(code)) pauseMenu()
    else if (code === 'KeyH' && !$('coach').hidden) handlers.dismiss()
    else if (code === 'KeyR') reset()
    else {
      keys.add(code)
      taps.add(code)
    }
  } else if (['Escape', 'Space', 'Enter', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'ArrowDown'].includes(code)) {
    if (code === 'Space' && dialog.open) return
    e.preventDefault()
    if (!e.repeat) navigate(code)
  }
})
window.addEventListener('keyup', (e) => keys.delete(e.code))
window.addEventListener('blur', () => {
  if (page === 'play') pauseMenu()
})
window.addEventListener('pagehide', () => {
  if (page === 'play') pauseMenu()
  else disconnect()
  stopPresence?.()
  stopPresence = undefined
})
window.addEventListener('pageshow', syncPresence)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && page === 'play') pauseMenu()
  syncPresence()
  if (modal === 'sound') document.hidden ? radio.stop() : radio.play()
})
function drawTips() {
  $('tips').innerHTML = [
    ['WASD', 'LS', 'Move'],
    ['Space', 'A', 'Ollie'],
    ['J', 'X', 'Flip'],
    ['K', 'B', 'Grab'],
    ['L', 'Y', 'Grind'],
    ['I', 'LB', 'Manual'],
    ['U', 'RB', 'Special'],
    ['M', 'R3', 'Map'],
    ['Esc', 'Menu', 'Pause'],
  ].map(([key, button, label]) => '<div><kbd>' + (padActive ? button : key) + '</kbd>' + label + '</div>').join('')
}

function usePad(active) {
  if (padActive === active) return
  padActive = active
  document.body.classList.toggle('usingPad', active)
  $('selectKey').textContent = active ? 'A' : 'Enter'
  $('touch').hidden = active || !touchMode
  if (active) {
    touch.clear()
    if (page === 'home' && !dialog.open) focusSetup()
  }
  if (modal === 'pause') {
    for (const [action, label] of Object.entries(pauseHints())) {
      const hint = dialog.querySelector('[data-action="' + action + '"] small')
      if (hint) hint.textContent = label
    }
  }
  drawTips()
}

const readPad = createGamepadReader()
let lostPad = false
function pollPad() {
  const { pressed, held, horizontal, lost, lostInput, connected, status, actuator:device } = readPad(
    navigator, page === 'play', document.hasFocus() && !document.hidden,
  )
  actuator = device
  if ($('controllerStatus').textContent !== status) {
    $('controllerStatus').textContent = status
    if ($('padHelpStatus')) $('padHelpStatus').textContent = status
    document.body.classList.toggle('connected', connected)
  }
  // Keyboard steering can change the prompts while A is still charging.
  if (lost && (padActive || lostInput)) {
    lostPad = page === 'loading' || page === 'play' || page === 'pause'
    usePad(false)
    if (page === 'play' || modal === 'pause') pauseMenu()
  }
  if (page === 'film') photoKey.hold(padActive && !pressed.length ? horizontal : 0)
  if (!pressed.length || page === 'loading') return held
  usePad(true)
  if (lostPad) dialog.querySelector('.padLost')?.remove()
  lostPad = false
  audio.unlock()
  // Handle a single menu transition per sample. During a run the simulation
  // receives every simultaneous direction and trick from the held set.
  const code = pressed.includes('Escape') ? 'Escape' : pressed[0]
  if (page === 'photo' || page === 'film') photoKey(code, true)
  else if (code==='KeyQ' && page==='home' && !dialog.open) handlers.press()
  else if (code==='KeyQ' && (page==='play'||modal==='pause')) handlers.marker()
  else if (code === 'KeyM') handlers.map()
  else if (code === 'KeyT' && (page === 'play' || modal === 'pause')) handlers.retry()
  else if (code === 'KeyR' && modal === 'pause') handlers.reset()
  else if (page === 'play') {
    if (code === 'Escape') pauseMenu()
    else if (code === 'KeyR') reset()
    else if (code === 'KeyH' && !$('coach').hidden) handlers.dismiss()
  } else if (page === 'home' && !dialog.open && code === 'KeyJ') guide()
  else if (page === 'home' && !dialog.open && code === 'KeyI' && onlineAvailable) $('onlineToggle').click()
  else if (page === 'home' && !dialog.open && code === 'KeyL') scores()
  else if (page === 'home' && !dialog.open && code === 'Escape') soundMenu()
  else if (modal === 'guide' && (code === 'ArrowUp' || code === 'ArrowDown')) {
    dialog.querySelector('.panel').scrollBy(0, code === 'ArrowUp' ? -160 : 160)
  } else navigate(code === 'Space' ? 'Enter' : code === 'KeyK' ? 'Escape' : code)
  return held
}
let resumeTime
function frame(t) {
  requestAnimationFrame(frame)
  const pad = pollPad()
  if (page !== 'play') return
  if (timestamp === null) {
    if (t >= resumeTime) timestamp = t
    return
  }
  const dt = Math.max(0, (t - timestamp) * 0.001)
  timestamp = t
  if (dt === 0) return
  const input = new Set([...keys, ...taps, ...pad])
  touch.apply(input)
  taps.clear()
  engine.state.overtime = seconds <= 0
  engine.update(Math.min(dt, 0.25), input)
  if (printing) printLine()
  if (onlineAvailable) publishPose()
  audio.roll(engine.state)
  if (choices[2] === 0) seconds -= dt
  updateHUD()
  const s = engine.state
  if (seconds <= 0 && !s.combo && (s.mode === 'ride' || s.mode === 'bail')) finish()
}
requestAnimationFrame(frame)

function openFeatureLink() {
  if (location.hash === '#features' && page === 'home') handlers.features()
}
window.addEventListener('hashchange', openFeatureLink)
openFeatureLink()
