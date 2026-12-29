import * as T from 'three'
import type { Palette } from './materials'

// The walking surface only needs a new sun projection after moving several metres.
// Leaves use their cutout, so a branch casts needles instead of a rectangle.
export class CanopyShadow {
  private target: T.WebGLRenderTarget
  private light = new T.OrthographicCamera(-22, 22, 22, -22, 0.3, 116)
  private opaque = new T.MeshDepthMaterial({ side: T.DoubleSide })
  private cutout: T.MeshDepthMaterial
  private last = new T.Vector3(1e6, 0, 0)
  private sun = new T.Vector3()
  constructor(private pal: Palette) {
    const side = 1536
    this.target = new T.WebGLRenderTarget(side, side, {
      minFilter: T.NearestFilter,
      magFilter: T.NearestFilter,
    })
    this.target.depthTexture = new T.DepthTexture(side, side, T.UnsignedIntType)
    this.pal.u.uShadow.value = this.target.depthTexture
    this.cutout = new T.MeshDepthMaterial({ side: T.DoubleSide, map: pal.u.botany.value, alphaTest: 0.5 })
  }
  update(renderer: T.WebGLRenderer, scene: T.Scene, eye: T.Vector3, force: boolean) {
    const sun = this.pal.u.uSun.value
    if (!force && this.last.distanceToSquared(eye) < 15 && this.sun.distanceToSquared(sun) < 0.00008) return
    this.last.copy(eye)
    this.sun.copy(sun)
    this.light.position.copy(eye).addScaledVector(sun, 58)
    this.light.lookAt(eye)
    this.light.updateMatrixWorld()
    this.pal.u.lightMatrix.value.multiplyMatrices(this.light.projectionMatrix, this.light.matrixWorldInverse)
    renderer.setRenderTarget(this.target)
    this.light.layers.set(1)
    scene.overrideMaterial = this.opaque
    renderer.render(scene, this.light)
    this.light.layers.set(2)
    scene.overrideMaterial = this.cutout
    renderer.autoClear = false
    renderer.render(scene, this.light)
    scene.overrideMaterial = null
    renderer.setRenderTarget(null)
    renderer.autoClear = true
  }
  dispose() {
    this.target.dispose()
    this.opaque.dispose()
    this.cutout.dispose()
  }
}
