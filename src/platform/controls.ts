import { clamp } from '../game/land'
import { still, type Keys } from '../game/run'

const commands: Record<string, string> = {
  Escape: 'pause',
  KeyP: 'pause',
  KeyF: 'auto',
  KeyI: 'inventory',
  KeyB: 'inventory',
  KeyT: 'camp',
  KeyN: 'tracker',
  KeyX: 'explore',
  KeyV: 'camera',
  KeyH: 'hide',
  KeyL: 'use:17',
  KeyQ: 'use:2',
  KeyE: 'use:0',
  KeyR: 'use:1',
  Digit1: 'use:6',
  Digit2: 'use:7',
  Digit3: 'use:8',
  Digit4: 'use:9',
  KeyU: 'use:21',
  KeyM: 'map',
  KeyJ: 'team',
  KeyG: 'body',
  KeyZ: 'photo',
}
const directions: Record<string, string> = {
  KeyW: 'forward',
  ArrowUp: 'forward',
  KeyS: 'back',
  ArrowDown: 'back',
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  Space: 'grip',
  KeyC: 'crouch',
  ShiftLeft: 'sprint',
  ShiftRight: 'sprint',
}
type Contact = { kind: string; el: HTMLElement; x: number; y: number; sx: number; sy: number }
export class Controls {
  private held = new Set<string>()
  private fingers = new Map<number, Contact>()
  constructor(
    private allowed: () => boolean,
    private invoke: (action: string) => void,
    private drag: (x: number, y: number) => void,
    private manual: () => void,
    private canDrag: () => boolean,
    private audio: () => void
  ) {
    document.addEventListener('keydown', (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.isComposing) return
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) {
        if (e.code === 'Escape') e.target.blur()
        return
      }
      this.audio()
      if (this.allowed() && directions[e.code]) {
        e.preventDefault()
        if (!e.repeat && !this.held.has(e.code)) {
          if (['forward', 'left', 'right', 'back'].includes(directions[e.code])) this.manual()
          this.held.add(e.code)
        }
      } else if (
        !e.repeat &&
        commands[e.code] &&
        (this.allowed() ||
          ['Escape', 'KeyI', 'KeyN', 'KeyT', 'KeyH', 'KeyM', 'KeyJ', 'KeyZ'].includes(e.code))
      ) {
        e.preventDefault()
        this.invoke(commands[e.code])
      }
    })
    document.addEventListener('keyup', (e) => this.held.delete(e.code))
    window.addEventListener('blur', () => this.release())
    document.addEventListener(
      'pointerdown',
      (e) => {
        if (e.button !== 0 || !(e.target instanceof Element)) return
        this.audio()
        const el = e.target.closest<HTMLElement>('[data-control]')
        if (!el) return
        const kind = el.dataset.control!
        if (kind === 'look' ? !this.canDrag() : !this.allowed()) return
        if (kind === 'stick' && [...this.fingers.values()].some((v) => v.kind === kind)) return
        e.preventDefault()
        try {
          el.setPointerCapture(e.pointerId)
        } catch {
          /* synthetic or cancelled */
        }
        const rect = el.getBoundingClientRect()
        const x = kind === 'stick' ? rect.left + rect.width / 2 : e.clientX
        const y = kind === 'stick' ? rect.top + rect.height / 2 : e.clientY
        this.fingers.set(e.pointerId, { kind, el, x, y, sx: 0, sy: 0 })
        if (['stick', 'forward', 'back', 'left', 'right'].includes(kind)) this.manual()
        if (kind === 'stick') this.move(e)
        el.classList.add('held')
      },
      { passive: false }
    )
    document.addEventListener('pointermove', (e) => this.move(e), { passive: false })
    for (const name of ['pointercancel', 'pointerup', 'lostpointercapture'] as const) {
      document.addEventListener(name, (e) => this.drop(e.pointerId), true)
    }
  }
  private move(e: PointerEvent) {
    const c = this.fingers.get(e.pointerId)
    if (!c) return
    if (e.cancelable) e.preventDefault()
    const dx = e.clientX - c.x,
      dy = e.clientY - c.y
    if (c.kind === 'look') {
      if (this.canDrag()) this.drag(dx, dy)
      c.x = e.clientX
      c.y = e.clientY
    } else if (c.kind === 'stick') {
      const norm = Math.max(1, Math.hypot(dx, dy) / 33)
      c.sx = clamp(dx / (norm * 30), -1, 1)
      c.sy = clamp(dy / (norm * 30), -1, 1)
      if (Math.abs(c.sx) < 0.12) c.sx = 0
      if (Math.abs(c.sy) < 0.12) c.sy = 0
      c.el.style.setProperty('--px', c.sx * 26 + 'px')
      c.el.style.setProperty('--py', c.sy * 26 + 'px')
    }
  }
  private drop(id: number) {
    const c = this.fingers.get(id)
    if (!c) return
    this.fingers.delete(id)
    c.el.style.removeProperty('--px')
    c.el.style.removeProperty('--py')
    c.el.classList.remove('held')
    if (c.el.hasPointerCapture(id)) c.el.releasePointerCapture(id)
  }
  release() {
    this.held.clear()
    for (const id of this.fingers.keys()) this.drop(id)
  }
  read(): Keys {
    const k = still()
    const apply = (key: string) => {
      if (key === 'left') k.side--
      if (key === 'right') k.side++
      if (key === 'forward') k.forward++
      if (key === 'back') k.forward--
      if (key === 'grip' || key === 'sprint' || key === 'crouch') k[key] = true
    }
    this.held.forEach((code) => apply(directions[code]))
    this.fingers.forEach((c) => {
      apply(c.kind)
      k.side += c.sx
      k.forward -= c.sy
    })
    k.side = clamp(k.side, -1, 1)
    k.forward = clamp(k.forward, -1, 1)
    return k
  }
}
