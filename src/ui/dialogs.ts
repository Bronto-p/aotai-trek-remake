import { CALLS, POSTS, LENGTH, STATIONS } from '../../shared/protocol'
import { storyAt, STORIES, campIssue } from '../game/actions'
import { CATEGORIES, grams, ITEMS } from '../game/equipment'
import {
  alt,
  clamp,
  clock,
  DIFFICULTY,
  elapsed,
  km,
  MODES,
  segment,
  WEATHER,
  ZONES,
  type Mode,
} from '../game/land'
import { air, countBits, done, RESULTS, score, wears, worldD, type Run } from '../game/run'
import { trophies, type Journal } from '../platform/journal'
import type { Row, Period } from '../platform/host'
import type { Team } from '../platform/team'
import { button as b, ib, icon, chips, escapeText, weatherIcon } from './icons'

export function dialog(title: string, content: string, footer = '', cls = '', close = 'back', filters = '') {
  return `<div class="scrim"><section class="pane modal ${cls}" role="dialog" aria-modal="true" aria-label="${title}">
    <header><h2>${title}</h2>${close ? ib(close, '关闭', 'close') : ''}</header>
    ${filters}
    <div class="scroll body" id="dialog-body">${content}</div>
    ${footer ? '<footer>' + footer + '</footer>' : ''}
  </section></div>`
}
export const unavailable = (why: string) => `<p class="subtle">${escapeText(why)}</p>`
export const row = (name: string, value: string) => `<div class="row"><span>${name}</span>${value}</div>`
export function weatherList(index: number) {
  const hints = [
    '随地点与时刻演变',
    '能见度好，适合观察地貌',
    '湿度上升，留意衣物',
    '远处轮廓逐渐消失',
    '积雪盖住山径',
    '侧风强，注意稳身',
    '冰冷的雨落在外套上',
  ]
  return dialog(
    '选择天气',
    `<div class="choices">${WEATHER.map((w, i) =>
      b(
        'weatherSet:' + i,
        w + '<small>' + hints[i] + '</small>',
        weatherIcon(i),
        i === index ? 'selected' : ''
      )
    ).join('')}</div>`
  )
}
export function guide(page: number) {
  const toggles = chips(['操作', '行程', '山野纪事', '安全'], 'help', page)
  const pairs = [
    ['移动与视角', 'WASD 或摇杆移动，按住空白处拖动视角。Shift 加速，C 放低重心。'],
    ['抓稳与攀登', '按住空格或稳身，再用 A / D 或摇杆让白线进入绿色区域。重心越稳，越容易向前。'],
    [
      '循迹和取景',
      'F 开关循迹，攀爬、雪坡和风口遇到阵风时仍要按住稳身。V 切换三种镜头，H 隐藏界面。触屏可轻点前进或按住摇杆控制方向。',
    ],
    ['物资与装备', 'I 背包，1–4 切换外套、抓绒、羽绒和登山杖。E 吃燕麦棒，R 喝水，Q 喝姜茶。'],
    ['探索与暂停', 'X 调查，T 扎营，N 记录仪，L 头灯，U 信号棒，Esc 暂停。按 M 查看行程，J 打开山队。'],
    [
      '山间留影',
      '按 Z 拍摄明信片。触屏可在暂停菜单选择净屏，再点快门。图鉴和观景模式也能拍照，最多保留 12 张，只存在本机。',
    ],
  ]
  const travel = [
    [
      '日出前',
      '选择负重与天气。重装能带更多，轻装需要更频繁地利用沿途补给。每局都有独立的体力、体温和物资。',
    ],
    [
      '山脊上',
      '强风和打湿的衣物让体感变冷。林地、营地与山队搭起的避风棚会改变消耗。循迹会扣除部分积分，随时可以自己接管。',
    ],
    [
      '有去也有回',
      '主线里程为虚构比例。暂停时可保存、返程或下撤。完成短局不会覆盖单人进度，山队另存于本机运行的房间服务。',
    ],
    [
      '每日挑战',
      '每天选一个短程项目，北京时间零点更换。单人完成后可自行选择上榜。体力和难度会加分，滑落、时间和循迹会扣分。',
    ],
  ]
  const stories = [
    ['落针谷 · 无字木牌', '林口有一块字迹剥落的路牌。黄昏再回到这里时，树枝上挂着另一只走失的水壶。'],
    ['风鼓岭 · 断弦', '风拨动一根废弃的帐绳。每走十步，声音换一次方向，直到第一片雪落进衣领。'],
    ['蓝镜湖 · 灯', '雪夜里，湖上有两盏灯。一盏来自木屋，另一盏来自一位迟迟没有合上记录册的人。'],
  ]
  const safe = [
    [
      '只在游戏里出发',
      '鳌太线禁止擅自穿越。游戏中的路线、天气、人体数据、时间和救援机制均为虚构，不能用于实地导航或户外决策。请勿实地尝试。',
    ],
    ['失温演示', '在游戏中观察受风、湿衣和冷暖变化怎样影响体温、视野和体力。所有演示数据均为游戏规则。'],
  ]
  const sections = [pairs, travel, stories, safe][page]
  const help = sections.map(([title, body]) => `<article><h3>${title}</h3><p>${body}</p></article>`).join('')
  return dialog(
    '山野手册',
    help,
    page === 3 ? b('cold', '观看游戏内演示', 'play', 'primary') : '',
    'reading',
    'back',
    toggles
  )
}
export function safety(go: string) {
  return dialog(
    '请勿实地穿越',
    `<div class="safety">${icon('ridge', 44)}<h3>只在游戏里出发</h3>
    <p>请勿擅自穿越鳌太线。游戏中的地形、天气与身体反应均为虚构，不能用作户外或救援指南。</p>
    <p>${go === 'main' ? '全线进度会自动保存在本机，暂停后可以续玩。' : go === 'lobby' ? '山队行程独立于单人存档。' : '短程挑战有独立的计时和成绩。'}</p></div>`,
    b('agree', '我知道了，出发', 'check', 'primary')
  )
}
export function pause(r: Run, j: Journal) {
  const d = worldD(r)
  const tools = [
    ['inventory', '背包', 'bag'],
    ['body', '身体', 'heart'],
    ['map', '行程', 'map'],
    ['settings', '设置', 'settings'],
    ['guide', '操作', 'book'],
    ['hide', '净屏', 'view'],
  ]
  if (!r.mode)
    tools.push(['tracker', '记录仪', 'compass'], ['camp', '营地', 'tent'], ['use:17', '头灯', 'lamp'])
  return dialog(
    r.online ? '暂歇 · 队友仍在路上' : '暂歇',
    `<div class="digest"><h3>${r.mode ? MODES[r.mode].title : ZONES[segment(d)][0]}</h3>
    <p>${r.mode ? Math.ceil(MODES[r.mode].length - r.d) + ' m 至终点' : km(d).toFixed(1) + ' / 87.3 km'}　·　${elapsed(r.time)}　·　${WEATHER[r.weather]}</p></div>
    <div class="tool-grid">${tools.map(([a, n, i]) => b(a, n, i)).join('')}</div>
    ${!r.online && !r.mode ? row('<span id="sync-state">' + j.status + '</span>', b('sync', '同步', 'sync', 'txt')) : ''}`,
    b('home', r.online ? '离开山队' : r.mode ? '退出挑战' : '保存并退出') +
      (!r.mode && !r.online ? b('return', '下撤') : '') +
      b('continue', '继续', 'play', 'primary')
  )
}
export function returnChoices() {
  return dialog(
    '这次走到这里？',
    '<p>沿路返回时可以随时按方向键接管。选择立即下撤会结束本局并保留行程记录。</p>',
    b('retreat', '立即下撤') + b('retrace', '沿路返回', 'route', 'primary')
  )
}
export function replacement() {
  return dialog(
    '开始新行程',
    '<p>本机还有上次的行程。新行程出发后会替换这份进度。</p>',
    b('back', '保留进度') + b('replace', '开始新行程', 'arrow', 'primary')
  )
}

export function packView(r: Run, cat: number) {
  const actions = [
    '吃一根',
    '喝水',
    '喝茶',
    '进食',
    '包扎',
    '取暖',
    '',
    '',
    '',
    '',
    '',
    '搭帐',
    '休息',
    '炉具',
    '查看',
    '查看',
    '换衣',
    '照明',
    '记录',
    '充电',
    '取水',
    '求援',
    '查看',
    '修补',
    '查看',
  ]
  const types = chips(CATEGORIES, 'tab', cat)
  const content = ITEMS.map(([name, group, , , , info, svg], i) => {
    if (!r.kit.counts[i] || (cat && group !== cat)) return ''
    const worn = wears(r, i)
    const act = i >= 6 && i <= 10 ? (worn ? '收起' : '装备') : i === 17 && r.lamp ? '关灯' : actions[i]
    const go = [11, 12, 13].includes(i) ? 'camp' : i === 18 ? 'tracker' : i === 20 ? 'explore' : 'use:' + i
    return `<div class="goods-item ${worn ? 'has' : ''}"><i class="item-icon">${icon(svg, 23)}</i>
      <div class="item-name"><b>${name}</b> <small>× ${r.kit.counts[i]}${worn ? ' · 已装备' : ''}</small><p>${info}</p></div>
      ${b(go, act, '', 'apply')}</div>`
  }).join('')
  return dialog(
    '背包 · ' + (grams(r.kit.counts) / 1000).toFixed(2) + ' kg',
    '<div class="goods">' + (content || unavailable('这里没有物资')) + '</div>',
    b('body', '身体', 'heart') + b('continue', '继续行走', 'walk', 'primary'),
    'inventory',
    'back',
    types
  )
}
export function bodyView(r: Run) {
  const e = air(r)
  const rows = [
    ['体力', r.stamina],
    ['健康', r.hp],
    ['饥饿', r.hunger],
    ['口渴', r.thirst],
    ['潮湿', r.wet],
    ['高反', r.altitudeRisk],
  ] as const
  return dialog(
    '身体状态',
    `<div class="vital-top"><b>${r.temp.toFixed(1)}°C</b><span>${Math.round(r.pulse)} bpm　·　体感 ${Math.round(e.felt)}°C</span></div>
    <div class="bars">${rows.map(([name, val], i) => `<div>${name}<b>${Math.round(val)}</b><div class="travelled"><i style="width:${val}%;background:${(i > 1 ? val > 70 : val < 30) ? 'var(--gold)' : 'var(--pine)'}"></i></div></div>`).join('')}</div>
    ${unavailable(r.leg ? '右腿受伤，行进速度下降。' : '风速 ' + e.wind.toFixed(1) + ' m/s　·　气压 ' + e.pressure + ' hPa')}
    ${row('电量 ' + Math.floor(r.energy) + '%', b('use:17', r.lamp ? '关闭头灯' : '打开头灯', 'lamp', 'txt'))}
    ${row('防水 ' + Math.round(r.shell) + '%', b('inventory', '打开背包', 'bag', 'txt'))}`,
    b('rest', '原地小憩', 'clock') + b('continue', '继续', 'play', 'primary')
  )
}
export function campView(r: Run) {
  const why = campIssue(r)
  if (!r.camp)
    return dialog(
      '选择营地',
      `<div class="safety">${icon('tent', 42)}<h3>${ZONES[segment(r.d)][0]}</h3>
    <p>${why || (r.online ? '搭帐消耗 4 点体力，山队共享同一时钟。' : '这里可以搭起帐篷。搭帐消耗 4 点体力和 12 分钟山中时间。')}</p>
    <p>${clock(r.minute)}　·　${WEATHER[r.weather]}　·　风速 ${air(r).wind.toFixed(1)} m/s</p></div>`,
      b('continue', '继续走') + b('pitch', '搭帐篷', 'tent', 'primary', why ? 'disabled' : '')
    )
  return dialog(
    '篷内休整',
    `<p>${clock(r.minute)} · 体力 ${Math.round(r.stamina)} · 燃气还可用 ${r.fuel} 次</p>
    <div class="tool-grid">${b('rest', '小憩', 'clock')}${r.online ? b('team', '山队', 'party') : b('sleep', '睡到清晨', 'sleep')}${b('cook:water', '融雪', 'drop')}
    ${b('cook:soup', '热汤', 'bowl')}${b('cook:dry', '烘干', 'fire')}${b('inventory', '背包', 'bag')}</div>`,
    b('packtent', '收帐出发', 'route', 'primary'),
    '',
    'packtent'
  )
}
export function storyView(r: Run) {
  const story = STORIES[storyAt(r)]
  return dialog(
    story.title,
    '<article><p>' + story.text + '</p></article>',
    b('ignore', '继续赶路') + b('meet', story.choice, '', 'primary')
  )
}
export function profile(r: Run, tracker = false) {
  const d = worldD(r),
    area = segment(d),
    rate = clamp(d / LENGTH)
  const pts = ZONES.map((z, i) => [6 + (i * 408) / 23, 115 - (z[1] - 2280) * 0.065])
  const h = pts.map((p) => p.join(',')).join(' ')
  return dialog(
    tracker ? '随身记录仪' : '行程',
    `<h3>${ZONES[area][0]}　${Math.round(alt(d))} m</h3>
    <p>${r.mode ? MODES[r.mode].goal + '　' + Math.floor(done(r) * 100) + '%' : km(d).toFixed(1) + ' / 87.3 km　·　第 ' + (1 + Math.floor(r.minute / 1440)) + ' 天　' + clock(r.minute)}</p>
    <svg class="alt-chart" viewBox="0 0 420 126"><path d="M6 115H414M6 75H414M6 35H414" stroke="#ffffff30"/>
    <polygon points="6,115 ${h} 414,115" fill="#7ac2b12a"/>
    <polyline fill="none" stroke="#8bbebd" stroke-width="2" points="${h}"/>
    <path stroke="#ffba75" d="M${6 + 408 * rate} 4V115"/>
    <circle cx="${6 + 408 * rate}" cy="${115 - (alt(d) - 2280) * 0.065}" r="5" fill="#ffb16c"/></svg>
    ${
      tracker
        ? unavailable(
            '已见 ' +
              countBits(r.seen) +
              ' 处地貌 · ' +
              r.steps +
              ' 步 · 电量 ' +
              Math.floor(r.energy) +
              '%　' +
              air(r).pressure +
              ' hPa'
          )
        : '<ol class="points">' +
          ZONES.map(
            ([s, h], i) =>
              `<li class="${area === i ? 'now' : r.seen & (1 << i) ? 'seen' : ''}">${s}<small>${h} m</small></li>`
          ).join('') +
          '</ol>'
    }
    <p class="subtle">虚构地形，仅供游戏内查看。</p>`,
    b('continue', '收起', 'check', 'primary')
  )
}
export function result(r: Run, j: Journal, status: string, awards: string[]) {
  const win = r.result === 'finish'
  const title =
    r.result === 'finish'
      ? r.mode === 4
        ? '回到灯下'
        : r.mode
          ? '挑战完成'
          : '走完全线'
      : RESULTS[r.result!]
  const detail =
    r.result === 'cold'
      ? '受风和湿衣让体温持续下降。下次可提前换上保暖层。'
      : r.result === 'health'
        ? r.thirst > 90
          ? '缺水使健康耗尽。可在有水源的路段补足水。'
          : '体力与健康未能维持到终点。试试放慢节奏，中途扎营。'
        : r.result === 'drown'
          ? '离开山脊后落入冰湖，再次出发时注意水边。'
          : r.result === 'slide'
            ? '失去重心后滑出了山脊。'
            : !win
              ? '你结束了这次行程，沿途发现已保留。'
              : ''
  const items = [
    ['用时', elapsed(r.time)],
    ['步数', r.steps],
    ['滑落', r.slips],
    ['循迹', elapsed(r.assistTime)],
  ]
  return dialog(
    title,
    `<div class="summary"><div class="big">
    ${r.mode ? Math.round(r.best) + ' m' : km(r.best).toFixed(1) + ' km'}</div>
    <p>${r.daily ? '每日 · ' : ''}${MODES[r.mode].title}　·　${DIFFICULTY[r.kit.difficulty]}</p>
    <div class="result-data">${items.map(([name, v]) => '<div><b>' + v + '</b><small>' + name + '</small></div>').join('')}</div>
    ${awards.length ? '<div class="unlocked">' + icon('medal', 17) + awards.map(escapeText).join(' · ') + '</div>' : ''}
    ${detail ? unavailable(detail) : win && !r.online ? row('本次 ' + score(r) + ' 分 · 最高 ' + j.book.best[r.mode], b('submit', status || '同步成绩', 'trophy', 'txt', status ? 'disabled' : '')) : ''}</div>`,
    b('home', '回首页') +
      (!r.online ? b('again', '再来一次', 'sync', 'primary') : '') +
      (win && r.mode ? b('quick', '换个挑战') : ''),
    'results',
    ''
  )
}
export function medalView(j: Journal) {
  return dialog(
    '成就 · ' + countBits(j.book.medals) + ' / ' + trophies.length,
    '<div class="medals">' +
      trophies
        .map(
          ([n, h], i) =>
            `<div class="${j.book.medals & (1 << i) ? 'won' : ''}">${icon(i % 2 ? 'medal' : 'ridge', 26)}<span>${n}<small>${h}</small></span></div>`
        )
        .join('') +
      '</div>'
  )
}
export const periods: Period[] = ['all', 'week', 'day']
export function rankView(j: Journal, i: Mode, period: number, rows?: Row[], why = '') {
  const items = rows
    ?.map((r) => `<li><i>${r.rank}</i><span>${escapeText(r.nickname)}</span><b>${r.score}</b></li>`)
    .join('')
  return dialog(
    '行程榜',
    `<div class="rank-modes">${chips(['全线', '攀岩', '雪坡', '风口', '救援'], 'board', i)}</div>
    ${row('本机最高 ' + (j.book.best[i] || '—'), chips(['总榜', '本周', '今日'], 'period', period))}
    <ol class="ranks">${items || unavailable(why || (rows ? '暂时还没有人上榜' : '正在读取平台榜…'))}</ol>`,
    b('refresh', '刷新', 'sync')
  )
}
export function social(t: Team, tab: number) {
  const me = t.me!
  const online = [...t.hikers.values()]
    .filter((h) => h.online)
    .sort((a, c) => c.merit - a.merit || a.name.localeCompare(c.name, 'zh'))
  const item =
    tab === 0
      ? `<div class="tool-grid posts">${POSTS.map((v, i) => b('build:' + i, v, ['lamp', 'tent', 'rope', 'tea'][i])).join('')}</div>
    <p>每个路段能建一处设施。抵达新路段可补充材料。</p>
    ${row('热茶 × ' + me.tea, b('drink', '喝茶', 'tea', 'txt'))}${row('已建 ' + t.posts.length + ' / ' + STATIONS, '<small>贡献 ' + me.merit + '　获谢 ' + me.thanks + '</small>')}`
      : tab === 1
        ? '<div class="choices">' + CALLS.map((v, i) => b('call:' + i, v, 'chat')).join('') + '</div>'
        : '<div class="people">' +
          online
            .map((h, i) =>
              row(
                i +
                  1 +
                  '　' +
                  escapeText(h.name) +
                  ' <small><span data-distance="' +
                  escapeText(h.id) +
                  '">' +
                  km(h.d).toFixed(1) +
                  ' km</span> · ' +
                  h.merit +
                  ' 分</small>',
                h.id === me.id
                  ? '我'
                  : '<div>' + b('give:' + h.id, '递茶') + b('thanks:' + h.id, '致谢') + '</div>'
              )
            )
            .join('') +
          '</div>'
  return dialog(
    t.publicRoom ? '公共分线' : '好友房',
    `<div class="room-title">房号 <strong>${escapeText(t.room)}</strong> <span>${t.count} 人 · 材料 ${me.wood}</span></div>
    ${chips(['共建', '信号', '队友'], 'social', tab)}${item}`,
    b('home', '离开山队') + b('continue', '继续走', 'play', 'primary')
  )
}
