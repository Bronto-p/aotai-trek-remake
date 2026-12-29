import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { fileURLToPath } from 'node:url'

const dir = new URL('../docs/compare/private/', import.meta.url)
await mkdir(dir, { recursive: true })
const scenes = { entry: '出发菜单', main: '林下行走', rock: '岩面攀登' }
const sizes = ['390x420', '390x844', '844x390', '1280x720']
const groups = []
for (const [prefix, label] of Object.entries(scenes)) {
  for (const size of sizes) {
    const key = prefix + '-' + size
    const filename = key + '.png'
    const left = fileURLToPath(new URL('../../original/' + filename, dir))
    const right = fileURLToPath(new URL('../' + filename, dir))
    const meta = await sharp(left).metadata(),
      other = await sharp(right).metadata()
    if (meta.height !== other.height || meta.width !== other.width) throw Error('Check viewport ' + key)
    // Both captures are included at native resolution without edits, with an 8-pixel separator.
    const composite = sharp({
      create: { width: meta.width * 2 + 8, height: meta.height, channels: 3, background: '#0b151c' },
    })
    await composite
      .composite([
        { input: left, left: 0, top: 0 },
        { input: right, left: meta.width + 8, top: 0 },
      ])
      .png({ compressionLevel: 3 })
      .toFile(fileURLToPath(new URL(filename, dir)))
    groups.push(`<figure data-area="${prefix}" data-size="${size}">
      <figcaption>${label} · ${size.replace('x', ' × ')}</figcaption>
      <div class="keys"><span>原作</span><span>鳌太行记</span></div>
      <a href="${filename}" target="_blank" rel="noreferrer"><img loading="lazy" src="${filename}" width="${meta.width * 2 + 8}" height="${meta.height}" alt="${label}同尺寸并排实测"></a>
    </figure>`)
  }
}
const html = `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>鳌太行记 · 视口对照</title>
<style>
:root{color-scheme:dark;font:16px/1.55 system-ui;color:#e6eeed;background:#0b151c}
body{max-width:1430px;margin:auto;padding:20px}
h1{letter-spacing:.03em;font-size:clamp(23px,3.6vw,48px);margin:8px 0}
p{color:#b4c6c9;font-size:14px;margin:0 0 16px}
figure{margin:22px 0 46px}
figcaption{font-weight:650;font-size:20px;color:#ffcd8a}
img{display:block;height:auto;width:100%}
.keys{display:grid;grid-template-columns:1fr 1fr;color:#c6d3d4;margin:10px 0}
.keys span:last-child{text-align:right}
nav{display:flex;flex-wrap:wrap;align-items:center;gap:8px;padding:15px 0}
select{font:inherit;min-height:44px;padding:5px 18px;border-radius:7px;border:1px solid #57646b;background:#18262d}
[hidden]{display:none}
</style>
<h1>鳌太行记 · 视口对照</h1>
<p>2026-12-29　同一浏览器，DPR 2。左侧为公开作品实测，右侧为本机解压运行的独立版本。保留画面方向与 HUD，进度和天气各自独立。点图可查看原始像素。</p>
<nav><select id="scene" aria-label="场景"><option value="">所有场景</option>${Object.entries(scenes)
  .map(([k, v]) => '<option value="' + k + '">' + v + '</option>')
  .join('')}</select>
<select id="size" aria-label="视口"><option value="">全部尺寸</option>${sizes.map((k) => '<option>' + k + '</option>').join('')}</select></nav>
${groups.join('')}
<script>const a=document.querySelector('#scene'),v=document.querySelector('#size');function filter(){for(const f of document.querySelectorAll('figure'))f.hidden=(a.value&&f.dataset.area!==a.value)||(v.value&&f.dataset.size!==v.value)}a.onchange=v.onchange=filter;</script></html>`
await writeFile(new URL('index.html', dir), html)
console.log('Paired', groups.length, 'unmodified captures')
