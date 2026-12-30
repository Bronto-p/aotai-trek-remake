import { strict as assert } from 'node:assert'
import { test, type TestContext } from 'node:test'
import { once } from 'node:events'
import { setTimeout as delay } from 'node:timers/promises'
import { WebSocket } from 'ws'
import { makeServer } from '../server/app.ts'
import type { Notice, Request } from '../shared/protocol.ts'

async function setup(t: TestContext, options: Parameters<typeof makeServer>[0] = {}) {
  const service = makeServer(options)
  t.after(() => service.close())
  service.http.listen(0, '127.0.0.1')
  await once(service.http, 'listening')
  const addr = service.http.address()
  assert(addr && typeof addr !== 'string')
  const url = 'ws://127.0.0.1:' + addr.port + '/trek'
  const connect = async (request: Request) => {
    const socket = new WebSocket(url, { origin: 'http://localhost:5173' })
    const messages: Notice[] = []
    socket.on('message', (data) => messages.push(JSON.parse(data.toString())))
    await once(socket, 'open')
    const send = (r: Request) => socket.send(JSON.stringify(r))
    const next = async <T extends Notice['op']>(
      op: T,
      predicate?: (v: Extract<Notice, { op: T }>) => boolean
    ) => {
      const start = Date.now()
      while (Date.now() - start < 2400) {
        const index = messages.findIndex(
          (v) => v.op === op && (!predicate || predicate(v as Extract<Notice, { op: T }>))
        )
        if (index >= 0) return messages.splice(index, 1)[0] as Extract<Notice, { op: T }>
        await delay(8)
      }
      throw Error('Timed out waiting for ' + op)
    }
    send(request)
    return { socket, messages, next, send }
  }
  return { connect, service, url }
}
const create = { op: 'create', coat: 2, start: 0 } as const
const match = { op: 'match', coat: 1, start: 0 } as const
const step = { op: 'move', yaw: 0.2, seq: 1, x: 0.5, d: 3, pose: 'walk' } as const

test('public matching splits by start and capacity, private rooms do not match', async (t) => {
  const { connect } = await setup(t, { capacity: 2 })
  const a = await (await connect(create)).next('hello')
  const b = await (await connect(match)).next('hello')
  const c = await (await connect(match)).next('hello')
  assert.equal(b.room, c.room)
  assert.notEqual(a.room, b.room)
  assert.notEqual((await (await connect(match)).next('hello')).room, b.room)
  assert.notEqual((await (await connect({ ...match, start: 1 })).next('hello')).room, b.room)
  const full = await connect({ op: 'join', room: b.room, coat: 3 })
  assert.match((await full.next('error')).reason, /已满/)
})

test('peers see motion and resources once, no session credentials or cross-room messages', async (t) => {
  const { connect } = await setup(t)
  const a = await connect(create),
    owner = await a.next('hello')
  const b = await connect({ op: 'join', room: owner.room, coat: 1 })
  const guest = await b.next('hello')
  const c = await connect(match)
  await c.next('hello')
  assert.equal(guest.hikers.length, 2)
  assert(!JSON.stringify(guest).includes(owner.token))
  a.send(step)
  a.send({ ...step, d: 4 }) // stale sequence
  const update = await b.next('delta', (x) => x.updated.some((h) => h.d === 3))
  assert(!JSON.stringify(update).includes(owner.token))
  a.send({ op: 'call', index: 3 })
  assert.equal((await b.next('call')).from, owner.id)
  a.send({ op: 'build', kind: 1 })
  assert.equal((await b.next('post')).post.d, 3)
  b.send({ op: 'build', kind: 3 })
  assert.match((await b.next('error')).reason, /已有/)
  a.send({ op: 'tea', to: guest.id })
  assert.equal((await b.next('tea')).from, owner.id)
  const supplies = await b.next('delta', (x) => x.updated.some((h) => h.tea === 3))
  assert.equal(supplies.updated.find((h) => h.id === owner.id)?.tea, 1)
  assert.equal(supplies.updated.find((h) => h.id === guest.id)?.tea, 3)
  b.send({ op: 'drink' })
  await b.next('drank')
  b.send({ op: 'thank', to: owner.id })
  await a.next('thank')
  b.send({ op: 'thank', to: owner.id })
  assert.match((await b.next('error')).reason, /谢过/)
  c.send({ op: 'tea', to: owner.id })
  assert.match((await c.next('error')).reason, /不在线/)
  assert(!JSON.stringify(c.messages).includes(owner.id))
  assert(!c.messages.some((v) => ['post', 'call', 'tea'].includes(v.op)))
  a.send({ ...step, seq: 2, d: 1044 })
  assert.equal((await a.next('correct')).at.d, 3)
})

test('network loss preserves the same mountaineer and structures, rotates the ticket, then expires', async (t) => {
  const { connect, service } = await setup(t, { graceMs: 550 })
  const a = await connect(create),
    h = await a.next('hello')
  const b = await connect({ op: 'join', room: h.room, coat: 0 })
  await b.next('hello')
  a.send(step)
  a.send({ op: 'build', kind: 3 })
  await b.next('post')
  a.socket.terminate()
  await b.next('delta', (x) => x.updated.some((p) => p.id === h.id && !p.online))
  const a2 = await connect({ op: 'resume', token: h.token })
  const restored = await a2.next('hello')
  assert.equal(restored.id, h.id)
  assert.equal(restored.hikers.find((p) => p.id === h.id)?.d, 3)
  assert.equal(restored.posts[0].kind, 3)
  assert.notEqual(restored.token, h.token)
  const replay = await connect({ op: 'resume', token: h.token })
  assert.equal((await replay.next('error')).fatal, true)
  a2.socket.terminate()
  await b.next('delta', (x) => x.left.includes(h.id))
  const done = once(b.socket, 'close')
  b.send({ op: 'leave' })
  await done
  assert.equal(service.rooms.rooms.size, 0)
})

test('refuses an unlisted origin, invalid membership, malformed JSON and oversized frames', async (t) => {
  const { url, connect } = await setup(t)
  const bad = new WebSocket(url, { origin: 'https://unlisted.invalid' })
  const [error] = await once(bad, 'error')
  assert.match(error.message, /403/)
  assert.equal((await (await connect({ ...create, start: -1 })).next('error')).fatal, true)
  const a = await connect(create)
  await a.next('hello')
  a.socket.send('{')
  assert.equal((await a.next('error')).fatal, true)
  const b = await connect(match)
  await b.next('hello')
  const closed = once(b.socket, 'close')
  b.socket.send('0'.repeat(1030))
  assert.equal((await closed)[0], 1009)
})

test('100 real clients share one line, receive its beacon and spill into the next room', async (t) => {
  const { connect } = await setup(t)
  const clients = await Promise.all(Array.from({ length: 100 }, () => connect(match)))
  const hello = await Promise.all(clients.map((c) => c.next('hello')))
  assert.equal(new Set(hello.map((h) => h.room)).size, 1)
  assert.equal(new Set(hello.map((h) => h.id)).size, 100)
  assert.equal(Math.max(...hello.map((h) => h.hikers.length)), 100)
  clients[0].send({ op: 'build', kind: 0 })
  const posts = await Promise.all(clients.map((c) => c.next('post')))
  assert(posts.every((n) => n.post.i === 0 && n.post.kind === 0))
  const extra = await (await connect(match)).next('hello')
  assert.notEqual(extra.room, hello[0].room)
})
