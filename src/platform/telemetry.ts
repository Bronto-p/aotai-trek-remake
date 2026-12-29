/** Keeps a few seconds of active renders in memory. No network reporting. */
export class FrameWindow {
  interval = 0
  private buffer = new Float32Array(600)
  private last = 0
  private count = 0
  private offset = 0
  sample(now: number, active: boolean) {
    this.interval = 0
    if (!active) {
      this.last = 0
      return
    }
    if (this.last > 0 && now > this.last) {
      this.interval = now - this.last
      this.buffer[this.offset] = now - this.last
      this.count = Math.min(this.count + 1, this.buffer.length)
      this.offset = (this.offset + 1) % this.buffer.length
    }
    this.last = now
  }
  result() {
    if (this.count < 60) return null
    const data = this.buffer.slice(0, this.count).sort()
    const total = data.reduce((s, v) => s + v, 0)
    return {
      fps: Math.round((10000 * this.count) / total) / 10,
      p95: Math.round(data[Math.ceil(0.95 * this.count) - 1] * 10) / 10,
      ms: Math.round(total),
      frames: this.count,
    }
  }
}

/** A high-refresh display can deliver many more callbacks than rendered frames.
 * Lower resolution promptly under sustained load, and recover only after several
 * stable windows. One navigation pause should not change the quality. */
export class RenderBudget {
  private elapsed = 0
  private frames = 0
  private stable = 0
  adjust(scale: number, ms: number) {
    if (!ms || ms > 160) {
      this.elapsed = this.frames = this.stable = 0
      return scale
    }
    this.elapsed += ms
    this.frames++
    if (this.elapsed < 1800) return scale
    const average = this.elapsed / this.frames
    this.elapsed = this.frames = 0
    this.stable = average < 17.1 ? this.stable + 1 : 0
    if (average > 18.35) {
      const factor = Math.max(0.76, Math.min(0.93, Math.sqrt(16.2 / average)))
      return Math.max(0.55, scale * factor)
    }
    if (this.stable >= 3) {
      this.stable = 0
      return Math.min(1, scale + 0.05)
    }
    return scale
  }
}
export function gameTiming() {
  const value = (key: string) => performance.getEntriesByName(key)[0]?.startTime
  const ready = value('input-ready'),
    paint = value('first-contentful-paint')
  if (!ready) return '准备中'
  return '可操作 ' + Math.round(ready) + ' ms' + (paint ? ' · 首屏 ' + Math.round(paint) + ' ms' : '')
}
