export const CATEGORIES = ['全部', '补给', '穿戴', '野营', '工具']
export const ITEMS = [
  ['燕麦棒', 1, 16, 110, 8, '恢复体力，缓解饥饿', 'food'],
  ['饮用水', 1, 12, 480, 6, '解渴，空瓶可接水', 'drop'],
  ['姜茶', 1, 23, 280, 5, '回温并补水', 'tea'],
  ['炖饭', 1, 36, 260, 5, '充饥，营地食用更暖', 'bowl'],
  ['敷料', 1, 28, 90, 4, '处理扭伤并恢复健康', 'aid'],
  ['暖手袋', 1, 14, 60, 5, '一段时间内持续供暖', 'heat'],
  ['防风外套', 2, 96, 520, 1, '隔绝雨水与冷风', 'coat'],
  ['抓绒衫', 2, 72, 300, 1, '透气保温层', 'coat'],
  ['羽绒衣', 2, 132, 490, 1, '严寒保暖，运动易出汗', 'coat'],
  ['双杖', 2, 65, 350, 1, '雪地借力，改善稳定性', 'poles'],
  ['防滑齿', 2, 54, 260, 1, '减少冰面打滑', 'boot'],
  ['帐篷', 3, 160, 1320, 1, '建立避风营地', 'tent'],
  ['睡袋', 3, 85, 780, 1, '睡到清晨，恢复体力', 'sleep'],
  ['炉具', 3, 53, 217, 1, '消耗燃气化雪、烘干', 'fire'],
  ['燃气', 3, 22, 220, 4, '每罐六次使用', 'gas'],
  ['地钉', 3, 22, 160, 1, '强风中固定帐篷', 'peg'],
  ['防潮袋', 3, 40, 340, 1, '更换干衣，休息后可再用', 'bag'],
  ['头灯', 4, 48, 190, 1, '照亮暗处，会耗电', 'lamp'],
  ['随身记录仪', 4, 64, 180, 1, '记录海拔与走过的足迹', 'map'],
  ['备用电源', 4, 33, 160, 3, '给电子装备补充电量', 'battery'],
  ['净水器', 4, 54, 170, 1, '从溪流和湖边直接取水', 'drop'],
  ['信号棒', 4, 25, 75, 3, '遇险发出求援信号', 'flare'],
  ['应急绳', 4, 44, 310, 1, '减小失手时的滑落距离', 'rope'],
  ['修补贴', 4, 14, 55, 3, '恢复外套防水效果', 'repair'],
  ['保温毯', 3, 35, 260, 1, '休息时额外回温', 'sleep'],
] as const
export const enum Gear {
  Bar,
  Water,
  Tea,
  Meal,
  Aid,
  Warmer,
  Shell,
  Fleece,
  Down,
  Poles,
  Spikes,
  Tent,
  Bag,
  Stove,
  Fuel,
  Pegs,
  Dry,
  Lamp,
  Tracker,
  Power,
  Filter,
  Flare,
  Rope,
  Repair,
  Blanket,
}
export interface Kit {
  light: boolean
  difficulty: number
  weather: number
  coat: number
  counts: number[]
}
export function total(counts: number[], component: 2 | 3) {
  return counts.reduce((sum, n, i) => sum + n * ITEMS[i][component], 0)
}
export const grams = (counts: number[]) => 1390 + total(counts, 3)
export const budget = (light: boolean) => (light ? 1050 : 1650)
export const capacity = (light: boolean) => (light ? 10000 : 16500)
export function issue(k: Kit) {
  if (
    k.counts.length !== ITEMS.length ||
    k.counts.some((v, i) => !Number.isInteger(v) || v < 0 || v > ITEMS[i][4])
  )
    return '装备数量不正确'
  if (grams(k.counts) > capacity(k.light)) return '超过负重上限'
  if (total(k.counts, 2) > budget(k.light)) return '超出整备预算'
  if (!k.counts.some(Boolean)) return '请先装入物资'
  return ''
}
export function change(k: Kit, i: number, step: number) {
  if (k.counts[i] + step < 0 || k.counts[i] + step > ITEMS[i][4]) return '已达数量限制'
  k.counts[i] += step
  const why = issue(k)
  if (why && step > 0) k.counts[i] -= step
  return step > 0 ? why : ''
}
export function pack(light = false, difficulty = 1, weather = 0, coat = 0): Kit {
  const counts = light
    ? [5, 3, 2, 1, 1, 1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1]
    : [6, 4, 3, 3, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1]
  return { light, difficulty, weather, coat, counts }
}
export const has = (counts: number[], i: Gear) => counts[i] > 0
export const active = (worn: number, i: Gear) => (worn & (1 << i)) !== 0
