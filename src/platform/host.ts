import { MODES, type Mode } from '../game/land'

export type Orientation = 'landscape' | 'portrait'
export interface ContainerState {
  orientation: Orientation
  immersive: boolean
  safeArea: { left: number; top: number; right: number; bottom: number }
  viewport: { width: number; height: number }
}
export interface Row {
  nickname: string
  rank: number
  score: number
  scoreNote?: string
}
export type Period = 'all' | 'week' | 'day' | 'month'
export interface Toy {
  isSupport(name: string): Promise<boolean>
  getCloudStorage(keys: string[]): Promise<Record<string, string>>
  setCloudStorage(pairs: Record<string, string>): Promise<void>
  submitScore(item: { board: number; score: number; scoreNote: string }): Promise<{ score: number }>
  getRankList(options: {
    board: number
    period: Period
    limit: number
    withScoreNote: boolean
  }): Promise<Row[]>
  getContainerState(): Promise<ContainerState>
  onContainerChange(listener: (state: ContainerState) => void): () => void
  setContainerMode(options: { orientation: Orientation; immersive: boolean }): Promise<void>
  onPageClose?(handler: () => void): () => void
}
declare global {
  interface Window {
    toy?: Toy
  }
}
export function limit<T>(value: Promise<T>, ms = 4500): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('平台响应超时')), ms)
    value.then(
      (res) => {
        clearTimeout(timer)
        resolve(res)
      },
      (error) => {
        clearTimeout(timer)
        reject(error)
      }
    )
  })
}
export async function can(sdk: Toy | undefined, feature: keyof Toy) {
  try {
    return !!sdk && typeof sdk[feature] === 'function' && (await limit(sdk.isSupport(feature), 2000))
  } catch {
    return false
  }
}
export class Host {
  api?: Toy
  state?: ContainerState
  nativeMode = false
  onState?: (s: ContainerState) => void
  onClose?: () => void
  private unsubscribe: (() => void)[] = []
  private confirmation?: (s: ContainerState) => void
  private cache = new Map<string, { results: Row[]; until: number }>()
  private nextRequest = 0
  private blocked() {
    return Date.now() < this.nextRequest
  }
  private asError(e: unknown) {
    if ((e as { code: number })?.code === 307044) {
      this.nextRequest = Date.now() + 30000
      return Error('操作频繁，请半分钟后再试')
    }
    return e instanceof Error && e.message === '平台响应超时' ? e : Error('未连接到平台服务')
  }
  async connect(api: Toy) {
    if (this.api === api) return
    this.destroy()
    this.api = api
    const update = (state: ContainerState) => {
      if (api !== this.api || !state?.safeArea || !state?.viewport) return
      this.state = state
      this.onState?.(state)
      this.confirmation?.(state)
    }
    if (await can(api, 'onContainerChange')) {
      try {
        const off = api.onContainerChange(update)
        if (typeof off === 'function') this.unsubscribe.push(off)
      } catch {
        /* Web */
      }
    }
    if (await can(api, 'getContainerState')) {
      const last = this.state
      try {
        const s = await limit(api.getContainerState())
        if (last === this.state) update(s)
      } catch {
        /* default to CSS env() */
      }
    }
    this.nativeMode = await can(api, 'setContainerMode')
    if (await can(api, 'onPageClose')) {
      try {
        const off = api.onPageClose?.(() => this.onClose?.())
        if (typeof off === 'function') this.unsubscribe.push(off)
      } catch {
        /* optional */
      }
    }
  }
  destroy() {
    this.unsubscribe.splice(0).forEach((off) => off())
    this.api = undefined
    this.nativeMode = false
    this.state = undefined
    this.cache.clear()
  }
  async changeMode(orientation: Orientation) {
    if (!this.nativeMode || !this.api || this.confirmation) return false
    const immersive = orientation === 'landscape'
    const match = (s: ContainerState) => s.immersive === immersive && s.orientation === orientation
    if (this.state && match(this.state)) return true
    let timer: ReturnType<typeof setTimeout> | undefined
    const ack = new Promise<boolean>((resolve) => {
      this.confirmation = (s) => {
        if (match(s)) resolve(true)
      }
      timer = setTimeout(() => resolve(false), 2300)
    })
    try {
      await limit(this.api.setContainerMode({ orientation, immersive }), 2500)
      return await ack
    } catch {
      return false
    } finally {
      this.confirmation = undefined
      clearTimeout(timer)
    }
  }
  async submit(mode: Mode, score: number, note: string) {
    if (!Number.isInteger(score) || score < 1 || score > 16777215 || !MODES[mode])
      throw Error('成绩不在有效范围内')
    if (this.blocked()) throw Error('操作频繁，请稍后再试')
    if (!this.api || !(await can(this.api, 'submitScore'))) throw Error('平台榜暂不可用，成绩已留在本机')
    try {
      const value = await limit(
        this.api.submitScore({ board: mode + 1, score, scoreNote: Array.from(note).slice(0, 180).join('') }),
        20000
      )
      if (!Number.isInteger(value?.score)) throw Error()
      this.cache.clear()
      return value.score
    } catch (e) {
      throw this.asError(e)
    }
  }
  async rank(mode: Mode, period: Period, refresh = false) {
    const key = mode + period
    const hit = this.cache.get(key)
    if (!refresh && hit && Date.now() < hit.until) return hit.results
    if (this.blocked()) throw Error('操作频繁，请稍后再试')
    if (!this.api || !(await can(this.api, 'getRankList'))) throw Error('当前环境仅显示本机纪录')
    try {
      const rows = await limit(
        this.api.getRankList({ board: mode + 1, period, limit: 30, withScoreNote: true })
      )
      if (!Array.isArray(rows)) throw Error()
      const results = rows.filter(
        (r) => r && typeof r.nickname === 'string' && Number.isInteger(r.rank) && Number.isInteger(r.score)
      )
      this.cache.set(key, { results, until: Date.now() + 45000 })
      return results
    } catch (e) {
      throw this.asError(e)
    }
  }
}
export function waitForToy(onReady: (api: Toy) => void) {
  const script = document.querySelector<HTMLScriptElement>('script[src*="toy-sdk.js"]')
  const connect = () => {
    if (window.toy) onReady(window.toy)
  }
  if (window.toy) connect()
  else script?.addEventListener('load', connect, { once: true })
}
