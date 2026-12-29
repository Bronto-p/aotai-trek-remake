import { test } from 'node:test'
import assert from 'node:assert/strict'
import { start } from '../src/game/run'
import { bytes, encodeRun } from '../src/game/save'
import { Host, type ContainerState, type Toy } from '../src/platform/host'
import { BOOKKEY, Journal, RUNKEY } from '../src/platform/journal'

const viewport: ContainerState = {
  orientation: 'portrait',
  immersive: false,
  viewport: { width: 390, height: 420 },
  safeArea: { top: 18, bottom: 21, left: 0, right: 0 },
}
function testSDK(fields: Partial<Toy> = {}) {
  const sdk: Toy = {
    isSupport: async () => true,
    getContainerState: async () => viewport,
    onContainerChange: () => () => {},
    setContainerMode: async () => {},
    getCloudStorage: async () => ({}),
    setCloudStorage: async () => {},
    getRankList: async () => [],
    submitScore: async (item) => ({ score: item.score }),
    ...fields,
  }
  return sdk
}
function storage() {
  const data = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (k: string) => data.get(k), setItem: (k: string, v: string) => data.set(k, v) },
    configurable: true,
  })
  return data
}
test('container acknowledges changed mode only from a matching state; subscribe before requesting', async () => {
  const h = new Host()
  let listener: ((s: ContainerState) => void) | undefined,
    removed = false
  await h.connect(
    testSDK({
      onContainerChange(cb) {
        listener = cb
        return () => {
          removed = true
        }
      },
      async setContainerMode(m) {
        assert(m.immersive)
        listener!({ ...viewport, ...m })
      },
    })
  )
  assert.equal(h.state?.safeArea.top, 18)
  assert(await h.changeMode('landscape'))
  assert.equal(h.state?.orientation, 'landscape')
  h.destroy()
  assert(removed)
  await h.connect(testSDK({ isSupport: async () => false }))
  assert.equal(await h.changeMode('portrait'), false)
  assert.equal(h.state, undefined)
})
test('ranks use one distinct board per mode, cache reads and do not fake failed writes', async () => {
  const h = new Host()
  const boards: number[] = []
  let reads = 0
  await h.connect(
    testSDK({
      async submitScore(s) {
        boards.push(s.board)
        return { score: s.score }
      },
      async getRankList() {
        reads++
        return [{ rank: 1, nickname: '林', score: 9000 }]
      },
    })
  )
  for (const m of [0, 1, 2, 3, 4] as const) assert.equal(await h.submit(m, 1234, 'solo'), 1234)
  assert.deepEqual(boards, [1, 2, 3, 4, 5])
  assert.equal((await h.rank(0, 'all'))[0].score, 9000)
  await h.rank(0, 'all')
  assert.equal(reads, 1)
  await h.rank(0, 'week')
  assert.equal(reads, 2)
  await assert.rejects(h.submit(2, NaN, ''))
  await h.connect(
    testSDK({
      async submitScore() {
        throw { code: 307044 }
      },
    })
  )
  await assert.rejects(h.submit(1, 1999, ''), /频繁/)
})
test('batch save restores newer progress, unions discoveries and never overwrites main with a challenge', async () => {
  const disk = storage()
  disk.set(RUNKEY, JSON.stringify({ stamp: 2, data: encodeRun(start(0)) }))
  const j = new Journal()
  const r = start(0)
  r.d = 500
  const cloud = {
    [RUNKEY]: JSON.stringify({ stamp: 5, data: encodeRun(r) }),
    [BOOKKEY]: JSON.stringify({ medals: 2, zones: 1, best: [0, 1, 0, 0, 0], daily: 0, total: 1 }),
  }
  let writes = 0
  j.award(2)
  await j.open(
    testSDK({
      getCloudStorage: async () => cloud,
      setCloudStorage: async (pairs) => {
        assert.deepEqual(Object.keys(pairs).sort(), [BOOKKEY, RUNKEY].sort())
        assert(Object.values(pairs).every((s) => bytes(s) <= 1024))
        Object.assign(cloud, pairs)
        writes++
      },
    })
  )
  assert.equal(j.resume?.d, 500)
  assert.equal(j.book.medals, 6)
  const q = start(4)
  q.result = 'finish'
  j.complete(q)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(writes, 1)
  assert.equal(j.resume?.d, 500)
  assert(j.book.best[4] > 0)
  assert.equal(j.status, '云档已同步')
  r.result = 'retreat'
  j.complete(r)
  await j.sync(true)
  assert.equal(new Journal().resume, null)
  assert.equal(JSON.parse(cloud[RUNKEY]).data, '')
})
test('offline or rejected storage keeps the playable local copy and blocks an unverified cloud overwrite', async () => {
  storage()
  const j = new Journal()
  const r = start(0)
  r.d = 603
  j.record(r)
  let writes = 0
  await j.open(
    testSDK({
      async getCloudStorage() {
        throw Error()
      },
      async setCloudStorage() {
        writes++
      },
    })
  )
  assert.equal(await j.sync(), false)
  assert.equal(writes, 0)
  assert.equal(new Journal().resume?.d, 603)
  const other = new Journal()
  await other.open(
    testSDK({
      async setCloudStorage() {
        throw Error()
      },
    })
  )
  assert.match(other.status, /失败/)
  assert.equal(new Journal().resume?.d, 603)
})
test('preview can report disabled writes without losing the local score and can reconnect later', async () => {
  storage()
  let support = false
  let stored: Record<string, string> = {}
  const sdk = testSDK({
    async isSupport(key) {
      return support || !['setCloudStorage', 'submitScore'].includes(key)
    },
    async setCloudStorage(items) {
      stored = items
    },
    async getRankList() {
      throw { type: 'unsupported' }
    },
  })
  const h = new Host()
  await h.connect(sdk)
  await assert.rejects(h.rank(2, 'all'), /未开放/)
  await assert.rejects(h.submit(2, 192, '雪坡'), /暂不可用/)
  const j = new Journal()
  const r = start(0)
  r.d = 205.25
  j.record(r)
  await j.open(sdk)
  assert.equal(await j.sync(true), false)
  assert.match(j.status, /只读/)
  assert.deepEqual(stored, {})
  support = true
  assert.equal(await j.sync(true), true)
  assert.equal(JSON.parse(stored[RUNKEY]).data, encodeRun(r))
  assert.equal(j.resume?.d, 205.25)
})
