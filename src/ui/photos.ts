import type { Album } from '../platform/album'
import { button as b, escapeText } from './icons'
import { dialog, unavailable } from './dialogs'

export function albumView(album: Album, id: number, confirm: boolean) {
  const current = album.cards.find((c) => c.id === id)
  if (current) {
    const img = `<img class="print" src="${album.image(id)}" alt="${escapeText(current.area)}">`
    if (confirm)
      return dialog(
        '移除这张明信片？',
        img,
        b('discard:' + id, '确认移除') + b('card:' + id, '保留', '', 'primary'),
        'album',
        'card:' + id
      )
    return dialog(
      escapeText(current.area),
      img,
      b('forget:' + id, '移除') + b('card:0', '回相册', 'back', 'primary'),
      'album'
    )
  }
  const gallery = album.cards
    .map(
      (photo) =>
        `<button class="miniature" data-act="card:${photo.id}">
      <img src="${album.image(photo.id)}" alt="${escapeText(photo.area)}">
    </button>`
    )
    .join('')
  return dialog(
    '本机相册 · ' + album.cards.length + '/12',
    gallery
      ? '<div class="contact-sheet">' + gallery + '</div>'
      : unavailable('在图鉴、观景或行程净屏模式下按快门，留下第一张明信片。'),
    b('back', '返回', 'back', 'primary'),
    'album'
  )
}
