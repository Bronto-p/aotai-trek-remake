import * as T from 'three'
import { Cut, hardware, lightPlastic, made, tone, type V } from './craft'
const carbon = 0x18252f,
  ink = 0x0f1921,
  black = 0x0c1118,
  web = 0x35434a,
  steel = 0x93a6aa,
  rubber = 0x212833,
  tape = 0xb6c7be,
  safety = 0xff782c,
  boot = 0x7f5934

export function jacket(color: number, pack: boolean) {
  const g = new T.Group(),
    body = new Cut(),
    metal = new Cut()
  const shadow = tone(color, 0.6),
    hi = tone(color, 1.26)
  body.loft(
    [
      [-0.052, 0.182, 0.141],
      [0.012, 0.18, 0.13],
      [0.041, 0.19, 0.15],
      [0.088, 0.186, 0.14],
      [0.119, 0.18, 0.143],
      [0.192, 0.19, 0.147],
      [0.262, 0.209, 0.163],
      [0.348, 0.216, 0.164],
      [0.416, 0.226, 0.151],
      [0.467, 0.239, 0.142],
      [0.5, 0.219, 0.122],
      [0.545, 0.156, 0.111],
      [0.57, 0.14, 0.108],
    ],
    color,
    0.051,
    2.25,
    28
  )
  body.loft(
    [
      [0.48, 0.198, 0.15],
      [0.53, 0.173, 0.154],
      [0.59, 0.149, 0.146],
      [0.61, 0.146, 0.139],
    ],
    shadow,
    0.073
  )
  body.loft(
    [
      [-0.059, 0.181, 0.136],
      [-0.036, 0.186, 0.144],
    ],
    ink,
    0.01
  )
  body.curve(
    [
      [0, 0.03, -0.153],
      [0, 0.19, -0.151],
      [0, 0.4, -0.163],
      [0, 0.52, -0.146],
      [0, 0.594, -0.15],
    ],
    0.0085,
    ink
  )
  metal.box([0, 0.501, -0.161], [0.013, 0.034, 0.008], steel, 0.002)
  for (const side of [-1, 1]) {
    const s = side
    body.curve(
      [
        [s * 0.082, 0.133, -0.144],
        [s * 0.118, 0.217, -0.143],
        [s * 0.17, 0.26, -0.134],
      ],
      0.005,
      shadow
    )
    body.curve(
      [
        [s * 0.06, 0.29, -0.171],
        [s * 0.068, 0.411, -0.163],
        [s * 0.086, 0.47, -0.143],
      ],
      0.0039,
      hi
    )
    body.curve(
      [
        [s * 0.19, 0.45, -0.113],
        [s * 0.211, 0.338, -0.089],
        [s * 0.19, 0.234, -0.08],
        [s * 0.159, 0.087, -0.094],
      ],
      0.004,
      shadow
    )
    if (pack) {
      const pts: V[] = [
        [s * 0.2, 0.12, 0.139],
        [s * 0.211, 0.21, -0.039],
        [s * 0.139, 0.32, -0.155],
        [s * 0.147, 0.466, -0.148],
        [s * 0.17, 0.546, -0.059],
        [s * 0.165, 0.562, 0.078],
        [s * 0.13, 0.49, 0.184],
      ]
      body.curve(pts, 0.034, ink, 8)
      body.curve(
        pts.map(([x, y, z]) => [x - 0.013 * s, y + 0.007, z - 0.027]),
        0.005,
        web
      )
      body.box([s * 0.141, 0.336, -0.189], [0.055, 0.07, 0.019], web, 0.007, [-0.13, 0, s * 0.05])
      metal.box([s * 0.143, 0.343, -0.201], [0.047, 0.021, 0.008], steel, 0.002)
      body.box([s * 0.143, 0.403, -0.183], [0.039, 0.012, 0.011], tape, 0.002)
      body.box([s * 0.171, 0.065, -0.075], [0.066, 0.078, 0.108], carbon, 0.021, [0, s * -0.46, 0])
    }
  }
  if (pack) {
    // hip belt, chest strap, floating buckles
    body.loft(
      [
        [0.049, 0.2, 0.154],
        [0.112, 0.192, 0.153],
      ],
      carbon,
      0.02,
      2.6
    )
    body.box([0, 0.076, -0.162], [0.071, 0.05, 0.028], ink, 0.007)
    body.box([0, 0.314, -0.191], [0.294, 0.021, 0.012], black, 0.003)
    metal.box([0.012, 0.315, -0.203], [0.041, 0.031, 0.013], web, 0.004)
    for (const s of [-1, 1]) metal.box([s * 0.018, 0.075, -0.178], [0.008, 0.034, 0.005], steel)
    // Compression bag with fabric seams, zipped lid and strapping.
    body.loft(
      [
        [0.005, 0.148, 0.096, 0, 0.21],
        [0.047, 0.211, 0.113, 0, 0.233],
        [0.115, 0.21, 0.121, 0, 0.245],
        [0.19, 0.195, 0.119, 0, 0.253],
        [0.36, 0.2, 0.129, 0, 0.252],
        [0.48, 0.183, 0.127, 0, 0.238],
        [0.59, 0.169, 0.118, 0, 0.208],
        [0.645, 0.16, 0.093, 0, 0.194],
      ],
      0x233b43,
      0.045,
      3.2,
      24
    )
    body.box([0, 0.324, 0.368], [0.297, 0.285, 0.07], 0x395662, 0.034, [-0.035, 0, 0])
    body.box([0, 0.573, 0.256], [0.385, 0.14, 0.238], 0x384f56, 0.052, [0.13, 0, 0])
    body.box([0, 0.534, 0.377], [0.297, 0.021, 0.016], black, 0.005)
    body.box([0, 0.385, 0.406], [0.081, 0.042, 0.004], 0xd88036, 0.004)
    body.line([-0.032, 0.373, 0.41], [0, 0.395, 0.41], 0.003, 0x1b282f)
    body.line([0, 0.395, 0.41], [0.024, 0.381, 0.41], 0.003, 0x1b282f)
    for (let i = 0; i < 4; i++) body.box([0, 0.235 + 0.026 * i, 0.406], [0.044, 0.013, 0.009], ink, 0.003)
    for (const s of [-1, 1]) {
      body.box([s * 0.198, 0.212, 0.245], [0.093, 0.22, 0.169], 0x22363e, 0.039, [0, 0, 0.05 * s])
      body.line(
        [s * 0.201, 0.255, 0.268],
        [s * 0.214, 0.397, 0.251],
        0.038,
        s < 0 ? 0x859e98 : 0xa55d30,
        0.036
      )
      body.line([s * 0.214, 0.393, 0.251], [s * 0.216, 0.422, 0.25], 0.025, black)
      body.curve(
        [
          [s * 0.183, 0.092, 0.351],
          [s * 0.184, 0.245, 0.376],
          [s * 0.178, 0.45, 0.355],
          [s * 0.147, 0.528, 0.378],
        ],
        0.009,
        ink
      )
      for (const y of [0.184, 0.438]) {
        body.box([s * 0.206, y, 0.235], [0.025, 0.024, 0.258], ink, 0.006)
        metal.box([s * 0.213, y, 0.344], [0.024, 0.039, 0.032], web, 0.004)
      }
      body.box([s * 0.109, 0.495, 0.389], [0.024, 0.174, 0.023], ink, 0.002, [-0.175, 0, 0])
      metal.box([s * 0.107, 0.472, 0.405], [0.037, 0.047, 0.011], black, 0.003)
      body.box([s * 0.105, 0.463, 0.415], [0.025, 0.007, 0.004], tape)
    }
    body.line([-0.247, 0.085, 0.331], [0.247, 0.085, 0.331], 0.079, 0xb35c26, 0.079, 22)
    for (const s of [-1, 1]) {
      body.line([s * 0.137, 0.085, 0.331], [s * 0.171, 0.085, 0.331], 0.083, ink, 0.083, 20)
      for (const r of [0.066, 0.047, 0.028])
        body.loop([s * 0.248, 0.085, 0.331], r, 0.003, 0x6f351a, [0, Math.PI / 2, 0])
    }
    metal.loop([-0.172, 0.263, 0.398], 0.023, 0.004, 0xe1a44b, [0.25, 0, 0.37], [0.68, 1.36, 1])
  }
  made(g, body)
  made(g, metal, hardware)
  return g
}
export function hood(color: number) {
  const g = new T.Group(),
    a = new Cut(),
    b = new Cut()
  a.ball([0, 0.034, 0.019], [0.155, 0.179, 0.162], color, [0.1, 0, 0], 24)
  a.ball([0, 0.032, -0.05], [0.145, 0.15, 0.135], ink, undefined, 20)
  a.loft(
    [
      [-0.133, 0.109, 0.094, 0, -0.02],
      [-0.092, 0.118, 0.113, 0, -0.053],
      [-0.031, 0.125, 0.122, 0, -0.064],
      [0.018, 0.111, 0.116, 0, -0.066],
    ],
    0x202d38,
    0.035,
    2.45
  )
  a.curve(
    [
      [-0.139, 0.006, -0.082],
      [-0.134, 0.079, -0.09],
      [-0.099, 0.148, -0.104],
      [0, 0.174, -0.087],
      [0.099, 0.148, -0.104],
      [0.134, 0.079, -0.09],
      [0.139, 0.006, -0.082],
    ],
    0.013,
    tone(color, 0.61)
  )
  for (const s of [-1, 1])
    a.curve(
      [
        [s * 0.139, 0.065, -0.082],
        [s * 0.149, 0.068, 0.018],
        [s * 0.12, 0.069, 0.115],
        [0, 0.07, 0.18],
      ],
      0.024,
      carbon
    )
  a.box([0, 0.062, -0.134], [0.272, 0.113, 0.107], black, 0.046, [-0.16, 0, 0])
  // Curved mirrored lens, its lower edge notched at the bridge.
  const lens = new T.SphereGeometry(1, 26, 16, Math.PI * 1.5 - 1.15, 2.3, 0.75, 1.63)
  const pos = lens.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i)
    pos.setY(i, y + Math.max(0, -y) * 0.44 * Math.exp(-x * x * 66))
  }
  lens.computeVertexNormals()
  const visor = new T.Mesh(
    lens,
    new T.MeshStandardMaterial({ color: 0x275569, metalness: 0.32, roughness: 0.16 })
  )
  visor.scale.set(0.14, 0.068, 0.091)
  visor.position.set(0, 0.061, -0.115)
  visor.material.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 reflected=reflect(-normalize(vViewPosition),normal);
      float sky=smoothstep(-.02,.04,reflected.y-.07*sin(reflected.x*12.)-.08*cos(reflected.x*5.));
      outgoingLight+=mix(vec3(.005,.04,.051),vec3(.1,.36,.55)*(1.35-reflected.y),sky);
      #include <opaque_fragment>
    `
    )
  }
  g.add(visor)
  for (let i = -2; i <= 2; i++) a.line([i * 0.011, -0.065, -0.187], [i * 0.012, -0.021, -0.184], 0.0025, ink)
  a.box([0, 0.162, -0.129], [0.093, 0.049, 0.054], carbon, 0.01)
  b.line([0, 0.162, -0.153], [0, 0.162, -0.166], 0.017, steel, 0.017, 12)
  a.curve(
    [
      [0, 0.164, -0.09],
      [0, 0.213, 0.016],
      [0, 0.16, 0.135],
      [0, 0.061, 0.185],
    ],
    0.003,
    tone(color, 0.5)
  )
  made(g, a)
  made(g, b, hardware)
  made(g, new Cut().line([0, 0.162, -0.167], [0, 0.162, -0.169], 0.012, 0xfff5bb), lightPlastic)
  return g
}
export function limb(
  color: number,
  side: number,
  section: 'arm' | 'forearm' | 'thigh' | 'shin',
  first = false
) {
  const a = new Cut()
  const fore = section === 'forearm',
    arm = fore || section === 'arm',
    shin = section === 'shin'
  const r = arm ? (fore ? 0.076 : 0.092) : shin ? 0.084 : 0.11
  const main = arm ? color : 0x24323c
  const n = first ? 26 : 14
  const rings: [number, number, number, number, number][] = []
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const taper = fore || shin ? 0.76 + 0.34 * t : 0.85 + 0.25 * t
    const bulge =
      1 -
      (arm ? 0.046 : 0.024) * Math.sin((t * 4.8 + 0.11) * Math.PI * 2) -
      0.09 * Math.exp(-((t - 0.17) ** 2) * 180)
    const width = r * bulge * taper * (i === 0 || i === n ? 0.8 : 1) * (fore && t < 0.224 ? 0.78 : 1)
    rings.push([
      t - 0.045,
      width,
      width * 1.07,
      side * 0.005 * Math.sin(t * 12),
      -0.01 * Math.sin(t * Math.PI),
    ])
  }
  a.loft(rings, main, 0.062, 2.2, first ? 22 : 14)
  if (fore) {
    a.loft(
      [
        [-0.042, 0.058, 0.06],
        [0.097, 0.063, 0.062],
        [0.153, 0.065, 0.066],
      ],
      ink,
      0.02
    )
    a.loft(
      [
        [0.013, 0.064, 0.067],
        [0.056, 0.067, 0.069],
      ],
      web,
      0.005
    )
    a.loft(
      [
        [0.108, 0.068, 0.071],
        [0.126, 0.069, 0.072],
      ],
      tape
    )
    a.box([side * 0.056, 0.047, -0.004], [0.022, 0.092, 0.076], black, 0.009)
    a.curve(
      [
        [side * 0.049, 0.14, 0.036],
        [side * 0.06, 0.28, 0.041],
        [side * 0.06, 0.55, 0.054],
        [side * 0.074, 0.85, 0.058],
      ],
      0.0034,
      tone(main, 0.42)
    )
    a.loft(
      [
        [0.81, 0.078, 0.085],
        [0.825, 0.082, 0.087],
      ],
      tone(color, 0.6)
    )
  } else if (arm) {
    a.ball([0, 0.89, 0], [0.106, 0.29, 0.111], main)
    a.box([side * 0.091, 0.65, 0], [0.018, 0.219, 0.101], carbon, 0.008, [0, 0, side * -0.09])
    for (let j = 0; j < 3; j++)
      a.box(
        [side * 0.103, 0.64 + j * 0.038, -0.007],
        [0.004, 0.019, 0.065 - j * 0.009],
        j === 0 ? safety : tape
      )
  } else if (shin) {
    a.loft(
      [
        [-0.02, 0.071, 0.077],
        [0.26, 0.079, 0.082],
        [0.55, 0.082, 0.094],
        [0.63, 0.083, 0.088],
      ],
      carbon,
      0.037
    )
    a.loft(
      [
        [0.52, 0.085, 0.092],
        [0.56, 0.083, 0.093],
      ],
      web
    )
    a.loft(
      [
        [0.56, 0.084, 0.094],
        [0.576, 0.084, 0.094],
      ],
      tape
    )
    a.box([side * 0.078, 0.3, 0], [0.012, 0.31, 0.031], ink, 0.003)
  } else {
    a.ball([0, 0.101, -0.045], [0.087, 0.234, 0.06], rubber)
    a.box([side * 0.1, 0.61, -0.018], [0.031, 0.379, 0.165], carbon, 0.015)
    a.box([side * 0.12, 0.74, -0.02], [0.01, 0.034, 0.12], web, 0.003)
  }
  return a.mesh()
}
export function shoe(side: number) {
  const a = new Cut()
  a.box([0, -0.053, -0.039], [0.153, 0.042, 0.305], black, 0.017)
  a.box([0, -0.029, -0.04], [0.15, 0.026, 0.303], 0xbe8852, 0.011)
  a.box([0, 0.016, -0.05], [0.145, 0.116, 0.265], boot, 0.045)
  a.box([0, 0.015, -0.153], [0.157, 0.074, 0.112], rubber, 0.032)
  a.box([0, 0.086, 0.012], [0.142, 0.153, 0.137], carbon, 0.029)
  a.box([0, 0.004, 0.074], [0.146, 0.086, 0.061], rubber, 0.018)
  for (let i = 0; i < 6; i++)
    for (const s of [-1, 1]) {
      a.box([s * 0.047, -0.079, -0.171 + i * 0.049], [0.059, 0.015, 0.031], rubber, 0.005, [0, s * 0.29, 0])
      if (i < 4)
        a.line(
          [s * 0.048, 0.071 + i * 0.006, -0.126 + i * 0.022],
          [-s * 0.05, 0.075 + i * 0.009, -0.104 + i * 0.022],
          0.004,
          0xdb8f55
        )
    }
  a.line([0.075 * side, 0.004, 0.077], [0.075 * side, 0.058, -0.052], 0.007, ink)
  return a.mesh()
}
export function glove(side: number, gripping: boolean, detail = true) {
  const a = new Cut()
  const leather = 0x20282c,
    pad = 0x35424a
  // Hand extends along local Y. Local +Z is the back of the hand.
  a.loft(
    [
      [-0.037, 0.045, 0.034],
      [0.014, 0.046, 0.031],
      [0.063, 0.055, 0.032],
      [0.091, 0.051, 0.024],
    ],
    leather,
    0.027,
    2.8
  )
  a.ball([0, 0.052, 0.024], [0.046, 0.039, 0.015], rubber, [-0.03, 0, 0])
  a.loft(
    [
      [-0.031, 0.051, 0.04],
      [-0.012, 0.052, 0.04],
    ],
    black
  )
  a.loft(
    [
      [-0.012, 0.051, 0.04],
      [-0.007, 0.05, 0.04],
    ],
    safety
  )
  for (let i = 0; i < 4; i++) {
    const u = (i - 1.5) * 0.024 * side
    const L = [0.091, 0.095, 0.091, 0.075][i]
    const s = (i - 1.5) * (gripping ? 0.024 : 0.092) * side
    const first = gripping ? -0.27 : -0.135 - i * 0.03
    const joints: V[] = [[u, 0.08, 0.002]]
    for (let j = 0; j < 3; j++) {
      const prev = joints[j],
        len = L * [0.43, 0.309, 0.261][j]
      const angle = first - (gripping ? 1.22 : 0.47) * j
      const p: V = [prev[0] + len * s, prev[1] + len * Math.cos(angle), prev[2] + len * Math.sin(angle)]
      const rad = 0.014 - j * 0.0011
      a.line(prev, p, rad, leather, rad * 0.94, detail ? 10 : 6)
      a.ball(p, [rad * 0.96, rad * 0.96, rad * 0.96], leather, undefined, detail ? 10 : 7)
      if (detail && j === 0) {
        a.box([u, 0.091, 0.015], [0.019, 0.031, 0.008], pad, 0.004, [first, 0, 0])
        a.line([u - 0.007, 0.08, 0.023], [u + 0.007, 0.08, 0.023], 0.0012, 0x647075)
      }
      joints.push(p)
    }
  }
  const rest = gripping ? 0.029 : 0.076
  const thumb: V[] = [
    [-side * 0.035, 0.029, 0],
    [-side * 0.059, 0.045, -0.02],
    [-side * 0.066, 0.075, -0.031],
    [-side * rest, gripping ? 0.094 : 0.103, gripping ? -0.062 : -0.043],
  ]
  a.curve(thumb, 0.017, leather, 10)
  a.ball(thumb[1], [0.022, 0.025, 0.022], leather)
  a.ball(thumb[3], [0.017, 0.017, 0.017], leather)
  a.curve(
    [
      [-side * 0.042, 0.018, 0.02],
      [-side * 0.018, 0.024, 0.038],
      [side * 0.038, 0.024, 0.028],
    ],
    0.0025,
    0xbf6740
  )
  if (detail)
    for (let k = 0; k < 3; k++)
      a.line([-0.019, 0.036 + k * 0.006, 0.036], [0.018, 0.038 + k * 0.006, 0.036], 0.0016, 0x565e65)
  return a.mesh()
}
export function walkingPole() {
  const a = new Cut()
  a.line([0, -0.045, 0], [0, 0.082, 0], 0.02, black, 0.024, 12)
  a.line([0, 0.077, 0], [0, 0.087, 0], 0.025, safety, 0.025, 16)
  a.line([0, 0.087, 0], [0, 0.106, 0], 0.026, web, 0.023, 16)
  a.line([0, 0.106, 0], [0, 0.107, 0], 0.016, steel, 0.016, 16)
  a.line([0, -0.047, 0], [0, -0.13, 0], 0.019, carbon, 0.014)
  a.line([0, -0.112, 0], [0, -0.58, 0], 0.01, ink, 0.009)
  a.line([0, -0.58, 0], [0, -0.99, 0], 0.008, 0x80939b, 0.006)
  a.line([0, -0.99, 0], [0, -1.081, 0], 0.01, black, 0.003)
  for (const h of [-0.23, -0.26, -0.48, -0.57, -0.91]) a.line([0, h, 0], [0, h - 0.018, 0], 0.011, safety)
  a.loop([0, -1.01, 0], 0.043, 0.005, ink)
  a.line([-0.043, -1.01, 0], [0.043, -1.01, 0], 0.004, ink)
  a.line([0, -1.01, -0.043], [0, -1.01, 0.043], 0.004, ink)
  a.curve(
    [
      [0.017, 0.061, 0],
      [0.036, 0.021, 0.038],
      [0.044, -0.067, 0.082],
      [0, -0.073, 0.089],
      [-0.031, 0.022, 0.04],
      [-0.02, 0.063, 0],
    ],
    0.0065,
    ink
  )
  return a.mesh()
}
