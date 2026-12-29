import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FrameWindow } from '../src/platform/telemetry'

test('render samples ignore menus, retain slow frames and roll past old data', () => {
  const meter = new FrameWindow()
  for (let i = 0; i <= 30; i++) meter.sample(10 + i * 20, true)
  assert.equal(meter.result(), null)
  meter.sample(2050, false)
  for (let i = 0; i <= 30; i++) meter.sample(5250 + i * 20, true)
  assert.deepEqual(meter.result(), { fps: 50, p95: 20, frames: 60, ms: 1200 })
  for (let i = 1; i <= 4; i++) meter.sample(5850 + i * 250, true)
  assert.equal(meter.result()?.p95, 250)
  for (let i = 0; i <= 790; i++) meter.sample(6880 + i * 16, true)
  assert.deepEqual(meter.result(), { fps: 62.5, p95: 16, frames: 600, ms: 9600 })
})
