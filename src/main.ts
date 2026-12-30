import './ui/style.css'
import { CALLS, STARTS, type Notice } from '../shared/protocol'
import { MODES, ZONES, alt, at, segment, biome, clamp, km, type Mode } from './game/land'
import { change, Gear, issue, pack } from './game/equipment'
import { notice, score, start, tick, toggleAuto, turnBack, type Run } from './game/run'
import { drinkTea, explore, meet, pitchTent, point, rest, storyAt, stove, use } from './game/actions'
import { Stage, type Shot } from './world/stage'
import { primeTextures, streamDetail } from './world/stream'
import { Host, waitForToy, capabilities, type Row } from './platform/host'
import { Journal, dayKey, dailyMode } from './platform/journal'
import { Team } from './platform/team'
import { Controls } from './platform/controls'
import { Soundscape } from './platform/sound'
import { FrameWindow, gameTiming } from './platform/telemetry'
import { Album } from './platform/album'
import { albumView } from './ui/photos'
import { home, quick, gear, lobby, gallery } from './ui/screens'
import { preferences, remember, settingsView, touchMode } from './ui/settings'
import { hud, updateHud } from './ui/hud'
import * as modal from './ui/dialogs'
import { button as b } from './ui/icons'

const app = document.getElementById('app')!
const performanceWindow = new FrameWindow()
function frameNote() {
  const sample = performanceWindow.result()
  return sample ? sample.fps + ' fps · P95 ' + sample.p95 + ' ms' : '进局后显示'
}
const canvas = document.querySelector<HTMLCanvasElement>('#view')!
app.innerHTML = '<div id="page"></div><div id="overlay"></div><div id="message" role="status"></div>'
const pageEl = document.getElementById('page')!
const overlay = document.getElementById('overlay')!
const toastEl = document.getElementById('message')!
const prefs = preferences(),
  host = new Host(),
  journal = new Journal(),
  team = new Team(),
  sound = new Soundscape()
const shot: Shot = {
  name: 'home',
  coat: prefs.coat,
  weather: 0,
  area: 0,
  orbit: 0,
  follow: 0,
  bob: prefs.bob,
  zoom: false,
}
type Page = 'home' | 'play' | 'gear' | 'quick' | 'lobby' | 'atlas' | 'cinema' | 'demo'
let page: Page = 'home',
  panels: string[] = [],
  r: Run | undefined
let kit = pack(false, 1, 0, prefs.coat),
  category = 0,
  bagTab = 0,
  choice = 1,
  helpPage = 0,
  area = 0,
  origin = 0,
  teamTab = 0
let notifyTimer: number,
  afterSafety = '',
  hudHidden = false,
  finished = false,
  submitState = ''
let board: Mode = 0,
  period = 0,
  ranks: Row[] | undefined,
  rankInfo = '',
  readVersion = 0
let prev = performance.now(),
  lastHud = 0,
  lastSave = 0,
  lastSeen = 0,
  filmTime = 0,
  demoTime = 0
let stage: Stage
const top = () => panels.at(-1) || ''
const endAwards: string[] = []
const album = new Album()
let roster = ''
function rosterKey() {
  const self = team.me
  return [
    team.posts.length,
    self?.tea,
    self?.wood,
    self?.thanks,
    ...[...team.hikers.values()].filter((h) => h.online).map((h) => h.id + '-' + h.merit),
  ].join(':')
}
let viewed = 0,
  removing = false
function capture() {
  if (!stage.ready) return toast('正在准备场景')
  const onTrail = page === 'play' ? r : undefined
  const d = onTrail ? MODES[onTrail.mode].start + onTrail.d : at(area)
  const name = onTrail?.mode ? MODES[onTrail.mode].title : ZONES[segment(d)][0]
  stage.render(0, shot, r, team)
  void album.capture(canvas, name, alt(d)).then(toast)
}
function toast(text: string) {
  clearTimeout(notifyTimer)
  toastEl.textContent = text
  toastEl.classList.add('show')
  notifyTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2950)
}
function storeSettings() {
  remember(prefs)
  shot.bob = prefs.bob
  shot.coat = prefs.coat
  kit.coat = prefs.coat
  app.classList.toggle('touch', touchMode(prefs))
  sound.muted = prefs.muted
  sound.fx = prefs.fx / 100
  sound.music = prefs.music / 100
}
function setupShot() {
  shot.name =
    page === 'quick'
      ? 'preview'
      : page === 'gear'
        ? 'kit'
        : page === 'lobby'
          ? 'home'
          : page === 'cinema'
            ? 'film'
            : page === 'demo'
              ? 'play'
              : page
  shot.area = page === 'quick' ? choice : area
  shot.weather = kit.weather
  shot.coat = page === 'play' && r ? r.kit.coat : kit.coat
}
function redraw() {
  setupShot()
  app.dataset.page = page
  app.classList.toggle('zoomed', shot.zoom)
  app.classList.toggle('touch', touchMode(prefs))
  app.classList.toggle('zen', hudHidden)
  const pos = document.getElementById('stock')?.scrollTop || 0
  if (page === 'home') pageEl.innerHTML = home(kit, journal, prefs.muted)
  if (page === 'quick') pageEl.innerHTML = quick(choice)
  if (page === 'gear') pageEl.innerHTML = gear(kit, category)
  if (page === 'lobby') pageEl.innerHTML = lobby(team, kit, origin)
  if (page === 'play' && r) {
    pageEl.innerHTML = hud(r)
    updateHud(r, team, stage?.tags || [], touchMode(prefs))
  }
  if (page === 'atlas' || page === 'cinema') pageEl.innerHTML = gallery(area, page === 'cinema', kit.weather)
  if (page === 'demo')
    pageEl.innerHTML = `<div class="screen demo"><div class="caption"><h2>失温演示</h2><p id="demo-text"></p>${b('home', '结束演示', 'close')}</div></div>`
  const stock = document.getElementById('stock')
  if (stock) stock.scrollTop = pos
}
function showPanel(keep = false) {
  const scroll = keep ? document.getElementById('dialog-body')?.scrollTop || 0 : 0
  let body = ''
  const name = top()
  switch (name) {
    case 'album':
      body = albumView(album, viewed, removing)
      break
    case 'guide':
      body = modal.guide(helpPage)
      break
    case 'safety':
      body = modal.safety(afterSafety)
      break
    case 'weather':
      body = modal.weatherList(kit.weather)
      break
    case 'replace':
      body = modal.replacement()
      break
    case 'services':
      body = modal.dialog(
        '平台连接',
        modal.row('Toy SDK', window.toy ? '已加载' : '未加载') +
          '<div id="service-state">正在检查…</div>' +
          modal.unavailable('能力检测仅表示可否发起请求。同步成功后会显示回执。') +
          modal.row('存档', '<span id="sync-state">' + journal.status + '</span>') +
          modal.row('游戏启动', '<small>' + gameTiming() + '</small>') +
          modal.row('近期绘制', '<small>' + frameNote() + '</small>'),
        b('sync', '同步进度', 'sync') + b('back', '完成', 'check', 'primary')
      )
      break
    case 'settings':
      body = settingsView(prefs, host, journal.status)
      break
    case 'medals':
      body = modal.medalView(journal)
      break
    case 'rank':
      body = modal.rankView(journal, board, period, ranks, rankInfo)
      break
    case 'team':
      roster = rosterKey()
      if (team.me) body = modal.social(team, teamTab)
      break
    case 'lost':
      body = modal.dialog(
        '离开了山队',
        modal.unavailable(team.stateText),
        b('home', '回首页') + b('lobby', '重新组队', 'party', 'primary'),
        '',
        ''
      )
      break
  }
  if (r)
    switch (name) {
      case 'pause':
        body = modal.pause(r, journal)
        break
      case 'inventory':
        body = modal.packView(r, bagTab)
        break
      case 'body':
        body = modal.bodyView(r)
        break
      case 'camp':
        body = modal.campView(r)
        break
      case 'story':
        body = modal.storyView(r)
        break
      case 'return':
        body = modal.returnChoices()
        break
      case 'map':
      case 'tracker':
        body = modal.profile(r, name === 'tracker')
        break
      case 'end':
        body = modal.result(r, journal, submitState, endAwards)
        break
    }
  overlay.innerHTML = body
  const el = document.getElementById('dialog-body')
  if (el && keep) el.style.animation = 'none'
  if (el) el.scrollTop = scroll
  app.classList.toggle('covered', !!name)
  pageEl.inert = !!name
  if (!keep && body) overlay.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true })
}
const active = () =>
  !!r && page === 'play' && !top() && !r.result && !document.hidden && (!r.online || team.status === 'open')
function disarm() {
  if (!r) return
  r.auto = false
  r.returning = false
}
function previewMode(i: number) {
  if (page !== 'quick' || top() || i === choice) return
  choice = i
  shot.area = i
  pageEl
    .querySelectorAll<HTMLElement>('[data-mode]')
    .forEach((btn) => btn.classList.toggle('chosen', Number(btn.dataset.mode) === i))
  pageEl.querySelector('.quick-text span')!.textContent = MODES[i].goal
  pageEl.querySelector('.quick-text p')!.textContent = MODES[i].hint
}
const browse = (step: number) => previewMode(((choice - 1 + step + 4) % 4) + 1)
let swipe = 0
let hovered = 0
pageEl.addEventListener(
  'pointerdown',
  () => {
    swipe = 0
  },
  true
)
pageEl.addEventListener('pointerover', (e) => {
  if (page !== 'quick' || e.pointerType !== 'mouse') return
  const btn = (e.target as Element).closest<HTMLElement>('[data-mode]')
  if (!btn) return
  clearTimeout(hovered)
  hovered = window.setTimeout(() => {
    if (btn.matches(':hover') && btn.isConnected) previewMode(Number(btn.dataset.mode))
  }, 125)
})
pageEl.addEventListener('focusin', (e) => {
  const mode = (e.target as HTMLElement)?.dataset?.mode
  if (mode) previewMode(Number(mode))
})
function turn(x: number, y: number) {
  const rate = 0.0013 + prefs.sensitivity * 0.000061
  if (page === 'play' && r) {
    r.yaw = Math.atan2(Math.sin(r.yaw - x * rate), Math.cos(r.yaw - x * rate))
    r.pitch = clamp(r.pitch + y * rate * 0.64, -1, 1)
    if (Math.abs(x) > 2 || Math.abs(y) > 2) disarm()
  }
  if (page === 'gear' || page === 'atlas' || page === 'cinema') shot.orbit += x * rate * 1.6
  if (page === 'quick' && Number.isFinite(swipe)) {
    swipe += x
    if (Math.abs(swipe) > 42) {
      browse(swipe < 0 ? 1 : -1)
      swipe = NaN
    }
  }
}
const controls = new Controls(
  active,
  act,
  turn,
  disarm,
  () => !top() && (active() || ['gear', 'atlas', 'cinema', 'quick'].includes(page)),
  () => sound.unlock()
)
function go(to: Page) {
  controls.release()
  if (r && page === 'play' && to !== 'play' && !r.result && !r.online && !r.mode) journal.record(r, true)
  if ((page === 'lobby' || r?.online) && to !== 'play') team.leave()
  if (to !== 'play' && to !== 'demo') r = undefined
  hudHidden = false
  panels = []
  page = to
  shot.orbit = 0
  shot.zoom = false
  shot.follow = 0
  if (to === 'play' && r?.mode === 4) shot.follow = 1
  if (to === 'gear') category = 0
  filmTime = 0
  showPanel()
  redraw()
}
function push(name: string) {
  if (top() === name) return
  controls.release()
  if (page === 'play' && r && !r.result && !top()) {
    r.moving = 0
    if (!r.online && !r.mode) journal.record(r, name === 'pause')
  }
  if (name === 'guide') helpPage = 0
  if (name === 'team') teamTab = 0
  if (name === 'inventory') bagTab = 0
  if (name === 'rank') {
    rankInfo = ''
    ranks = undefined
    void readRanks()
  }
  panels.push(name)
  showPanel()
}
function back() {
  if (top() === 'end' || top() === 'lost') {
    go('home')
    return
  }
  if (top() === 'camp' && r?.camp) r.camp = false
  if (top() === 'tracker' && r) r.recorder = false
  panels.pop()
  showPanel()
  prev = performance.now()
}
function continuePlay() {
  controls.release()
  if (r) {
    r.recorder = false
    if (r.camp) r.camp = false
  }
  prev = performance.now()
  panels = []
  showPanel()
  if (r) updateHud(r, team, stage.tags, touchMode(prefs))
}
function begin(mode: Mode, daily = false, online = false, restore?: Run) {
  const outfit = mode || online ? pack(false, mode ? 1 : 0, 0, kit.coat) : kit
  const run = restore || start(mode, outfit, daily ? dayKey() : 0, online, online ? STARTS[team.start] : 0)
  if (online && team.me) {
    run.x = team.me.x
    run.d = team.me.d
    run.minute = team.minute
  }
  run.auto = false
  r = run
  finished = false
  endAwards.length = 0
  submitState = ''
  lastSave = run.time
  lastSeen = run.seen
  lastHud = 0
  go('play')
  if (r.camp) push('camp')
  if (!r.mode && !r.online) journal.record(r)
  prev = performance.now()
}
function beginSafe(what: string) {
  if (!prefs.seen) {
    afterSafety = what
    push('safety')
    return
  }
  if (what === 'main') begin(0)
  else if (what === 'daily') begin(dailyMode(), true)
  else if (what === 'lobby') go('lobby')
  else begin(+what as Mode)
}
function end() {
  if (!r?.result || finished) return
  finished = true
  clearTimeout(notifyTimer)
  toastEl.classList.remove('show')
  controls.release()
  hudHidden = false
  app.classList.remove('zen')
  journal.complete(r)
  if (r.online) team.leave()
  panels = ['end']
  showPanel()
}
async function readRanks(refresh = false) {
  const read = ++readVersion
  ranks = undefined
  rankInfo = ''
  if (top() === 'rank') showPanel()
  try {
    const list = await host.rank(board, modal.periods[period], refresh)
    if (read === readVersion) ranks = list
  } catch (e) {
    if (read === readVersion) rankInfo = (e as Error).message
  }
  if (read === readVersion && top() === 'rank') showPanel()
}
async function submit() {
  if (!r || r.result !== 'finish' || r.online || submitState) return
  const run = r
  submitState = '同步中'
  showPanel()
  try {
    const best = await host.submit(
      run.mode,
      score(run),
      MODES[run.mode].title + ' · ' + Math.round(run.time) + ' 秒'
    )
    if (run === r) submitState = '已上榜 · ' + best
  } catch (e) {
    if (run === r) {
      submitState = ''
      toast((e as Error).message)
    }
  }
  if (top() === 'end' && run === r) showPanel()
}
async function full(cmd: string) {
  try {
    if (host.nativeMode) {
      const target =
        cmd === 'landscape' || cmd === 'portrait' ? cmd : host.state?.immersive ? 'portrait' : 'landscape'
      if (!(await host.changeMode(target))) toast('未收到容器切换确认，仍可自由旋转')
    } else if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
    else toast('当前容器不支持全屏')
  } catch {
    toast('当前容器未允许切换全屏')
  }
}
function changeWeather(n: number) {
  kit.weather = n
  back()
  redraw()
}
function respond(msg: string) {
  if (r?.result) {
    end()
    return
  }
  if (top()) {
    showPanel(true)
    toast(msg)
  } else if (r) notice(r, msg)
}
function applyGear(i: Gear) {
  if (!r) return
  const txt = use(r, i)
  respond(txt)
}
function act(command: string) {
  if (!command) return
  const [cmd, arg] = command.split(':')
  const i = Number(arg)
  const play = page === 'play' && !!r
  if (cmd === 'pause') {
    if (top()) {
      back()
      return
    }
    if (hudHidden) {
      act('hide')
      return
    }
    if (play) push('pause')
    else if (page !== 'home') go('home')
    return
  }
  if (top() === 'end' && !['again', 'submit', 'home', 'quick', 'back'].includes(cmd)) return
  if (top() === 'lost' && !['home', 'lobby'].includes(cmd)) return
  if (top() === cmd && ['inventory', 'map', 'tracker', 'team', 'camp'].includes(cmd)) {
    back()
    return
  }
  switch (cmd) {
    case 'shoot':
      capture()
      return
    case 'album':
      viewed = 0
      removing = false
      void album.open().then(() => push('album'))
      return
    case 'card':
    case 'forget':
      viewed = i
      removing = cmd === 'forget'
      showPanel()
      return
    case 'discard':
      if (top() === 'album' && removing && viewed === i)
        void album.remove(i).then((ok) => {
          if (!ok) {
            toast('未能移除，请稍后再试')
            return
          }
          viewed = 0
          removing = false
          if (top() === 'album') showPanel()
        })
      return
    case 'photo':
      if (!top() && (play || page === 'cinema' || page === 'atlas')) capture()
      return
    case 'back':
      back()
      return
    case 'home':
      go('home')
      return
    case 'quick':
      go('quick')
      return
    case 'lobby':
      beginSafe('lobby')
      return
    case 'browse':
      browse(i)
      return
    case 'daily':
      beginSafe('daily')
      return
    case 'begin':
      choice = i
      beginSafe(arg)
      return
    case 'gear':
      go('gear')
      return
    case 'agree':
      prefs.seen = true
      storeSettings()
      panels = []
      showPanel()
      beginSafe(afterSafety)
      return
    case 'depart':
      if (issue(kit)) {
        toast(issue(kit))
        return
      }
      if (journal.resume) {
        push('replace')
        return
      }
      beginSafe('main')
      return
    case 'replace':
      beginSafe('main')
      return
    case 'resume': {
      const restored = journal.resume
      if (restored) begin(0, false, false, restored)
      else {
        toast('存档已更新，请选择新行程')
        go('home')
      }
      return
    }
    case 'orbit':
      shot.orbit += Math.PI
      return
    case 'zoom':
      shot.zoom = !shot.zoom
      app.classList.toggle('zoomed', shot.zoom)
      return
    case 'coat':
      prefs.coat = i
      storeSettings()
      redraw()
      return
    case 'load':
      kit = pack(!!i, kit.difficulty, kit.weather, kit.coat)
      redraw()
      return
    case 'difficulty':
      kit.difficulty = i
      redraw()
      return
    case 'category':
      category = i
      redraw()
      document.getElementById('stock')?.scrollTo(0, 0)
      return
    case 'inc':
    case 'dec': {
      const message = change(kit, i, cmd === 'inc' ? 1 : -1)
      if (message) toast(message)
      redraw()
      return
    }
    case 'clearbag':
      kit.counts.fill(0)
      redraw()
      return
    case 'preset':
      kit = pack(kit.light, kit.difficulty, kit.weather, kit.coat)
      redraw()
      return
    case 'atlas':
    case 'cinema':
      if (page === 'home') area = cmd === 'atlas' ? 0 : 17
      go(cmd)
      return
    case 'prev':
    case 'next':
      area = (area + (cmd === 'prev' ? 23 : 1)) % 24
      filmTime = 0
      shot.orbit = 0
      redraw()
      return
    case 'weather':
    case 'guide':
    case 'settings':
    case 'rank':
    case 'medals':
      push(cmd)
      return
    case 'weatherSet':
      changeWeather(i)
      return
    case 'mute':
      prefs.muted = !prefs.muted
      storeSettings()
      sound.unlock()
      redraw()
      return
    case 'muted':
      prefs.muted = !!i
      storeSettings()
      sound.unlock()
      showPanel(true)
      if (!play) redraw()
      return
    case 'quality':
      prefs.quality = i
      stage.quality(i)
      storeSettings()
      showPanel(true)
      return
    case 'buttons':
      prefs.buttons = i
      storeSettings()
      showPanel(true)
      return
    case 'bob':
      prefs.bob = !!i
      storeSettings()
      showPanel(true)
      return
    case 'full':
    case 'portrait':
    case 'landscape':
      void full(cmd)
      return
    case 'board':
      board = i as Mode
      void readRanks()
      return
    case 'period':
      period = i
      void readRanks()
      return
    case 'refresh':
      void readRanks(true)
      return
    case 'help':
      helpPage = i
      showPanel()
      return
    case 'cold': {
      if (play) {
        toast('请先保存退出，再从首页手册打开演示')
        return
      }
      r = start(3, pack(false, 2))
      r.worn = 0
      r.wet = 100
      r.held = false
      r.weather = 5
      demoTime = 0
      go('demo')
      shot.follow = 2
      return
    }
    case 'sync':
      void journal.sync(true).then(() => toast(journal.status))
      return
    case 'services':
      push('services')
      void capabilities(host.api).then((items) => {
        const info = document.getElementById('service-state')
        if (info) info.innerHTML = items.map(([title, status]) => modal.row(title, status)).join('')
      })
      return
    case 'origin':
      origin = i
      redraw()
      return
    case 'create':
    case 'match':
      if (page === 'lobby') team.enter({ op: cmd, coat: kit.coat, start: origin })
      return
    case 'join': {
      const room = document.querySelector<HTMLInputElement>('#code')?.value.trim().toUpperCase() || ''
      if (!/^[A-Z2-9]{6}$/.test(room)) {
        toast('请输入正确的 6 位房号')
        return
      }
      team.enter({ op: 'join', room, coat: kit.coat })
      return
    }
  }
  if (!play || !r) return
  switch (cmd) {
    case 'continue':
    case 'packtent':
      continuePlay()
      return
    case 'hide':
      if (top()) continuePlay()
      hudHidden = !hudHidden
      app.classList.toggle('zen', hudHidden)
      return
    case 'camera':
      shot.follow = ((shot.follow + 1) % 3) as 0 | 1 | 2
      r.pitch = 0
      return
    case 'auto':
      toggleAuto(r)
      return
    case 'submit':
      void submit()
      return
    case 'again':
      if (r.mode) begin(r.mode, !!r.daily)
      else go('gear')
      return
    case 'inventory':
    case 'map':
    case 'body':
      push(cmd)
      return
    case 'tracker':
      if (!r.kit.counts[Gear.Tracker] || r.energy < 1) {
        toast('记录仪未携带或没有电')
        return
      }
      r.recorder = true
      push('tracker')
      return
    case 'camp':
      if (!r.mode) push('camp')
      else toast('短程挑战不能扎营')
      return
    case 'pitch': {
      const txt = pitchTent(r)
      if (r.camp) {
        panels = ['camp']
        journal.award(2)
      }
      respond(txt)
      return
    }
    case 'rest':
    case 'sleep': {
      const msg = rest(r, cmd === 'sleep')
      if (msg.startsWith('清晨')) journal.award(14)
      respond(msg)
      return
    }
    case 'cook': {
      const msg = stove(r, arg as 'soup' | 'dry' | 'water')
      if (msg.startsWith('融雪')) journal.award(4)
      respond(msg)
      return
    }
    case 'tab':
      bagTab = i
      showPanel()
      return
    case 'use':
      applyGear(i)
      return
    case 'explore':
      if (storyAt(r) >= 0) {
        push('story')
        return
      }
      if (point(r) === '查看营地') {
        push('camp')
        return
      }
      {
        const msg = explore(r)
        if (r.visits & 2) journal.award(20)
        if (msg.startsWith('融雪')) journal.award(4)
        respond(msg)
      }
      return
    case 'meet':
    case 'ignore':
      meet(r, storyAt(r), cmd === 'meet')
      continuePlay()
      return
    case 'return':
      push('return')
      return
    case 'retrace':
      turnBack(r)
      continuePlay()
      return
    case 'retreat':
      r.result = 'retreat'
      end()
      return
    case 'team':
      if (r.online && team.me) push('team')
      return
    case 'social':
      teamTab = i
      showPanel()
      return
    case 'call':
      team.send({ op: 'call', index: i })
      continuePlay()
      return
    case 'build':
      team.send({ op: 'build', kind: i })
      return
    case 'give':
    case 'thanks':
      team.send({ op: cmd === 'give' ? 'tea' : 'thank', to: arg })
      return
    case 'drink':
      team.send({ op: 'drink' })
      return
  }
}

team.onChange = (state) => {
  if (page === 'lobby') {
    if (state === 'open') begin(0, false, true)
    else redraw()
    return
  }
  if (!r?.online) return
  if (state === 'open' && team.me) {
    r.x = team.me.x
    r.d = team.me.d
    r.yaw = team.me.yaw
    prev = performance.now()
    notice(r, '已回到山队 · ' + team.room, 'good')
  }
  if (state === 'reconnecting') {
    controls.release()
    disarm()
  }
  if (state === 'failed') {
    panels = ['lost']
    showPanel()
  }
}
team.onPacket = (msg: Notice) => {
  if (!r?.online) return
  const name = (id: string) => (id === team.id ? '你' : team.hikers.get(id)?.name || '队友')
  if (msg.op === 'correct') {
    r.x = msg.at.x
    r.d = msg.at.d
  }
  if (msg.op === 'call') notice(r, name(msg.from) + ' · ' + CALLS[msg.index])
  if (msg.op === 'error') toast(msg.reason)
  if (msg.op === 'drank') {
    drinkTea(r)
    toast('姜茶暖身，体力恢复')
  }
  if (msg.op === 'post') {
    toast(msg.post.author + ' 建好了设施')
    if (msg.post.author === team.me?.name) journal.award(17)
  }
  if (msg.op === 'tea' || msg.op === 'thank') {
    toast(name(msg.from) + (msg.op === 'tea' ? '递了一杯热茶给' : '感谢了') + name(msg.to))
    if (msg.op === 'tea' && msg.from === team.id) journal.award(18)
  }
  if (team.count > 1) journal.award(16)
  if (top() === 'team') {
    if (rosterKey() !== roster) showPanel(true)
    else if (teamTab === 2 && msg.op === 'delta') {
      for (const h of msg.updated) {
        const distance = overlay.querySelector<HTMLElement>('[data-distance="' + CSS.escape(h.id) + '"]')
        const value = km(h.d).toFixed(1) + ' km'
        if (distance && distance.textContent !== value) distance.textContent = value
      }
    }
  }
}
journal.onAward = (name) => {
  if (finished && r?.result) endAwards.push(name)
  else toast('成就 · ' + name)
}
journal.onChange = () => {
  const el = document.getElementById('sync-state')
  if (el) el.textContent = journal.status
  if (page === 'home' && !top()) redraw()
}
function background() {
  controls.release()
  performanceWindow.sample(0, false)
  if (page === 'play' && r && !r.result) {
    if (r.online && team.status === 'open') r.minute = team.minute
    if (!top()) push('pause')
    if (!r.mode && !r.online) journal.record(r, true)
  }
  sound.visibility(true)
}
function resize() {
  stage?.world.resize()
  app.classList.toggle('touch', touchMode(prefs))
  controls.release()
}
host.onState = (s) => {
  for (const edge of ['top', 'bottom', 'left', 'right'] as const) {
    const value = s.safeArea?.[edge]
    document.documentElement.style.setProperty(
      '--safe-' + edge,
      clamp(Number.isFinite(value) ? value : 0, 0, 120) + 'px'
    )
  }
  resize()
}
host.onClose = background
waitForToy((api) => {
  if (window.top === window && (import.meta.env.DEV || location.protocol === 'http:')) return
  void host.connect(api)
  void journal.open(api)
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) background()
  else {
    prev = performance.now()
    sound.visibility(false)
    resize()
  }
})
window.addEventListener('pagehide', background)
window.addEventListener('pageshow', () => {
  prev = performance.now()
  resize()
})
window.addEventListener('resize', resize)
window.addEventListener('orientationchange', resize)
document.addEventListener('fullscreenchange', resize)
app.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLButtonElement>('[data-act]')
  if (!target || target.disabled) return
  target.blur()
  sound.unlock()
  sound.click()
  act(target.dataset.act!)
})
app.addEventListener('submit', (e) => {
  e.preventDefault()
  act('join')
})
app.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement
  const opt = el.dataset.slider as 'fx' | 'music' | 'sensitivity'
  if (!opt) return
  prefs[opt] = +el.value
  const out = el.nextElementSibling
  if (out) out.textContent = el.value
  storeSettings()
})
app.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof HTMLInputElement)) e.preventDefault()
})
canvas.addEventListener('webglcontextlost', (e) => {
  e.preventDefault()
  background()
  toast('显卡正在恢复，行程已暂停')
})
canvas.addEventListener('webglcontextrestored', () => {
  resize()
  toast('画面已恢复')
})

function update(now: number, dt: number) {
  if (page === 'play' && r?.online && !r.result && team.status === 'open') r.minute = team.minute
  if (page === 'cinema' && !top() && (filmTime += dt) > 10) act('next')
  if (page === 'demo' && r) {
    demoTime += dt
    r.temp = 36.8 - clamp(demoTime / 19) * 5.6
    r.hp = 100 - clamp(demoTime / 19) * 89
    r.gait += dt * 0.55
    r.moving = demoTime > 16 ? 0 : 0.65
    const el = document.getElementById('demo-text')
    if (el)
      el.textContent =
        r.temp.toFixed(1) +
        '°C　' +
        (demoTime < 6
          ? '湿衣遇风，温度下降'
          : demoTime < 13
            ? '体力流失，视野结霜'
            : demoTime < 18
              ? '动作变慢，行进困难'
              : '演示结束 · 请勿实地尝试')
  }
  if (page === 'play' && r && !r.result) {
    if (active()) {
      const key = controls.read()
      if (r.returning && key.grip) disarm()
      let left = dt
      while (left > 0.000001) {
        const step = Math.min(left, 1 / 45)
        tick(r, key, step, team.posts, stage.world.terrain.footing.resolve)
        left -= step
      }
      if (r.result) {
        end()
        return
      }
      if (r.seen !== lastSeen || r.time - lastSave > 14) {
        const changed = r.seen !== lastSeen
        lastSave = r.time
        lastSeen = r.seen
        journal.record(r, changed && !r.mode && !r.online)
      }
    }
    if (r.online && team.status === 'open')
      team.position(
        {
          d: r.d,
          x: r.x,
          yaw: r.yaw,
          pose: r.camp
            ? 'camp'
            : top() || !r.moving
              ? 'idle'
              : biome(r.d, r.mode) === 'crag'
                ? 'climb'
                : r.held
                  ? 'brace'
                  : 'walk',
        },
        now
      )
    if (now - lastHud > 50 && !top()) {
      updateHud(r, team, stage.tags, touchMode(prefs))
      lastHud = now
    }
  }
}
let lastDraw = 0,
  nextDraw = 0,
  previousCap = 0
function frame(now: number) {
  const dt = clamp((now - prev) / 1000, 0, 0.22)
  prev = now
  const limit = top() ? 24 : page === 'play' ? 60 : 36
  if (!document.hidden) {
    update(now, dt)
    // Keep a fixed cadence on 90/120 Hz screens. Using the latest real frame
    // as the deadline causes a single late callback to shift every later frame.
    if (limit !== previousCap) {
      previousCap = limit
      nextDraw = now
    }
    if (now >= nextDraw - 1) {
      const elapsed = lastDraw ? clamp((now - lastDraw) / 1000, 0, 0.16) : 0
      stage.world.tune(active() ? performanceWindow.interval : 0)
      stage.render(elapsed, shot, r, team)
      performanceWindow.sample(performance.now(), active())
      lastDraw = now
      const step = 1000 / limit
      nextDraw = now - nextDraw > step ? now + step : nextDraw + step
      sound.update(r, !!top(), now)
    }
  }
  requestAnimationFrame(frame)
}
function boot() {
  if (import.meta.env.DEV)
    Object.assign(window, {
      trek: {
        shot,
        stage: () => stage,
        run: () => r,
        begin: (mode: Mode, d = 0) => {
          begin(mode)
          panels = []
          showPanel()
          if (r) r.d = d
        },
        act,
        draw: (dt: number) => stage.render(dt, shot, r, team),
      },
    })
  storeSettings()
  redraw()
  stage = new Stage(canvas)
  stage.quality(prefs.quality)
  stage.render(0, shot, undefined, team)
  performance.mark('first-scene')
  document.getElementById('wake')?.remove()
  prev = performance.now()
  performance.mark('input-ready')
  streamDetail()
  requestAnimationFrame(frame)
  // Sculpt the first-person arms while the player is still reading the menu.
  setTimeout(() => stage.prepareHands(), 900)
}
primeTextures()
  .then(() => {
    boot()
  })
  .catch((e) => {
    const wake = document.getElementById('wake')!
    wake.innerHTML = '<h2>三维场景启动失败</h2><p>请启用 WebGL 2 后重试</p><button>重新加载</button>'
    wake.querySelector('button')!.onclick = () => location.reload()
    throw e
  })
