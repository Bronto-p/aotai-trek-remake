import { getLocal, setLocal } from '../platform/journal'
import { button as b, chips } from './icons'
import { dialog, row } from './dialogs'
import type { Host } from '../platform/host'
export const defaults = {
  quality: 0,
  bob: true,
  buttons: 0,
  sensitivity: 66,
  music: 50,
  fx: 72,
  muted: false,
  coat: 0,
  seen: false,
}
export type Settings = typeof defaults
export function preferences(): Settings {
  const result = { ...defaults }
  try {
    const opts = JSON.parse(getLocal('ridge-preferences') || '{}')
    for (const n of ['quality', 'buttons', 'sensitivity', 'music', 'fx', 'coat'] as const) {
      const max = { quality: 3, buttons: 2, sensitivity: 100, music: 100, fx: 100, coat: 5 }[n]
      if (Number.isInteger(opts[n]) && opts[n] >= 0 && opts[n] <= max) result[n] = opts[n]
    }
    for (const k of ['muted', 'bob', 'seen'] as const) if (typeof opts[k] === 'boolean') result[k] = opts[k]
  } catch {}
  return result
}
export const remember = (s: Settings) => setLocal('ridge-preferences', JSON.stringify(s))
export const touchMode = (s: Settings) =>
  s.buttons === 1 ||
  (s.buttons === 0 && (matchMedia('(pointer:coarse)').matches || innerWidth <= 900 || innerHeight <= 480))
export function settingsView(s: Settings, host: Host, cloud: string) {
  const slider = (k: 'sensitivity' | 'fx' | 'music', v: string) =>
    row(
      v,
      `<label><input type="range" aria-label="${v}" min="0" max="100" data-slider="${k}" value="${s[k]}"><output>${s[k]}</output></label>`
    )
  return dialog(
    '设置',
    row('画质', chips(['自动', '精细', '均衡', '省电'], 'quality', s.quality)) +
      row('触控', chips(['自动', '显示', '隐藏'], 'buttons', s.buttons)) +
      row('行走起伏', chips(['关闭', '开启'], 'bob', +s.bob)) +
      slider('sensitivity', '转向灵敏度') +
      row('声音', chips(['开启', '关闭'], 'muted', +s.muted)) +
      slider('music', '配乐') +
      slider('fx', '环境与动作') +
      row(
        '方向',
        host.nativeMode
          ? b('landscape', '横屏') + b('portrait', '竖屏')
          : b('full', '切换全屏', 'full', 'txt')
      ) +
      row('云端', '<span id="sync-state">' + cloud + '</span>') +
      row('平台服务', b('services', '查看连接', 'cloud', 'txt')) +
      '<p class="subtle">鳌太行记　·　立体山地体验<br>所有地形与行程均为虚构，请勿实地穿越。</p>',
    b('back', '完成', 'check', 'primary'),
    'settings'
  )
}
