import { Gear } from '../game/equipment'
import {
  air,
  done,
  exposed,
  nearestPost,
  postBenefit,
  type Run,
  surge,
  SURGE,
  wears,
  worldD,
} from '../game/run'
import { biome, clamp, clock, elapsed, km, MODES, segment, WEATHER, ZONES } from '../game/land'
import { point } from '../game/actions'
import type { Team } from '../platform/team'
import type { Badge } from '../world/stage'
import { button as b, ib, icon, escapeText, weatherIcon } from './icons'

const hold = (cmd: string, text: string, svg: string, cls = '') =>
  `<button class="hold ${cls}" aria-label="${text}" data-control="${cmd}">${icon(svg, 23)}<span>${text}</span></button>`
export function hud(r: Run) {
  return `<div class="screen in-game" id="playing">
   <div class="look" id="drag" data-control="look"></div><div id="tags"></div>
   <div class="tray north">
    <button id="location" class="location" data-act="map">
     <div class="trail-name"><b id="place"></b><small id="miles"></small></div>
     <div class="travelled"><i id="progress"></i></div>
     <div class="conditions"><span id="weather"></span><time id="time"></time></div>
    </button>
    <div class="top-actions">
     ${r.online ? b('team', '山队', 'party', 'team-count') : ''}
     ${ib('camera', '切换视角', 'camera')}
     ${ib('pause', '暂停', 'pause')}
    </div>
   </div>
   <div id="need" class="need"></div>
   <div class="notice" id="notice" role="status"></div>
   <div id="guide-key" class="hint-key"></div>
   <div class="tray south">
    <div class="controls-left">
     <div class="stick" role="group" aria-label="移动摇杆" data-control="stick">
      ${[0, 1, 2, 3].map((i) => '<i style="--turn:' + i * 90 + 'deg">' + icon('next', 15) + '</i>').join('')}<div class="thumb"></div>
     </div>
     <div class="dpad">${hold('left', '向左', 'back')}${hold('forward', r.mode === 4 ? '爬行' : '前进', 'walk', 'walk-button')}${hold('right', '向右', 'next')}</div>
     <button class="vitals" data-act="body" aria-label="身体状态">
       <span class="energy">${icon('quick', 17)}<b id="stamina"></b></span>
       <span class="temp">${icon('heat', 16)}<b id="temp"></b></span>
     </button>
    </div>
    <div class="balance" id="balance">
      <div><span id="tip"></span><small id="percent"></small></div>
      <div class="gauge"><i id="zone"></i><i id="pointer"></i></div>
      <small id="cue"></small>
    </div>
    <div class="controls-right">
     <div class="field-tools">
      ${!r.mode ? ib('explore', '探索', 'compass') + ib('camp', '扎营', 'tent') : ''}
      ${ib('inventory', '背包', 'bag')}
     </div>
     <div class="actions">
      ${b('auto', '循迹', 'route', 'auto')}
      ${hold('grip', r.mode === 4 ? '撑地' : '稳身', 'hands', 'steady')}
     </div>
    </div>
   </div>
   <div id="context"><button data-act="explore"></button></div>
   ${ib('hide', '显示界面', 'view', 'unhide')}
   <div class="shutter">${ib('album', '本机相册', 'film')}${ib('shoot', '拍摄明信片', 'camera')}</div>
  </div>`
}
function write(id: string, s: string) {
  const el = document.getElementById(id)
  if (el && el.textContent !== s) el.textContent = s
}
function html(id: string, s: string) {
  const el = document.getElementById(id)
  if (el && el.dataset.cache !== s) {
    el.innerHTML = s
    el.dataset.cache = s
  }
}
const move = (id: string, s: number) => {
  const e = document.getElementById(id)
  if (e) e.style.left = s.toFixed(2) + '%'
}
export function updateHud(r: Run, t: Team, tags: Badge[], touch: boolean) {
  const root = document.getElementById('playing')
  if (!root) return
  const d = worldD(r),
    loc = segment(d),
    env = air(r),
    rate = clamp(done(r))
  const type = biome(d, r.mode),
    risky = exposed(r),
    lay = type === 'crawl'
  write('place', r.mode ? MODES[r.mode].title : ZONES[loc][0])
  write(
    'miles',
    r.mode ? Math.ceil(Math.max(0, MODES[r.mode].length - r.d)) + ' m' : km(d).toFixed(1) + ' km'
  )
  const bar = document.getElementById('progress')!
  bar.style.width = 100 * rate + '%'
  html(
    'weather',
    icon(weatherIcon(r.weather), 15) +
      Math.round(env.degrees) +
      '°' +
      (!r.mode ? ' · ' + Math.round(env.altitude) + ' m' : ' ' + WEATHER[r.weather])
  )
  write('time', r.mode ? elapsed(r.time) : clock(r.minute))
  write('stamina', Math.round(r.stamina) + '')
  write('temp', r.temp.toFixed(1) + '°')
  root.classList.toggle('risky', risky)
  root.classList.toggle('braced', r.held)
  root.classList.toggle('weak', r.stamina < 20 || r.temp < 34.8)
  root.classList.toggle('auto-on', r.auto)
  const auto = root.querySelector<HTMLElement>('.auto span')!
  const al = r.returning ? '停步' : r.auto ? '接管' : '循迹'
  if (auto.textContent !== al) auto.textContent = al
  let warn = '',
    act = ''
  if (r.swim) {
    warn = '落水 · 尽快离开冰湖'
    act = 'body'
  } else if (r.temp < 34.9) {
    warn = '体温偏低 · 及时保暖'
    act = 'inventory'
  } else if (r.thirst > 72) {
    warn = '口渴 · 喝水'
    act = 'use:1'
  } else if (r.hunger > 78) {
    warn = '饥饿 · 进食'
    act = 'use:0'
  } else if (r.leg && !lay) {
    warn = '扭伤 · 包扎'
    act = 'use:4'
  } else if (r.stamina < 12) {
    warn = '疲劳 · 停步休息'
    act = 'body'
  } else if (env.night && !r.lamp && r.kit.counts[Gear.Lamp] && r.energy) {
    warn = '天黑了 · 开头灯'
    act = 'use:17'
  } else if (r.altitudeRisk > 60) {
    warn = '心率过快 · 放慢脚步'
    act = 'body'
  } else if (r.wet > 65) {
    warn = '衣物湿了 · 换衣'
    act = 'use:16'
  }
  if (r.online && t.status !== 'open') {
    warn = t.stateText
    act = 'team'
  }
  html('need', warn ? b(act, warn, 'warn') : '')
  const notice = document.getElementById('notice')!
  const post = nearestPost(r, t.posts)
  const instruction = r.mode ? MODES[r.mode].goal : ZONES[loc][3]
  write('notice', r.note?.text || (!warn ? (post ? postBenefit(post) : r.time < 5 ? instruction : '') : ''))
  notice.className = 'notice ' + (r.note?.mood || '')
  const help = touch
    ? '拖摇杆或按前进，划动山景转头'
    : lay
      ? 'WASD 匍匐　V 换镜头　F 循迹'
      : risky
        ? 'W 前进　空格稳身　A / D 移重心　F 循迹'
        : 'WASD 移动　拖动环顾　I 背包　F 循迹'
  write('guide-key', r.time < 7 && r.d < 12 && !r.auto ? help : '')
  const urge = risky && !r.held && (r.auto ? Math.max(surge(r), surge(r, 0.55)) > SURGE : r.stress > 0.6)
  document.querySelector('.steady')?.classList.toggle('urge', urge)
  if (risky) {
    write(
      'tip',
      r.justSlipped ? '失去支点' : r.stable ? '落点稳定' : type === 'wind' ? '稳住侧风' : '调整重心'
    )
    write('percent', r.mode ? Math.floor(rate * 100) + '%' : Math.round(r.pulse) + ' bpm')
    write(
      'cue',
      r.auto
        ? r.held
          ? '已稳住，等风过去'
          : Math.max(surge(r), surge(r, 0.55)) > SURGE
            ? type === 'wind'
              ? '阵风来了，按住稳身'
              : '落脚点松动，按住稳身'
            : '循迹中'
        : r.stress > 0.6
          ? '按住稳身'
          : r.stable
            ? '保持节奏'
            : r.balance < r.target
              ? '向右移重心 →'
              : '← 向左移重心'
    )
    const width = 100 * (0.23 + 0.05 * (2 - r.kit.difficulty) + (wears(r, Gear.Poles) ? 0.055 : 0))
    document.getElementById('zone')!.style.width = width + '%'
    move('zone', clamp((1 + r.target) * 50, width * 0.5, 100 - width * 0.5))
    move('pointer', (1 + r.balance) * 50)
    root.classList.toggle('unstable', r.stress > 0.45)
  }
  const event = point(r)
  const context = root.querySelector<HTMLElement>('#context')!
  context.hidden = !event || event === '观察四周' || risky
  const interact = context.querySelector('button')!
  if (interact.textContent !== event) interact.textContent = event
  if (r.online) {
    const cnt = root.querySelector<HTMLElement>('.team-count span')
    if (cnt) cnt.textContent = t.count + ' 人'
    html(
      'tags',
      tags
        .map(
          (x) =>
            `<span style="left:${x.x.toFixed(1)}%;top:${x.y.toFixed(1)}%">${x.call ? '<b>' + escapeText(x.call) + '</b>' : ''}${escapeText(x.name)} · ${Math.round(x.distance)}m</span>`
        )
        .join('')
    )
  }
}
