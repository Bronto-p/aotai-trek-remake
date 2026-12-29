import * as T from 'three'
import { height, center, snowline } from '../game/land'
import { worldD, type Run } from '../game/run'
export class Traces {
  private offset = 0
  private last = -1
  readonly mesh: T.InstancedMesh
  constructor() {
    const c = document.createElement('canvas')
    c.width = 64
    c.height = 128
    const ctx = c.getContext('2d')!
    ctx.fillStyle = 'rgba(22,44,57,.38)'
    ctx.beginPath()
    ctx.roundRect(8, 8, 48, 113, 23)
    ctx.fill()
    ctx.strokeStyle = 'rgba(244,250,255,.35)'
    ctx.lineWidth = 3
    ctx.stroke()
    ctx.strokeStyle = 'rgba(24,36,54,.45)'
    for (let i = 0; i < 8; i++) {
      ctx.beginPath()
      ctx.moveTo(12, 23 + i * 11)
      ctx.lineTo(32, 13 + i * 11)
      ctx.lineTo(52, 23 + i * 11)
      ctx.stroke()
    }
    const material = new T.MeshBasicMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
    this.mesh = new T.InstancedMesh(new T.PlaneGeometry(0.174, 0.34), material, 36)
    this.mesh.frustumCulled = false
    this.mesh.count = 0
  }
  clear() {
    this.mesh.count = 0
    this.last = -1
    this.offset = 0
  }
  mark(r: Run) {
    const d = worldD(r)
    if (r.steps === this.last || !r.moving || snowline(d) < 0.38 || r.mode === 4) return
    this.last = r.steps
    const s = r.steps % 2 === 0 ? 1 : -1
    const x = r.x + 0.126 * s
    const o = new T.Object3D()
    o.position.set(center(d) + x, height(x, d) + 0.023, -d)
    o.rotation.set(
      -Math.PI * 0.5 + Math.atan((height(x, d + 0.15) - height(x, d - 0.15)) / 0.3),
      0,
      r.yaw - 0.1 * s,
      'XYZ'
    )
    o.updateMatrix()
    this.mesh.setMatrixAt(this.offset, o.matrix)
    this.offset = (this.offset + 1) % 36
    this.mesh.count = Math.min(36, this.mesh.count + 1)
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
