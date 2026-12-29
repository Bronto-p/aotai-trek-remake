import type { Hello, Hiker, Motion, Notice, Post, Request } from '../../shared/protocol'

const configured = import.meta.env.VITE_TREK_WS as string | undefined
export const ENDPOINT =
  configured && /^wss:\/\//.test(configured)
    ? configured
    : import.meta.env.DEV && ['localhost', '127.0.0.1'].includes(location.hostname)
      ? 'ws://127.0.0.1:' + (import.meta.env.VITE_TREK_PORT || '8791') + '/trek'
      : ''
export type Network = 'offline' | 'joining' | 'open' | 'reconnecting' | 'failed'
export class Team {
  socket?: WebSocket
  status: Network = 'offline'
  stateText = ''
  id = ''
  room = ''
  start = 0
  publicRoom = false
  hikers = new Map<string, Hiker>()
  posts: Post[] = []
  lastCall = new Map<string, { index: number; expires: number }>()
  onChange?: (status: Network) => void
  onPacket?: (n: Notice) => void
  private token = ''
  private retry?: ReturnType<typeof setTimeout>
  private timeout?: ReturnType<typeof setTimeout>
  private tries = 0
  private seq = 0
  private last = 0
  private prev = ''
  private roomStart = 0
  get minute() {
    return 383 + Math.max(0, performance.now() - this.roomStart) * 0.00135
  }
  get me() {
    return this.hikers.get(this.id)
  }
  get count() {
    return [...this.hikers.values()].filter((h) => h.online).length
  }
  private change(status: Network, info: string) {
    this.status = status
    this.stateText = info
    this.onChange?.(status)
  }
  enter(hello: Hello) {
    if (!ENDPOINT) {
      this.change('failed', '山队需要已获准的联机服务器')
      return
    }
    if (hello.op !== 'resume') {
      this.leave()
      this.tries = 0
    }
    this.change(
      hello.op === 'resume' ? 'reconnecting' : 'joining',
      hello.op === 'resume' ? '正在回到原房间' : '正在联系山队'
    )
    let socket: WebSocket
    try {
      socket = new WebSocket(ENDPOINT)
    } catch {
      this.change('failed', '无法访问联机服务')
      return
    }
    this.socket = socket
    this.timeout = setTimeout(() => {
      if (this.socket === socket) socket.close()
    }, 6500)
    socket.onopen = () => {
      if (this.socket === socket) this.send(hello)
    }
    socket.onmessage = (ev) => {
      if (this.socket !== socket) return
      let v: Notice
      try {
        v = JSON.parse(ev.data)
      } catch {
        return
      }
      if (!v?.op) return
      if (v.op === 'hello') {
        clearTimeout(this.timeout)
        this.id = v.id
        this.room = v.room
        this.token = v.token
        this.seq = v.seq
        this.start = v.start
        this.publicRoom = v.open
        this.roomStart = performance.now() - (v.now - v.epoch)
        this.tries = 0
        this.prev = ''
        this.last = 0
        this.hikers = new Map(v.hikers.map((h) => [h.id, h]))
        this.posts = v.posts
        this.change('open', '已连接')
      } else if (v.op === 'delta') {
        v.left.forEach((id) => {
          this.hikers.delete(id)
          this.lastCall.delete(id)
        })
        v.updated.forEach((h) => this.hikers.set(h.id, h))
      } else if (v.op === 'call')
        this.lastCall.set(v.from, { index: v.index, expires: performance.now() + 4200 })
      else if (v.op === 'post') this.posts.push(v.post)
      else if (v.op === 'error' && v.fatal) {
        this.token = ''
        this.change('failed', v.reason)
      }
      this.onPacket?.(v)
    }
    socket.onclose = (ev) => {
      if (this.socket !== socket) return
      clearTimeout(this.timeout)
      if (this.status === 'failed') return
      if (!this.token || ev.code === 4002 || this.tries >= 12) {
        this.change(
          'failed',
          ev.code === 4002 ? '此行程已在另一连接恢复' : '未能连上山队，检查本机服务或网络'
        )
        return
      }
      this.change('reconnecting', '信号中断，正在重连')
      this.retry = setTimeout(
        () => this.enter({ op: 'resume', token: this.token }),
        Math.min(5500, 530 * 2 ** this.tries++)
      )
    }
  }
  send(r: Request) {
    if (this.socket?.readyState !== WebSocket.OPEN) return false
    this.socket.send(JSON.stringify(r))
    return true
  }
  position(p: Motion, t: number) {
    if (this.status !== 'open' || t - this.last < 100) return
    const moved = { x: +p.x.toFixed(3), d: +p.d.toFixed(3), yaw: +p.yaw.toFixed(3), pose: p.pose }
    const diff = JSON.stringify(moved)
    if (diff === this.prev && t - this.last < 5000) return
    this.last = t
    this.prev = diff
    this.send({ op: 'move', seq: ++this.seq, ...moved })
  }
  leave() {
    clearTimeout(this.retry)
    clearTimeout(this.timeout)
    const old = this.socket
    if (old) {
      if (this.status === 'open') this.send({ op: 'leave' })
      this.socket = undefined
      old.close()
    }
    this.status = 'offline'
    this.stateText = ''
    this.token = ''
    this.room = ''
    this.id = ''
    this.hikers.clear()
    this.posts = []
    this.lastCall.clear()
  }
}
