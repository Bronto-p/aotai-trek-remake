import { ITEMS, Gear as G } from './equipment'
import { air, inBag, notice, wears, worldD, type Run } from './run'
import { at, biome, clamp, height, segment, snowline, ZONES } from './land'

export function drinkTea(r: Run) {
  r.thirst = Math.max(0, r.thirst - 32)
  r.temp = Math.min(37.1, r.temp + 0.82)
  r.warmth = Math.max(r.warmth, 37)
  r.stamina = Math.min(100, r.stamina + 14)
}
export function use(r: Run, i: G) {
  if (!inBag(r, i)) return '背包里没有' + ITEMS[i][0]
  const counts = r.kit.counts
  const name = ITEMS[i][0]
  if (i >= G.Shell && i <= G.Spikes) {
    r.worn ^= 1 << i
    return (wears(r, i) ? '已装备' : '已收起') + name
  }
  switch (i) {
    case G.Bar:
      if (r.hunger < 5 && r.stamina > 96) return '现在不饿，留到路上吃吧'
      r.hunger = Math.max(0, r.hunger - 38)
      r.stamina = Math.min(100, r.stamina + 32)
      break
    case G.Water:
      if (r.thirst < 5) return '现在不渴'
      r.thirst = Math.max(0, r.thirst - 53)
      break
    case G.Tea:
      if (r.thirst < 5 && r.temp > 36.5) return '留到降温时喝吧'
      drinkTea(r)
      break
    case G.Meal:
      if (r.hunger < 8) return '留到饿时再吃'
      r.hunger = Math.max(0, r.hunger - 64)
      r.temp = Math.min(37.1, r.temp + (r.camp ? 0.95 : 0.35))
      r.hp = Math.min(100, r.hp + 12)
      break
    case G.Aid:
      if (!r.leg && r.hp > 97) return '暂时没有伤口'
      if (r.mode === 4) return '先爬回帐篷，那里有固定夹板'
      r.leg = false
      r.hp = Math.min(100, r.hp + 34)
      break
    case G.Warmer:
      r.warmth += 92
      r.temp = Math.min(37.1, r.temp + 0.42)
      break
    case G.Dry:
      if (r.time < r.dryAt) return '干衣还有 ' + Math.ceil(r.dryAt - r.time) + ' 秒晾干'
      if (r.wet < 2) return '衣物还很干燥'
      r.wet *= 0.14
      r.dryAt = r.time + 105
      return '换上了干衣，备用衣已挂起'
    case G.Lamp:
    case G.Tracker: {
      if (r.energy <= 0) return '请先用备用电源充电'
      const key = i === G.Lamp ? 'lamp' : 'recorder'
      r[key] = !r[key]
      return (r[key] ? '已打开' : '已关闭') + name
    }
    case G.Power:
      if (r.energy > 94) return '电量充足'
      r.energy = Math.min(100, r.energy + 83)
      break
    case G.Repair:
      if (r.shell > 95) return '外套完好'
      r.shell = 100
      break
    case G.Flare:
      if (r.mode) return '短程挑战中不能呼叫救援'
      if (r.hp > 60 && r.temp > 34.5 && !r.leg) return '信号棒留到受伤或失温时使用'
      r.result = 'rescue'
      break
    default:
      return ITEMS[i][5]
  }
  counts[i]--
  return '已使用' + name
}
export const STORIES = [
  {
    section: 4,
    title: '树梢上的红绳',
    text: '风把一只空水壶吹到树根旁。一个背着测量杆的人正折回头找它。',
    choice: '把水壶递给他',
    response: '他接住水壶，送给你一袋姜茶。',
    item: G.Tea,
  },
  {
    section: 10,
    title: '雾里的铃声',
    text: '一阵铃声从泉边传来。你认出那根测量杆，它的主人正把一捆绳索分成两半。',
    choice: '帮忙理好绳子',
    response: '你收下了备用绳，另一半系在泉边。',
    item: G.Rope,
  },
  {
    section: 19,
    title: '雪地里的回信',
    text: '蹄印旁夹着一张素描。纸上画着两个人和两根绳，中间是红杉林。',
    choice: '收进记录册',
    response: '你把素描折好，发现背面还别着一张修补贴。',
    item: G.Repair,
  },
]
export function storyAt(r: Run) {
  return r.mode || r.online
    ? -1
    : STORIES.findIndex((s, i) => Math.abs(at(s.section) - r.d) < 12 && !(r.story & (1 << i)))
}
export function meet(r: Run, i: number, accept: boolean) {
  if (i < 0 || storyAt(r) !== i) return
  r.story |= 1 << i
  if (!accept) return notice(r, '你继续赶路。')
  const ev = STORIES[i]
  if (r.kit.counts[ev.item] < ITEMS[ev.item][4]) {
    r.kit.counts[ev.item]++
    notice(r, ev.response, 'good', 4)
  } else notice(r, '背包里已备齐这件物资，你把它留给后来的人。')
}
export function point(r: Run) {
  if (r.mode) return ''
  const i = segment(r.d)
  if (!r.online && r.d > at(6) - 15 && r.d < at(6) - 5.6 && !(r.visits & 2)) return '观察羚牛'
  if (storyAt(r) >= 0) return '走近看看'
  if (Math.abs(at(i) - r.d) > 14) return snowline(r.d) > 0.7 ? '收集积雪' : '观察四周'
  if ([1, 10, 18].includes(i)) return '接水'
  if ([3, 13, 21].includes(i) && !(r.found & (1 << i))) return '搜索木箱'
  if (i === 15 && !(r.visits & 1)) return '进屋休息'
  if ([5, 9, 16, 20].includes(i)) return '查看营地'
  if (snowline(r.d) > 0.7) return '收集积雪'
  return '观察四周'
}
export function explore(r: Run) {
  const i = segment(r.d),
    c = r.kit.counts
  if (r.mode) return MODAL_HELP
  if (point(r) === '观察羚牛') {
    r.visits |= 2
    r.auto = false
    r.returning = false
    return '羚牛抬起头来。双峰肩的观察已记下。'
  }
  if (Math.abs(at(i) - r.d) > 14) return snowline(r.d) > 0.7 ? stove(r, 'water') : ZONES[i][3]
  if ([1, 10, 18].includes(i)) {
    if (!inBag(r, G.Filter)) return '缺少净水器，先使用背包里的水'
    c[G.Water] = Math.max(c[G.Water], r.kit.light ? 3 : 4)
    r.thirst = Math.max(0, r.thirst - 37)
    return '已喝水，并把水瓶装满'
  }
  if ([3, 13, 21].includes(i) && !(r.found & (1 << i))) {
    r.found |= 1 << i
    const g = i === 3 ? G.Bar : i === 13 ? G.Warmer : G.Tea
    c[g] = Math.min(ITEMS[g][4], c[g] + 1)
    r.stamina = Math.min(100, r.stamina + 15)
    return '在木箱里找到了' + ITEMS[g][0]
  }
  if (i === 15 && !(r.visits & 1)) {
    r.visits |= 1
    r.temp = 36.8
    r.wet = 0
    r.stamina = 100
    if (!r.online) r.minute += 45
    r.hp = Math.min(100, r.hp + 20)
    return '木屋里火还旺，身上重新暖了起来'
  }
  if (snowline(r.d) > 0.7 && ![9, 16].includes(i)) return stove(r, 'water')
  return ZONES[i][3]
}
const MODAL_HELP = '短程挑战中没有物资点'
export function campIssue(r: Run) {
  if (r.mode) return '短程挑战不能扎营'
  if (!inBag(r, G.Tent)) return '需要一顶帐篷'
  if (r.swim > 0 || Math.abs(r.x) > 6) return '回到山脊平坦处再搭帐'
  const spot = [5, 9, 16, 20].includes(segment(r.d))
  if (!spot && (biome(r.d, 0) === 'crag' || Math.abs(height(r.x, r.d + 0.5) - height(r.x, r.d - 0.5)) > 0.52))
    return '这里太陡，再走一段找平地'
  if (air(r).wind > 11 && !inBag(r, G.Pegs)) return '这里风大，需要地钉'
  if (air(r).night && (!inBag(r, G.Lamp) || r.energy < 1)) return '夜里搭帐需要有电的头灯'
  return ''
}
export function pitchTent(r: Run) {
  const reason = campIssue(r)
  if (reason) return reason
  r.camp = true
  r.tents++
  if (!r.online) r.minute += 12
  r.stamina = Math.max(0, r.stamina - 4)
  r.auto = false
  r.moving = 0
  r.returning = false
  return '帐篷搭好了'
}
export function rest(r: Run, sleep: boolean) {
  if (r.online && sleep) return '山队共用时钟，不能单独跳到清晨'
  if (sleep && (!r.camp || !inBag(r, G.Bag))) return '过夜需要帐篷和睡袋'
  const tod = r.minute % 1440
  if (sleep && tod >= 375 && tod < 1020) return '傍晚五点后可以睡到天亮'
  const elapsed = sleep ? (tod >= 1020 ? 1440 - tod + 375 : 375 - tod) : r.camp ? 60 : 20
  if (!r.online) r.minute += elapsed
  r.stamina = Math.min(100, r.stamina + (sleep ? 100 : r.camp ? 64 : 31))
  r.hunger = clamp(r.hunger + elapsed * 0.034, 0, 100)
  r.thirst = clamp(r.thirst + elapsed * 0.039, 0, 100)
  if (r.hunger < 87 && r.thirst < 87) r.hp = Math.min(100, r.hp + (sleep ? 37 : r.camp ? 12 : 4))
  r.temp = clamp(r.temp + (r.camp ? 1.2 : inBag(r, G.Blanket) ? 0.64 : -0.2), 30, 37)
  r.altitudeRisk = Math.max(0, r.altitudeRisk - 37)
  r.wet = Math.max(0, r.wet - (sleep ? 55 : r.camp ? 19 : 3))
  if (sleep) {
    r.dryAt = 0
    r.lamp = false
  }
  return r.online ? '已原地休整' : sleep ? '清晨的光落上篷顶' : '休息了 ' + Math.ceil(elapsed) + ' 分钟'
}
export function stove(r: Run, action: 'water' | 'dry' | 'soup') {
  if (!inBag(r, G.Stove) || !r.fuel) return '缺少炉具或燃气'
  if (action === 'water') {
    if (snowline(worldD(r)) < 0.55) return '附近没有可收集的雪'
    if (r.kit.counts[G.Water] >= ITEMS[G.Water][4]) return '水瓶已满'
    r.kit.counts[G.Water]++
  } else {
    if (!r.camp) return '先搭好帐篷'
    if (action === 'dry') {
      r.wet = 0
      r.dryAt = 0
    }
    if (action === 'soup') {
      if (!inBag(r, G.Water) || !inBag(r, G.Meal)) return '需要一份水和炖饭'
      r.kit.counts[G.Water]--
      r.kit.counts[G.Meal]--
      r.hunger = Math.max(0, r.hunger - 78)
      r.thirst = Math.max(0, r.thirst - 40)
      r.temp = Math.min(37, r.temp + 1.7)
    }
  }
  r.fuel--
  r.kit.counts[G.Fuel] = Math.ceil(r.fuel / 6)
  if (!r.online) r.minute += 8
  return action === 'water' ? '融雪装满了一瓶水' : action === 'dry' ? '衣服烘干了' : '喝完热汤，身体暖了起来'
}
