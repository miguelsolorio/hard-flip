import { DurableObject } from 'cloudflare:workers'
import { parsePose } from './protocol.js'

const origins = new Set(['https://miguelsolorio.com', 'https://www.miguelsolorio.com'])
const loopback = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/
const roomSize = 8
const expiry = 45_000

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (request.method !== 'GET') return new Response(null, { status: 405 })
    if (url.pathname === '/health') return Response.json({ ok: true })
    if (!/^\/v1\/parks\/(?:[0-9]|10)$/.test(url.pathname)) return new Response(null, { status: 404 })
    if (!/^\?rider=[0-4]$/.test(url.search)) return new Response(null, { status: 400 })
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response(null, { status: 426 })
    const origin = request.headers.get('Origin')
    if (!origins.has(origin) && !(env.LOCAL === 'true' && loopback.test(origin))) {
      return new Response(null, { status: 403 })
    }
    const key = request.headers.get('CF-Connecting-IP') || 'unknown'
    if (!(await env.JOINS.limit({ key })).success) return new Response(null, { status: 429 })
    const response = await env.PARKS.getByName(url.pathname).fetch(request)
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
    this.members = new Map()
    for (const socket of ctx.getWebSockets()) {
      const player = socket.deserializeAttachment()
      if (player && socket.readyState === WebSocket.OPEN) this.members.set(socket, player)
    }
  }

  fetch(request) {
    const now = Date.now()
    this.prune(now)
    if (this.members.size >= roomSize) return new Response(null, { status: 409 })
    const [client, server] = Object.values(new WebSocketPair())
    this.ctx.acceptWebSocket(server)
    const taken = new Set(Array.from(this.members.values(), (player) => player.id))
    let id = 1
    while (taken.has(id)) id++
    const rider = Number(new URL(request.url).searchParams.get('rider'))
    const player = { id, rider, seen: now, seq: -1, credits: 20 }
    server.serializeAttachment(player)
    this.members.set(server, player)
    server.send(JSON.stringify({ type: 'welcome', id, poseVersion: 2 }))
    this.roster()
    return new Response(null, { status: 101, webSocket: client })
  }

  prune(now) {
    const previous = this.members.size
    // Only inspect stale sockets when there is traffic. A new arrival can always reclaim a dead slot.
    for (const [socket, player] of this.members) {
      if (socket.readyState !== WebSocket.OPEN) this.members.delete(socket)
      else if (now - player.seen > expiry) {
        const pong = this.ctx.getWebSocketAutoResponseTimestamp(socket)
        if (!pong || now - pong.getTime() > expiry) {
          this.members.delete(socket)
          socket.close(4001, 'Idle')
        }
      }
    }
    // Announce departures before reusing any guest number, even for an identical rider.
    if (this.members.size !== previous) this.roster()
  }

  webSocketMessage(socket, message) {
    const now = Date.now()
    this.prune(now)
    const player = this.members.get(socket)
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
    if (this.members.size > 1) this.broadcast({ ...frame, id: player.id }, socket)
  }

  roster() {
    const players = Array.from(this.members.values(), ({ id, rider }) => ({ id, rider }))
    this.broadcast({ type: 'roster', players })
  }

  broadcast(packet, except) {
    const data = JSON.stringify(packet)
    for (const socket of this.members.keys()) {
      if (socket !== except && socket.readyState === WebSocket.OPEN) socket.send(data)
    }
  }

  leave(socket) {
    if (this.members.delete(socket)) this.roster()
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
