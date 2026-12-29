import { DurableObject } from 'cloudflare:workers'
import { parsePose } from './protocol.js'

const origins = new Set(['https://miguelsolorio.com', 'https://www.miguelsolorio.com', 'https://hardflip.miguelsolorio.com'])
const loopback = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
const roomSize = 8
const parkCount = 14
const directory = '/v1/presence'
const expiry = 45_000

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method !== 'GET') return new Response(null, { status: 405 })
    if (url.pathname === '/health') return Response.json({ ok: true })
    const menu = url.pathname === directory
    const park = /^\/v1\/parks\/(0|[1-9]\d?)$/.exec(url.pathname)
    if (!menu && (!park || Number(park[1]) >= parkCount)) return new Response(null, { status: 404 })
    if (menu ? url.search !== '' : !/^\?rider=[0-4]$/.test(url.search)) return new Response(null, { status: 400 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
    const origin = request.headers.get('Origin')
    if (!origins.has(origin) && !(env.LOCAL === 'true' && loopback.test(origin))) {
      return new Response(null, { status: 403 })
    }
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown'
    const key = menu ? 'menu:' + ip : ip
    if (!(await env.JOINS.limit({ key })).success) return new Response(null, { status: 429 })
    const response = await env.PARKS.getByName('shared-parks').fetch(request)
    if (response.status !== 409) return response
    // Browsers hide rejected upgrade statuses. Signal "full" on a transient
    // socket outside the room so the rejection cannot prevent hibernation.
    const [client, server] = Object.values(new WebSocketPair())
    server.accept()
    server.send(JSON.stringify({ type: 'full' }))
    server.close(4008, 'Park full')
    return new Response(null, { status: 101, webSocket: client })
  },
}

export class Park extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    // A lone skater stays discoverable while the room sleeps, with no timers or storage writes.
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'))
    // All bounded rooms share one directory. Each room has its own guest
    // numbers, roster and pose broadcasts. Menu sockets never occupy a seat.
    this.rooms = Array.from({ length: parkCount }, () => new Map())
    this.roomFor = new Map()
    for (const socket of ctx.getWebSockets('rider')) {
      const player = socket.deserializeAttachment()
      if (socket.readyState === WebSocket.OPEN) {
        const room = this.rooms[player.park]
        this.roomFor.set(socket, room)
        room.set(socket, player)
      }
    }
  }

  fetch(request) {
    const url = new URL(request.url)
    const now = Date.now()
    if (url.pathname === directory) {
      const [client, server] = Object.values(new WebSocketPair())
      this.ctx.acceptWebSocket(server, ['menu'])
      this.snapshot(server, now)
      return new Response(null, { status: 101, webSocket: client })
    }
    const park = Number(url.pathname.split('/').pop())
    const room = this.rooms[park]
    this.prune(room, now)
    if (room.size >= roomSize) return new Response(null, { status: 409 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server, ['rider'])
    const taken = new Set(Array.from(room.values(), (player) => player.id))
    let id = 1
    while (taken.has(id)) id++
    const rider = Number(url.searchParams.get('rider'))
    const player = { park, id, rider, seen: now, seq: -1, credits: 20 }
    server.serializeAttachment(player)
    this.roomFor.set(server, room)
    room.set(server, player)
    server.send(JSON.stringify({ type: 'welcome', id, poseVersion: 2 }))
    this.roster(room)
    return new Response(null, { status: 101, webSocket: client })
  }

  counts() {
    // Preserve the v1 count length for tabs opened before the park expansion.
    const counts = this.rooms.map(room => room.size)
    return JSON.stringify({ type:'presence', counts:counts.slice(0,11), extraCounts:counts.slice(11) })
  }

  snapshot(socket, now) {
    socket.serializeAttachment({ refreshed: now })
    for (const room of this.rooms) this.prune(room, now)
    socket.send(this.counts())
  }

  prune(room, now) {
    const previous = room.size
    // Only inspect stale sockets when there is traffic. A new arrival can always reclaim a dead slot.
    for (const [socket, player] of room) {
      if (socket.readyState === WebSocket.OPEN) {
        if (now - player.seen <= expiry) continue
        const pong = this.ctx.getWebSocketAutoResponseTimestamp(socket)
        if (pong && now - pong.getTime() <= expiry) continue
        socket.close(4001, 'Idle')
      }
      this.roomFor.delete(socket)
      room.delete(socket)
    }
    // Announce departures before reusing any guest number, even for an identical rider.
    if (room.size !== previous) this.roster(room)
  }

  webSocketMessage(socket, message) {
    const now = Date.now()
    const room = this.roomFor.get(socket)
    if (!room) {
      if (message === 'counts' && this.ctx.getTags(socket).includes('menu') &&
          now - socket.deserializeAttachment().refreshed >= 10000) return this.snapshot(socket, now)
      socket.close(1008, 'Read only')
      return
    }
    this.prune(room, now)
    const player = room.get(socket)
    if (!player) return
    // Allow brief bursts after a network stall or new arrivals, then refill at 12 frames/s.
    player.credits = Math.min(20, player.credits + Math.max(0, now - player.seen) * 0.012) - 1
    const frame = player.credits >= 0 && parsePose(message)
    if (!frame || frame.seq <= player.seq) {
      this.leave(socket)
      socket.close(1008, 'Invalid or excessive update')
      return
    }
    player.seen = now
    player.seq = frame.seq
    socket.serializeAttachment(player)
    if (room.size > 1) this.broadcast(room, { ...frame, id: player.id }, socket)
  }

  roster(room) {
    const players = Array.from(room.values(), ({ id, rider }) => ({ id, rider }))
    this.broadcast(room, { type: 'roster', players })
    const counts = this.counts()
    for (const socket of this.ctx.getWebSockets('menu')) {
      if (socket.readyState === WebSocket.OPEN) socket.send(counts)
    }
  }

  broadcast(room, packet, except) {
    const data = JSON.stringify(packet)
    for (const socket of room.keys()) {
      if (socket !== except && socket.readyState === WebSocket.OPEN) socket.send(data)
    }
  }

  leave(socket) {
    const room = this.roomFor.get(socket)
    this.roomFor.delete(socket)
    if (room?.delete(socket)) this.roster(room)
  }

  webSocketClose(socket, code, reason) {
    this.leave(socket)
    // Hibernatable sockets require an explicit reply to the peer's close frame.
    // An abrupt disconnect has no frame. An empty frame must stay empty.
    if (code === 1006) return
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1015].includes(code)) socket.close(code, reason)
    else socket.close()
  }

  webSocketError(socket) {
    this.leave(socket)
  }
}
