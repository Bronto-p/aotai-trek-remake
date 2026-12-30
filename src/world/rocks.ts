import { clamp, rng, smooth } from '../game/land'
import type { Batch } from './batch'

// Frost-shattered rock. Each shape is an intersection of fracture planes with
// slightly worn edges, so the exact face normal is known at every vertex and a
// coarse mesh still reads as crisp, flat-sided stone.
interface Shape {
  p: Float32Array
  n: Float32Array
  idx: number[]
}
export type Kind = 'block' | 'slab' | 'shard'
const KINDS: Kind[] = ['block', 'slab', 'shard']
const VARIANTS = 12
const DETAIL = [2, 3, 4, 7]

function fractures(seed: number, kind: Kind) {
  const rand = rng(seed * 7919 + 1013)
  const planes: [number, number, number, number][] = []
  const add = (x: number, y: number, z: number, h: number) => {
    const l = Math.hypot(x, y, z)
    planes.push([x / l, y / l, z / l, h])
  }
  const sides = kind === 'shard' ? 4 + Math.floor(rand() * 2) : 5 + Math.floor(rand() * 3)
  const turn = rand() * 6.28
  for (let i = 0; i < sides; i++) {
    const a = turn + ((i + (rand() - 0.5) * 0.66) / sides) * Math.PI * 2
    add(Math.cos(a), (rand() - 0.42) * (kind === 'slab' ? 0.5 : 0.62), Math.sin(a), 0.72 + rand() * 0.27)
  }
  // Bedding plane on top, then a few broken corners.
  const lean = kind === 'slab' ? 0.16 : kind === 'shard' ? 1.1 : 0.55
  add((rand() - 0.5) * lean, 1, (rand() - 0.5) * lean, kind === 'shard' ? 0.93 : 0.72 + rand() * 0.18)
  add((rand() - 0.5) * 0.3, -1, (rand() - 0.5) * 0.3, 0.8)
  const chips = kind === 'slab' ? 3 : 5
  for (let i = 0; i < chips; i++) {
    const a = rand() * 6.28
    add(Math.cos(a), 0.35 + rand() * 0.95, Math.sin(a), 0.8 + rand() * 0.16)
  }
  return planes
}
function build(seed: number, kind: Kind, detail: number): Shape {
  const planes = fractures(seed, kind)
  const sharp = 15
  const pos: number[] = [],
    nor: number[] = [],
    idx: number[] = []
  const known = new Map<number, number>()
  const span = detail + 1
  const phase = seed * 1.7
  const vertex = (i: number, j: number, k: number) => {
    const key = (i * span + j) * span + k
    const found = known.get(key)
    if (found !== undefined) return found
    // tan() spacing gives evenly sized quads after projection to the sphere.
    const w = (n: number) => Math.tan(((n / detail) * 2 - 1) * 0.7854)
    let x = w(i),
      y = w(j),
      z = w(k)
    const l = Math.hypot(x, y, z)
    x /= l
    y /= l
    z /= l
    let sum = 0,
      nx = 0,
      ny = 0,
      nz = 0
    for (const [a, b, c, h] of planes) {
      const t = (x * a + y * b + z * c) / h
      if (t <= 0) continue
      const f = Math.pow(t, sharp - 1)
      sum += f * t
      nx += (a / h) * f
      ny += (b / h) * f
      nz += (c / h) * f
    }
    // Ledges follow the bedding of the parent rock.
    const ledge = 0.022 * Math.sin(y * 9 + x * 2.1 + phase) + 0.014 * Math.sin(x * 7 - z * 8 + phase * 2)
    const r = Math.pow(sum, -1 / sharp) * (1 + ledge)
    const m = Math.hypot(nx, ny, nz) || 1
    const id = pos.length / 3
    pos.push(x * r, y * r, z * r)
    nor.push(nx / m, ny / m, nz / m)
    known.set(key, id)
    return id
  }
  for (let axis = 0; axis < 3; axis++)
    for (const side of [0, detail]) {
      const at = (i: number, j: number) =>
        axis === 0 ? vertex(side, i, j) : axis === 1 ? vertex(j, side, i) : vertex(i, j, side)
      for (let i = 0; i < detail; i++)
        for (let j = 0; j < detail; j++) {
          const a = at(i, j),
            b = at(i + 1, j),
            c = at(i, j + 1),
            d = at(i + 1, j + 1)
          if (side === 0) idx.push(a, c, b, b, c, d)
          else idx.push(a, b, c, b, d, c)
        }
    }
  return { p: new Float32Array(pos), n: new Float32Array(nor), idx }
}
const cache = new Map<number, Shape>()
function shape(kind: number, variant: number, level: number) {
  const key = (kind * VARIANTS + variant) * 4 + level
  let s = cache.get(key)
  if (!s) cache.set(key, (s = build(kind * 41 + variant + 3, KINDS[kind], DETAIL[level])))
  return s
}
export interface Stone {
  kind: Kind
  x: number
  y: number
  z: number
  /** Half width, half height and depth ratio. */
  r: number
  h: number
  stretch: number
  turn: number
  tiltX: number
  tiltZ: number
  variant: number
  tint: number
  light: number
  snow: number
}
export function place(rand: () => number, kind: Kind, r: number, h: number, snow: number): Stone {
  const loose = kind === 'slab' ? 0.2 : 0.42
  return {
    kind,
    x: 0,
    y: 0,
    z: 0,
    r,
    h,
    stretch: 0.62 + rand() * 0.55,
    turn: rand() * Math.PI * 2,
    tiltX: (rand() - 0.5) * loose,
    tiltZ: (rand() - 0.5) * loose,
    variant: Math.floor(rand() * VARIANTS),
    tint: rand(),
    light: 0.84 + rand() * 0.24,
    snow,
  }
}
export function carve(batch: Batch, s: Stone, coarse = false) {
  const size = Math.max(s.r, s.h)
  const level = coarse ? 1 : size < 0.13 ? 0 : size < 0.36 ? 1 : size < 1.15 ? 2 : 3
  const proto = shape(KINDS.indexOf(s.kind), s.variant, level)
  const shift = batch.p.length / 3
  const c = Math.cos(s.turn),
    q = Math.sin(s.turn)
  const depth = s.r * s.stretch
  const load = s.snow > 0.2 ? Math.min(0.2, size * 0.17) * smooth(0.2, 0.75, s.snow) : 0
  for (let i = 0; i < proto.p.length; i += 3) {
    const px = proto.p[i] * s.r,
      pz = proto.p[i + 2] * depth
    let py = proto.p[i + 1] * s.h + px * s.tiltX + pz * s.tiltZ
    let ny = proto.n[i + 1] / s.h
    let nx = proto.n[i] / s.r - ny * s.tiltX,
      nz = proto.n[i + 2] / depth - ny * s.tiltZ
    const l = Math.hypot(nx, ny, nz)
    nx /= l
    ny /= l
    nz /= l
    // Snow has thickness: it builds on level faces and rounds off their rim.
    if (load && ny > 0.3) {
      const cover = smooth(0.42, 0.86, ny)
      py += load * cover
      const round = 0.5 * cover
      nx *= 1 - round
      nz *= 1 - round
      ny += round * 0.5
      const m = Math.hypot(nx, ny, nz)
      nx /= m
      ny /= m
      nz /= m
    }
    const low = clamp(proto.p[i + 1] * 0.62 + 0.62)
    batch.vertex(
      s.x + px * c - pz * q,
      s.y + py,
      s.z + px * q + pz * c,
      0,
      0,
      (0.5 + 0.5 * low) * s.light,
      s.snow,
      s.tint
    )
    batch.normal(nx * c - nz * q, ny, nx * q + nz * c)
  }
  for (const id of proto.idx) batch.idx.push(shift + id)
}
