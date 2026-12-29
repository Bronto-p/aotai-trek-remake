import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import type { WebSocket } from 'ws'
import { CALLS, CAPACITY, COATS, LENGTH, POSES, POSTS, STARTS, stationAt,
  type Hiker, type Notice, type Post, type Request } from '../shared/protocol.ts'

interface Member {
  h: Hiker
  socket: WebSocket | null
  token: string
  room: Room
  expires: number
  seq: number
  moved: number
  allowance: number
  lastTalk: number
  visited: Set<number>
  thanked: Set<string>
}
interface Room {
  code: string
  open: boolean
  epoch: number
  start: number
  members: Map<string, Member>
  posts: Map<number, Post>
  dirty: Set<string>
  left: Set<string>
}
const names = ['云雀','岩羊','长风','山岚','雾凇','青松','灯火','新月','鹿鸣','溪石']
const validIndex = (i: unknown, n: number) => typeof i === 'number' && Number.isInteger(i) && i >= 0 && i < n
const encode = (n: Notice) => JSON.stringify(n)
function send(ws: WebSocket, message: string) {
  if (ws.readyState !== 1) return
  if (ws.bufferedAmount > 256 * 1024) { ws.terminate(); return }
  ws.send(message)
}
function publish(room: Room, n: Notice) {
  const payload = encode(n)
  for (const m of room.members.values()) if (m.socket) send(m.socket, payload)
}
function fail(ws: WebSocket, reason: string, fatal = false) {
  send(ws, encode({ op: 'error', reason, fatal }))
  if (fatal) ws.close(4001, 'session')
}
const token = () => randomBytes(24).toString('base64url')
function code() {
  const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
  return Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('')
}

export class Rooms {
  readonly rooms = new Map<string, Room>()
  private sessions = new Map<string, Member>()
  private active = new Map<WebSocket, Member>()
  constructor(private graceMs = 90_000, private capacity = CAPACITY) {}
  has(ws: WebSocket) { return this.active.has(ws) }

  private create(open: boolean, start: number): Room {
    let key = code()
    while (this.rooms.has(key)) key = code()
    const room: Room = { code: key, open, epoch: Date.now(), start, members: new Map(),
      posts: new Map(), dirty: new Set(), left: new Set() }
    this.rooms.set(key, room)
    return room
  }

  private attach(ws: WebSocket, m: Member) {
    const { room, h } = m
    m.socket = ws
    h.online = true
    m.expires = Infinity
    this.active.set(ws, m)
    this.sessions.set(m.token, m)
    room.dirty.add(h.id)
    send(ws, encode({ op: 'hello', id: h.id, token: m.token, seq: m.seq, now: Date.now(),
      room: room.code, open: room.open, epoch: room.epoch, start: room.start,
      hikers: [...room.members.values()].map(p => p.h), posts: [...room.posts.values()] }))
  }
  private enter(ws: WebSocket, r: Request) {
    if (r.op === 'resume') {
      const m = this.sessions.get(r.token)
      if (!m || m.expires <= Date.now()) return fail(ws, '重连已过期，请重新加入', true)
      if (m.socket) {
        this.active.delete(m.socket)
        m.socket.close(4002, 'resumed')
      }
      this.sessions.delete(m.token)
      m.token = token()
      this.attach(ws, m)
      return
    }
    if (r.op !== 'join' && r.op !== 'match' && r.op !== 'create') return fail(ws, '请先进入房间', true)
    if (!validIndex(r.coat, COATS.length)) return fail(ws, '衣服颜色无效', true)
    let room: Room | undefined
    if (r.op === 'join') {
      room = this.rooms.get(r.room)
      if (!room) return fail(ws, '房间不存在或已解散', true)
    } else {
      if (!validIndex(r.start, STARTS.length)) return fail(ws, '起点无效', true)
      if (r.op === 'match') room = [...this.rooms.values()].find(x =>
        x.open && x.start === r.start && x.members.size < this.capacity)
      if (!room) room = this.create(r.op === 'match', r.start)
    }
    if (room.members.size >= this.capacity) return fail(ws, '该房间已满', true)
    let number = 1
    const taken = new Set([...room.members.values()].map(x => x.h.name))
    const name = () => names[(number - 1) % names.length] + String(number).padStart(2, '0')
    while (taken.has(name())) number++
    const h: Hiker = { id: randomUUID(), name: name(), coat: r.coat, online: true,
      x: (number % 5 - 1) * 0.85, d: STARTS[room.start], yaw: 0, pose: 'idle',
      wood: 2, tea: 2, merit: 0, thanks: 0 }
    const member: Member = { h, room, token: token(), socket: ws, seq: 0, expires: Infinity,
      moved: Date.now(), allowance: 5, lastTalk: 0, visited: new Set([stationAt(h.d)]), thanked: new Set() }
    room.members.set(h.id, member)
    this.attach(ws, member)
  }
  message(ws: WebSocket, raw: string) {
    let r: Request
    try { r = JSON.parse(raw) } catch { return fail(ws, '消息格式不正确', true) }
    if (!r || typeof r !== 'object' || typeof r.op !== 'string') return fail(ws, '请求无效', true)
    const m = this.active.get(ws)
    if (!m) return this.enter(ws, r)
    const { room, h } = m
    const now = Date.now()
    switch (r.op) {
      case 'leave':
        this.remove(m)
        ws.close(1000, 'left')
        return
      case 'move': {
        if (!Number.isSafeInteger(r.seq) || r.seq <= m.seq || !POSES.includes(r.pose) ||
          ![r.x, r.d, r.yaw].every(Number.isFinite) || Math.abs(r.yaw) > 7) return
        m.seq = r.seq
        const distance = Math.hypot(h.d - r.d, h.x - r.x)
        m.allowance = Math.min(12, m.allowance + Math.max(0, now - m.moved) * 0.007)
        m.moved = now
        if (distance > m.allowance || Math.abs(r.x) > 23 || r.d < 0 || r.d > LENGTH) {
          return send(ws, encode({ op: 'correct', at: { x: h.x, d: h.d, yaw: h.yaw, pose: h.pose } }))
        }
        m.allowance -= distance
        Object.assign(h, { x: r.x, d: r.d, yaw: r.yaw, pose: r.pose })
        const i = stationAt(h.d)
        if (!m.visited.has(i)) {
          m.visited.add(i)
          h.wood = Math.min(h.wood + 1, 5)
          h.tea = Math.min(h.tea + 1, 4)
        }
        break
      }
      case 'build': {
        const i = stationAt(h.d)
        if (!validIndex(r.kind, POSTS.length)) return fail(ws, '设施无效')
        if (room.posts.has(i)) return fail(ws, '此路段已有设施')
        if (!h.wood) return fail(ws, '抵达下一段可补充材料')
        --h.wood
        h.merit += 10
        const post = { i, kind: r.kind, author: h.name, d: h.d }
        room.posts.set(i, post)
        publish(room, { op: 'post', post })
        break
      }
      case 'drink':
        if (!h.tea) return fail(ws, '已经没有热茶')
        h.tea--
        send(ws, encode({ op: 'drank' }))
        break
      case 'tea':
      case 'thank': {
        const target = room.members.get(r.to)
        if (!target?.socket || target === m) return fail(ws, '队友不在线')
        if (r.op === 'tea') {
          if (Math.hypot(target.h.d - h.d, target.h.x - h.x) > 18) return fail(ws, '靠近队友后再递茶')
          if (!h.tea || target.h.tea >= 4) return fail(ws, '没有余茶或对方已满')
          h.tea--
          target.h.tea++
        } else {
          if (m.thanked.has(r.to)) return fail(ws, '已经谢过这名队友')
          m.thanked.add(r.to)
          target.h.thanks++
        }
        room.dirty.add(r.to)
        publish(room, { op: r.op, from: h.id, to: r.to })
        break
      }
      case 'call':
        if (!validIndex(r.index, CALLS.length) || now - m.lastTalk < 1200) return
        m.lastTalk = now
        publish(room, { op: 'call', index: r.index, from: h.id })
        return
      default: return fail(ws, '请求无效')
    }
    room.dirty.add(h.id)
  }
  disconnect(ws: WebSocket) {
    const m = this.active.get(ws)
    if (!m) return
    this.active.delete(ws)
    m.socket = null
    m.h.online = false
    m.expires = Date.now() + this.graceMs
    m.room.dirty.add(m.h.id)
  }
  private remove(m: Member) {
    const { room, h } = m
    if (m.socket) this.active.delete(m.socket)
    this.sessions.delete(m.token)
    room.members.delete(h.id)
    room.dirty.delete(h.id)
    room.left.add(h.id)
    if (!room.members.size) this.rooms.delete(room.code)
  }
  flush() {
    const now = Date.now()
    for (const room of this.rooms.values()) {
      for (const m of room.members.values()) if (m.expires <= now) this.remove(m)
      if (!room.dirty.size && !room.left.size) continue
      publish(room, { op: 'delta', updated: [...room.dirty].map(id => room.members.get(id)!.h), left: [...room.left] })
      room.dirty.clear()
      room.left.clear()
    }
  }
}
