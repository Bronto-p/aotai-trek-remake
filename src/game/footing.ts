import { clamp } from './land'

export interface Obstacle {
  x: number
  d: number
  radius: number
}
export type Move = (x: number, d: number, dx: number, dd: number) => [number, number]

// The geometry generator also records the solid core of each trunk and large
// boulder. Buckets are local to the loaded terrain, with one entry per collider.
export class Footing {
  private obstacles = new Map<number, Obstacle[]>()
  private strip = 5
  insert(obstacle: Obstacle) {
    const key = Math.floor(obstacle.d / this.strip)
    let list = this.obstacles.get(key)
    if (!list) {
      list = []
      this.obstacles.set(key, list)
    }
    list.push(obstacle)
  }
  remove(obstacle: Obstacle) {
    const key = Math.floor(obstacle.d / this.strip)
    const list = this.obstacles.get(key)
    if (!list) return
    const i = list.indexOf(obstacle)
    if (i >= 0) list.splice(i, 1)
    if (!list.length) this.obstacles.delete(key)
  }
  resolve: Move = (x, d, dx, dd) => {
    const a = x + dx,
      b = d + dd
    if (Math.abs(a) < 0.6) return [a, b]
    let nextX = a,
      nextD = b
    const i = Math.floor(b / this.strip)
    for (let k = i - 1; k <= i + 1; k++) {
      const list = this.obstacles.get(k)
      if (!list) continue
      for (const o of list) {
        const r = o.radius,
          ox = nextX - o.x,
          od = nextD - o.d
        if (Math.abs(od) >= r || Math.abs(ox) >= r) continue
        const length = Math.hypot(ox, od)
        if (length >= r) continue
        // A loaded save may be inside a moved obstacle. Never pull a player
        // back in if their next step is increasing the distance.
        if (length > Math.hypot(x - o.x, d - o.d)) continue
        const free = Math.min(r - length, Math.hypot(dx, dd))
        const nx = length > 0.0001 ? ox / length : -Math.sign(o.x)
        const nd = length > 0.0001 ? od / length : 0
        nextX += nx * free
        nextD += nd * free
      }
    }
    return [clamp(nextX, -21, 21), nextD]
  }
}
