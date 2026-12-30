import type { Obstacle } from '../game/footing'
import {
  center,
  clamp,
  forest,
  height,
  inClearing,
  lakeD,
  lakeMask,
  mix,
  pavement,
  rockField,
  smooth,
  snowline,
  springDistance,
  staircase,
} from '../game/land'
import type { Batch } from './batch'
import { carve, place, type Kind } from './rocks'

const CHUNK = 30
interface Site {
  base: number
  rand: () => number
  stones: Batch
  distant: Batch
  solids: Obstacle[]
  shade(x: number, d: number, radius: number, dark: number, stretch?: number): void
}
/** Lays out all stone in one chunk: rockfall on both flanks, the climbs, wind-swept pavement and shore. */
export function* scatter({ base, rand, stones, distant, solids, shade }: Site) {
  function set(
    kind: Kind,
    x: number,
    d: number,
    r: number,
    h: number,
    sink: number,
    snow: number,
    solid = false
  ) {
    const s = place(rand, kind, r, h, snow)
    // Stones on the forest floor are earth-stained rather than fresh and pale.
    if (r < 0.4) {
      s.light *= 1 - 0.34 * forest(d)
      s.tint = mix(s.tint, 1, 0.7 * forest(d))
    }
    s.x = center(d) + x
    s.y = height(x, d) + h * (1 - sink * 2) * 0.8
    s.z = -d
    carve(stones, s)
    if (r > 0.55) carve(distant, s, true)
    if (solid) solids.push({ x, d, radius: Math.min(Math.abs(x) - 0.65, r * 0.87 + 0.15) })
    if (r > 0.1) shade(x - 0.2 * r, d - 0.2 * r, r * 1.75, 0.5)
  }
  const blocked = (x: number, d: number, r: number) =>
    lakeMask(x, d) > 0.25 || springDistance(x, d) < 0.84 || inClearing(x, d, r + 0.15)

  // Rockfall gathers in piles: one or two large pieces, their fragments downhill, then rubble.
  for (let pile = 0; pile < 15; pile++) {
    if (pile % 3 === 2) yield
    const d0 = base + rand() * CHUNK
    const alpine = Math.max(rockField(d0), 0.82 * snowline(d0), 0.52 * (1 - forest(d0)))
    const side = rand() > 0.5 ? 1 : -1
    const x0 = side * (3.1 + rand() ** 1.35 * 14.5)
    const lead = (0.42 + rand() ** 1.5 * 1.5) * mix(0.72, 1.32, alpine)
    const keep = rand()
    const count = 4 + Math.floor(rand() * 5 + alpine * 6)
    if (keep > 0.42 + 0.58 * alpine) continue
    for (let i = 0; i < count; i++) {
      const a = rand() * Math.PI * 2,
        reach = i === 0 ? 0 : lead * (0.75 + rand() * 1.35)
      const x = x0 + Math.cos(a) * reach,
        d = d0 + Math.sin(a) * reach * 1.15
      const r = Math.min(i === 0 ? lead : lead * (0.2 + rand() ** 1.6 * 0.6), 0.14 + Math.abs(x) * 0.42)
      const roll = rand()
      const kind: Kind = roll < 0.3 ? 'slab' : roll < 0.84 ? 'block' : 'shard'
      const h =
        r *
        (kind === 'slab' ? 0.27 + rand() * 0.2 : kind === 'shard' ? 0.95 + rand() * 0.6 : 0.58 + rand() * 0.5)
      if (d < base || d >= base + CHUNK || Math.abs(x) < 1.15 || blocked(x, d, r)) continue
      set(kind, x, d, r, h, 0.3 + rand() * 0.16, snowline(d), h > 0.42)
    }
  }
  // Single stones between the piles and grit along the tread.
  for (let i = 0; i < 118; i++) {
    if (i % 40 === 0) yield
    const d = base + rand() * CHUNK,
      grit = i > 46
    const x = (rand() > 0.5 ? 1 : -1) * (grit ? 0.1 + rand() ** 1.3 * 7.4 : 0.5 + rand() * 9)
    const r = Math.min(grit ? 0.03 + rand() ** 2 * 0.1 : 0.08 + rand() ** 2 * 0.36, 0.08 + Math.abs(x) * 0.4)
    const snow = snowline(d)
    const roll = rand()
    if (blocked(x, d, r) || roll < snow * (grit ? 0.72 : 0.3)) continue
    set(roll > 0.62 ? 'slab' : 'block', x, d, r, r * (0.26 + rand() * 0.34), 0.42, snow * (grit ? 0.35 : 0.8))
  }
  // Wind strips the gaps down to frost-heaved plates, frozen in at odd angles.
  if (pavement(base) + pavement(base + 15) + pavement(base + 30) > 0)
    for (let i = 0; i < 430; i++) {
      if (i % 40 === 0) yield
      const d = base + rand() * CHUNK,
        x = (rand() - 0.5) * 2 * (0.3 + rand() * 11)
      const r = 0.24 + rand() ** 1.7 * 0.82
      if (rand() > pavement(d) * 0.94 || blocked(x, d, r)) continue
      const s = place(
        rand,
        'slab',
        r,
        0.07 + r * 0.1 + rand() * 0.05,
        (Math.abs(x) < 1.6 ? 0.02 : 0.06) + rand() * 0.2
      )
      s.x = center(d) + x
      s.y = height(x, d) - s.h * (Math.abs(x) < 1.3 ? 0.98 : 0.3 - rand() * 0.55)
      s.z = -d
      s.tiltX =
        (height(x + 0.4, d) - height(x - 0.4, d)) / 0.8 + (rand() - 0.5) * (Math.abs(x) < 1.3 ? 0.16 : 0.5)
      s.tiltZ =
        (rand() - 0.5) * (Math.abs(x) < 1.3 ? 0.12 : 0.44) - (height(x, d + 0.4) - height(x, d - 0.4)) / 0.8
      carve(stones, s)
      shade(x, d, r * 1.3, 0.34)
    }
  // Stone staircase: every piece is large enough to stand on, and the flanks rise into a gully.
  if (staircase(base) + staircase(base + 10) + staircase(base + 20) + staircase(base + 30) > 0)
    for (let row = 0; row < 38; row++) {
      if (row % 3 === 0) yield
      for (let col = -6; col <= 6; col++) {
        const d = base + (row + 0.5 + (rand() - 0.5) * 0.7) * (CHUNK / 38)
        const x = (col + (row % 2) * 0.5 + (rand() - 0.5) * 0.5) * 0.92
        const wide = 0.44 + rand() ** 1.4 * 0.5
        const roll = rand(),
          lift = rand()
        if (staircase(d) < 0.5 || blocked(x, d, wide)) continue
        const off = Math.abs(x)
        const wall = smooth(1.25, 4.4, off)
        const r = wide * (1 + wall * 0.75)
        const h = r * (0.55 + roll * 0.3) * (1 + wall * 0.5)
        const top = off < 1.25 ? -0.03 + lift * 0.2 : 0.08 + lift * 0.3 + wall * (0.35 + lift * 1.15)
        const s = place(rand, off < 1.25 && roll < 0.45 ? 'slab' : 'block', r, h, 0)
        if (off < 1.25) {
          s.tiltX *= 0.4
          s.tiltZ = -0.1 + s.tiltZ * 0.4
        }
        s.x = center(d) + x
        s.y = height(x, d) + top - h * 0.8
        s.z = -d
        carve(stones, s)
        if (r > 0.6) carve(distant, s, true)
        if (off > 1.7 && top > 0.55) solids.push({ x, d, radius: Math.min(off - 0.75, r * 0.8) })
        shade(x, d, r * 1.3, 0.3)
      }
    }
  if (Math.abs(base + CHUNK / 2 - lakeD) < 70)
    for (let i = 0; i < 280; i++) {
      const a = rand() * Math.PI * 2,
        ring = 0.91 + 0.19 * rand()
      const d = lakeD + 29 * ring * Math.sin(a)
      const r = 0.05 + rand() ** 2.5 * 1.1
      if (d < base || d >= base + CHUNK) continue
      const x = 24 + 22 * ring * Math.cos(a) + center(lakeD) - center(d)
      if (x < 2.5) continue
      set(rand() < 0.5 ? 'slab' : 'block', x, d, r, r * clamp(0.35 + rand() * 0.4), 0.34, 0.71)
    }
}
