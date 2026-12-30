import * as T from 'three'

/** Growable typed store, so large batches never pass through boxed arrays. */
class Store {
  data: Float32Array
  length = 0
  constructor(size: number) {
    this.data = new Float32Array(size)
  }
  reserve(extra: number) {
    if (this.length + extra <= this.data.length) return
    const next = new Float32Array(Math.max(this.data.length * 2, this.length + extra))
    next.set(this.data)
    this.data = next
  }
  push(a: number, b: number, c: number) {
    if (this.length + 3 > this.data.length) this.reserve(3)
    const d = this.data,
      i = this.length
    d[i] = a
    d[i + 1] = b
    d[i + 2] = c
    this.length = i + 3
  }
  done() {
    return this.data.slice(0, this.length)
  }
}
export class Batch {
  p: Store
  n: Store
  uv: number[] = []
  data: Store
  idx: number[] = []
  /** Stone needs no texture coordinates; `plain` leaves them out. */
  constructor(
    size = 3072,
    private plain = false
  ) {
    this.p = new Store(size)
    this.n = new Store(plain ? size : 3)
    this.data = new Store(size)
  }
  vertex(x: number, y: number, z: number, u = 0, v = 0, a = 1, b = 0, c = 0) {
    this.p.push(x, y, z)
    if (!this.plain) this.uv.push(u, v)
    this.data.push(a, b, c)
    return this.p.length / 3 - 1
  }
  normal(x: number, y: number, z: number) {
    this.n.push(x, y, z)
  }
  face(a: number, b: number, c: number, d: number) {
    this.idx.push(a, b, c, b, d, c)
  }
  mesh(m: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(this.p.done(), 3))
    if (!this.plain) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setAttribute('patchData', new T.BufferAttribute(this.data.done(), 3))
    g.setIndex(this.idx)
    if (this.n.length === this.p.length && this.n.length)
      g.setAttribute('normal', new T.BufferAttribute(this.n.done(), 3))
    else g.computeVertexNormals()
    return new T.Mesh(g, m)
  }
}
