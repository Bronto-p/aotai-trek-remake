import * as T from 'three'
import { Footing, type Obstacle } from '../game/footing'
import {
  center,
  clamp,
  forest,
  height,
  inClearing,
  springDistance,
  lakeMask,
  lakeD,
  mix,
  rng,
  rockField,
  smooth,
  snowline,
} from '../game/land'
import type { Palette } from './materials'

const TAU = Math.PI * 2
const { sin, cos, abs, pow, max, min } = Math
export class Batch {
  p: number[] = []
  uv: number[] = []
  data: number[] = []
  idx: number[] = []
  vertex(x: number, y: number, z: number, u = 0, v = 0, a = 1, b = 0, c = 0) {
    this.p.push(x, y, z)
    this.uv.push(u, v)
    this.data.push(a, b, c)
    return this.p.length / 3 - 1
  }
  face(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, b, d, c)
  }
  mesh(m: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('patchData', new T.Float32BufferAttribute(this.data, 3))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    return new T.Mesh(g, m)
  }
}
function noise(x: number, y: number) {
  let a = Math.imul(x, 15485863) ^ Math.imul(y, 126421)
  a = Math.imul(a ^ (a >>> 13), 0x27d4eb2d)
  return ((a ^ (a >>> 15)) >>> 0) / 4294967296
}
function wave(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    t = x - i,
    u = y - j
  return mix(mix(noise(i, j), noise(i + 1, j), t), mix(noise(i, j + 1), noise(i + 1, j + 1), t), u)
}
function ridges(x: number, y: number) {
  let v = 0,
    amp = 1
  for (let i = 0; i < 7; i++) {
    v += amp * (0.5 - abs(wave(x, y) - 0.5))
    const z = x
    x = x * 1.47 + y * 1.54 + 13.4
    y = y * 1.47 - z * 1.54
    amp *= 0.52
  }
  return v
}
export function mountains(pal: Palette) {
  const layers = new T.Group()
  for (let l = 0; l < 3; l++) {
    const batch = new Batch()
    const radial = [24, 32, 37][l],
      segments = [576, 912, 960][l],
      radius = [112, 277, 550][l]
    for (let a = 0; a <= segments; a++) {
      const th = (a / segments) * TAU
      const x = sin(th),
        z = -cos(th)
      const ridge = 0.62 + sin(th * 5 + 1.6 * l) * 0.088 + 0.036 * sin(th * 12 + 3 * l) + 0.014 * cos(th * 24)
      const outline =
        0.052 * sin(th * 3 + l * 1.4) +
        0.042 * sin(th * 7 + l) +
        0.021 * cos(th * 13 - 0.7 * l) +
        0.007 * sin(th * 29 + l * 5)
      const high =
        max(0, 1 - abs(sin((th - 0.37 + l * 0.18) * 0.5)) * 3.7) ** 1.45 * 0.221 +
        pow(max(0, cos(th - 0.93)), 49) * 0.12
      for (let k = 0; k <= radial; k++) {
        const t = k / radial
        const r = radius * (0.44 + t * 0.83)
        const X = x * r,
          Z = z * r
        const rough = ridges((X / radius) * 6.4 + l * 43, (Z / radius) * 6.4)
        const peak = 1 - abs(t - ridge)
        const y =
          (peak - 1) * (0.65 + 0.24 * rough) +
          (rough - 0.52) * 0.16 +
          outline +
          [-0.069, 0.012, 0.089][l] +
          high * [0.04, 0.91, 0.74][l]
        const h = k === 0 || k === radial ? -radius * 1.6 : y * radius
        const id = batch.vertex(X, h, Z, th * radius * 0.92, h + r * 0.31, l, clamp(0.45 + y * 1.91), 0)
        if (k && a) batch.face(id - radial - 2, id - 1, id - radial - 1, id)
      }
    }
    const template = batch.mesh(pal.peak).geometry
    const width = segments / 12
    for (let j = 0; j < 12; j++) {
      const part = new T.BufferGeometry()
      const chunk = (radial + 1) * width
      const first = chunk * j,
        last = first + chunk + radial + 1
      for (const [name, attr] of Object.entries(template.attributes)) {
        part.setAttribute(
          name,
          new T.BufferAttribute(attr.array.slice(first * attr.itemSize, last * attr.itemSize), attr.itemSize)
        )
      }
      const count = 6 * width * radial
      part.setIndex(Array.from(template.index!.array.slice(j * count, (j + 1) * count), (i) => i - first))
      layers.add(new T.Mesh(part, pal.peak))
    }
    template.dispose()
  }
  return layers
}
interface Proto {
  p: number[]
  idx: number[]
}
function boulder(seed: number, detail: number) {
  const rand = rng(seed)
  const points: number[] = [],
    index: number[] = []
  const divisions = detail
  const lookup = new Map<string, number>()
  const grain = rand() * 5,
    shear = rand() * 0.81 - 0.4
  const power = 2.4 + rand() * 2.1
  function sample(i: number, j: number, k: number) {
    const key = i + ',' + j + ',' + k
    const known = lookup.get(key)
    if (known !== undefined) return known
    let x = (i / divisions) * 2 - 1,
      y = (j / divisions) * 2 - 1,
      z = (k / divisions) * 2 - 1
    const length = pow(pow(abs(x), power) + pow(abs(y), power) + pow(abs(z), power), 1 / power)
    const crumple =
      (1 + 0.14 * sin(x * 3 + 2.3 * z + grain) * cos(2.8 * y + grain) + 0.119 * (rand() - 0.5)) / length
    x *= crumple
    y *= crumple
    z *= crumple
    x += y * shear + z * 0.147
    y = min(y, 1.04 + 0.32 * x + 0.17 * z)
    z += y * 0.17 + 0.053 * sin((y + grain) * 8)
    const id = points.length / 3
    points.push(x, y, z)
    lookup.set(key, id)
    return id
  }
  for (let axis = 0; axis < 3; axis++)
    for (const side of [0, divisions]) {
      const idx = (i: number, j: number) =>
        axis === 0 ? sample(side, i, j) : axis === 1 ? sample(j, side, i) : sample(i, j, side)
      for (let i = 0; i < divisions; i++)
        for (let j = 0; j < divisions; j++) {
          const a = idx(i, j),
            b = idx(i + 1, j),
            c = idx(i, j + 1),
            d = idx(i + 1, j + 1)
          if (side === 0) index.push(a, c, b, b, c, d)
          else index.push(a, b, c, b, d, c)
        }
    }
  return { p: points, idx: index }
}
const rocks: Proto[][] = [1, 2, 4, 6].map((sub, l) =>
  Array.from({ length: 14 }, (_, i) => boulder(2325567 + i * 73108 + l, sub))
)
function stone(
  batch: Batch,
  rand: () => number,
  x: number,
  y: number,
  z: number,
  r: number,
  h: number,
  snow: number
) {
  const proto = rocks[r < 0.12 ? 0 : r < 0.42 ? 1 : r < 1.1 ? 2 : 3][Math.floor(rand() * 14)]
  const shift = batch.p.length / 3,
    angle = rand() * TAU,
    tilt = (rand() - 0.5) * 0.53
  const stretch = 0.54 + rand() * 0.6,
    tint = rand(),
    brightness = 0.81 + rand() * 0.25
  for (let i = 0; i < proto.p.length; i += 3) {
    const xx = proto.p[i] * r,
      yy = proto.p[i + 1] * h,
      zz = proto.p[i + 2] * r * stretch
    batch.vertex(
      x + xx * cos(angle) - zz * sin(angle),
      y + yy + xx * tilt,
      z + xx * sin(angle) + zz * cos(angle),
      0,
      0,
      (0.72 + 0.29 * clamp(proto.p[i + 1] + 0.14)) * brightness,
      snow,
      tint
    )
  }
  for (const id of proto.idx) batch.idx.push(shift + id)
}
function spray(
  b: Batch,
  x: number,
  y: number,
  z: number,
  angle: number,
  w: number,
  len: number,
  lift: number,
  type: number,
  bright: number,
  sway: number,
  shade = 1
) {
  const dx = cos(angle) * len,
    dz = sin(angle) * len
  const wx = -sin(angle) * w * 0.5,
    wz = cos(angle) * w * 0.5
  const u = (type % 2) * 0.5 + 0.006,
    v = type < 2 ? 0.505 : 0.005
  const a = b.p.length / 3
  const off = type === 1 ? 0.16 : 0
  for (let k = 0; k < 3; k++) {
    const t = k * 0.5,
      L = t * (2 - t)
    const Y = y + lift * t + 0.095 * w * sin(t * Math.PI)
    const f = 0.88 + 0.12 * L
    for (let s = 0; s < 2; s++) {
      const side = (s * 2 - 1 + off * (1 - t)) * f
      b.vertex(
        x + dx * t + wx * side,
        Y,
        z + dz * t + wz * side,
        u + s * 0.486,
        v + 0.489 * t,
        shade * (0.78 + 0.22 * t),
        bright,
        t * sway
      )
    }
  }
  b.face(a, a + 1, a + 2, a + 3)
  b.face(a + 2, a + 3, a + 4, a + 5)
}
function pine(
  trunk: Batch,
  branch: Batch,
  rand: () => number,
  x: number,
  y: number,
  z: number,
  size: number,
  larch: boolean,
  detail: boolean
) {
  const angle = rand() * TAU
  const lean = (rand() - 0.42) * size * 0.14,
    bend = 0.062 * size * sin(angle)
  const sides = detail ? 8 : 5
  const barkTint = 0.71 + 0.29 * rand()
  for (let j = 0; j < 5; j++) {
    const t = [-0.05, 0.025, 0.22, 0.67, 1][j]
    const r = [0.05, 0.033, 0.023, 0.012, 0.0015][j] * size
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU + angle
      const id = trunk.vertex(
        x + cos(a) * r + lean * t * t,
        y + size * t,
        z + sin(a) * r + bend * t,
        i / sides,
        t * size,
        barkTint * (j === 0 ? 0.48 : 1)
      )
      if (i && j) trunk.face(id - sides - 2, id - 1, id - sides - 1, id)
    }
  }
  const count = detail ? (larch ? 50 : 65) : larch ? 25 : 29
  const tint = (larch ? 0.91 : 0.88) + rand() * 0.27
  const base = 0.13 + rand() * 0.23
  const width = larch ? 0.3 : 0.236
  for (let j = 0; j < count; j++) {
    const h = j / count,
      t = base + h * (1 - base)
    const a = j * 2.39996 + angle + rand() * 0.31
    const s = size * (width * (1 - h) ** 0.7 + 0.02) * (0.69 + rand() * 0.46)
    spray(
      branch,
      x + lean * t * t,
      y + t * size,
      z + bend * t,
      a,
      s * (detail ? 1.16 : 1.65),
      s,
      s * (h * 0.64 - 0.28 + rand() * 0.25),
      larch ? 1 : 0,
      tint * (0.87 + 0.23 * rand()),
      s * 0.052,
      0.64 + 0.36 * h
    )
  }
  for (let i = 0; i < 4; i++)
    spray(
      branch,
      x + lean * 0.97,
      y + size * 0.89,
      z + bend,
      i * 1.57,
      0.093 * size,
      0.017 * size,
      0.145 * size,
      larch ? 1 : 0,
      tint,
      0.095
    )
}

const CHUNK = 30
const grid = [-76, -53, -38, -29, -23, -19, -16, -13, -11, -9.5, -8.2, -7.1, -6.2, -5.4, -4.7, -4.1]
for (let i = -12; i <= 12; i++) grid.push(i * 0.3)
grid.push(4.1, 4.7, 5.4, 6.2, 7.1, 8.2, 9.5, 11, 13, 16, 19, 23, 29, 38, 53, 76)
const lakeGrid = [...grid.filter((x) => x <= 9.5), ...Array.from({ length: 60 }, (_, i) => 10 + 0.8 * i), 76]
export function landChunk(k: number, pal: Palette) {
  const solids: Obstacle[] = []
  let largeEnd = 0
  const floor = new Batch(),
    stones = new Batch(),
    wood = new Batch(),
    leaves = new Batch()
  const base = k * CHUNK
  const columns = Math.abs(base + CHUNK / 2 - lakeD) < 70 ? lakeGrid : grid
  const rand = rng(k * 948329 + 145902)
  const segs = 72
  for (let j = 0; j <= segs; j++) {
    const d = base + (j / segs) * CHUNK,
      x0 = center(d),
      rock = rockField(d),
      snow = snowline(d)
    for (let i = 0; i < columns.length; i++) {
      const x = columns[i]
      const y = height(x, d)
      const ao = 0.91 + sin(x * 0.9 + d * 0.25) * 0.046 + 0.038 * sin(x * 0.5 + d * 0.9)
      const id = floor.vertex(x0 + x, y, -d, x, 1 - forest(d), ao, snow, rock)
      if (i && j) floor.face(id - columns.length - 1, id - columns.length, id - 1, id)
    }
  }
  function shade(x: number, d: number, rad: number, dark: number, stretch = 1) {
    const id = ((d - base) * segs) / CHUNK,
      depth = ((rad * segs) / CHUNK) * stretch
    for (let j = max(0, Math.floor(id - depth)); j <= min(segs, Math.ceil(id + depth)); j++) {
      const ratio = (j - id) / depth
      for (let i = 0; i < columns.length; i++) {
        const diff = (columns[i] - x) / rad
        const f = clamp(1 - ratio * ratio - diff * diff)
        floor.data[(j * columns.length + i) * 3] *= 1 - dark * f * f
      }
    }
  }
  for (let i = 0; i < 235; i++) {
    if (i === 50) largeEnd = stones.idx.length
    const d = base + rand() * CHUNK,
      rock = rockField(d),
      snow = snowline(d)
    const side = rand() > 0.5 ? 1 : -1
    const big = i < 50,
      tiny = i > 133
    const x = side * (big ? 1.65 + rand() ** 1.6 * 16.5 : tiny ? rand() ** 1.5 * 7.6 : 0.45 + rand() * 8)
    if (lakeMask(x, d) > 0.25 || springDistance(x, d) < 0.84) continue
    if (big && rand() > 0.43 + 0.57 * rock) continue
    const y = height(x, d)
    const radius = big
      ? 0.28 + rand() ** 1.65 * (1.57 + rock * 1.65)
      : tiny
        ? 0.035 + rand() * 0.108
        : 0.09 + rand() ** 1.8 * 0.44
    const r = min(radius, 0.16 + abs(x) * 0.58)
    if (inClearing(x, d, r + 0.15)) continue
    const h = r * (big ? 0.45 + rand() * (0.69 + rock * 1.04) : 0.32 + rand() * 0.42)
    stone(stones, rand, center(d) + x, y - h * 0.24, -d, r, h, snow)
    if (h > 0.55) solids.push({ x, d, radius: Math.min(Math.abs(x) - 0.65, r * 0.87 + 0.15) })
    if (r > 0.09) shade(x - 0.25 * r, d - 0.24 * r, r * 1.85, 0.47)
  }
  // Low ledges on the rock climb are solid part of the tread, separate from flank boulders.
  for (let i = 0; i < 42; i++) {
    const d = base + rand() * CHUNK
    if (rockField(d) < 0.52) continue
    const x = (rand() - 0.5) * 3.3,
      r = 0.12 + rand() * 0.63
    stone(stones, rand, center(d) + x, height(x, d) - 0.11, -d, r, 0.19 + r * 0.19, 0)
    shade(x, d, r * 1.4, 0.41)
  }
  for (let i = 0; i < 88; i++) {
    const d = base + rand() * CHUNK
    const x = (rand() > 0.5 ? 1 : -1) * (2.6 + rand() ** 1.1 * 27)
    const woods = forest(d)
    if (rand() > woods * 0.88 || abs(x) < 3.2 || inClearing(x, d, 0.65)) continue
    const h = (4.8 + rand() ** 0.73 * 10.8) * (0.43 + 0.57 * woods)
    solids.push({ x, d, radius: 0.18 + h * 0.032 })
    pine(
      wood,
      leaves,
      rand,
      center(d) + x,
      height(x, d) - 0.22,
      -d,
      h,
      rand() < (1 - woods) * 0.72 + 0.145,
      abs(x) < 10
    )
    shade(x, d, 1.25 + 0.22 * h, 0.31)
    shade(x - 1.25, d - 1.5, 2.8, 0.24, 1.9)
  }
  const branchEnd = leaves.idx.length
  if (columns === lakeGrid) {
    const shoreline = rng(187654)
    for (let i = 0; i < 280; i++) {
      const a = shoreline() * TAU
      const radius = 0.91 + 0.19 * shoreline()
      const d = lakeD + 29 * radius * sin(a)
      if (d < base || d >= base + CHUNK) continue
      const x = 24 + 22 * radius * cos(a) + center(lakeD) - center(d)
      if (x < 2.5) continue
      const b = 0.05 + shoreline() ** 2.5 * 1.23
      const y = height(x, d)
      stone(stones, shoreline, center(d) + x, y - 0.09, -d, b, b * 0.71, 0.71)
      shade(x, d, b * 1.22, 0.31)
    }
  }
  for (let i = 0; i < 875; i++) {
    const d = base + rand() * CHUNK,
      woods = forest(d),
      snow = snowline(d)
    const x = (rand() > 0.5 ? 1 : -1) * (0.51 + rand() ** 1.74 * 15)
    if (
      rand() < snow * 0.97 + rockField(d) * 0.66 ||
      lakeMask(x, d) > 0.28 ||
      springDistance(x, d) < 0.98 ||
      inClearing(x, d, -0.48)
    )
      continue
    const y = height(x, d) - 0.023
    const size = (0.075 + rand() ** 1.4 * 0.356) * smooth(0.42, 2.05, abs(x)) + 0.045
    const shrub = woods > 0.39 && rand() < 0.18
    const bright = (shrub ? 0.7 : 0.62) + 0.44 * rand()
    const orientation = rand() * TAU
    for (let b = 0; b < (shrub ? 4 : 2); b++) {
      const l = size * (0.66 + rand() * 0.61) * (shrub ? 1.38 : 1)
      spray(
        leaves,
        center(d) + x,
        y,
        -d,
        orientation + b * 1.79,
        l * 1.3,
        l * (shrub ? 0.79 : 0.23),
        l,
        shrub ? 2 : 3,
        bright,
        l * 0.32,
        0.94 - woods * 0.2
      )
    }
    if (size > 0.26) shade(x, d, size * 1.6, 0.17)
  }
  const group = new T.Group()
  const stoneMesh = stones.mesh(pal.stone)
  const greenery = leaves.p.length ? leaves.mesh(pal.leaves) : null
  group.add(floor.mesh(pal.floor), stoneMesh)
  if (wood.p.length) group.add(wood.mesh(pal.wood))
  if (greenery) group.add(greenery)
  group.children.forEach((obj) => obj.layers.enable((obj as T.Mesh).material === pal.leaves ? 2 : 1))
  return { group, solids, branchEnd, largeEnd, stoneMesh, greenery }
}
export class Terrain {
  root = new T.Group()
  readonly footing = new Footing()
  private chunks = new Map<number, ReturnType<typeof landChunk>>()
  private index = NaN
  private previousMode = false
  constructor(private pal: Palette) {}
  move(d: number, onscreen = false) {
    const k = Math.floor(d / CHUNK)
    if (k === this.index && this.previousMode === onscreen) return
    this.index = k
    this.previousMode = onscreen
    const wanted = onscreen
      ? [k, k + 1, k - 1, k + 2, k - 2, k + 3]
      : [k, k + 1, k - 1, k + 2, k - 2, k + 3, k + 4, k - 3]
    for (const [index, obj] of this.chunks)
      if (!wanted.includes(index)) {
        obj.solids.forEach((o) => this.footing.remove(o))
        obj.group.removeFromParent()
        obj.group.traverse((mesh) => {
          if (mesh instanceof T.Mesh) mesh.geometry.dispose()
        })
        this.chunks.delete(index)
      }
    for (const index of wanted)
      if (!this.chunks.has(index)) {
        const patch = landChunk(index, this.pal)
        this.chunks.set(index, patch)
        patch.solids.forEach((o) => this.footing.insert(o))
        this.root.add(patch.group)
      }
    for (const [i, patch] of this.chunks) {
      const near = Math.abs(i - k) <= 1
      patch.stoneMesh.geometry.setDrawRange(0, near ? Infinity : patch.largeEnd)
      patch.greenery?.geometry.setDrawRange(0, near ? Infinity : patch.branchEnd)
    }
  }
}
