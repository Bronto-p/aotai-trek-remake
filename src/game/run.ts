import { POSTS, STATIONS, type Post } from '../../shared/protocol'
import type { Move } from './footing'
import { active, Gear as G, grams, has, type Kit, pack } from './equipment'
import {
  along,
  alt,
  at,
  biome,
  clamp,
  forest,
  height,
  inLake,
  mix,
  MODES,
  type Mode,
  segment,
  snowline,
  WEATHER_TEMP,
  ZONES,
} from './land'

export interface Keys {
  forward: number
  side: number
  grip: boolean
  sprint: boolean
  crouch: boolean
}
export const still = (): Keys => ({ forward: 0, side: 0, grip: false, sprint: false, crouch: false })
export type Result = 'finish' | 'cold' | 'health' | 'retreat' | 'rescue' | 'slide' | 'drown'
export interface Message {
  text: string
  mood: 'info' | 'alert' | 'good'
  life: number
}
export const RESULTS: Record<Result, string> = {
  finish: '抵达终点',
  cold: '体温过低',
  health: '精疲力尽',
  retreat: '平安下撤',
  rescue: '等到了救援',
  slide: '滑出山脊',
  drown: '落入冰湖',
}
export interface Run {
  mode: Mode
  kit: Kit
  daily: number
  online: boolean
  d: number
  x: number
  yaw: number
  pitch: number
  time: number
  minute: number
  best: number
  temp: number
  stamina: number
  hp: number
  hunger: number
  thirst: number
  wet: number
  pulse: number
  altitudeRisk: number
  leg: boolean
  worn: number
  weather: number
  energy: number
  lamp: boolean
  recorder: boolean
  fuel: number
  dryAt: number
  warmth: number
  shell: number
  seen: number
  found: number
  story: number
  tents: number
  visits: number
  steps: number
  gait: number
  slips: number
  balance: number
  target: number
  stress: number
  auto: boolean
  returning: boolean
  held: boolean
  moving: number
  stable: boolean
  assistTime: number
  justSlipped: number
  retreatTo: number
  camp: boolean
  swim: number
  result?: Result
  note?: Message
}
export function start(mode: Mode, kit: Kit = pack(), daily = 0, online = false, d = 0): Run {
  const counts = kit.counts.slice()
  let worn = 0
  for (const g of [G.Shell, G.Fleece, G.Poles, G.Spikes]) if (has(counts, g)) worn |= 1 << g
  if (mode >= 2 && has(counts, G.Down)) worn |= 1 << G.Down
  const r: Run = {
    mode,
    kit: { ...kit, counts },
    online,
    daily,
    d,
    x: 0,
    yaw: 0,
    pitch: 0,
    time: 0,
    minute: mode ? 535 : 383,
    best: d,
    temp: mode === 4 ? 35.1 : 36.7,
    stamina: 100,
    hp: mode === 4 ? 63 : 100,
    hunger: 7,
    thirst: 5,
    wet: 0,
    pulse: 75,
    altitudeRisk: 0,
    leg: mode === 4,
    worn,
    weather: 0,
    energy: 100,
    lamp: false,
    recorder: false,
    fuel: counts[G.Fuel] * 6,
    dryAt: 0,
    warmth: 0,
    shell: 100,
    seen: 1 << segment(along(mode, d)),
    found: 0,
    story: 0,
    tents: 0,
    visits: 0,
    steps: 0,
    gait: 0,
    slips: 0,
    balance: 0,
    target: 0,
    stress: 0,
    auto: false,
    returning: false,
    held: false,
    moving: 0,
    stable: false,
    assistTime: 0,
    justSlipped: 0,
    retreatTo: 0,
    camp: false,
    swim: 0,
  }
  r.weather = weatherNow(r)
  return r
}
export const worldD = (r: Run) => along(r.mode, r.d)
export const done = (r: Run) => r.d / MODES[r.mode].length
export function notice(r: Run, text: string, mood: Message['mood'] = 'info', life = 3.2) {
  r.note = { text, mood, life }
}
export const inBag = (r: Run, i: G) => has(r.kit.counts, i)
export const wears = (r: Run, i: G) => active(r.worn, i)
export function weatherNow(r: Run) {
  if (r.mode) return [0, 1, 4, 5, 5][r.mode]
  if (r.kit.weather) return r.kit.weather
  const i = segment(worldD(r))
  const sequence = [1, 1, 2, 2, 3, 1, 1, 3, 1, 1, 6, 4, 4, 1, 5, 4, 3, 1, 1, 6, 3, 1, 1, 1]
  if (r.online) return sequence[i]
  return r.time % 152 > 127 && i !== 0 ? (snowline(r.d) > 0.4 ? 5 : 3) : sequence[i]
}
export function nearestPost(r: Run, posts: Post[]) {
  return posts.find((p) => Math.abs(p.d - r.d) < (p.kind === 0 || p.kind === 2 ? 32 : 12))
}
export function air(r: Run) {
  const d = worldD(r)
  const altitude = alt(d)
  const weather = r.weather
  const hour = (r.minute % 1440) / 60
  const night = hour < 5.6 || hour > 19.7
  const wind =
    (1 - forest(d) * 0.65) *
    (3 + snowline(d) * 5 + (weather === 5 ? 11 : weather === 2 ? 6 : 1)) *
    (0.9 + 0.19 * surge(r))
  const degrees =
    7.5 -
    (altitude - 2450) * 0.0067 +
    4.2 * Math.cos((hour - 13) * 0.262) +
    WEATHER_TEMP[weather] -
    (r.kit.difficulty === 2 ? 2 : 0)
  const warmth = (wears(r, G.Fleece) ? 3 : 0) + (wears(r, G.Down) ? 6.5 : 0) + (wears(r, G.Shell) ? 1.6 : 0)
  const felt =
    degrees +
    warmth +
    (r.warmth > 0 ? 5 : 0) +
    Math.min(3.5, r.moving * 1.8) -
    wind * (wears(r, G.Shell) ? 0.15 : 0.47) * (r.held ? 0.57 : 1) -
    r.wet * 0.12
  return {
    degrees,
    altitude,
    wind,
    hour,
    night,
    felt,
    pressure: Math.round(1013 * Math.exp(-altitude / 8430) + 3 * Math.sin(r.time * 0.03)),
  }
}
export const heart = (r: Run) => Math.round(r.pulse)
export function toggleAuto(r: Run) {
  if (r.returning) {
    r.returning = false
    r.auto = false
    notice(r, '停下返程，恢复自由行走')
    return
  }
  r.auto = !r.auto
  notice(r, r.auto ? '循迹行走中，随时按方向键接管' : '已切回手动行走')
}
export function turnBack(r: Run) {
  r.retreatTo = [0, at(4), at(10), at(15), at(20)].filter((d) => d < r.d - 4).pop() ?? 0
  r.auto = true
  r.returning = true
  notice(r, '沿来路下撤，按方向键可接管')
}
export const inBand = (r: Run) =>
  Math.abs(r.balance - r.target) < 0.23 + 0.05 * (2 - r.kit.difficulty) + (wears(r, G.Poles) ? 0.055 : 0)
export const exposed = (r: Run) => ['crag', 'snow', 'wind'].includes(biome(worldD(r), r.mode))
/** Strength of the gust or loose footing at this moment. Peaks near 1.9, and `ahead` looks into the future. */
export const surge = (r: Run, ahead = 0) => {
  const t = r.time + ahead
  return Math.sin(t * 1.31 + r.daily * 0.04) + 0.62 * Math.sin(t * 2.7) + 0.33 * Math.sin(worldD(r) * 0.86)
}
export const SURGE = 0.85
export function tick(r: Run, k: Keys, dt: number, posts: Post[] = [], resolve?: Move) {
  if (r.result || r.camp || dt <= 0) return
  r.time += dt
  if (r.note && (r.note.life -= dt) <= 0) r.note = undefined
  const s = r.kit,
    d = worldD(r),
    local = biome(d, r.mode),
    old = segment(d)
  const post = nearestPost(r, posts)
  const climb = local === 'crag' || local === 'snow'
  const hazard = climb || local === 'wind'
  const windRun = local === 'wind'
  const long = !r.mode
  const level = s.difficulty
  const rate = [0.64, 1, 1.36][level]
  const assist = r.auto
  const crouch = k.crouch || k.grip
  r.held = crouch
  if (assist) {
    r.yaw = mix(r.yaw, 0, clamp(dt * 5))
    r.pitch = mix(r.pitch, 0, clamp(dt * 4))
    r.assistTime += dt
  }
  r.weather = weatherNow(r)
  if (!r.online) r.minute += dt * (long ? (s.light ? 0.85 : 1.35) : 0.52)
  const env = air(r)
  const slope = height(r.x, d + 0.5) - height(r.x, d - 0.5)
  const f = assist ? (r.returning ? -1 : 1) : k.forward
  const side = assist ? clamp(-r.x * 0.88, -0.84, 0.84) : k.side
  const speedKey = !assist && k.sprint && r.stamina > 5 && !crouch && !r.leg
  const wants = Math.abs(f) + Math.abs(side) > 0.02
  const angle = assist ? 0 : r.yaw
  const targetSpeed =
    r.mode === 1 ? 0.63 : r.mode === 2 ? 0.95 : r.mode === 3 ? 1.15 : r.mode === 4 ? 0.52 : 2.72
  const effort =
    (climb ? 1.28 : 1) *
    (speedKey ? 1.88 : 1) *
    (1 + Math.max(0, slope) * 0.72) *
    (0.74 + grams(s.counts) / 38500) *
    (wears(r, G.Poles) ? 0.91 : 1.08)
  let speed =
    targetSpeed *
    (long && hazard ? 0.7 : 1) *
    (speedKey ? 1.53 : assist ? 0.91 : 1) *
    (crouch && !hazard ? 0.62 : 1) *
    (r.leg && long ? 0.47 : 1) *
    (r.stamina < 8 ? 0.64 : 1) *
    (r.altitudeRisk > 60 ? 0.7 : 1) *
    (r.justSlipped > 0 ? 0.27 : 1)
  r.justSlipped = Math.max(0, r.justSlipped - dt)
  const gust = surge(r)
  if (hazard) {
    r.target = 0.55 * Math.sin(r.time * 0.88 + r.daily * 0.11) + 0.17 * Math.sin(r.time * 1.7)
    if (assist) {
      r.balance = mix(r.balance, r.target, clamp(dt * (4.8 - level * 0.45)))
    } else {
      r.balance +=
        dt * (k.side * 1.83 + gust * (windRun ? 0.48 : 0.18) * (crouch ? 0.55 : 1) - r.balance * 0.8)
      if (crouch && Math.abs(k.side) < 0.08) r.balance = mix(r.balance, r.target, dt * 1.95)
    }
    r.balance = clamp(r.balance, -1, 1)
    r.stable = inBand(r)
    const gripped = crouch || post?.kind === 2
    if (!r.stable) speed *= gripped ? 0.72 : 0.37
    if (windRun) speed *= clamp(1 - 0.29 * Math.max(0, gust), 0.48, 1)
    // Following the track keeps the rhythm but cannot feel a gust coming. The
    // walker has to brace through it, except on the most relaxed difficulty.
    const danger = assist
      ? gust > SURGE && !gripped
        ? [0.16, 0.95, 1.3][level]
        : gripped
          ? -0.9
          : -0.07
      : (r.stable ? -0.85 : 0.39) +
        (gripped ? (r.stable ? -0.35 : -0.21) : 0.16) +
        (windRun ? 0.07 : 0) +
        (r.stamina < 4 ? 0.12 : 0)
    r.stress = clamp(r.stress + dt * (wants ? danger : -0.37), 0, 1.1)
    if (r.stress >= 1) {
      r.stress = 0
      r.slips++
      r.justSlipped = 1.1
      r.balance = 0
      r.d = Math.max(0, r.d - (inBag(r, G.Rope) ? 1.2 : 3.4))
      r.hp -= rate * (wears(r, G.Spikes) ? 2.2 : 5)
      r.stamina = Math.max(0, r.stamina - 9 * rate)
      const broken = r.auto && !r.returning
      if (broken) r.auto = false
      if (r.slips % 3 === 0 && long && !wears(r, G.Spikes)) r.leg = true
      notice(
        r,
        r.leg
          ? '脚踝受伤，用敷料固定'
          : broken
            ? '被带倒了，循迹中断。遇风先按住稳身'
            : '打滑了，按住稳身再前进',
        'alert'
      )
    }
  } else {
    r.balance *= Math.exp(-dt * 5)
    r.stress = 0
    r.stable = true
  }
  if (assist && r.stamina < 5) speed *= 0.68
  let sideways = climb && !assist ? 0 : side
  const n = Math.max(1, Math.hypot(f, sideways))
  let vd = (Math.cos(angle) * f - Math.sin(angle) * sideways) / n
  let vx = (Math.sin(angle) * f + Math.cos(angle) * sideways) / n
  if (wants && !assist && (r.weather === 3 || r.weather === 5 || r.temp < 35) && post?.kind !== 0)
    vx += Math.sin(r.time * 0.5) * 0.074
  if (windRun && wants && !assist) vx += gust * (crouch ? 0.05 : 0.36)
  if (r.mode === 4) speed *= 0.73 + 0.43 * Math.sin(r.gait * 2 * Math.PI) ** 2
  const dx = vx * speed * dt,
    dd = vd * speed * dt
  const base = worldD(r)
  const [nextX, nextD] = resolve && (dx || dd) ? resolve(r.x, base, dx, dd) : [r.x + dx, base + dd]
  const limit = r.mode ? 4.7 : 21
  const oldX = r.x,
    oldD = r.d
  r.x = clamp(nextX, -limit, limit)
  r.d = clamp(nextD - MODES[r.mode].start, 0, MODES[r.mode].length)
  r.moving = Math.hypot(r.x - oldX, r.d - oldD) / dt
  if (r.moving < 0.01) r.moving = 0
  r.gait += (r.moving * dt) / (r.mode === 4 ? 0.48 : climb ? 0.59 : 0.98)
  r.steps = Math.floor(r.gait)
  r.best = Math.max(r.best, r.d)
  if (Math.abs(r.x) > 17 && r.stress > 0.6 && !crouch) r.result = 'slide'
  const current = segment(worldD(r))
  if (current !== old) {
    r.seen |= 1 << current
    notice(r, ZONES[current][0] + '  ·  ' + ZONES[current][3], 'good', 4.2)
  }
  if (r.returning && r.d <= r.retreatTo + 0.25) r.result = 'retreat'
  if (long && inLake(r.x, r.d)) {
    r.swim += dt
    r.wet = 100
    r.temp -= dt * 0.12
    if (r.swim > 1 && r.swim < 1 + dt) notice(r, '落水了，向山脊中心移动！', 'alert', 6)
    if (r.swim >= 9) r.result = 'drown'
  } else r.swim = 0
  const intensity = r.moving > 0 ? effort : 0
  const exhaustion =
    (intensity * 1.04 - 0.82 + (r.thirst > 77 ? 0.33 : 0) + (r.hunger > 85 ? 0.22 : 0)) * rate
  r.stamina = clamp(
    r.stamina + dt * (r.moving === 0 ? 4.6 : !speedKey && !hazard && r.stamina < 13 ? 0.38 : -exhaustion),
    0,
    100
  )
  const protection = wears(r, G.Shell) ? (0.98 * r.shell) / 100 : 0
  const rain = r.weather === 2 || r.weather === 6 ? 0.69 : r.weather === 4 || r.weather === 5 ? 0.17 : 0
  r.shell = Math.max(0, r.shell - dt * rain * 0.1 * rate)
  r.wet = clamp(
    r.wet + dt * (rain * (1 - protection) + (env.felt > 13 ? intensity * 0.072 : 0) - (rain ? 0 : 0.087)),
    0,
    100
  )
  r.warmth = Math.max(0, r.warmth - dt)
  const cold = env.felt + (post?.kind === 1 ? 7 : 0) + (post?.kind === 3 ? 4 : 0)
  const thermal = cold < 0 ? Math.max(-0.058, cold * 0.0042) * rate : cold > 6 ? 0.018 : 0.007
  r.temp = clamp(r.temp + thermal * dt, 29, 37.1)
  r.hunger = clamp(r.hunger + dt * (0.077 + 0.047 * intensity) * rate, 0, 100)
  r.thirst = clamp(r.thirst + dt * (0.086 + 0.08 * intensity + 0.005 * Math.max(0, env.felt)) * rate, 0, 100)
  r.pulse = mix(
    r.pulse,
    71 + Math.min(119, 35 * intensity + 17 * slope + (100 - r.stamina) * 0.23),
    clamp(dt * 0.68)
  )
  r.altitudeRisk = clamp(
    r.altitudeRisk + dt * (env.altitude > 3200 && r.pulse > 146 ? 0.88 * rate : -0.54),
    0,
    100
  )
  r.hp = clamp(
    r.hp -
      dt *
        ((r.temp < 34 ? 0.73 : 0) +
          (r.hunger >= 98 ? 0.15 : 0) +
          (r.thirst >= 98 ? 0.39 : 0) +
          (r.altitudeRisk > 82 ? 0.23 : 0)) *
        rate,
    0,
    100
  )
  if (r.recorder || r.lamp) {
    r.energy = clamp(
      r.energy - dt * ((r.recorder ? 0.19 : 0) + (r.lamp ? 0.24 : 0)) * (env.degrees < 0 ? 1.18 : 1),
      0,
      100
    )
    if (!r.energy) {
      r.lamp = false
      r.recorder = false
      notice(r, '电量用尽，可用备用电源充电', 'alert')
    }
  }
  if (r.temp < 31.5) r.result = 'cold'
  if (r.hp <= 0) r.result = 'health'
  if (!r.result && done(r) >= 1) {
    if (Math.abs(r.x) < (long ? 8 : 2.5)) r.result = 'finish'
    else if (!r.note) notice(r, r.x > 0 ? '目标在左侧，向左靠拢' : '目标在右侧，向右靠拢')
  }
}
export function score(r: Run) {
  const base = r.mode ? 120000 : 500000
  const timePenalty = r.time * (r.mode ? 280 : 53)
  return Math.max(
    1,
    Math.round(
      base +
        5000 * r.kit.difficulty +
        r.hp * 20 +
        r.stamina * 5 -
        timePenalty -
        r.slips * 850 -
        r.assistTime * (r.mode ? 200 : 37)
    )
  )
}
export function postBenefit(p: Post) {
  return POSTS[p.kind] + ' · ' + ['引导方向', '遮风回温', '辅助稳身', '暖身休息'][p.kind]
}
export function countBits(mask: number) {
  let n = 0
  for (let i = 0; i < STATIONS; i++) if (mask & (1 << i)) n++
  return n
}
