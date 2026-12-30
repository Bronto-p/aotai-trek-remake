import { dressWorld } from './textiles'
import { CanopyShadow } from './shadows'
import * as T from 'three'
import { clamp, center, height, biome } from '../game/land'
import { surge, worldD, type Run } from '../game/run'
import { Palette } from './materials'
import { Terrain, mountains } from './terrain'
import { Relief } from './relief'
import { RenderBudget } from '../platform/telemetry'

export interface Lens {
  d: number
  x: number
  yaw: number
  pitch: number
  eye: number
  roll: number
  fov: number
}
export const eyeAt = (x: number, d: number, h: number) => new T.Vector3(center(d) + x, height(x, d) + h, -d)
export function view(l: Lens, c: T.PerspectiveCamera) {
  c.position.copy(eyeAt(l.x, l.d, l.eye))
  c.rotation.set(l.pitch, -l.yaw, l.roll, 'YXZ')
  if (Math.abs(l.fov - c.fov) > 0.02) {
    c.fov = l.fov
    c.updateProjectionMatrix()
  }
}
export class Alpine {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(60, 1, 0.044, 1370)
  pal = new Palette()
  private relief = new Relief(this.pal.u.rockAtlas)
  shadow = new CanopyShadow(this.pal)
  terrain = new Terrain(this.pal)
  peaks = mountains(this.pal)
  sky = new T.Mesh(new T.SphereGeometry(1020, 48, 24), this.pal.sky)
  sun = new T.DirectionalLight(0xffd78b, 2)
  fill = new T.HemisphereLight(0xd4ecff, 0x786259, 1.5)
  private rim = new T.DirectionalLight(0xaccfff, 1)
  private prevWeather = -1
  private now = 0
  width = 0
  height = 0
  ratio = 1
  quality = 0
  scale = 1
  private budget = new RenderBudget()
  constructor(readonly canvas: HTMLCanvasElement) {
    const renderer = new T.WebGLRenderer({
      canvas,
      alpha: false,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer = renderer
    this.pal.u.reliefMap.value = this.relief.texture
    this.camera.layers.enable(4)
    renderer.setClearColor(0x698196)
    this.sky.renderOrder = 9
    this.sky.frustumCulled = false
    this.sky.material.depthWrite = false
    this.scene.add(this.terrain.root, this.sky, this.peaks, this.sun, this.fill, this.rim, this.camera)
    this.rim.position.set(-4, 3, 4)
    this.scene.fog = new T.FogExp2(0x9cb5c5, 0.009)
    this.resize()
  }
  resize() {
    const width = this.canvas.clientWidth || innerWidth,
      height = this.canvas.clientHeight || innerHeight
    const pixelLimit =
      this.quality === 1 ? 2700000 : this.quality === 2 ? 1380000 : this.quality === 3 ? 650000 : 1620000
    this.ratio = Math.max(
      0.62,
      Math.min(
        devicePixelRatio || 1,
        this.quality === 1 ? 2 : 1.65,
        Math.sqrt(pixelLimit / (width * height))
      ) * this.scale
    )
    this.renderer.setPixelRatio(this.ratio)
    this.renderer.setSize(width, height, false)
    this.camera.aspect = width / height
    this.camera.updateProjectionMatrix()
    this.width = width
    this.height = height
  }
  tune(ms: number) {
    const scale = this.budget.adjust(this.scale, this.quality === 0 ? ms : 0)
    if (scale !== this.scale) {
      this.scale = scale
      this.resize()
    }
  }
  light(dt: number, weather: number, hour: number, torch = false, wind = 4, immediate = false) {
    this.now += dt
    this.pal.update(this.now, dt, weather, hour, torch, wind, this.prevWeather < 0 || immediate)
    this.prevWeather = weather
    const u = this.pal.u
    dressWorld(u.uSnow.value, u.uRain.value)
    const fog = this.scene.fog as T.FogExp2
    fog.color.setRGB(u.uAir.value.x, u.uAir.value.y, u.uAir.value.z, T.SRGBColorSpace)
    fog.density = u.uDensity.value
    this.sun.position.copy(u.uSun.value).multiplyScalar(30)
    this.sun.intensity = (2.5 - 1.95 * u.uStorm.value) * u.uDay.value
    this.sun.color.setRGB(1, 0.87 - u.uGold.value * 0.24, 0.71 - u.uGold.value * 0.33)
    this.fill.intensity = 1.46 * u.uDay.value + 0.18
    this.rim.intensity = 0.23 + u.uDay.value * 0.81
  }
  firstPerson(r: Run, bob: number) {
    const d = worldD(r),
      gait = r.gait * Math.PI
    const climb = ['crag', 'snow'].includes(biome(d, r.mode))
    const slope = Math.atan((height(r.x, d + 4) - height(r.x, d)) / 4)
    const motion = Math.min(1, r.moving * 1.5)
    const gusty = biome(d, r.mode) === 'wind' ? Math.max(0, surge(r)) * (r.held ? 0.25 : 1) : 0
    const sway = bob * gusty * 0.014 * (1 + 0.3 * Math.sin(r.time * 17))
    const shift = bob * motion * (climb ? 0.038 : 0.028)
    return {
      d,
      x: r.x + Math.cos(gait) * shift,
      eye: (r.mode === 4 ? 0.41 : r.held ? 1.43 : 1.62) + Math.sin(gait * 2) * shift * 0.64,
      pitch: clamp(slope * 0.76 - 0.135 + r.pitch, -1.15, 1.04) + Math.sin(gait * 2) * shift * 0.09,
      yaw: r.yaw,
      roll: Math.cos(gait) * shift * 0.19 - r.balance * 0.044 - sway,
      fov: this.camera.aspect < 0.84 ? 76 : 64,
    }
  }
  render(
    l: Lens,
    dt: number,
    weather: number,
    hour: number,
    torch = false,
    wind = 5,
    menu = false,
    instant = false
  ) {
    // Frame pacing is sampled in the client loop, before menu throttling.
    view(l, this.camera)
    this.terrain.move(l.d, menu)
    this.sky.position.copy(this.camera.position)
    this.peaks.position.copy(this.camera.position)
    this.peaks.rotation.y = 0.00106 * (l.d - 1287) + 0.16 * Math.sin((l.d - 1287) * 0.006)
    this.light(dt, weather, hour, torch, wind, instant)
    this.relief.update(this.renderer)
    this.shadow.update(this.renderer, this.scene, this.camera.position, instant)
    this.renderer.render(this.scene, this.camera)
  }
  dispose() {
    this.relief.dispose()
    this.shadow.dispose()
    this.renderer.dispose()
    this.scene.traverse((x) => {
      if (x instanceof T.Mesh || x instanceof T.Points) {
        x.geometry.dispose()
        for (const mat of Array.isArray(x.material) ? x.material : [x.material]) mat.dispose()
      }
    })
    this.pal.u.botany.value.dispose()
    this.pal.u.rockAtlas.value.dispose()
    this.pal.u.clouds.value.dispose()
  }
}
