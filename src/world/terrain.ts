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
import { Batch } from './batch'
import { scatter } from './scatter'
import type { Palette } from './materials'

const TAU = Math.PI * 2
const { sin, cos, abs, pow, max, min } = Math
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
/** Separate bent blades, tinted from the dense centre of the grass scan. */
function tuft(b: Batch, rand: () => number, x: number, y: number, z: number, size: number, bright: number) {
  const count = 7 + Math.floor(rand() * 7)
  for (let i = 0; i < count; i++) {
    const a = rand() * TAU,
      long = size * (0.75 + rand() * 1.05),
      bow = long * (0.18 + rand() * 0.62),
      w = 0.0024 + long * 0.0095
    const cx = cos(a),
      cz = sin(a),
      ox = x + cx * rand() * size * 0.22,
      oz = z + cz * rand() * size * 0.22
    const u = 0.722 + rand() * 0.05,
      dry = 0.8 + rand() * 0.45
    const start = b.p.length / 3
    for (let k = 0; k < 3; k++) {
      const t = k / 2,
        half = w * (1 - t * 0.55)
      const px = ox + cx * bow * t * t,
        pz = oz + cz * bow * t * t,
        py = y + long * t * (1 - 0.16 * t)
      for (const s of k === 2 ? [0] : [-1, 1])
        b.vertex(
          px - cz * half * s,
          py,
          pz + cx * half * s,
          u + s * 0.004,
          0.06 + t * 0.09,
          0.62 + 0.38 * t,
          bright * dry,
          t * long * 0.3
        )
    }
    b.idx.push(start, start + 1, start + 2, start + 1, start + 3, start + 2, start + 2, start + 3, start + 4)
  }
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
/** Builds one stretch of land in short steps, so walking never waits for a whole one. */
function* assemble(k: number, pal: Palette) {
  const solids: Obstacle[] = []
  const floor = new Batch(),
    stones = new Batch(150000, true),
    distant = new Batch(30000, true),
    wood = new Batch(),
    leaves = new Batch()
  const base = k * CHUNK
  const columns = Math.abs(base + CHUNK / 2 - lakeD) < 70 ? lakeGrid : grid
  const rand = rng(k * 948329 + 145902)
  const segs = 72
  for (let j = 0; j <= segs; j++) {
    if (j % 24 === 23) yield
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
        floor.data.data[(j * columns.length + i) * 3] *= 1 - dark * f * f
      }
    }
  }
  yield
  yield* scatter({ base, rand, stones, distant, solids, shade })
  for (let i = 0; i < 88; i++) {
    if (i % 22 === 0) yield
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
  for (let i = 0; i < 760; i++) {
    if (i % 190 === 0) yield
    const d = base + rand() * CHUNK,
      woods = forest(d),
      snow = snowline(d)
    const x = (rand() > 0.5 ? 1 : -1) * (0.51 + rand() ** 1.74 * 15)
    if (
      rand() < snow * 0.88 + rockField(d) * 0.66 ||
      lakeMask(x, d) > 0.28 ||
      springDistance(x, d) < 0.98 ||
      inClearing(x, d, -0.48)
    )
      continue
    const y = height(x, d) - 0.023
    const size = (0.075 + rand() ** 1.4 * 0.356 * (1 - 0.6 * snow)) * smooth(0.42, 2.05, abs(x)) + 0.045
    const shrub = woods > 0.39 && rand() < 0.18
    const bright = ((shrub ? 0.7 : 0.62) + 0.44 * rand()) * (1 - 0.45 * snow)
    const orientation = rand() * TAU
    if (!shrub) {
      tuft(leaves, rand, center(d) + x, y, -d, size, bright * mix(2.1, 1.05, woods))
      continue
    }
    for (let b = 0; b < 4; b++) {
      const l = size * (0.66 + rand() * 0.61) * 1.38
      spray(
        leaves,
        center(d) + x,
        y,
        -d,
        orientation + b * 1.79,
        l * 1.3,
        l * 0.79,
        l,
        2,
        bright,
        l * 0.32,
        0.94 - woods * 0.2
      )
    }
    if (size > 0.26) shade(x, d, size * 1.6, 0.17)
  }
  yield
  const group = new T.Group()
  const stoneMesh = stones.mesh(pal.stone),
    farStones = distant.mesh(pal.stone)
  yield
  const greenery = leaves.p.length ? leaves.mesh(pal.leaves) : null
  group.add(floor.mesh(pal.floor), stoneMesh, farStones)
  if (wood.p.length) group.add(wood.mesh(pal.wood))
  if (greenery) group.add(greenery)
  group.children.forEach((obj) => obj.layers.enable((obj as T.Mesh).material === pal.leaves ? 2 : 1))
  return { group, solids, branchEnd, stoneMesh, farStones, greenery }
}
type Patch = ReturnType<typeof landChunk>
function finish<R>(work: Generator<undefined, R>) {
  let step = work.next()
  while (!step.done) step = work.next()
  return step.value
}
export const landChunk = (k: number, pal: Palette) => finish(assemble(k, pal))
const now = () => performance.now()
export class Terrain {
  root = new T.Group()
  readonly footing = new Footing()
  private chunks = new Map<number, Patch>()
  private queue = new Map<number, ReturnType<typeof assemble>>()
  private index = NaN
  private previousMode = false
  constructor(private pal: Palette) {}
  private add(index: number, patch: Patch) {
    this.queue.delete(index)
    this.chunks.set(index, patch)
    patch.solids.forEach((o) => this.footing.insert(o))
    this.root.add(patch.group)
    this.detail()
  }
  private detail() {
    for (const [i, patch] of this.chunks) {
      const near = Math.abs(i - this.index) <= 1
      patch.stoneMesh.visible = near
      patch.farStones.visible = !near
      patch.greenery?.geometry.setDrawRange(0, near ? Infinity : patch.branchEnd)
    }
  }
  /** Spends a few milliseconds per frame on land that is still far away. */
  private work() {
    const until = now() + 3
    for (const [index, job] of this.queue) {
      do {
        const step = job.next()
        if (step.done) {
          this.add(index, step.value)
          break
        }
      } while (now() < until)
      if (now() >= until) return
    }
  }
  move(d: number, onscreen = false) {
    const k = Math.floor(d / CHUNK)
    if (k === this.index && this.previousMode === onscreen) return this.work()
    this.index = k
    this.previousMode = onscreen
    const wanted = onscreen
      ? [k, k + 1, k - 1, k + 2, k - 2, k + 3]
      : [k, k + 1, k - 1, k + 2, k - 2, k + 3, k + 4, k - 3]
    for (const index of this.queue.keys()) if (!wanted.includes(index)) this.queue.delete(index)
    for (const [index, obj] of this.chunks)
      if (!wanted.includes(index)) {
        obj.solids.forEach((o) => this.footing.remove(o))
        obj.group.removeFromParent()
        obj.group.traverse((mesh) => {
          if (mesh instanceof T.Mesh) mesh.geometry.dispose()
        })
        this.chunks.delete(index)
      }
    for (const index of wanted) {
      if (this.chunks.has(index)) continue
      const job = this.queue.get(index) ?? assemble(index, this.pal)
      // Land under and just ahead of the walker has to exist now.
      if (index >= k - 1 && index <= k + 2) this.add(index, finish(job))
      else this.queue.set(index, job)
    }
    this.detail()
  }
}
