import { COATS, LENGTH } from '../../shared/protocol'
import { ITEMS, type Kit } from './equipment'
import { start, type Run } from './run'

const fields = [
  'd',
  'x',
  'yaw',
  'pitch',
  'time',
  'minute',
  'best',
  'temp',
  'stamina',
  'hp',
  'hunger',
  'thirst',
  'wet',
  'pulse',
  'altitudeRisk',
  'worn',
  'energy',
  'fuel',
  'dryAt',
  'warmth',
  'shell',
  'seen',
  'found',
  'story',
  'tents',
  'visits',
  'gait',
  'slips',
  'balance',
  'stress',
  'assistTime',
  'swim',
] as const
const flags = ['leg', 'lamp', 'recorder', 'camp'] as const
export interface Entry {
  stamp: number
  data: string
}
export const bytes = (s: string) => new TextEncoder().encode(s).length
export function encodeRun(r: Run): string {
  if (r.mode || r.online || r.result) throw Error('只能保存未结束的单人行程')
  const k = r.kit
  const data = JSON.stringify([
    2,
    +k.light,
    k.difficulty,
    k.weather,
    k.coat,
    k.counts,
    fields.map((f) => +r[f].toFixed(4)),
    flags.map((f) => +r[f]),
  ])
  if (bytes(data) > 960) throw Error('存档过长')
  return data
}
export function decodeRun(raw: string): Run | null {
  try {
    const [v, light, difficulty, weather, coat, counts, values, bits] = JSON.parse(raw)
    const int = (n: number, limit: number) => Number.isInteger(n) && n >= 0 && n < limit
    if (
      v !== 2 ||
      !int(light, 2) ||
      !int(difficulty, 3) ||
      !int(weather, 7) ||
      !int(coat, COATS.length) ||
      !Array.isArray(counts) ||
      counts.length !== ITEMS.length ||
      !counts.every((n, i) => int(n, ITEMS[i][4] + 1)) ||
      !Array.isArray(values) ||
      values.length !== fields.length ||
      !values.every((n) => Number.isFinite(n) && Math.abs(n) < 2 ** 28) ||
      !Array.isArray(bits) ||
      bits.length !== flags.length ||
      !bits.every((x) => int(x, 2))
    )
      return null
    const kit: Kit = { light: Boolean(light), difficulty, weather, coat, counts }
    const r = start(0, kit)
    fields.forEach((f, i) => (r[f] = values[i]))
    flags.forEach((f, i) => (r[f] = Boolean(bits[i])))
    r.steps = Math.floor(r.gait)
    if (
      r.d < 0 ||
      r.d > LENGTH ||
      Math.abs(r.x) > 21 ||
      r.temp < 29 ||
      r.temp > 40 ||
      r.time < 0 ||
      r.hp <= 0 ||
      r.hp > 100 ||
      r.minute < 0 ||
      r.fuel < 0 ||
      r.fuel > 24 ||
      Math.abs(r.pitch) > 1.6 ||
      Math.abs(r.yaw) > 7
    )
      return null
    return r
  } catch {
    return null
  }
}
export function parseEntry(raw?: string | null): Entry | undefined {
  if (!raw) return
  try {
    const e = JSON.parse(raw)
    if (
      Number.isSafeInteger(e.stamp) &&
      e.stamp > 0 &&
      typeof e.data === 'string' &&
      (!e.data || decodeRun(e.data))
    )
      return e
  } catch {
    /* preserve the other copy */
  }
}
export function moreRecent(a?: Entry, b?: Entry) {
  return !b || (a && a.stamp >= b.stamp) ? a : b
}
