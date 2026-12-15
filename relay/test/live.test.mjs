import assert from 'node:assert/strict'
import { once } from 'node:events'
import { after, before, test } from 'node:test'
import { setTimeout as sleep } from 'node:timers/promises'
import { unstable_dev } from 'wrangler'
import WebSocket from 'ws'
import { parsePose } from '../src/protocol.js'

let worker, base
const origin = 'https://miguelsolorio.com'
before(async () => {
  // Exercise the actual production bindings locally, including the strict origin policy.
  worker = await unstable_dev('src/worker.js', {
    local: true, port: 0, inspectorPort: 0, persist: false, logLevel: 'error',
    experimental: { disableExperimentalWarning: true, watch: false, disableDevRegistry: true },
  })
  base = 'ws://127.0.0.1:' + worker.port
})
after(async () => worker?.stop())

const packet = {
  type: 'pose', seq: 1,
  pose: {
    x: 1, y: 2, z: -3, q: [0, 0, 0, 1], epoch: 0,
    p: {
      time: 1, mode: 'air', speed: 6, vy: -7, turn: 0, crouch: 0, push: 0, trick: 'Indy',
      trickProgress: 0.6, airProgress: 0.7, airTime: 0.5, launchSpeed: 9, popped: true,
      clearance: 1, spinning: -1, slope: 0, impactAge: 2, impact: 0, landing: 0, balance: 0,
      flail: 0, fallTime: 0, fallSide: 1, fallImpact: 0, bailProgress: 0, switched: true,
    },
  },
}
const stringify = JSON.stringify

async function until(fn) {
  const deadline = Date.now() + 4000
  while (!fn()) {
    if (Date.now() > deadline) assert.fail('Timed out waiting for ' + fn)
    await sleep(10)
  }
}

function connect(t, park, rider = 0, site = origin) {
  const socket = new WebSocket(base + '/v1/parks/' + park + '?rider=' + rider, { origin: site })
  const peer = { socket, poses: [], players: [] }
  socket.on('message', (buffer) => {
    if (String(buffer) === 'pong') return (peer.pong = true)
    const msg = JSON.parse(buffer)
    if (msg.type === 'welcome') peer.id = msg.id
    else if (msg.type === 'roster') peer.players = msg.players
    else peer.poses.push(msg)
  })
  socket.on('close', (code) => (peer.code = code))
  t.after(() => socket.close())
  return peer
}

test('health and allowlist restrict production to two website origins, fourteen parks and five riders', async () => {
  const http = base.replace('ws:', 'http:')
  assert.deepEqual(await (await fetch(http + '/health')).json(), { ok: true })
  assert.equal((await fetch(http + '/v1/parks/0?rider=0')).status, 426)
  for (const [path, site, status] of [
    ['/v1/parks/0?rider=0', 'http://127.0.0.1:4178', 403],
    ['/v1/parks/0?rider=0', origin + '.invalid', 403],
    ['/v1/parks/0?rider=0', undefined, 403],
    ['/v1/presence', origin + '.invalid', 403],
    ['/v1/presence?rider=0', origin, 400],
    ['/v2/parks/0?rider=0', origin, 404],
    ['/v1/parks/14?rider=0', origin, 404],
    ['/v1/parks/01?rider=0', origin, 404],
    ['/v1/parks/1?rider=5', origin, 400],
    ['/v1/parks/1?rider=1&rider=2', origin, 400],
  ]) {
    const socket = new WebSocket(base + path, { origin: site })
    const [, response] = await once(socket, 'unexpected-response')
    response.resume()
    assert.equal(response.statusCode, status)
  }
})

test('Glass Reef, Sky Fair and Tilt City have independent rosters', async t => {
  const reef = connect(t, 11)
  const fair = connect(t, 12)
  const tilt = connect(t, 13)
  await until(() => reef.players.length && fair.players.length && tilt.players.length)
  assert.equal(tilt.id,1)
  assert.equal(tilt.players.length,1)
  assert.equal(reef.id, 1)
  assert.equal(fair.id, 1)
  assert.equal(reef.players.length, 1)
  assert.equal(fair.players.length, 1)
})

test('Ion Spire relays a rooftop pose between guests', async (t) => {
  const a = connect(t, 10)
  const b = connect(t, 10, 2)
  await until(() => b.players.length === 2 && a.players.length === 2)
  const roof = { ...packet, pose: { ...packet.pose, y: 48, z: -120 } }
  b.socket.send(stringify(roof))
  await until(() => a.poses.length === 1)
  assert.deepEqual(a.poses, [{ ...roof, id: b.id }])
})

test('same park exchanges server-attributed poses, a second park stays isolated, heartbeat and disconnect work', async (t) => {
  const a = connect(t, 0)
  await until(() => a.id === 1)
  a.socket.send('ping')
  await until(() => a.pong)
  const b = connect(t, 0, 2, 'https://www.miguelsolorio.com')
  const other = connect(t, 3)
  await until(() => b.players.length === 2 && a.players.length === 2 && other.players.length === 1)
  assert.deepEqual(a.players, [{ id: 1, rider: 0 }, { id: 2, rider: 2 }])
  assert.deepEqual(a.players, b.players)
  b.socket.send(stringify(packet))
  await until(() => a.poses.length === 1)
  assert.deepEqual(a.poses, [{ ...packet, id: 2 }])
  assert.deepEqual(b.poses, [])
  assert.deepEqual(other.poses, [])
  const closed = once(b.socket, 'close', { signal: AbortSignal.timeout(1500) })
  b.socket.close(1000, 'Paused')
  const [code, reason] = await closed
  assert.equal(code, 1000)
  assert.equal(String(reason), 'Paused')
  await until(() => a.players.length === 1)
  assert.equal(a.players[0].id, 1)
  assert.equal(a.socket.readyState, WebSocket.OPEN)
  a.pong = false
  a.socket.send('ping')
  await until(() => a.pong)
})

test('only eight members admitted, full park is observable, freed slot can be reclaimed', async (t) => {
  const members = Array.from({ length: 8 }, (_, i) => connect(t, 1, i % 3))
  await until(() => members.every((peer) => peer.players.length === 8))
  assert.equal(new Set(members.map((m) => m.id)).size, 8)
  const extra = connect(t, 1)
  await until(() => extra.code)
  assert.equal(extra.code, 4008)
  assert.equal(extra.id, undefined)
  const old = members.pop()
  const emptyClose = once(old.socket, 'close', { signal: AbortSignal.timeout(1500) })
  old.socket.close()
  assert.equal((await emptyClose)[0], 1005)
  await until(() => members.every((peer) => peer.players.length === 7))
  const replacement = connect(t, 1)
  await until(() => replacement.players.length === 8)
  assert.equal(replacement.id, old.id)
})

test('invalid frames, forged identity, replay and flood are rejected without affecting others', async (t) => {
  const witness = connect(t, 2)
  await until(() => witness.id)
  for (const bad of ['{', 'x'.repeat(2049), Buffer.from([1]), stringify({ ...packet, id: 1 })]) {
    const peer = connect(t, 2)
    await until(() => peer.id)
    peer.socket.send(bad)
    await until(() => peer.code)
    assert.equal(peer.code, 1008)
  }
  assert.equal(witness.poses.length, 0)
  const replay = connect(t, 2)
  await until(() => replay.id)
  replay.socket.send(stringify(packet))
  replay.socket.send(stringify(packet))
  await until(() => replay.code)
  assert.equal(replay.code, 1008)
  const flood = connect(t, 2)
  await until(() => flood.id)
  for (let seq = 0; seq < 60; seq++) flood.socket.send(stringify({ ...packet, seq }))
  await until(() => flood.code)
  assert.equal(flood.code, 1008)
  await until(() => witness.players.length === 1)
  assert.equal(witness.socket.readyState, WebSocket.OPEN)
})

test('pose validator checks shape, finite bounded values, quaternions and approved names', () => {
  assert.deepEqual(parsePose(stringify(packet)), packet)
  for (const changes of [{ x: 200 }, { y: '1' }, { z: null }, { epoch: -1 }, { q: [0, 0, 0, 0] }, { name: 'a' }]) {
    assert.equal(parsePose(stringify({ ...packet, pose: { ...packet.pose, ...changes } })), null)
  }
  for (const changes of [{ mode: 'other' }, { trick: 'other' }, { speed: -1 }, { switched: 1 }, { chat: 'a' }]) {
    const p = { ...packet.pose.p, ...changes }
    assert.equal(parsePose(stringify({ ...packet, pose: { ...packet.pose, p } })), null)
  }
  assert.equal(parsePose(stringify(packet).replace('"speed":6', '"speed":1e309')), null)
})

test('extended poses in After Hours parks coexist with original packets', async (t) => {
  const a = connect(t, 9, 4)
  await until(() => a.id)
  const b = connect(t, 9, 3)
  await until(() => b.players.length === 2)
  const p = { ...packet.pose.p, mode: 'grind', trick: 'Darkslide', darkslide: 1, landingQuality: 'Bolts' }
  const frame = { ...packet, pose: { ...packet.pose, p } }
  a.socket.send(stringify(frame))
  await until(() => b.poses.length === 1)
  assert.deepEqual(b.poses[0], { ...frame, id: a.id })
  for (const invalid of [{darkslide: -1}, {darkslide: 1.1}, {landingQuality: 'bad'}, {darkslide: undefined}]) {
    const pose = { ...frame.pose, p: { ...p, ...invalid } }
    assert.equal(parsePose(stringify({ ...frame, pose })), null)
  }
})

test('menu observers see counts across rooms without receiving poses or using a seat', async t => {
  const a = connect(t, 7, 1)
  await until(() => a.id)
  const watch = () => {
    const socket = new WebSocket(base + '/v1/presence', { origin })
    const packets = []
    socket.on('message', data => packets.push(JSON.parse(data)))
    t.after(() => socket.close())
    return { socket, packets }
  }
  const first = watch(), second = watch()
  const counts = Array(11).fill(0), extraCounts = [0,0,0]
  counts[7] = 1
  await until(() => first.packets.length && second.packets.length)
  for (const viewer of [first, second]) {
    assert.deepEqual(viewer.packets, [{type:'presence',counts,extraCounts}])
  }
  const b = connect(t, 7, 2), c = connect(t, 8)
  await until(() => b.id && c.id && first.packets.length === 3 && second.packets.length === 3)
  counts[7] = 2
  counts[8] = 1
  assert.deepEqual(first.packets.at(-1),{type:'presence',counts,extraCounts})
  assert.equal(b.id, 2)
  assert.equal(c.id, 1)
  b.socket.send(stringify(packet))
  await until(() => a.poses.length === 1)
  const closed = once(second.socket, 'close')
  second.socket.send(stringify(packet))
  assert.equal((await closed)[0], 1008)
  b.socket.close()
  await until(() => first.packets.at(-1).counts?.[7] === 1)
  assert.equal(first.packets.length, 4)
  assert.equal(first.packets.at(-1).counts[8], 1)
  const newRoom = connect(t, 13)
  await until(() => newRoom.id && first.packets.at(-1).extraCounts?.[2] === 1)
  assert.equal(first.packets.at(-1).counts.length, 11, 'legacy clients require exactly eleven entries')
  assert.deepEqual(first.packets.at(-1).extraCounts,[0,0,1])
  assert.equal(a.poses.length, 1)
  assert.equal(c.poses.length, 0)
})
