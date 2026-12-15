// Only the hosted build and the dev server have a relay. The offline build
// replaces this URL with the empty string, even on a configured CI runner.
const relay = import.meta.env.MODE === 'standalone' ? '' :
  import.meta.env.VITE_RELAY_URL || (import.meta.env.DEV ? 'ws://127.0.0.1:8787' : '')
export const onlineAvailable = Boolean(relay)
const key = 'hf:online'
export let onlineEnabled = onlineAvailable
try {
  if (localStorage.getItem(key) === 'off') onlineEnabled = false
} catch { /* Private storage can be disabled. */ }

let cancel, sendFrame
// Sample after simulation, before the next animation frame can replace a
// short trick. Timers alone can miss the whole flip on a saturated renderer.
export function publishPose() {
  sendFrame?.()
}
export function leavePark() {
  cancel?.()
  cancel = undefined
}

export function setOnline(enabled) {
  onlineEnabled = onlineAvailable && enabled
  if (!onlineEnabled) leavePark()
  try {
    localStorage.setItem(key, onlineEnabled ? 'on' : 'off')
  } catch { /* Keep the choice for this page. */ }
}

// Older relays close the socket on unknown fields or trick names. Adapt only
// the outgoing animation, leaving the local simulation and replay untouched.
function legacyPose(pose) {
  const { darkslide, landingQuality, ...p } = pose.p
  if (p.mode === 'wallride') p.mode = 'ride'
  if (p.trick === 'Darkslide') p.trick = 'Boardslide'
  else if (['Wallride', 'Clock Out', 'Afterimage'].includes(p.trick)) p.trick = ''
  return { ...pose, p }
}

export function joinPark(engine, park, rider, status) {
  leavePark()
  if (!onlineEnabled) {
    status({state: 'solo', id: 0, count: 0})
    return
  }
  let current, retry, failures = 0, stopped = false
  const report = (state, id = 0, count = 0) => status({state, id, count})
  function connect() {
    if (stopped) return
    report('connecting')
    let id = 0, sequence = 0, nextPose = 0, interval, socket, extended = false
    const players = new Map()
    let lastSeen = performance.now(), nextPing = lastSeen + 15000
    function remove(number) {
      if (number !== id) engine.removePeer(number)
      players.delete(number)
    }
    function teardown() {
      sendFrame = undefined
      clearInterval(interval)
      if (socket) {
        socket.onclose = socket.onmessage = socket.onerror = null
        socket.close(1000)
      }
      for (const number of players.keys()) remove(number)
    }
    current = teardown
    function lost(code) {
      teardown()
      if (stopped) return
      const full = code === 4008
      report(full ? 'full' : 'offline')
      const delay = full ? 30000 : Math.min(120000, 2500 * 2 ** Math.min(6, failures++))
      retry = setTimeout(connect, delay * (0.9 + Math.random() * 0.2))
    }
    try {
      socket = new WebSocket(relay.replace(/\/$/, '') + '/v1/parks/' + park + '?rider=' + rider)
    } catch {
      lost()
      return
    }
    socket.onclose = event => lost(event.code)
    function tick(frame = false) {
      const now = performance.now()
      if (now - lastSeen > (id ? 25000 : 10000)) return lost()
      if (!id || socket.readyState !== WebSocket.OPEN || socket.bufferedAmount > 8192) return
      if (now >= nextPing) {
        socket.send('ping')
        nextPing = now + 15000
      }
      if (!frame || players.size < 2 || now < nextPose) return
      const pose = engine.localPose()
      if (!pose) return
      socket.send(JSON.stringify({type:'pose', seq: ++sequence, pose: extended ? pose : legacyPose(pose)}))
      nextPose = now + 100
    }
    interval = setInterval(tick, 1000)
    sendFrame = () => tick(true)
    socket.onmessage = ({data}) => {
      if (typeof data !== 'string' || data.length > 4096) return
      lastSeen = performance.now()
      // A roster can arrive just before a rejected first pose. Wait for a
      // completed heartbeat before resetting the retry delay.
      if (data === 'pong') {
        failures = 0
        return
      }
      let msg
      try { msg = JSON.parse(data) } catch { return }
      if (msg?.type === 'full') return lost(4008)
      if (msg?.type === 'welcome') {
        id = msg.id
        extended = msg.poseVersion === 2
      }
      if (!id) return
      if (msg?.type === 'roster' && Array.isArray(msg.players)) {
        const roster = new Map(msg.players.map(p => [p.id, p.rider]))
        for (const [number, previous] of players) {
          if (roster.get(number) !== previous.rider) remove(number)
        }
        for (const [number, model] of roster) {
          if (!players.has(number)) players.set(number, {rider:model, seq:0})
        }
        report('online', id, players.size)
        nextPose = 0
        tick(true)
      } else if (msg?.type === 'pose' && msg.id !== id) {
        const peer = players.get(msg.id)
        if (!peer || !(msg.seq > peer.seq)) return
        peer.seq = msg.seq
        engine.peerPose(msg.id, peer.rider, msg.pose)
      }
    }
  }
  cancel = () => {
    stopped = true
    clearTimeout(retry)
    current?.()
  }
  connect()
}

// The directory sends an initial snapshot and pushes changes. A periodic
// refresh also reclaims silent riders and detects a dead connection.
export function watchPresence(parkCount, update) {
  let socket, timer, interval, retry = 3000
  function close() {
    clearTimeout(timer)
    clearInterval(interval)
    interval = undefined
    if (socket) {
      socket.onclose = socket.onmessage = null
      socket.close(1000)
      socket = undefined
    }
    update(null)
  }
  function lost() {
    close()
    timer = setTimeout(connect, retry)
    retry = Math.min(120000, retry * 2)
  }
  function refresh() {
    if (socket.readyState !== WebSocket.OPEN) return lost()
    socket.send('counts')
    timer = setTimeout(lost, 10000)
  }
  function connect() {
    try {
      socket = new WebSocket(relay.replace(/\/$/, '') + '/v1/presence')
    } catch {
      return lost()
    }
    timer = setTimeout(lost, 10000)
    socket.onclose = lost
    socket.onmessage = ({data}) => {
      if (typeof data !== 'string' || data.length > 512) return lost()
      let msg
      try { msg = JSON.parse(data) } catch { return lost() }
      if (msg?.type !== 'presence' || !Array.isArray(msg.counts)) return lost()
      // Old relays list the original eleven parks. Missing rooms are unknown,
      // not empty. New relays append their counts outside the legacy array.
      const expanded = msg.counts.length === 11 && parkCount > 11
      let counts = msg.counts
      if (expanded && msg.extraCounts !== undefined) {
        if (!Array.isArray(msg.extraCounts) || counts.length + msg.extraCounts.length !== parkCount) return lost()
        counts = counts.concat(msg.extraCounts)
      } else if (!expanded && counts.length !== parkCount) return lost()
      if (!counts.every(n => Number.isInteger(n) && n >= 0 && n <= 8)) return lost()
      clearTimeout(timer)
      retry = 3000
      // Activity in a busy park must not defer cleanup in quieter ones.
      interval ??= setInterval(refresh, 25000)
      update(counts)
    }
  }
  connect()
  return close
}
