const line: Record<string, string> = {
  ridge: 'M2 19 9 6l3 5 3-6 7 14H2ZM6 12l3 2 2-2m2-1 2 1 2-2',
  route: 'M5 20h11a4 4 0 0 0 0-8H8a4 4 0 0 1 0-8h6M5 18a2 2 0 1 0 0 4 2 2 0 1 0 0-4M16 10V2l6 2.6L16 7',
  quick: 'M14 2 4 14h7l-1 8 10-13h-7z',
  party:
    'M2 20v-3c0-3 2-5 5-5h3c3 0 5 2 5 5v3H2ZM5 6.7a3.4 3.4 0 1 0 6.8 0 3.4 3.4 0 1 0-6.8 0M15 4a3.5 3.5 0 0 1 0 6.7m2 2c3 0 5 2 5 5V20h-4',
  compass: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0ZM16.8 7.2l-2.7 6.9-6.9 2.7 2.7-6.9ZM10 10l4 4',
  volume: 'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m-6 0 6-6',
  settings:
    'M10 2h4l.7 2.8 2.2 1.3 2.8-.8 2 3.4-2.1 2v2.6l2.1 2-2 3.4-2.8-.8-2.2 1.3L14 22h-4l-.7-2.8-2.2-1.3-2.8.8-2-3.4 2.1-2v-2.6l-2.1-2 2-3.4 2.8.8 2.2-1.3ZM8.5 12a3.5 3.5 0 1 0 7 0 3.5 3.5 0 1 0-7 0',
  full: 'M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5',
  cloud: 'M6 18a4.5 4.5 0 0 1-.45-9A6.6 6.6 0 0 1 18 10.5a3.8 3.8 0 0 1 0 7.5Z',
  sun: 'M7 12a5 5 0 1 0 10 0 5 5 0 1 0-10 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.3 1.3M18 18l1.3 1.3M5 19l1.3-1.3M18 6l1.3-1.3',
  fog: 'M3 7h7m4 0h6M5 12h17M1 17h9m4 0h5',
  rain: 'M5 14a4 4 0 0 1 1-8 6 6 0 0 1 11 1 4.1 4.1 0 0 1 2 7M9 14l-2 5m7-5-3 8m8-8-2 5',
  snow: 'M12 2v20M3.34 7l17.32 10m0-10L3.34 17M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
  wind: 'M3 7h10a2.5 2.5 0 1 0-2.5-2.5M1 12h18a2.6 2.6 0 1 0-2.6-2.6M4 17h10a2.5 2.5 0 1 1-2.5 2.5',
  book: 'M12 6c-3-2-7-2-10-1v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1ZM12 6v14M5 9h4m-4 4h4',
  medal: 'M4 2h5l3 6 3-6h5l-5 8M4 2l5 8M6 15a6 6 0 1 0 12 0 6 6 0 1 0-12 0M12 12v6m-3-3h6',
  trophy:
    'M6 3h12l-1 7c-.6 3.4-2.5 5-5 5s-4.4-1.6-5-5zM6 5H2v2a5 5 0 0 0 5 5m11-7h4v2a5 5 0 0 1-5 5M12 15v5M7 21h10',
  map: 'M2 5l6-2 8 3 6-2v15l-6 2-8-3-6 2zM8 3v15m8-12v15',
  clip: 'M2 5h14v14H2ZM16 10l6-4v12l-6-4Z',
  next: 'M9 5l7 7-7 7',
  down: 'M6 9l6 6 6-6',
  back: 'M15 5l-7 7 7 7',
  close: 'M5 5l14 14M5 19 19 5',
  arrow: 'M3 12h18m-7-7 7 7-7 7',
  plus: 'M4 12h16M12 4v16',
  minus: 'M4 12h16',
  check: 'M3 12l6 6L21 6',
  tent: 'M2 20 14 3m-4 0 12 17H2M12 11v9l5-1z',
  crag: 'M2 20 6 9l6-1 2-5 6 6 2 11ZM6 9l4 5-1 6m3-12 1 3 4 1 1 8',
  heart: 'M12 21 4 13C-2 6 6 0 12 7c6-7 14-1 8 6zM4 12h5l2-3 2 6 2-3h5',
  heat: 'M9 14V5a3 3 0 1 1 6 0v9a5 5 0 1 1-6 0M12 9v9m6-11h3m-3 4h2',
  drop: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13ZM9 15c0 2 1 3 3 3',
  bag: 'M4 10a8 7 0 0 1 16 0v11H4ZM9 4V2h6v2M7 21v-7h10v7M7 10h10M2 12v6m20-6v6',
  pause: 'M8 5v14M16 5v14',
  play: 'M6 4l14 8-14 8z',
  view: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7M9 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM8 13a4 4 0 1 0 8 0 4 4 0 1 0-8 0',
  walk: 'M12 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0M5 13l3-4 4-1 4 5h4m-8-4-2 6 5 2 2 5M4 21l4-2 2-4',
  hands:
    'M6 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v8l2-2q3-2 2 1l-4 7-4 2h-4l-5-4-3-6q1-3 4 0Z',
  food: 'M4 4h15l1 16H5zM5 7h14M6 17h13M9 14l5-4',
  aid: 'M3 7h18v14H3zM9 7V3h6v4m-3 4v7m-3.5-3.5h7',
  tea: 'M3 9h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6zm14 2h2a3 3 0 0 1 0 6h-3M8 3v3m5-4v4',
  bowl: 'M2 11h20a10 9 0 0 1-20 0M9 21h6M6 6v2m6-5v5m6-3v3',
  coat: 'M9 3l3 3 3-3 5 3 2 11-4 1-2-6v9H8v-9l-2 6-4-1L4 6zM12 6v15',
  poles: 'M4 3h5m6 0h5M6 4l4 18M18 4l-4 18M7 18h5m1 0h5',
  boot: 'M3 4h8l2 9 6 2 2 3v3H3ZM3 17l18 1M9 8h3m-3 4h4',
  sleep: 'M6 7a6 5 0 0 1 12 0v15H6zM6 9h12M6 13h12M6 17h12',
  fire: 'M12 2q1 6-4 9V8Q-1 20 12 22q12-1 7-12l-3 2Q17 7 12 2ZM12 15q-5 6 0 7 5-1 0-7Z',
  gas: 'M9 3h6v4l3 3v11H6V10l3-3zM6 13h12M9 7h6',
  peg: 'm15 2 7 7M4 20 17 6l2 2L6 22zM5 14l-1-4 6-2 4 1',
  lamp: 'M4 5h16l-3 7h-3v10h-4V12H7zM4 5V2h16v3M8 12h8',
  battery: 'M2 6h18v12H2zM22 9v6M12 8l-4 5h5l-2 3',
  flare: 'M6 21l6-11 4 2-6 10zM14 7l-1-5m4 6 4-3m-3 6 4 1',
  rope: 'M4 12a8 8 0 1 0 16 0 8 8 0 1 0-16 0M16 12a4 4 0 1 1-4-4q6 0 8 13',
  repair: 'M14 4a6 6 0 0 0-6 8L2 18l4 4 6-6a6 6 0 0 0 8-6l-4 3-4-5Z',
  pin: 'M12 22s8-8 8-13A8 8 0 1 0 4 9c0 5 8 13 8 13ZM9 9a3 3 0 1 0 6 0 3 3 0 1 0-6 0',
  warn: 'M12 3 1.7 21h20.6ZM12 9v5m0 3v.4',
  sync: 'M20 10a8 8 0 0 0-14-4L3 9m0-5v5h5m-4 5a8 8 0 0 0 14 4l3-3m0 5v-5h-5',
  chat: 'M3 3h18v14h-9l-6 5v-5H3zM7 8h10m-10 4h7',
  film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4m-4 6h4',
  clock: 'M2 12a10 10 0 1 0 20 0 10 10 0 1 0-20 0M12 6v6l4 2',
}
export const icon = (name: string, size = 21) =>
  `<svg width="${size}" height="${size}" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${line[name] || line.ridge}"/></svg>`
export const escapeText = (s: unknown) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (a) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[a]!
  )
export const button = (act: string, label: string, svg = '', cls = '', attr = '') =>
  `<button class="${cls}" data-act="${act}" ${attr}>${svg ? icon(svg) : ''}${label ? '<span>' + label + '</span>' : ''}</button>`
export const ib = (act: string, label: string, svg: string, cls = '') =>
  button(act, '', svg, 'icon ' + cls, `aria-label="${label}" title="${label}"`)
export const weatherIcon = (w: number) =>
  ['cloud', 'sun', 'rain', 'fog', 'snow', 'wind', 'snow'][w] || 'cloud'
export function chips(values: readonly string[], key: string, sel: number) {
  return (
    '<div class="chips">' +
    values
      .map((v, i) => button(key + ':' + i, v, '', i === sel ? 'on' : '', `aria-pressed="${i === sel}"`))
      .join('') +
    '</div>'
  )
}
export const label = (key: string) => '<kbd>' + key + '</kbd>'
