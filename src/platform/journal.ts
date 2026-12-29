import { can, explainHostError, limit, type Toy } from './host'
import { bytes, decodeRun, encodeRun, moreRecent, parseEntry } from '../game/save'
import { countBits, score, type Run } from '../game/run'
import type { Mode } from '../game/land'

export const trophies = [
  ['第一步', '出发并走出起点'],
  ['云上来信', '遇到一位山中来客'],
  ['何处扎营', '在山中搭起帐篷'],
  ['山脊以北', '抵达全线最高处'],
  ['滴水成冰', '在高处成功化雪'],
  ['记录者', '发现 12 处地貌'],
  ['绿色足迹', '走完全部 24 个地貌区'],
  ['回到灯火', '完成一次全线穿越'],
  ['稳如磐石', '完成岩隙攀登'],
  ['步步留痕', '完成踏雪登高'],
  ['听风', '完成逆风过垭'],
  ['一点橙光', '爬回营地'],
  ['独行', '全程手动通过一个挑战'],
  ['心如止水', '无滑落通过任意挑战'],
  ['星夜', '在山中过夜'],
  ['寒锋', '以严冬难度走完全线'],
  ['久别重逢', '在山队中见到队友'],
  ['举手之劳', '参与协作建造'],
  ['为友人添茶', '向队友递出一杯热茶'],
  ['日行一刻', '完成每日挑战'],
  ['林线之上', '在双峰肩观察羚牛'],
] as const
export const RUNKEY = 'ridge_run_v2',
  BOOKKEY = 'ridge_log_v2'
export interface Book {
  zones: number
  medals: number
  best: number[]
  daily: number
  total: number
}
const empty = (): Book => ({ zones: 0, medals: 0, best: [0, 0, 0, 0, 0], daily: 0, total: 0 })
export function readBook(raw?: string | null): Book {
  if (raw)
    try {
      const b = JSON.parse(raw)
      const valid = (n: number) => Number.isSafeInteger(n) && n >= 0 && n < 2 ** 27
      if (
        [b.zones, b.medals, b.daily, b.total].every(valid) &&
        Array.isArray(b.best) &&
        b.best.length === 5 &&
        b.best.every(valid)
      )
        return { zones: b.zones, medals: b.medals, daily: b.daily, total: b.total, best: b.best }
    } catch {
      /* no readable record */
    }
  return empty()
}
export const dayKey = () => Math.floor((Date.now() + 8 * 3600 * 1000) / 86400000)
export const dailyMode = () => (((dayKey() * 13 + 1) % 4) + 1) as Mode
export function getLocal(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
export function setLocal(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
export class Journal {
  entry = parseEntry(getLocal(RUNKEY))
  book = readBook(getLocal(BOOKKEY))
  status = '本机存档'
  private sdk?: Toy
  private sending = false
  private queue = false
  private lastWrite = 0
  private reading = false
  private retryAt = 0
  private ready = false
  private timer?: ReturnType<typeof setTimeout>
  onChange?: () => void
  onAward?: (name: string) => void
  get resume() {
    return this.entry?.data ? decodeRun(this.entry.data) : null
  }
  private update(status: string) {
    this.status = status
    this.onChange?.()
  }
  private persist() {
    const log = setLocal(BOOKKEY, JSON.stringify(this.book))
    const run = !this.entry || setLocal(RUNKEY, JSON.stringify(this.entry))
    return log && run
  }
  async open(sdk: Toy) {
    if (this.reading || Date.now() < this.retryAt) return
    this.reading = true
    this.sdk = sdk
    try {
      this.ready = false
      if (!(await can(sdk, 'getCloudStorage'))) {
        this.update('当前环境未开放云档')
        return
      }
      const cloud = await limit(sdk.getCloudStorage([RUNKEY, BOOKKEY]))
      const old = parseEntry(cloud[RUNKEY])
      const b = readBook(cloud[BOOKKEY])
      this.entry = moreRecent(this.entry, old)
      this.book = {
        medals: this.book.medals | b.medals,
        zones: this.book.zones | b.zones,
        best: this.book.best.map((v, i) => Math.max(v, b.best[i])),
        daily: Math.max(this.book.daily, b.daily),
        total: Math.max(this.book.total, b.total),
      }
      this.ready = await can(sdk, 'setCloudStorage')
      const localOk = this.persist()
      if (!this.ready) {
        this.update('云档只读，进度保存在本机')
        return
      }
      this.update(!localOk ? '本机存储受限' : old && this.entry === old ? '已读取云档' : '云端已连接')
      if (this.queue || (this.entry && this.entry.stamp !== (old?.stamp ?? 0))) await this.sync()
    } catch (e) {
      if ((e as { code?: number })?.code === 307044) this.retryAt = Date.now() + 30000
      this.update('云档 · ' + explainHostError(e))
    } finally {
      this.reading = false
    }
  }
  award(i: number) {
    if (this.book.medals & (1 << i)) return
    this.book.medals |= 1 << i
    this.persist()
    this.onAward?.(trophies[i][0])
  }
  observe(r: Run) {
    if (r.steps > 0) this.award(0)
    if (r.tents) this.award(2)
    if (r.story) this.award(1)
    if (r.visits & 2) this.award(20)
    if (!r.mode) {
      this.book.zones |= r.seen
      if (r.seen & (1 << 17)) this.award(3)
      if (countBits(this.book.zones) >= 12) this.award(5)
      if (countBits(this.book.zones) === 24) this.award(6)
    }
  }
  record(r: Run, cloud = false) {
    this.observe(r)
    if (!r.online && !r.mode && !r.result) {
      this.entry = { stamp: Math.max(Date.now(), (this.entry?.stamp ?? 0) + 1), data: encodeRun(r) }
    }
    const local = this.persist()
    this.update(local ? '已保存到本机' : '本机存储受限')
    if (cloud) void this.sync()
  }
  complete(r: Run) {
    if (!r.result) return
    this.observe(r)
    if (!r.online && !r.mode)
      this.entry = { stamp: Math.max(Date.now(), (this.entry?.stamp ?? 0) + 1), data: '' }
    if (r.result === 'finish' && !r.online) {
      const b = this.book
      b.total++
      b.best[r.mode] = Math.max(b.best[r.mode], score(r))
      this.award(7 + r.mode)
      if (r.mode && r.assistTime === 0) this.award(12)
      if (r.mode && r.slips === 0) this.award(13)
      if (!r.mode && r.kit.difficulty === 2) this.award(15)
      if (r.daily) {
        this.award(19)
        b.daily = r.daily
      }
    }
    this.persist()
    void this.sync()
  }
  async sync(force = false) {
    this.queue = true
    if (!this.sdk) {
      if (force) this.update('仅本机存档，未连接平台')
      return false
    }
    if (Date.now() < this.retryAt) {
      if (force) this.update('操作频繁，请稍后再试')
      return false
    }
    if (!this.ready) {
      if (force) {
        await this.open(this.sdk)
        return this.status === '云档已同步'
      }
      return false
    }
    if (this.sending) return false
    const delay = this.lastWrite + 7000 - Date.now()
    if (delay > 0 && !force) {
      clearTimeout(this.timer)
      this.timer = setTimeout(() => {
        void this.sync()
      }, delay + 20)
      return false
    }
    clearTimeout(this.timer)
    const pairs: Record<string, string> = { [BOOKKEY]: JSON.stringify(this.book) }
    if (this.entry) pairs[RUNKEY] = JSON.stringify(this.entry)
    if (Object.values(pairs).some((value) => bytes(value) > 1024)) {
      this.update('云档过大，仅保存到本机')
      return false
    }
    this.sending = true
    this.queue = false
    this.lastWrite = Date.now()
    const stamp = this.entry?.stamp
    this.update('正在同步')
    try {
      await limit(this.sdk.setCloudStorage(pairs))
      this.update(this.entry?.stamp === stamp ? '云档已同步' : '新进度已存本机')
      return true
    } catch (e) {
      if ((e as { code: number })?.code === 307044) this.retryAt = Date.now() + 30000
      this.update('同步失败 · ' + explainHostError(e))
      return false
    } finally {
      this.sending = false
      if (this.queue) void this.sync()
    }
  }
}
