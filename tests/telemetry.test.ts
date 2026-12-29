import { test } from 'node:test'
import assert from 'node:assert/strict'
import { FrameWindow, RenderBudget } from '../src/platform/telemetry'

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

test('resolution follows actual draws on a 120Hz display, with slow recovery and an idle reset', () => {
  const meter = new FrameWindow(),
    budget = new RenderBudget()
  let scale = 1
  for (let callback = 1; callback <= 250; callback++) {
    if (callback % 3 === 0) {
      meter.sample((callback * 1000) / 120, true)
      scale = budget.adjust(scale, meter.interval)
    }
  }
  const lowered = scale
  assert(lowered < 0.9 && lowered >= 0.55)
  meter.sample(9000, false)
  assert.equal(meter.interval, 0)
  scale = budget.adjust(scale, meter.interval)
  for (let i = 0; i < 220; i++) scale = budget.adjust(scale, 16.67)
  assert.equal(lowered, scale)
  for (let i = 0; i < 119; i++) scale = budget.adjust(scale, 16.67)
  assert(scale > lowered)
  for (let i = 0; i < 800; i++) scale = budget.adjust(scale, 30)
  assert.equal(scale, 0.55)
  assert.equal(budget.adjust(1, 440), 1)
})
