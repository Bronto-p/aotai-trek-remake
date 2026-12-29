import * as T from 'three'
const initial = new Map<string, HTMLImageElement>()
const queue: Array<() => Promise<void>> = []
export let detailed = false
export function titleSource() {
  return initial.get('title')?.src || './title.webp'
}
export async function primeTextures() {
  const embedded = [...document.querySelectorAll<HTMLImageElement>('img[data-initial]')]
  if (!embedded.length) return
  await Promise.all(
    embedded.map(async (img) => {
      if (!img.complete || !img.naturalWidth) await img.decode()
      if (!img.naturalWidth) throw Error('No first-frame texture for ' + img.dataset.initial)
      initial.set(img.dataset.initial!, img)
    })
  )
}
export function surfaceTexture(name: string) {
  const path = './world/' + name + '.webp'
  const small = initial.get(name)
  const texture = small ? new T.Texture(small) : new T.TextureLoader().load(path)
  if (small) {
    texture.needsUpdate = true
    queue.push(async () => {
      const high = new Image()
      high.decoding = 'async'
      high.src = path
      try {
        await high.decode()
        // Immutable WebGL storage needs to be reallocated for a new extent.
        texture.dispose()
        texture.image = high
        texture.needsUpdate = true
      } catch {
        // The embedded mip is an independently renderable texture.
      }
    })
  }
  return texture
}
export function streamDetail() {
  if (!queue.length) return
  const jobs = queue.splice(0)
  // Do not keep a host that reveals the iframe at "load" waiting for HD maps.
  // The local material set has already been submitted to WebGL.
  const refine = async () => {
    await Promise.all(jobs.map((load) => load()))
    detailed = true
    performance.mark('detail-settled')
  }
  if (document.readyState === 'complete') void refine()
  else window.addEventListener('load', refine, { once: true })
}
