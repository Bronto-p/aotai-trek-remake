import * as T from 'three'
import { at, center, clamp, height, mix, rng, smooth } from '../game/land'
import { Cut, made, point, shadeSprite, type V } from './craft'

const soot = 0x281e16,
  black = 0x151514,
  flank = 0x9c6437,
  straw = 0xcd9752,
  russet = 0x774322
const { sin, cos, PI } = Math

type Ring = [number, number, number, number]
function skin(a: Cut, profile: Ring[], head = false) {
  const rand = rng(head ? 144 : 698)
  const P = new T.CatmullRomCurve3(profile.map(([z, y, w]) => point(w, y, z)))
  const H = new T.CatmullRomCurve3(profile.map(([z, y, , h]) => point(h, y, z)))
  const rows = head ? 26 : 45,
    sides = head ? 28 : 42
  const g = new T.BufferGeometry(),
    idx: number[] = [],
    points: number[] = [],
    colors: number[] = []
  const ginger = new T.Color(0xc98646),
    sun = new T.Color(0xe6b474),
    brown = new T.Color(0x573320)
  const hue = (z: number, y: number, v: number) => {
    const aged = head ? smooth(-0.39, -0.2, z) : 0.68 + 0.27 * cos(z * 2.2)
    const dorsal = head ? clamp(0.6 + y) : smooth(-0.47, 0.28, y)
    return ginger
      .clone()
      .lerp(sun, dorsal * (head ? 0.83 : clamp(0.54 - z * 0.59)))
      .lerp(brown, 1 - aged)
      .multiplyScalar(v * (0.65 + 0.3 * dorsal))
  }
  for (let i = 0; i <= rows; i++) {
    const t = i / rows,
      p = P.getPoint(t),
      height = H.getPoint(t).x
    for (let j = 0; j < sides; j++) {
      const th = (2 * PI * j) / sides
      const shag = (head ? 0.004 : 0.015) * (sin(7 * th + i * 0.44) + 0.48 * cos(5 * th - i * 0.45))
      const x = cos(th) * (p.x + shag),
        y = p.y + sin(th) * (height + shag)
      points.push(x, y, p.z)
      const color = hue(p.z, y, 0.85 + rand() * 0.31)
      colors.push(color.r, color.g, color.b)
      if (i) {
        const k = i * sides + j,
          next = i * sides + ((j + 1) % sides)
        idx.push(k - sides, next - sides, k, k, next - sides, next)
      }
    }
  }
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(idx)
  g.computeVertexNormals()
  const start = a.c.length
  a.add(g, straw)
  colors.forEach((c, i) => (a.c[start + i] = c))
  const count = head ? 385 : 2240
  for (let i = 0; i < count; i++) {
    const t = 0.08 + rand() * 0.8,
      p = P.getPoint(t)
    const angle = rand() * 2 * PI
    const x = cos(angle) * p.x,
      y = p.y + H.getPoint(t).x * sin(angle)
    const len = (head ? 0.022 : 0.063) * (0.4 + rand() * 0.92)
    const dz = len * (head ? 0.79 : 1.15)
    const hair = hue(p.z, y, 0.58 + rand() * 0.92)
    const color = hair.getHex()
    const radial = 0.02 * (head ? 0.34 : 1)
    a.line(
      [x * 0.981, y, p.z],
      [x + cos(angle) * radial, y + sin(angle) * radial - len * (1.08 - 0.34 * sin(angle)), p.z + dz],
      head ? 0.007 : 0.011,
      color,
      0.00045,
      3
    )
  }
}

function crown() {
  const g = new T.Group(),
    a = new Cut()
  skin(
    a,
    [
      [-0.5, -0.18, 0.011, 0.022],
      [-0.455, -0.177, 0.117, 0.101],
      [-0.36, -0.14, 0.141, 0.149],
      [-0.224, -0.034, 0.153, 0.174],
      [-0.105, 0.011, 0.202, 0.213],
      [0.028, 0.012, 0.228, 0.217],
      [0.158, -0.016, 0.19, 0.19],
      [0.248, -0.004, 0.045, 0.061],
    ],
    true
  )
  a.ball([0, -0.13, -0.457], [0.119, 0.078, 0.071], 0x382619, [-0.17, 0, 0], 14)
  a.curve(
    [
      [-0.085, -0.225, -0.472],
      [0, -0.239, -0.509],
      [0.085, -0.225, -0.472],
    ],
    0.009,
    soot
  )
  a.ball([0, -0.256, -0.366], [0.1, 0.049, 0.116], flank)
  for (const s of [-1, 1]) {
    a.ball([s * 0.158, 0.017, -0.183], [0.046, 0.039, 0.069], russet, [-0.38, s * 0.38, 0])
    a.ball([s * 0.174, 0.025, -0.213], [0.024, 0.025, 0.031], black)
    a.ball([s * 0.182, 0.034, -0.235], [0.006, 0.006, 0.006], 0xf7eec2, undefined, 6)
    a.ball([s * 0.079, -0.14, -0.51], [0.021, 0.019, 0.023], black)
    a.ball([s * 0.236, 0.017, 0.036], [0.132, 0.058, 0.062], flank, [0.04, 0.41 * s, 0.28 * s])
    a.ball([s * 0.25, 0.018, 0.007], [0.105, 0.043, 0.047], 0x634029, [0.04, 0.41 * s, 0.28 * s])
    const antler = (t: number): V => [
      s * (0.045 + 0.306 * sin(t * PI * 0.66)),
      0.192 + 0.067 * cos(PI * t * 1.8) + t ** 2 * 0.22,
      0.026 + t ** 2 * 0.27,
    ]
    for (let i = 0; i < 16; i++) {
      const t = i / 16
      a.line(
        antler(t),
        antler(t + 1 / 16),
        0.082 * (1 - t) ** 0.7,
        i < 5 ? 0x645039 : soot,
        0.082 * (1 - t - 1 / 16) ** 0.7,
        12
      )
    }
    for (let i = 0; i < 5; i++)
      a.ball([s * (0.02 + 0.015 * i), 0.187 - 0.017 * i, -0.13], [0.057, 0.063, 0.063], 0xe3b572)
  }
  made(g, a)
  return g
}
function body() {
  const a = new Cut()
  skin(a, [
    [-1.062, 0.232, 0.05, 0.04],
    [-0.911, 0.206, 0.233, 0.259],
    [-0.728, 0.136, 0.303, 0.381],
    [-0.523, 0.113, 0.352, 0.484],
    [-0.328, 0.083, 0.39, 0.52],
    [-0.16, 0.04, 0.414, 0.489],
    [0.094, -0.023, 0.402, 0.43],
    [0.31, -0.031, 0.378, 0.39],
    [0.567, 0.006, 0.349, 0.424],
    [0.741, 0.005, 0.283, 0.34],
    [0.844, 0.019, 0.175, 0.22],
    [0.89, 0.038, 0.015, 0.018],
  ])
  a.curve(
    [
      [0, 0.16, 0.76],
      [0, 0.118, 0.911],
      [0.05, -0.069, 0.962],
      [0.035, -0.236, 0.958],
    ],
    0.045,
    russet
  )
  a.ball([0.032, -0.261, 0.958], [0.061, 0.106, 0.054], soot)
  return a.mesh()
}
function link(mesh: T.Mesh, start: T.Vector3, end: T.Vector3) {
  mesh.position.copy(start)
  const delta = end.clone().sub(start)
  mesh.scale.y = delta.length()
  mesh.quaternion.setFromUnitVectors(point(0, 1, 0), delta.normalize())
}
function leg(s: number, z: number) {
  const thigh = new Cut()
    .loft(
      [
        [-0.07, 0.075, 0.086],
        [0.13, 0.104, 0.125],
        [0.41, 0.152, 0.181],
        [0.7, 0.17, 0.212],
        [0.87, 0.164, 0.196],
        [1.18, 0.11, 0.137],
      ],
      z < 0 ? 0xad733c : 0x956534,
      0.041,
      2.3,
      13
    )
    .mesh()
  const shin = new Cut()
    .loft(
      [
        [-0.03, 0.056, 0.055],
        [0.21, 0.052, 0.059],
        [0.855, 0.077, 0.082],
        [1.09, 0.074, 0.082],
      ],
      0x513828,
      0.024,
      2.34,
      11
    )
    .mesh()
  const foot = new Cut()
  for (const v of [-1, 1])
    foot.ball([v * 0.029, 0.038, -0.013], [0.037, 0.051, 0.092], black, [0.22, v * 0.09, 0])
  return { thigh, shin, foot: foot.mesh(), s, z }
}
export class Takin {
  root = new T.Group()
  private body = body()
  private skull = crown()
  private legs = [leg(-1, -1), leg(1, -1), leg(-1, 1), leg(1, 1)]
  private shadow = shadeSprite()
  private time = 0
  private x = 1.74
  private gait = 0
  private speed = 0
  private d = at(6)
  constructor() {
    this.root.add(this.body, this.skull, this.shadow)
    this.legs.forEach((l) => this.root.add(l.foot, l.shin, l.thigh))
    this.shadow.scale.set(1.7, 2.62, 1)
    this.root.traverse((o) => {
      if (o instanceof T.Mesh && o !== this.shadow) o.layers.enable(1)
    })
  }
  update(dt: number, playerD: number, watching: boolean) {
    this.time += dt
    const t = this.time,
      dist = this.d - playerD
    const target = watching || dist > 5.6 ? 1.52 : -5.5
    const prev = this.x
    this.x += clamp(target - this.x, -dt * 2.46, dt * 1.55)
    this.speed = mix(this.speed, Math.min(1, Math.abs(this.x - prev) / Math.max(0.01, dt)), clamp(dt * 11))
    this.gait -= Math.abs(this.x - prev) * 5.65
    const x = this.x,
      d = this.d,
      h = height(x, d),
      w = this.speed
    const yaw = -PI * 0.5 - (1 - w) * 0.4
    this.root.position.set(center(d) + x, h, -d)
    this.root.rotation.y = -yaw
    const floor = (xx: number, zz: number) =>
      height(x + xx * cos(yaw) - zz * sin(yaw), d - xx * sin(yaw) - zz * cos(yaw)) - h
    const dy = 0.93 + 0.015 * cos(t * 2.3) + 0.026 * sin(this.gait * 2) * w
    const pitch = clamp((floor(0, -0.56) - floor(0, 0.56)) * 0.84, -0.57, 0.57)
    this.body.position.set(0, dy, 0)
    this.body.rotation.x = pitch
    const alert = watching ? 1 : smooth(14, 5, dist)
    const nod = 0.5 + 0.5 * sin(t * 0.93)
    this.skull.position.set(0, 0.296 - 0.18 * nod * (1 - alert), -0.925).applyQuaternion(this.body.quaternion)
    this.skull.position.y += dy
    this.skull.rotation.set(
      pitch - 0.23 - 0.75 * nod * (1 - alert),
      -0.18 + 0.08 * sin(t * 1.33) - 0.17 * alert,
      0.03 * cos(t * 1.62)
    )
    this.shadow.position.y = 0.02
    this.shadow.rotation.x = -PI * 0.5 + pitch
    for (const l of this.legs) {
      const phase = this.gait + (l.z * l.s < 0 ? PI : 0) + 0.45 * l.z
      const hip = point(l.s * 0.207, -0.014, l.z * 0.426).applyQuaternion(this.body.quaternion)
      hip.y += dy
      const xx = l.s * 0.225,
        zz = l.z * 0.48 + 0.25 * sin(phase) * w
      const ground = floor(xx, zz) + 0.104 * Math.max(0, cos(phase)) * w
      const ankle = point(xx, ground + 0.091, zz)
      const knee = ankle.clone().lerp(hip, 0.52)
      knee.z += l.z * (0.121 + 0.073 * Math.max(0, sin(phase)) * w)
      link(l.thigh, knee, hip)
      link(l.shin, ankle, knee)
      l.foot.position.set(xx, ground, zz)
    }
  }
}
