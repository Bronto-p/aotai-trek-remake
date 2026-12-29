import { readFile, writeFile, unlink, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import sharp from 'sharp'

// The Toy content host serves the entry and each external asset in separate
// requests. Put one full, immediately usable level of each material in the
// entry, and keep its high-detail level as a normal relative WebP.
const root = resolve('dist')
const htmlFile = resolve(root, 'index.html')
const read = (file) => readFile(resolve(root, file), 'utf8')
let html = await read('index.html')
const input = await readdir(resolve(root, 'assets'))
const js = input.filter((f) => f.endsWith('.js'))
const css = input.filter((f) => f.endsWith('.css'))
if (js.length !== 1 || css.length !== 1) throw Error('One game entry and one style bundle are required')
const script = await read('assets/' + js[0])
const styles = await read('assets/' + css[0])
if (/<\/script/i.test(script) || /<\/style/i.test(styles)) throw Error('Unescaped closing tag in entry')
if (!html.includes('assets/' + js[0]) || !html.includes('assets/' + css[0]))
  throw Error('Entry files not found')
const spec = [
  ['alpine', 384, 78],
  ['branches', 320, 76],
  ['sky', 768, 86],
  ['textures', 256, 76],
  ['title', 1110, 90],
]
const layers = await Promise.all(
  spec.map(async ([name, width, quality]) => {
    const file = resolve(root, name === 'title' ? 'title.webp' : 'world/' + name + '.webp')
    const buffer = await sharp(file)
      .resize({ width, withoutEnlargement: true })
      .webp({ quality, alphaQuality: 90 })
      .toBuffer()
    return (
      '<img alt="" data-initial="' +
      name +
      '" src="data:image/webp;base64,' +
      buffer.toString('base64') +
      '">'
    )
  })
)
const license = await readFile('node_modules/three/LICENSE', 'utf8')
html = html
  .replace(/<script type="module"[^>]+src="\.\/assets\/[^"]+\.js"[^>]*><\/script>/, '')
  .replace(
    /<link rel="stylesheet"[^>]+href="\.\/assets\/[^"]+\.css"[^>]*>/,
    () => '<style>' + styles + '</style>'
  )
  .replace(
    '</body>',
    () =>
      '<div hidden inert>' +
      layers.join('') +
      '</div>\n<script type="module">\n/*\n' +
      license +
      '*/\n' +
      script +
      '\n</script>\n</body>'
  )
if (
  !html.includes('<style>' + styles) ||
  html.includes('./assets/' + js[0]) ||
  !html.includes('data-initial="sky"')
)
  throw Error('Build layout changed. Inspect generated HTML before packaging.')
await writeFile(htmlFile, html)
for (const file of ['assets/' + css[0], 'assets/' + js[0], 'title.webp']) await unlink(resolve(root, file))
console.log('Gameplay entry', Buffer.byteLength(html), 'bytes, gzip', gzipSync(html).length)
