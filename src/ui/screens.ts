import { COATS, STARTS } from '../../shared/protocol'
import { dailyMode, type Journal } from '../platform/journal'
import { DIFFICULTY, MODES, WEATHER, ZONES, alt, at, km, segment } from '../game/land'
import { budget, capacity, CATEGORIES, grams, issue, ITEMS, total, type Kit } from '../game/equipment'
import { button as b, icon, ib, chips, weatherIcon } from './icons'
import type { Team } from '../platform/team'
import { ENDPOINT } from '../platform/team'
import { titleSource } from '../world/stream'

export const warning = '虚构山地体验，请勿实地穿越'
const weather = (index: number) =>
  b('weather', WEATHER[index] + icon('down', 14), weatherIcon(index), 'weather')
export function home(kit: Kit, journal: Journal, mute: boolean) {
  const r = journal.resume
  const extra = r ? ZONES[segment(r.d)][0] + ' · ' + km(r.d).toFixed(1) + ' km' : '87.3 公里  ·  24 处地貌'
  return `<div class="home screen">
    <div class="corner-tools">
      ${ib('mute', mute ? '开启声音' : '静音', mute ? 'mute' : 'volume')}
      ${ib('settings', '设置', 'settings')}
      ${ib('full', '全屏与方向', 'full')}
    </div>
    <div class="signature">
      <div class="eyebrow"><i></i> 秦 岭 <em></em> 山 地 徒 步</div>
      <h1><img src="${titleSource()}" width="1110" height="370" alt="鳌太行记"></h1>
      <div class="subline">${icon('ridge', 22)}<span>${extra}</span></div>
    </div>
    <div class="depart">
      <div class="before-walk">${weather(kit.weather)}${r ? b('gear', '新行程', 'plus', 'new') : ''}</div>
      <nav class="start" aria-label="游戏模式">
        ${b(r ? 'resume' : 'gear', (r ? '继续行程' : '整装出发') + icon('arrow', 23), 'route', 'primary main-action')}
        ${b('quick', '短程挑战', 'quick', 'mode-btn')}
        ${b('lobby', '联机组队', 'party', 'mode-btn')}
      </nav>
    </div>
    <div class="lower">
      <p class="caution">${icon('warn', 15)}${warning}</p>
      <nav class="home-nav">${b('guide', '手册', 'book')}${b('atlas', '图鉴', 'map')}${b('medals', '成就', 'medal')}${b('rank', '排行', 'trophy')}${b('cinema', '观景', 'film')}</nav>
    </div>
  </div>`
}
export function heading(title: string, back = 'home', aside = '') {
  return `<header class="heading">${ib(back, '返回', 'back')}<h2>${title}</h2>${aside}</header>`
}
const palettes = ['焰橙', '湖蓝', '藤黄', '枫红', '黛紫', '松青']
export const colors = (current: number) =>
  `<div class="colors" aria-label="冲锋衣颜色">${COATS.map(
    (v, i) =>
      `<button data-act="coat:${i}" style="--dye:#${v.toString(16).padStart(6, '0')}" aria-label="${palettes[i]}" aria-pressed="${i === current}">${i === current ? icon('check', 16) : ''}</button>`
  ).join('')}</div>`
export function quick(i: number) {
  const daily = dailyMode()
  const choice = MODES[i]
  return `<div class="screen quick subpage"><div class="look" data-control="look"></div>
    ${heading('短程挑战', 'home', b('daily', '每日 · ' + MODES[daily].title, 'sun', 'daily'))}
    <div class="select-mode">
    <div class="briefing">
      <div class="quick-text" aria-live="polite"><span>${choice.goal}</span><p>${choice.hint}</p></div>
      <div class="browse">${ib('browse:-1', '上一个预览', 'back')}<span>预览</span>${ib('browse:1', '下一个预览', 'next')}</div>
    </div>
    <div class="challenges" role="group" aria-label="点选后直接开始挑战">${MODES.slice(1)
      .map(
        (m, j) =>
          `<button class="challenge ${i === j + 1 ? 'chosen' : ''}" data-act="begin:${j + 1}" data-mode="${j + 1}" aria-label="${m.title} ${m.length} m，开始挑战">${icon(m.icon, 27)}<b>${m.title}</b><small>${m.length} m</small><i>${icon('play', 15)}</i></button>`
      )
      .join('')}</div>
    </div>
  </div>`
}
export function gear(k: Kit, cat: number) {
  const why = issue(k),
    price = total(k.counts, 2)
  return `<div class="screen prep"><div class="look" data-control="look"></div>
    ${heading('行前整备', 'home', ib('settings', '设置', 'settings'))}
    <aside class="portrait-controls">${colors(k.coat)}<div>${ib('orbit', '转身', 'sync')}${ib('zoom', '调整人物远近', 'view') + b('zoom', '返回整备', 'back', 'return-kit')}</div></aside>
    <section class="pane loadout">
      <div class="load-top">
        <div class="kit-head">${chips(['重装', '轻装'], 'load', +k.light)}${chips(DIFFICULTY, 'difficulty', k.difficulty)}</div>
        <div class="stats"><span>预算 <b>${budget(k.light) - price}</b> / ${budget(k.light)}</span><span>负重 <b>${(grams(k.counts) / 1000).toFixed(2)}</b> / ${capacity(k.light) / 1000} kg</span></div>
        <div class="filters">${chips(CATEGORIES, 'category', cat)}</div>
      </div>
      <div class="scroll goods" id="stock">
        ${ITEMS.map(([name, group, cost, weight, limit, info, svg], i) => {
          if (cat && group !== cat) return ''
          const n = k.counts[i]
          return `<div class="goods-item ${n ? 'has' : ''}">
            <i class="item-icon">${icon(svg, 25)}</i>
            <div class="item-name"><b>${name}</b> <small>${cost} 点 · ${weight} g</small><p>${info}</p></div>
            <div class="steps">${ib('dec:' + i, '减少' + name, 'minus', n ? '' : 'dim')}<b>${n}</b>${ib('inc:' + i, '增加' + name, 'plus', n < limit ? '' : 'dim')}</div>
          </div>`
        }).join('')}
      </div>
      <footer class="load-bottom">${b('preset', '配齐', 'bag')}${b('clearbag', '清空')}${b('depart', why || '确认出发', 'arrow', 'primary', why ? 'disabled' : '')}</footer>
    </section>
  </div>`
}
export function gallery(i: number, film: boolean, w: number) {
  return `<div class="screen gallery"><div class="look" data-control="look"></div>
    ${heading(film ? '山间放映' : '地貌图鉴', 'home', ib('album', '本机相册', 'film') + weather(w))}
    <div class="caption"><small>${String(i + 1).padStart(2, '0')} / 24　 ·　${Math.round(alt(at(i)))} m</small>
      <h2>${ZONES[i][0]}</h2><p>${ZONES[i][3]}</p>
      <div class="frame-nav">${ib('prev', '上一处', 'back')}<div class="reel"><i style="width:${((i + 1) / 24) * 100}%"></i></div>${ib('next', '下一处', 'next')}${ib(film ? 'atlas' : 'cinema', film ? '打开图鉴' : '进入观景', film ? 'map' : 'play')}${ib('shoot', '拍摄明信片', 'camera', 'photo-key')}</div>
    </div></div>`
}
export function lobby(team: Team, k: Kit, station: number) {
  const busy = team.status === 'joining' || team.status === 'reconnecting'
  const disable = busy || !ENDPOINT ? 'disabled' : ''
  const info =
    team.stateText ||
    (!ENDPOINT
      ? '当前预览未接入获准的联机服务器，单人和短程均可直接玩。'
      : '公共分线最多 100 人，好友房可用房号加入。')
  return `<div class="screen room subpage">${heading('联机组队')}
  <section class="pane lobby">
    <div class="scroll">
      <h3>选择出发地</h3>
      <div class="origins">${STARTS.map((d, i) => b('origin:' + i, ZONES[segment(d)][0] + '<small>' + km(d).toFixed(1) + ' km</small>', 'pin', station === i ? 'on' : '')).join('')}</div>
      <div class="coatrow">外套${colors(k.coat)}</div>
      <div class="lobby-buttons">${b('match', '快速匹配', 'party', 'primary', disable)}${b('create', '创建好友房', 'plus', 'secondary', disable)}</div>
      <form class="join" id="invite"><input type="text" id="code" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="6" aria-label="房号" placeholder="输入 6 位房号">
      <button type="submit" ${disable}>加入房间 ${icon('arrow', 18)}</button></form>
      <p class="lobby-note">${info}</p>
    </div></section></div>`
}
