interface Card {
  id: number
  area: string
  image: Blob
}
const CACHE = 'aotai-postcard-v1'
const MAX_CARDS = 12
function openAlbum(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(CACHE, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('photos', { keyPath: 'id' })
    request.onerror = request.onblocked = () => reject(Error('本机相册未开放'))
    request.onsuccess = () => resolve(request.result)
  })
}
async function snapshot(source: HTMLCanvasElement, area: string, altitude: number) {
  const page = document.createElement('canvas')
  page.width = source.width
  page.height = source.height
  const ctx = page.getContext('2d')!,
    w = page.width,
    h = page.height
  ctx.drawImage(source, 0, 0)
  const unit = Math.max(1, Math.min(w, h) / 480)
  const band = ctx.createLinearGradient(0, h - 108 * unit, 0, h)
  band.addColorStop(0, 'rgba(8,24,32,0)')
  band.addColorStop(1, 'rgba(8,24,32,.77)')
  ctx.fillStyle = band
  ctx.fillRect(0, h - 108 * unit, w, 108 * unit)
  ctx.fillStyle = '#fff4d9'
  ctx.font = '600 ' + 26 * unit + 'px "Songti SC",serif'
  ctx.fillText(area, 25 * unit, h - 45 * unit)
  ctx.font = '500 ' + 14 * unit + 'px "PingFang SC",sans-serif'
  ctx.fillText('海拔 ' + Math.round(altitude) + ' m  ·  虚构山境', 25 * unit, h - 20 * unit)
  ctx.fillStyle = '#c74920'
  ctx.fillRect(w - 72 * unit, h - 73 * unit, 49 * unit, 49 * unit)
  ctx.fillStyle = '#fff3de'
  ctx.font = '600 ' + 18 * unit + 'px "Songti SC",serif'
  ctx.fillText('鳌太', w - 66 * unit, h - 52 * unit)
  ctx.fillText('行记', w - 66 * unit, h - 32 * unit)
  return new Promise<Blob>((resolve, reject) =>
    page.toBlob((blob) => (blob ? resolve(blob) : reject(Error('相机暂不可用'))), 'image/jpeg', 0.91)
  )
}
export class Album {
  private db?: IDBDatabase
  private opening?: Promise<void>
  private saving = false
  private frames = new Map<number, Card>()
  private links = new Map<number, string>()
  get cards() {
    return [...this.frames.values()].sort((a, b) => b.id - a.id)
  }
  get persistent() {
    return !!this.db
  }
  image(id: number) {
    const card = this.frames.get(id)
    if (!card) return ''
    if (!this.links.has(id)) this.links.set(id, URL.createObjectURL(card.image))
    return this.links.get(id)!
  }
  private async load() {
    try {
      const db = await openAlbum()
      const all = await new Promise<Card[]>((resolve, reject) => {
        const req = db.transaction('photos', 'readonly').objectStore('photos').getAll()
        req.onsuccess = () => resolve(req.result)
        req.onerror = () => reject(Error('无法读取相册'))
      })
      for (const item of all)
        if (item.image instanceof Blob && Number.isSafeInteger(item.id) && item.image.type === 'image/jpeg')
          this.frames.set(item.id, item)
      this.db = db
    } catch {
      this.db = undefined
    }
  }
  open() {
    return (this.opening ??= this.load())
  }
  private async write(card: Card | number) {
    if (!this.db) return false
    try {
      const tx = this.db.transaction('photos', 'readwrite')
      const store = tx.objectStore('photos')
      if (typeof card === 'number') store.delete(card)
      else store.put(card)
      return await new Promise<boolean>((resolve) => {
        tx.oncomplete = () => resolve(true)
        tx.onabort = tx.onerror = () => resolve(false)
      })
    } catch {
      return false
    }
  }
  async capture(source: HTMLCanvasElement, area: string, altitude: number) {
    if (this.saving) return '正在保存上一张'
    this.saving = true
    try {
      const image = await snapshot(source, area, altitude)
      await this.open()
      if (this.frames.size >= MAX_CARDS) return '相册已满，请先移除一张'
      const card = { id: Date.now(), area, image }
      const stored = await this.write(card)
      this.frames.set(card.id, card)
      return stored ? '已收入本机相册 · ' + area : '本机存储不可用，本次游戏内可查看'
    } catch {
      return '未拍到画面，请在场景加载后重试'
    } finally {
      this.saving = false
    }
  }
  async remove(id: number) {
    if (!this.frames.has(id)) return false
    if (this.persistent && !(await this.write(id))) return false
    this.frames.delete(id)
    const url = this.links.get(id)
    if (url) URL.revokeObjectURL(url)
    this.links.delete(id)
    return true
  }
}
