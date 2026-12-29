import { createServer } from 'node:http'
import { WebSocketServer } from 'ws'
import { Rooms } from './rooms.ts'

export function makeServer(options: { origins?: string[]; capacity?: number; graceMs?: number } = {}) {
  const rooms = new Rooms(options.graceMs, options.capacity)
  const http = createServer((req, res) => {
    if (req.url !== '/healthz') return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify({ ok: true, rooms: rooms.rooms.size }))
  })
  const ws = new WebSocketServer({ noServer: true, maxPayload: 1024, perMessageDeflate: false })
  http.on('upgrade', (req, socket, head) => {
    const origin = req.headers.origin ?? ''
    const ok = options.origins?.length ? options.origins.includes(origin) :
      /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(origin)
    if (!ok || req.url !== '/trek' || ws.clients.size >= 512) {
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n')
      return
    }
    ws.handleUpgrade(req, socket, head, client => ws.emit('connection', client, req))
  })
  ws.on('connection', socket => {
    let bucket = 40, last = Date.now(), alive = true
    const join = setTimeout(() => { if (!rooms.has(socket)) socket.terminate() }, 8000)
    const ping = setInterval(() => {
      if (!alive) { socket.terminate(); return }
      alive = false
      socket.ping()
    }, 15000)
    socket.on('pong', () => { alive = true })
    socket.on('error', () => socket.terminate())
    socket.on('message', (data, binary) => {
      if (socket.readyState !== 1) return
      const now = Date.now()
      bucket = Math.min(40, bucket + (now - last) * .022) - 1
      last = now
      if (bucket < 0 || binary) { socket.close(1008, 'protocol'); return }
      rooms.message(socket, data.toString())
    })
    socket.on('close', () => {
      clearTimeout(join)
      clearInterval(ping)
      rooms.disconnect(socket)
    })
  })
  const interval = setInterval(() => rooms.flush(), 100)
  return {
    http, rooms,
    close: async () => {
      clearInterval(interval)
      for (const client of ws.clients) client.terminate()
      ws.close()
      await new Promise<void>(resolve => http.close(() => resolve()))
    }
  }
}
