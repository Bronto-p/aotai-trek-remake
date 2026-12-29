import { access, mkdir } from 'node:fs/promises'
import sharp from 'sharp'

const dir = new URL('../docs/compare/', import.meta.url)
const views = ['390x844', '844x390', '390x420', '1280x720']
const wanted = [
  ...['entry', 'rock', 'main', 'gear'].flatMap((name) => views.map((size) => name + '-' + size)),
  'kit-detail',
  'rock-cleared',
  'camp-rested',
  'traverse-rain',
  'traverse-profile',
  'night-camp-approach',
  'night-camp-morning',
  'day-two-summit-approach',
  'journey-clear',
  'multi-two',
  'multi-gift',
  'multi-resume',
  'short-snow',
  'short-storm',
  'short-crawl',
  'verified-lake',
  'stream-close',
  'rock-release-clear',
  'ice-reflection',
  'surveyor',
  'weather-kit',
  'camp-geometry',
  'team-final-lake',
  'album-restored',
  'short-snow-clear',
  'short-storm-clear',
  'short-crawl-clear',
  'menu-weather',
]
await mkdir(dir, { recursive: true })
const destination = new URL('screens/', dir)
await mkdir(destination, { recursive: true })
for (const key of wanted) {
  const file = new URL(key + '.png', dir)
  try {
    await access(file)
  } catch {
    continue
  }
  await sharp(file.pathname)
    .webp({ quality: 84, effort: 4 })
    .toFile(new URL(key + '.webp', destination).pathname)
}
