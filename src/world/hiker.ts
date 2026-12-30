import * as T from 'three'
import { Gear as G } from '../game/equipment'
import { biome, center, clamp, height } from '../game/land'
import { wears, worldD, type Run } from '../game/run'
import { point, release, shadeSprite, Cut } from './craft'
import { gloveMesh as glove } from './gloves'
import { hood, jacket, limb, shoe, walkingPole } from './hiker-parts'

const up = point(0, 1, 0),
  { sin, cos, PI } = Math
function bone(part: T.Object3D, from: T.Vector3, to: T.Vector3) {
  const v = to.clone().sub(from)
  part.scale.y = v.length() * 1.063
  part.position.copy(from)
  part.quaternion.setFromUnitVectors(up, v.normalize())
}
function hinge(A: T.Vector3, B: T.Vector3, length: number, direction: T.Vector3) {
  const axis = B.clone().sub(A),
    dist = axis.length()
  axis.normalize()
  direction.addScaledVector(axis, -direction.dot(axis)).normalize()
  const radius = Math.sqrt(Math.max(0.0002, length * length - dist * dist * 0.25))
  return A.clone().lerp(B, 0.5).addScaledVector(direction, radius)
}

interface Side {
  side: number
  upper: T.Mesh
  fore: T.Mesh
  glove: T.Mesh
  open: T.Mesh
  pole: T.Mesh
  thigh: T.Mesh
  calf: T.Mesh
  boot: T.Mesh
  contact: T.Mesh
}
export interface Animation {
  d: number
  x: number
  yaw: number
  gait: number
  weight: number
  time: number
  poles: boolean
  brace: boolean
  climb: boolean
  crawl: boolean
  wave: boolean
  /** How hard the walker leans into the wind, 0 to 1. */
  lean?: number
}
function handAndArm(side: number, coat: number, first = false) {
  return {
    side,
    upper: limb(coat, side, 'arm'),
    fore: limb(coat, side, 'forearm', first),
    glove: glove(side, true, first),
    open: glove(side, false, first),
    pole: walkingPole(),
  }
}
function addArm(group: T.Group, kit: ReturnType<typeof handAndArm>) {
  group.add(kit.upper, kit.fore, kit.glove, kit.open, kit.pole)
}
function poleBetween(pole: T.Mesh, handle: T.Vector3, tip: T.Vector3) {
  const v = handle.clone().sub(tip)
  pole.position.copy(handle)
  pole.scale.y = v.length() / 1.081
  pole.quaternion.setFromUnitVectors(up, v.normalize())
}
function grasp(glove: T.Mesh, pole: T.Mesh, wrist: T.Vector3, tip: T.Vector3, s: number) {
  const grip = wrist.clone().add(point(-0.034 * s, 0.002, -0.082))
  poleBetween(pole, grip, tip)
  const basis = new T.Matrix4().makeBasis(point(0, -s, 0), point(0, 0, -1), point(s, 0, 0))
  glove.quaternion.setFromRotationMatrix(basis).premultiply(pole.quaternion)
  glove.position.copy(wrist)
  pole.position.copy(wrist).add(point(0, 0.087, -0.033).applyQuaternion(glove.quaternion))
}
export class Hiker {
  root = new T.Group()
  body: T.Group
  head: T.Group
  sides: Side[] = []
  wrap = new T.Group()
  shadow = shadeSprite()
  constructor(
    readonly color: number,
    pack = true
  ) {
    this.body = jacket(color, pack)
    this.head = hood(color)
    this.body.add(this.head)
    this.root.add(this.body, this.shadow)
    this.head.position.y = 0.656
    this.shadow.scale.set(1.34, 1.94, 1)
    for (const side of [-1, 1]) {
      const m = {
        ...handAndArm(side, color),
        thigh: limb(color, side, 'thigh'),
        calf: limb(color, side, 'shin'),
        boot: shoe(side),
        contact: shadeSprite(),
      }
      addArm(this.root, m)
      this.root.add(m.thigh, m.calf, m.boot, m.contact)
      m.contact.scale.set(0.43, 0.57, 1)
      this.sides.push(m)
    }
    const wrap = new Cut()
    for (let i = 0; i < 4; i++)
      wrap.loft(
        [
          [0.14 + i * 0.12, 0.086, 0.094],
          [0.233 + i * 0.12, 0.086, 0.096],
        ],
        i === 2 ? 0xb0aa91 : 0xdbd1b5,
        0.052
      )
    wrap.box([0.073, 0.385, 0], [0.029, 0.53, 0.114], 0xcd9354, 0.01)
    this.wrap.add(wrap.mesh())
    this.sides[1].calf.add(this.wrap)
  }
  animate(a: Animation) {
    const { d, x, yaw, gait, weight: w, time, poles, brace, climb, crawl, wave } = a
    const h = height(x, d)
    this.root.position.set(center(d) + x, h, -d)
    this.root.rotation.y = -yaw
    const ground = (xx: number, zz: number) =>
      height(x + xx * cos(yaw) - zz * sin(yaw), d - xx * sin(yaw) - zz * cos(yaw)) - h
    const rise = ground(0, -0.38) - ground(0, 0.38)
    const step = gait * PI
    const idle = 0.005 * sin(2.7 * time)
    const hipH = crawl
      ? 0.163
      : 0.987 - (brace ? 0.165 : 0.048 * w) + idle - 0.037 * w * (0.5 + 0.5 * cos(step * 2))
    this.body.position.set(0.035 * sin(step) * w, hipH, crawl ? 0.124 : 0)
    this.body.rotation.set(
      crawl
        ? -1.37
        : -0.088 - 0.2 * (a.lean ?? 0) - (brace ? 0.267 : 0.06 * w) - clamp(rise, -0.1, 0.5) * 0.27,
      0.132 * w * sin(step),
      w * 0.063 * cos(step) + idle
    )
    this.head.rotation.x = crawl ? 1.13 : 0.062 + (brace ? 0.161 : 0) + 0.022 * cos(time * 1.4)
    this.head.rotation.y = w * 0.07 * cos(step) + 0.13 * sin(time * 0.8) * (1 - w)
    this.wrap.visible = crawl
    this.shadow.position.set(-0.061, 0.014, crawl ? 0.12 : 0.12)
    this.shadow.rotation.x = -PI / 2 + Math.atan2(ground(0, 0.25) - ground(0, -0.25), 0.5) * -1
    this.shadow.scale.set(crawl ? 1.03 : 1.02, crawl ? 2.47 : 1.27, 1)
    for (const m of this.sides) {
      const s = m.side
      const phase = (((gait * 0.5 + (s === 1 ? 0.5 : 0)) % 1) + 1) % 1
      const stance = 0.53
      const swing = clamp((phase - stance) / (1 - stance))
      const lift = sin(swing * PI) * w
      const shift = phase < stance ? phase / stance - 0.5 : 0.5 - (0.5 - 0.5 * cos(swing * PI))
      const z = shift * w * (climb ? 0.54 : 0.82) + s * (1 - w) * 0.105
      const hip = point(s * 0.102 + this.body.position.x, hipH - 0.008, 0.02)
      const ankleX = s * (0.139 + lift * 0.016 + (crawl ? 0.086 : 0))
      const ankleZ = crawl ? 0.969 + z * 0.33 : z
      const groundAt = ground(ankleX, ankleZ)
      const toeSlope = Math.atan2(ground(ankleX, ankleZ - 0.15) - ground(ankleX, ankleZ + 0.13), 0.28)
      const ankle = point(
        ankleX,
        groundAt + 0.087 + lift * (crawl ? 0.067 : 0.164) + Math.abs(toeSlope) * 0.028,
        ankleZ
      )
      const knee = hinge(hip, ankle, 0.458, crawl ? point(s * 0.5, -0.68, -0.16) : point(s * 0.13, 0, -1))
      if (crawl) knee.y = Math.max(knee.y, ground(knee.x, knee.z) + 0.095)
      bone(m.thigh, knee, hip)
      bone(m.calf, ankle, knee)
      m.boot.position.copy(ankle)
      m.boot.rotation.set(crawl ? -1.2 : toeSlope - lift * 0.25, -0.095 * s, 0)
      m.contact.position.set(ankleX, groundAt + 0.014, ankleZ - 0.045)
      m.contact.rotation.x = -PI / 2 + toeSlope
      ;(m.contact.material as T.MeshBasicMaterial).opacity = 0.83 - lift * 0.69
      const shoulder = point(0.225 * s, 0.432, 0)
        .applyQuaternion(this.body.quaternion)
        .add(this.body.position)
      const reach = crawl || climb
      const handH = (brace ? 0.94 : 1.094) + 0.057 * w * sin(step + PI * 0.5) * s + idle
      const wrist = reach
        ? point(
            s * 0.258,
            crawl ? 0.125 + lift * 0.079 : 0.97 + 0.21 * sin(step) * s,
            (crawl ? -0.82 : -0.477) + 0.167 * s * sin(step) * w
          )
        : point(s * 0.302, handH - (poles ? 0 : 0.24), -0.284 - z * 0.57)
      if (crawl) wrist.y += ground(wrist.x, wrist.z)
      if (wave && s > 0) wrist.set(0.4 + 0.13 * sin(time * 9), 1.84, -0.293)
      const elbow = hinge(shoulder, wrist, 0.333, point(s * 0.45, -0.84, crawl ? 0.13 : 0.64))
      if (crawl) elbow.y = Math.max(0.095 + ground(elbow.x, elbow.z), elbow.y)
      bone(m.upper, elbow, shoulder)
      bone(m.fore, wrist, elbow)
      const hold = poles && !reach && !(wave && s > 0)
      m.glove.visible = m.pole.visible = hold
      m.open.visible = !hold
      const hand = hold ? m.glove : m.open
      hand.position.copy(wrist)
      if (hold) {
        const tx = s * 0.428,
          tz = -0.152 - z * 0.91
        grasp(
          m.glove,
          m.pole,
          wrist,
          point(tx, ground(tx, tz) - 0.02 + (0.5 + 0.5 * cos(phase * 2 * PI)) * 0.07 * w, tz),
          s
        )
      } else {
        hand.rotation.set(reach ? -1.57 : wave && s > 0 ? 0 : -2.93, 0, 0.19 * s)
      }
    }
  }
  dispose() {
    release(this.root)
  }
}

export class Hands {
  group = new T.Group()
  sides: ReturnType<typeof handAndArm>[] = []
  constructor(readonly color: number) {
    for (const s of [-1, 1]) {
      const arm = handAndArm(s, color, true)
      addArm(this.group, arm)
      this.sides.push(arm)
    }
    this.group.traverse((o) => {
      o.renderOrder = 6
      o.layers.set(4)
      o.frustumCulled = false
    })
  }
  animate(r: Run, aspect: number, clock: number) {
    const local = biome(worldD(r), r.mode),
      crawl = local === 'crawl'
    const climbing = local === 'crag' || crawl
    const poles = wears(r, G.Poles) && !climbing
    const w = Math.min(1, r.moving * 2)
    const angle = r.gait * PI
    const narrow = clamp(aspect / 0.99, 0.48, 1)
    for (const a of this.sides) {
      const s = a.side
      const phase = sin(angle) * s * w
      const breathe = cos(clock * 2.3) * 0.005
      const lift = (1 + phase) * 0.5
      let x = (0.361 + 0.034 * s * r.balance) * narrow,
        y = -0.269 + 0.032 * phase + breathe,
        z = -0.533 - 0.07 * phase
      if (climbing) {
        x = (0.27 + 0.058 * lift) * narrow
        y = (crawl ? -0.275 : -0.267) + 0.096 * phase + breathe
        z = -0.447 - 0.209 * lift
      } else if (!poles) {
        y = -0.355 + 0.086 * phase
        z = -0.401 - 0.115 * phase
      }
      if (aspect < 0.9) y -= 0.034
      if (r.held) y += 0.034
      const wrist = point(s * x, y, z)
      const elbow = point(s * 0.443 * narrow, -0.419 + 0.028 * phase, -0.166)
      const shoulder = point(s * 0.285, -0.203, 0.198)
      bone(a.upper, elbow, shoulder)
      bone(a.fore, wrist, elbow)
      a.glove.visible = poles
      a.open.visible = !poles
      a.pole.visible = poles
      if (poles) {
        a.glove.position.copy(wrist)

        grasp(a.glove, a.pole, wrist, point(s * (x + 0.174), -1.38, -0.72 - 0.29 * phase), s)
      } else {
        a.open.position.copy(wrist)
        a.open.rotation.set(climbing ? -1.35 - 0.22 * phase : -2.02, s * 0.39, s * 0.24, 'YXZ')
      }
    }
  }
  dispose() {
    release(this.group)
  }
}
