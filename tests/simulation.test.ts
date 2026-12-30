import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LENGTH } from '../shared/protocol'
import { Gear as G, pack, change, issue, total, ITEMS, budget } from '../src/game/equipment'
import {
  air,
  countBits,
  start,
  still,
  surge,
  SURGE,
  tick,
  toggleAuto,
  turnBack,
  wears,
  type Run,
} from '../src/game/run'
import { explore, meet, pitchTent, rest, stove, use } from '../src/game/actions'
import { bytes, decodeRun, encodeRun, moreRecent, parseEntry } from '../src/game/save'
import { at, km, lakeD } from '../src/game/land'

const idle = still()
/** Follows the track and braces when a gust or loose foothold is announced, as the HUD asks. */
const attentive = (r: Run) => ({ ...idle, grip: surge(r) > SURGE })
function supplies(r: Run) {
  if (r.temp < 36.1 && !wears(r, G.Down)) use(r, G.Down)
  if (r.stamina < 9) rest(r, false)
  if (r.thirst > 64) use(r, G.Water)
  if (r.hunger > 62) use(r, G.Meal)
  if (r.temp < 35 && r.warmth === 0) use(r, G.Tea)
  if (r.wet > 48 && r.time >= r.dryAt) use(r, G.Dry)
}
test('two valid kits, load constraints survive changes', () => {
  for (const light of [true, false]) {
    const kit = pack(light)
    assert.equal(issue(kit), '')
    for (let i = 0; i < ITEMS.length; i++) for (let j = 0; j < 8; j++) change(kit, i, 1)
    assert(total(kit.counts, 2) <= budget(light))
    assert.equal(issue(kit), '')
    assert(change(kit, G.Shell, 1))
  }
})
test('the full fictional traverse can be completed on each difficulty with supplies and rest', () => {
  for (const level of [0, 1, 2]) {
    const r = start(0, pack(false, level))
    toggleAuto(r)
    while (!r.result && r.time < 1400) {
      tick(r, attentive(r), 1 / 30)
      supplies(r)
    }
    assert.equal(r.result, 'finish')
    assert.equal(km(r.d), 87.3)
    assert.equal(countBits(r.seen), 24)
    assert(r.hp > 0 && r.temp > 33 && r.steps > 1700)
    assert.throws(() => encodeRun(r))
  }
})
test('neglected exposure has consequences, retreat is distinct from completing the route', () => {
  const r = start(0, pack(false, 2, 5))
  r.auto = true
  while (!r.result && r.time < 1200) tick(r, idle, 0.04)
  assert(['cold', 'health'].includes(r.result!))
  const b = start(0)
  b.d = 63
  turnBack(b)
  while (!b.result && b.time < 100) tick(b, idle, 0.025)
  assert.equal(b.result, 'retreat')
  const c = start(0)
  c.x = 15
  c.d = lakeD
  for (let i = 0; i < 300; i++) tick(c, idle, 0.04)
  assert.equal(c.result, 'drown')
})
test('all challenges progress from input and finish at equivalent timings at 30 and 90 Hz', () => {
  for (const mode of [1, 2, 3, 4] as const) {
    const times = [30, 90].map((hz) => {
      const r = start(mode)
      for (let i = 0; i < hz; i++) tick(r, idle, 1 / hz)
      assert.equal(r.d, 0)
      toggleAuto(r)
      while (!r.result && r.time < 140) tick(r, attentive(r), 1 / hz)
      assert.equal(r.result, 'finish')
      assert.throws(() => encodeRun(r))
      return r.time
    })
    assert(Math.abs(times[0] - times[1]) < 0.4)
  }
})
test('auto-walk is safe when relaxed, but ignoring gusts breaks it on the harder difficulties', () => {
  for (const mode of [1, 3] as const)
    for (const level of [0, 1, 2]) {
      const r = start(mode, pack(false, level))
      r.auto = true
      while (!r.result && r.auto && r.time < 140) tick(r, idle, 1 / 30)
      assert.equal(r.result === 'finish', level === 0)
      assert.equal(r.slips, level === 0 ? 0 : 1)
    }
})
test('manual balance, forward input and grip reduce slipping', () => {
  const a = start(1),
    b = start(1)
  for (let i = 0; i < 900; i++) {
    tick(a, { ...idle, forward: 1, side: -1 }, 1 / 60)
    tick(b, { ...idle, forward: 1, grip: true, side: Math.sign(b.target - b.balance) }, 1 / 60)
  }
  assert(a.slips > b.slips && b.d > a.d)
})
test('camp and field interactions charge inventory and cannot be farmed', () => {
  const r = start(0)
  assert.equal(pitchTent(r), '帐篷搭好了')
  const before = r.time
  tick(r, idle, 0.1)
  assert.equal(r.time, before)
  assert.match(rest(r, true), /傍晚/)
  r.minute = 1210
  assert.match(rest(r, true), /清晨/)
  assert.equal(air(r).hour, 6.25)
  const gas = r.fuel
  r.wet = 80
  stove(r, 'dry')
  assert.equal(r.fuel, gas - 1)
  assert.equal(r.wet, 0)
  r.camp = false
  r.d = at(3)
  explore(r)
  const n = r.kit.counts[G.Bar]
  explore(r)
  assert.equal(r.kit.counts[G.Bar], n)
  r.d = at(4)
  meet(r, 0, true)
  const tea = r.kit.counts[G.Tea]
  meet(r, 0, true)
  assert.equal(r.kit.counts[G.Tea], tea)
  r.leg = true
  use(r, G.Aid)
  assert(!r.leg)
})
test('save roundtrip is compact, resumes without held controls, and ignores corrupt or older cloud values', () => {
  const r = start(0)
  toggleAuto(r)
  for (let i = 0; i < 8300; i++) {
    tick(r, idle, 0.04)
    supplies(r)
  }
  r.yaw = 1.2
  const raw = encodeRun(r),
    restored = decodeRun(raw)!
  assert(bytes(JSON.stringify({ stamp: Date.now(), data: raw })) <= 1024)
  assert.equal(restored.auto, false)
  assert(Math.abs(restored.d - r.d) < 0.001)
  assert.equal(restored.yaw, 1.2)
  assert.deepEqual(restored.kit, r.kit)
  assert.equal(decodeRun('['), null)
  const malformed = JSON.parse(raw)
  malformed[6][0] = LENGTH + 3
  assert.equal(decodeRun(JSON.stringify(malformed)), null)
  const e = { stamp: 4, data: raw }
  assert.equal(moreRecent(e, { stamp: 3, data: '' }), e)
  assert.equal(moreRecent(e, { stamp: 5, data: '' })?.data, '')
  assert.equal(parseEntry(JSON.stringify({ ...e, data: 'garbled' })), undefined)
  assert.throws(() => encodeRun(start(0, pack(), 0, true)))
})

test('walking below the lake elevation on dry ground never counts as submersion', () => {
  const r = start(0)
  r.d = lakeD - 43
  r.auto = true
  for (let i = 0; i < 2700; i++) {
    tick(r, idle, 1 / 60)
    assert.equal(r.swim, 0, 'Unexpected wet feet at ' + km(r.d).toFixed(2) + ' km')
  }
  assert(r.d > lakeD + 30)
  r.auto = false
  r.x = 15
  r.d = lakeD
  tick(r, idle, 0.02)
  assert(r.swim > 0)
})
test('proximity gates encounters and supplies, and wildlife observations survive a reload', () => {
  const a = start(0)
  a.d = at(3) - 26
  assert.doesNotMatch(explore(a), /找到了/)
  a.d = at(3) - 4
  assert.match(explore(a), /找到了/)
  a.d = at(6) - 9
  toggleAuto(a)
  assert.match(explore(a), /羚牛/)
  assert(!a.auto)
  const restored = decodeRun(encodeRun(a))!
  assert.equal(restored.visits & 2, 2)
  assert.doesNotMatch(explore(restored), /已记下/)
})
test('online camp actions do not shift the shared time for one member', () => {
  const a = start(0, pack(), 0, true)
  a.minute = 1172
  pitchTent(a)
  rest(a, false)
  stove(a, 'soup')
  assert.match(rest(a, true), /共用/)
  assert.equal(a.minute, 1172)
  a.camp = false
  tick(a, still(), 1 / 30)
  assert.equal(a.minute, 1172)
})
