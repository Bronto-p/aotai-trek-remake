import assert from 'node:assert/strict'
import { test } from 'node:test'
import { MeshBasicMaterial } from 'three'
import { Footing } from '../src/game/footing'
import { LENGTH } from '../shared/protocol'
import type { Palette } from '../src/world/materials'
import { Terrain } from '../src/world/terrain'
import { start, still, tick } from '../src/game/run'
import { pack } from '../src/game/equipment'
import { inLake, lakeD } from '../src/game/land'

test('solid surfaces block inward steps, allow tangent movement and unregister when unloaded', () => {
  const grid = new Footing()
  const tree = { x: 3, d: 5, radius: 0.48 }
  grid.insert(tree)
  const [x, d] = grid.resolve(2.5, 5, 0.09, 0)
  assert.equal(x, 2.52)
  assert.equal(d, 5)
  const [xx, dd] = grid.resolve(2.52, 5, 0.02, 0.075)
  assert(dd > 5.06)
  assert(Math.hypot(xx - tree.x, dd - tree.d) >= 0.48 - 1e-6)
  grid.remove(tree)
  assert.deepEqual(grid.resolve(2.5, 5, 0.09, 0), [2.59, 5])
})
test('the rendered corridor is open from entrance to finish, even across chunk boundaries', () => {
  const mat = new MeshBasicMaterial()
  const terrain = new Terrain({ stone: mat, wood: mat, leaves: mat, floor: mat } as unknown as Palette)
  const r = start(0, pack(false, 0))
  const input = still()
  r.auto = true
  let steps = 0
  while (!r.result && r.time < 1450) {
    const before = r.d
    if (steps++ % 7 === 0) terrain.move(r.d)
    tick(r, input, 0.05, [], terrain.footing.resolve)
    assert(r.d > before && r.swim === 0)
    assert(terrain.root.children.length <= 8)
  }
  assert.equal(r.d, LENGTH)
  assert.equal(r.result, 'finish')
  assert(!inLake(0, lakeD + 24))
  mat.dispose()
})
import { Skyfall } from '../src/world/weather'

test('rain and snow remain distributed across the sky at the old convergence times', () => {
  const snow = new Skyfall({ u: {} } as unknown as Palette)
  const g = snow.flurry.geometry
  const xyz = g.getAttribute('position'),
    speed = g.getAttribute('pace')
  for (const drop of [1.26, 10]) {
    const t = 12 / (drop * 0.52)
    const bins = Array<number>(12).fill(0)
    for (let i = 0; i < speed.count; i++) {
      const y = xyz.getY(i) * 12 - t * drop * speed.getX(i)
      bins[Math.floor(y - 12 * Math.floor(y / 12))]++
    }
    assert(Math.min(...bins) > 325)
    assert(Math.max(...bins) < 535)
  }
})
