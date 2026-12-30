// Fixed-camera captures from a local dev server, for judging visual changes on identical frames.
// usage: node tools/shots.mjs <url> <out-dir> [scene,scene] [WxH]
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import WebSocket from 'ws'
const [url, out, only = '', size = '1280x720'] = process.argv.slice(2)
const [width, height] = size.split('x').map(Number)
const chrome =
  process.env.CHROME ||
  join(
    homedir(),
    'Library/Caches/ms-playwright/chromium-1243/chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'
  )
// name: [mode, distance, camera, seconds simulated, yaw, pitch, setup]
const scenes = {
  wood: [0, 6, 0, 1],
  forest: [0, 160, 0, 1],
  crag: [1, 3, 0, 1],
  crag2: [1, 17, 0, 1],
  cragback: [1, 8, 1, 1],
  snow: [2, 1, 0, 1],
  snow2: [2, 20, 0, 1],
  storm: [3, 2, 2, 2],
  storm1: [3, 6, 0, 2],
  stormback: [3, 25, 1, 2],
  crawl: [4, 1, 1, 2],
  crawl1: [4, 6, 0, 2],
  meadow: [0, 400, 0, 1],
  stone: [0, 660, 0, 1],
  ridge: [0, 1290, 0, 1],
  lake: [0, 1350, 0, 1],
  larch: [0, 330, 2, 1],
}
await mkdir(out, { recursive: true })
// TREK_BROWSER can name the websocket of an already running browser, to skip its launch.
const running = process.env.TREK_BROWSER
const profile = running ? '' : await mkdtemp(join(tmpdir(), 'trek-'))
const proc = running
  ? undefined
  : spawn(
      chrome,
      [
        '--headless=new',
        '--remote-debugging-port=0',
        '--user-data-dir=' + profile,
        '--use-angle=metal',
        '--hide-scrollbars',
        '--mute-audio',
        '--no-first-run',
        `--window-size=${width},${height}`,
        'about:blank',
      ],
      { stdio: ['ignore', 'ignore', 'pipe'] }
    )
const endpoint =
  running ||
  (await new Promise((ok, no) => {
    let log = ''
    proc.stderr.on('data', (b) => {
      log += b
      const m = log.match(/ws:\/\/[^\s]+/)
      if (m) ok(m[0])
    })
    proc.on('exit', () => no(Error(log)))
  }))
const ws = new WebSocket(endpoint, { perMessageDeflate: false, maxPayload: 1 << 28 })
await new Promise((ok) => ws.once('open', ok))
let id = 0
const waits = new Map(),
  errors = []
ws.on('message', (raw) => {
  const m = JSON.parse(raw)
  if (m.id) {
    const [ok, no] = waits.get(m.id)
    waits.delete(m.id)
    m.error ? no(Error(m.error.message)) : ok(m.result)
  }
  if (m.method === 'Runtime.exceptionThrown')
    errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text)
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error')
    errors.push(
      m.params.args
        .map((a) => a.value || a.description)
        .join(' ')
        .slice(0, 1500)
    )
})
const call = (method, params = {}, sessionId) =>
  new Promise((ok, no) => {
    waits.set(++id, [ok, no])
    ws.send(JSON.stringify({ id, method, params, sessionId }))
  })
try {
  var { targetId } = await call('Target.createTarget', { url: 'about:blank' })
  const { sessionId: s } = await call('Target.attachToTarget', { targetId, flatten: true })
  const js = async (expression) => {
    const v = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, s)
    if (v.exceptionDetails) throw Error(v.exceptionDetails.exception?.description || v.exceptionDetails.text)
    return v.result.value
  }
  await call('Runtime.enable', {}, s)
  await call('Page.enable', {}, s)
  await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false }, s)
  await call('Page.navigate', { url }, s)
  const start = Date.now()
  while (!(await js('!!(window.trek && trek.stage() && trek.stage().ready)').catch(() => false))) {
    if (Date.now() - start > 60000) throw Error('not ready ' + errors.join('\n'))
    await new Promise((r) => setTimeout(r, 200))
  }
  await js(`trek.stage().quality(1); window.requestAnimationFrame=()=>0; new Promise(r=>setTimeout(r,300))`)
  const names = only ? only.split(',') : Object.keys(scenes)
  for (const name of names) {
    const t0 = Date.now()
    if (name === 'home') await js(`trek.act('home');trek.draw(0);for(let i=0;i<5;i++)trek.draw(.16)`)
    else {
      const [mode, d, follow, secs, yaw = 0, pitch = 0] = scenes[name]
      await js(`(()=>{trek.begin(${mode},${d});const r=trek.run();r.yaw=${yaw};r.pitch=${pitch};r.moving=.8;r.gait=5.3;trek.shot.follow=${follow};
        trek.draw(0);for(let i=0;i<${secs * 5};i++)trek.draw(.16)})()`)
    }
    if (process.env.TIME) {
      const ms = await js(
        `(()=>{const w=trek.stage().world,g=w.renderer.getContext(),b=new Uint8Array(4),o=[];for(let i=0;i<50;i++){const t=performance.now();trek.draw(.016);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);o.push(performance.now()-t)}o.sort((a,b)=>a-b);return [w.canvas.width+'x'+w.canvas.height,o[12].toFixed(1),o[25].toFixed(1)].join(' ')})()`
      )
      console.log(name, 'size, quarter and median ms per frame:', ms)
    }
    const png = await call('Page.captureScreenshot', { format: 'png' }, s)
    await writeFile(join(out, name + '.png'), Buffer.from(png.data, 'base64'))
    const info = await js(
      `(()=>{const i=trek.stage().world.renderer.info.render;return i.triangles+' tris '+i.calls+' calls'})()`
    )
    console.log(name, info, Date.now() - t0 + 'ms')
  }
  if (errors.length) console.log('ERRORS', [...new Set(errors)].join('\n').slice(0, 5000))
} finally {
  if (targetId) await call('Target.closeTarget', { targetId }).catch(() => {})
  ws.close()
  proc?.kill()
  if (proc) await new Promise((r) => setTimeout(r, 400))
  if (profile) await rm(profile, { recursive: true, force: true }).catch(() => {})
}
