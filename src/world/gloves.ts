import * as T from 'three'
import { cloth } from './textiles'
import { blend, capsule, norm, sculpt, slab } from './sculpt'

// The hand extends along +Y, its back faces +Z and the thumb sits at -X.
// Left hands are the same sculpture mirrored.
type P = [number, number, number]
const leather = 0x3d464c,
  palm = 0x2c3338,
  guard = 0x66737a,
  strap = 0x20272c,
  piping = 0xe2642a
interface Pose {
  fingers: P[][]
  thumb: P[]
}
const row = [-0.0345, -0.0115, 0.0115, 0.0335]
const reach = [0.94, 1.03, 0.98, 0.84]
const grip: Pose = {
  // Wrapped around a handle that runs along X through (y .087, z -.033).
  fingers: row.map((x, i) => {
    const s = 0.94 + 0.06 * reach[i]
    return [
      [x, 0.074, 0.005],
      [x * 1.02, 0.087 + 0.043 * s, -0.012],
      [x * 1.0, 0.087 + 0.029 * s, -0.033 - 0.034 * s],
      [x * 0.97, 0.062, -0.0735],
    ]
  }),
  thumb: [
    [-0.03, 0.012, -0.012],
    [-0.053, 0.042, -0.03],
    [-0.056, 0.068, -0.062],
    [-0.046, 0.101, -0.079],
  ],
}
const open: Pose = {
  fingers: row.map((x, i) => {
    const s = reach[i],
      fan = (i - 1.4) * 0.0062
    return [
      [x, 0.074, 0.003],
      [x + fan * 0.7, 0.074 + 0.039 * s, 0.0005 - i * 0.0012],
      [x + fan * 1.35, 0.074 + 0.064 * s, -0.013 - i * 0.0018],
      [x + fan * 1.7, 0.074 + 0.08 * s, -0.031 - i * 0.002],
    ]
  }),
  thumb: [
    [-0.03, 0.01, -0.012],
    [-0.054, 0.034, -0.021],
    [-0.069, 0.062, -0.031],
    [-0.067, 0.088, -0.042],
  ],
}
const ripple = (x: number, y: number, z: number) =>
  Math.sin(x * 210 + y * 95) * Math.sin(y * 260 - z * 170) * 0.00042 +
  Math.sin(y * 410 + x * 130 + z * 260) * 0.0002
function hand(pose: Pose) {
  const { fingers, thumb } = pose
  const digits = (x: number, y: number, z: number) => {
    let d = 1
    for (let i = 0; i < 4; i++) {
      const f = fingers[i],
        r = i === 3 ? 0.0109 : 0.0121
      if (Math.abs(x - f[0][0]) > 0.03) continue
      let one = capsule(x, y, z, f[0], f[1], r + 0.0012, r)
      one = blend(one, capsule(x, y, z, f[1], f[2], r, r - 0.0006), 0.004)
      one = blend(one, capsule(x, y, z, f[2], f[3], r - 0.0006, r - 0.0018), 0.004)
      // Creases across the joints and a seam before each fingertip.
      for (let j = 1; j < 3; j++) {
        const q = norm(y - f[j][1], z - f[j][2])
        const u = (q - 0.009) / 0.0024
        if (u * u < 9) one += 0.0011 * Math.exp(-u * u)
      }
      d = blend(d, one, 0.0022)
    }
    let t = capsule(x, y, z, thumb[0], thumb[1], 0.0195, 0.0155)
    t = blend(t, capsule(x, y, z, thumb[1], thumb[2], 0.0145, 0.0132), 0.008)
    t = blend(t, capsule(x, y, z, thumb[2], thumb[3], 0.0132, 0.0112), 0.005)
    return blend(d, t, 0.0035)
  }
  const pads = (x: number, y: number, z: number) => {
    // Moulded guard over the back of the hand, split along each tendon.
    let g = slab(x - 0.001, y - 0.046, z - 0.0168, 0.031, 0.021, 0.0056, 0.0048)
    g += 0.0016 * Math.exp(-(((Math.abs(x) - 0.0115) / 0.0021) ** 2))
    let d = g
    for (let i = 0; i < 4; i++) {
      const [a, b] = fingers[i]
      const m = [a[0] * 0.5 + b[0] * 0.5, a[1] * 0.52 + b[1] * 0.48, a[2] * 0.52 + b[2] * 0.48]
      d = Math.min(d, norm((x - m[0]) * 1.25, (y - m[1]) * 0.8, z - m[2] - 0.0052) - 0.0098)
      d = Math.min(d, norm(x - a[0], (y - a[1]) * 1.1, z - a[2] - 0.0075) - 0.0098)
    }
    return d
  }
  const cuff = (x: number, y: number, z: number) => {
    const wide = 0.037 + 0.006 * Math.max(0, Math.min(1, (-0.012 - y) / 0.06))
    const across = norm(x / wide, (z + 0.003) / (wide * 0.8))
    let d = (across - 1) * wide * 0.82
    // Elastic gathers, then a hook-and-loop strap with its folded end.
    d += 0.0011 * Math.sin(y * 780) * Math.max(0, 1 - Math.abs(y + 0.021) / 0.012)
    const band = Math.max(Math.abs(y + 0.045) - 0.0115, (across - 1.085) * wide * 0.82)
    const tab = slab(x - 0.012, y + 0.045, z - 0.0302, 0.019, 0.0095, 0.0042, 0.003)
    d = Math.min(Math.max(d, y - 0.01, -0.085 - y), band, tab)
    return d
  }
  return {
    distance(x: number, y: number, z: number) {
      const t = Math.max(0, Math.min(1, (y + 0.02) / 0.09))
      let d = slab(
        x + 0.001 * t,
        y - 0.028,
        z - 0.002,
        0.0335 + 0.0105 * t,
        0.056,
        0.0185 - 0.0015 * t,
        0.0165
      )
      d = blend(d, digits(x, y, z), 0.007)
      d = blend(d, cuff(x, y, z), 0.005)
      return blend(d + ripple(x, y, z), pads(x, y, z), 0.0024)
    },
    color(x: number, y: number, z: number) {
      if (Math.abs(y + 0.045) < 0.0125)
        return norm(x - 0.012, (z - 0.037) * 0.6) < 0.0195 && z > 0.03 ? guard : strap
      if (Math.abs(y + 0.0305) < 0.0021) return piping
      if (pads(x, y, z) < 0.0011) return guard
      return z < -0.012 && y < 0.1 ? palm : leather
    },
  }
}
const cast = new Map<string, ReturnType<typeof sculpt>>()
export function gloveMesh(side: number, gripping: boolean, fine: boolean) {
  const key = (gripping ? 'g' : 'o') + (fine ? 1 : 0)
  let m = cast.get(key)
  if (!m) {
    m = sculpt({
      min: [-0.094, -0.092, -0.108],
      max: [0.074, 0.178, 0.052],
      cell: fine ? 0.0041 : 0.0075,
      ...hand(gripping ? grip : open),
    })
    cast.set(key, m)
  }
  const g = new T.BufferGeometry()
  const p = Float32Array.from(m.p),
    n = Float32Array.from(m.n)
  let idx = m.idx
  if (side < 0) {
    for (let i = 0; i < p.length; i += 3) {
      p[i] *= -1
      n[i] *= -1
    }
    idx = idx.slice()
    for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]
  }
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('normal', new T.BufferAttribute(n, 3))
  g.setAttribute('color', new T.Float32BufferAttribute(m.c, 3))
  g.setIndex(idx)
  return new T.Mesh(g, cloth)
}
