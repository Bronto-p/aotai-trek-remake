import { LENGTH, KM, stationAt, stationDistance } from '../../shared/protocol'
export const clamp = (x: number, a = 0, b = 1) => Math.max(a, Math.min(b, x))
export const mix = (a: number, b: number, u: number) => a + (b - a) * u
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const MODES = [
  {
    title: '全线穿越',
    goal: '走到云端驿站',
    hint: '看云辨风，穿越林海与雪岭。',
    start: 0,
    length: LENGTH,
    icon: 'route',
  },
  {
    title: '岩隙攀登',
    goal: '攀上岩台',
    hint: '扶稳岩面，重心落进标记再发力。',
    start: 586,
    length: 32,
    icon: 'crag',
  },
  {
    title: '踏雪登高',
    goal: '登上雪脊',
    hint: '撑杖，趁积雪压实前迈出下一步。',
    start: 891,
    length: 43,
    icon: 'snow',
  },
  {
    title: '逆风过垭',
    goal: '抵达木屋',
    hint: '看清风向，在阵风来时俯身。',
    start: 1042,
    length: 62,
    icon: 'wind',
  },
  {
    title: '最后一盏灯',
    goal: '爬到橙色帐篷',
    hint: '右腿受伤，靠双肘交替向前。',
    start: 1218,
    length: 21,
    icon: 'tent',
  },
] as const
export type Mode = 0 | 1 | 2 | 3 | 4
export const DIFFICULTY = ['漫游', '远行', '严冬']
export const WEATHER = ['随山势变化', '晴间云', '山雨', '云雾', '飘雪', '风暴雪', '雨夹雪']
export const WEATHER_TEMP = [0, 4, -1.7, -1, -4, -8, -3]
export const ZONES: [string, number, string, string][] = [
  ['晨雾林口', 2450, '冷杉', '树根拱出潮湿的土层，身后最后一盏村灯熄灭。'],
  ['桦影溪', 2520, '水源', '淙淙的溪声穿过白桦，石面留着昨夜的雨。'],
  ['苔石径', 2690, '林间', '林窗透下碎金，厚苔盖住了落石的边缘。'],
  ['落针谷', 2780, '补给', '风里有木脂气息。林边一只旧箱子还扣着铜锁。'],
  ['红杉上缘', 3020, '林线', '针叶染成铜色，最后一排树向山谷俯身。'],
  ['听风坪', 3180, '营地', '林梢低过视线，脚下的草甸一直卷到天边。'],
  ['双峰肩', 3300, '山肩', '两片山肩在雾里错开，露出一线微光。'],
  ['石书坡', 3250, '石坡', '岩层像被风掀过的书页，裂隙里是细小的草。'],
  ['白脉崖', 3490, '攀爬', '淡色的石英带把岩壁分成几段。'],
  ['流云台', 3570, '营地', '云从悬崖下方翻上来，短暂地淹没了石台。'],
  ['寒泉洼', 3420, '水源', '泉眼没有封冻，冰珠挂在附近的矮枝上。'],
  ['风蚀梁', 3470, '大风', '雪被磨成细长的沟槽，背风面堆起白色的脊。'],
  ['银沙坡', 3640, '雪坡', '朝阳下，冻住的雪晶闪着碎银色的光。'],
  ['双月垭', 3580, '补给', '远处两片积雪像合拢的月牙，垭口旁有一只旧箱。'],
  ['风鼓岭', 3660, '风口', '风时紧时松，能听见衣料突然绷响。'],
  ['背风站', 3610, '石屋', '小屋墙角垒着旧石块，门缝透出暖光。'],
  ['星火营地', 3690, '营地', '帐篷被风压得很低，橙色篷布亮起。'],
  ['砾雪峰', 3770, '峰顶', '峰顶积雪镀上一层柔和的金边。归途在另一侧。'],
  ['蓝镜湖', 3540, '冰湖', '湖面接住了峰顶的倒影，岸边黑色岩块露出水面。'],
  ['鹿迹坡', 3450, '雪线', '一串浅浅的蹄印穿过雪坡，消失在一簇草后。'],
  ['余照坪', 3330, '营地', '光在草尖停留了一会儿，随后滑进身后的山谷。'],
  ['返青岭', 3160, '补给', '山坳里重新有了鸟声，林边留着一只工具箱。'],
  ['雾松长廊', 3090, '林地', '深绿树冠在头顶合上，穿过这一片林子就能看见灯。'],
  ['云端驿站', 3000, '终点', '回头望去，走过的整条山脊都浸在云里。'],
]
export function alt(d: number) {
  const t = clamp(d / LENGTH) * (ZONES.length - 1)
  const i = Math.min(ZONES.length - 2, Math.floor(t))
  return mix(ZONES[i][1], ZONES[i + 1][1], smooth(0, 1, t - i))
}
export const km = (d: number) => (d / LENGTH) * KM
export const segment = (d: number) => stationAt(clamp(d, 0, LENGTH))
export const at = stationDistance
export const along = (mode: Mode, d: number) => MODES[mode].start + d
export const forest = (d: number) => 1 - smooth(279, 448, d) + smooth(1500, 1690, d)
export const snowline = (d: number) => smooth(760, 905, d) * (1 - smooth(1412, 1540, d))
export const rockField = (d: number) => smooth(440, 540, d) * (1 - smooth(715, 780, d))
export const center = (d: number) =>
  Math.sin(d * 0.034) * 2.15 + Math.sin(d * 0.013) * 4.45 + Math.sin(d * 0.076) * 0.64
export const lakeD = at(18)
export const lakeMask = (x: number, d: number) =>
  1 - smooth(0.7, 1.05, Math.hypot((x - 24) / 22, (d - lakeD) / 29))
// The two climbs gain real height. Both let it go again on a longer far side.
const climbs = (d: number) =>
  14.5 * (smooth(584, 621, d) - smooth(648, 800, d)) + 15 * (smooth(889, 937, d) - smooth(946, 1036, d))
export function crest(d: number) {
  return (
    climbs(d) +
    (alt(d) - 2450) * 0.126 +
    1.25 * Math.sin(0.061 * d) +
    0.39 * Math.sin(0.146 * d) +
    0.32 * Math.sin(0.23 * d)
  )
}
export const lakeLevel = crest(lakeD) - 1.65
export const rescueSite = MODES[4].start + MODES[4].length + 2.15
export const stormHut = MODES[3].start + MODES[3].length + 4.65
const clearings = [
  { d: rescueSite, x: 0, extent: 2.6 },
  { d: stormHut, x: 0, extent: 3.5 },
  { d: LENGTH + 4.65, x: 0, extent: 3.5 },
  { d: at(15), x: 2.69, extent: 3.25 },
  { d: at(6), x: 0.65, extent: 3.15 },
  ...[5, 9, 16, 20].map((i) => ({ d: at(i), x: -2.36, extent: 2.35 })),
].map((site) => ({ ...site, base: crest(site.d) }))
function apron(x: number, d: number) {
  for (const p of clearings) {
    if (Math.abs(p.d - d) > p.extent + 3.7) continue
    const offset = Math.hypot(x + center(d) - center(p.d) - p.x, d - p.d) - p.extent
    if (offset < 3.7) return { offset, y: p.base }
  }
}
export const inClearing = (x: number, d: number, margin: number) => (apron(x, d)?.offset ?? 10) < margin
export function springDistance(x: number, d: number) {
  const p = d < 400 ? at(1) : at(10)
  const along = d - p
  const across = x + center(d) - center(p) - 2.44
  if (Math.abs(along) > 6) return 10
  return (
    Math.hypot(across / 1.48, along / 3.48) +
    Math.sin(along * 1.53 + across * 2.3) * 0.054 +
    0.021 * Math.cos(along * 4)
  )
}
export const springY = (d: number) => crest(d < 400 ? at(1) : at(10)) + 0.02
export function height(x: number, d: number) {
  const shoulder = Math.abs(x)
  const rough =
    (0.21 * Math.sin(d * 0.83 + x * 0.6) +
      0.14 * Math.sin(x * 1.32 - d * 0.45) +
      0.075 * Math.cos(x * 2.5 + d * 1.19)) *
    (0.18 + smooth(1.4, 6, shoulder) + 0.65 * rockField(d))
  const drop = Math.max(0, shoulder - 3.6 - 2.5 * Math.sin(0.07 * d + Math.sign(x)))
  const flank = 0.12 * Math.sin(x * 0.52 + d * 0.21) + 0.045 * Math.cos(x * 1.17 + d * 0.93)
  const h =
    crest(d) +
    flank +
    rough +
    Math.sin(0.13 * d + 0.3 * x) * smooth(1, 9, shoulder) * 1.2 -
    drop * drop * (0.026 - 0.017 * forest(d)) +
    Math.sin(x * 0.22) * smooth(0, 16, shoulder) * 2.2
  const camp = apron(x, d)
  if (camp) return mix(camp.y + 0.17 * flank, h, smooth(0, 3.7, camp.offset))
  if (Math.abs(d - at(1)) < 6 || Math.abs(d - at(10)) < 6) {
    const u = springDistance(x, d)
    if (u < 1.68) {
      const bank = springY(d) - 0.42 + 0.71 * smooth(0.6, 1.07, u)
      return mix(bank, h, smooth(1.12, 1.68, u))
    }
  }
  if (Math.abs(d - lakeD) < 38) {
    const ring = Math.hypot((x + center(d) - center(lakeD) - 24) / 22, (d - lakeD) / 29)
    const rim = ring + 0.019 * Math.sin(x * 0.9 + d * 0.39) + 0.035 * Math.sin(d * 0.88)
    if (rim < 1.24) {
      const dam = lakeLevel - 1.21 + 1.97 * smooth(0.74, 1, rim)
      return mix(dam, h, smooth(1.01, 1.24, rim))
    }
  }
  return h
}
export const inLake = (x: number, d: number) =>
  Math.hypot((x + center(d) - center(lakeD) - 24) / 21, (d - lakeD) / 27) < 1 && height(x, d) < lakeLevel
/** Broken pavement in the wind gaps, where gusts strip the snow off flat stones. */
export const pavement = (d: number) =>
  smooth(782, 806, d) * (1 - smooth(834, 856, d)) +
  smooth(985, 1015, d) * (1 - smooth(1106, 1130, d)) +
  0.34 * smooth(1190, 1210, d) * (1 - smooth(1240, 1262, d))
/** The two staircases of boulders on the rock climbs. */
export const staircase = (d: number) =>
  smooth(570, 582, d) * (1 - smooth(622, 634, d)) + smooth(1246, 1251, d) * (1 - smooth(1270, 1276, d))
export function biome(d: number, mode: Mode) {
  if (mode > 0) return mode === 1 ? 'crag' : mode === 2 ? 'snow' : mode === 3 ? 'wind' : 'crawl'
  if ((d >= 548 && d <= 617) || (d >= 1248 && d <= 1275)) return 'crag'
  if (d > 861 && d < 931) return 'snow'
  if ((d > 799 && d < 838) || (d > 1038 && d < 1104)) return 'wind'
  return 'trail'
}
export function meters(d: number) {
  return d < 0.999 ? Math.round(d * 1000) + ' 米' : d.toFixed(1) + ' 公里'
}
export function clock(minute: number) {
  const m = Math.floor(minute) % 1440
  return [Math.floor(m / 60), m % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
export function elapsed(seconds: number) {
  return [Math.floor(seconds / 60), Math.floor(seconds) % 60].map((v) => String(v).padStart(2, '0')).join(':')
}
