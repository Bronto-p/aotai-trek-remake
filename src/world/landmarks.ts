import { timber, masonry } from './textiles'
import * as T from 'three'
import { iceLake } from './lake'
import { type Post, LENGTH } from '../../shared/protocol'
import {
  at,
  center,
  height,
  springY,
  lakeD,
  lakeLevel,
  rng,
  rescueSite,
  stormHut,
  type Mode,
  MODES,
} from '../game/land'
import { type Run } from '../game/run'
import { Cut, made, lightPlastic, shadeSprite, type V, release } from './craft'
import type { Palette } from './materials'

const basalt = 0x2b363c,
  iron = 0x18222a,
  orange = 0xfa5323,
  birch = 0x965735,
  safety = 0xffd982
function beacon(x: number, y: number, z: number, r: number) {
  const c = document.createElement('canvas')
  c.width = c.height = 96
  const ctx = c.getContext('2d')!,
    gr = ctx.createRadialGradient(48, 48, 0, 48, 48, 48)
  gr.addColorStop(0, 'rgba(255,240,185,.85)')
  gr.addColorStop(0.15, 'rgba(255,171,62,.51)')
  gr.addColorStop(0.45, 'rgba(255,142,44,.16)')
  gr.addColorStop(1, 'rgba(255,126,33,0)')
  ctx.fillStyle = gr
  ctx.fillRect(0, 0, 96, 96)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(c),
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.75,
      depthWrite: false,
      fog: false,
    })
  )
  glow.renderOrder = 5
  glow.scale.setScalar(r)
  glow.position.set(x, y, z)
  return glow
}
function contact(g: T.Group, x: number, z: number) {
  const shadow = shadeSprite()
  shadow.scale.set(x, z, 1)
  shadow.position.y = 0.032
  g.add(shadow)
  g.traverse((o) => {
    if (o instanceof T.Mesh && o !== shadow) o.layers.enable(1)
  })
  return g
}
function tent() {
  const g = new T.Group(),
    a = new Cut(),
    skin = new Cut(),
    wire = new Cut(),
    lamp = new Cut()
  a.loft(
    [
      [-0.45, 1.23, 1.19],
      [0.075, 1.34, 1.28],
      [0.196, 1.295, 1.24],
    ],
    basalt,
    0.015,
    3.2,
    36
  )
  for (let j = 0; j < 8; j++) {
    const from = (j * Math.PI) / 4
    const patch = new T.SphereGeometry(1, 19, 23, from, Math.PI / 4, 0, Math.PI * 0.49)
    const v = patch.getAttribute('position')
    for (let i = 0; i < v.count; i++) {
      const xx = v.getX(i),
        y = v.getY(i),
        z = v.getZ(i)
      const angle = Math.atan2(z, xx)
      const edge = Math.abs(Math.sin(angle * 4))
      const bulge =
        1 -
        edge * 0.051 +
        0.011 * edge * Math.sin(y * 28 + xx * 10) +
        0.006 * Math.sin(y * 16 - angle * 30) * edge
      v.setXYZ(i, xx * bulge * 1.36, y * 1.33, z * bulge * 1.32)
    }
    patch.computeVertexNormals()
    skin.add(patch, j % 2 === 1 ? 0xff7620 : 0xf45212, [0, 0.1, 0])
  }
  for (let j = 0; j < 8; j++) {
    const angle = (j * Math.PI) / 4
    const points: V[] = []
    for (let i = 0; i <= 9; i++) {
      const a = (i * Math.PI) / 18
      points.push([
        Math.cos(angle) * 1.378 * Math.sin(a),
        0.083 + 1.38 * Math.cos(a),
        Math.sin(angle) * 1.348 * Math.sin(a),
      ])
    }
    if (j !== 2) wire.curve(points, 0.018, iron)
    else wire.curve(points.slice(0, 5), 0.018, iron)
    if (j % 2) {
      const x = Math.cos(angle),
        z = Math.sin(angle)
      wire.line([x * 1.09, 0.91, z * 1.1], [x * 2.03, -0.11, z * 2.03], 0.006, safety)
      wire.line([x * 2.03, -0.17, z * 2.03], [x * 2.07, 0.086, z * 2.07], 0.018, iron)
    }
  }
  a.loft(
    [
      [1.328, 0.653, 0.642],
      [1.465, 0.35, 0.34],
      [1.505, 0.03, 0.03],
    ],
    0xdc3c12,
    0.025,
    2.32
  )
  // The door is a real opening. The frame follows the curved fly and the
  // light sits behind it, above a sleeping bag and spare gear.
  const shell = made(g, skin)
  const canvas = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 0.84,
    emissive: 0x84300a,
    emissiveIntensity: 0.55,
  })
  canvas.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 local;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlocal=position;')
    shader.fragmentShader =
      'varying vec3 local;\n' +
      shader.fragmentShader
        .replace(
          '#include <color_fragment>',
          [
            '#include <color_fragment>',
            'vec2 door=vec2(local.x, max(0.,local.y-.575)*1.07);',
            'if(local.z>.53&&length(door)<.47)discard;',
            'float base=fract(sin(dot(floor(local.xy*145.+local.z*110.),vec2(12.9898,78.233)))*3475.789);',
            'diffuseColor.rgb*=.87+base*.18;',
            'float seams=abs(sin(atan(local.z,local.x)*4.));',
            'diffuseColor.rgb*=.53+.47*smoothstep(.012,.072,seams);',
            'if(local.z>.53&&length(door)<.526)diffuseColor.rgb*=.16;',
          ].join('\n')
        )
        .replace(
          '#include <emissivemap_fragment>',
          [
            '#include <emissivemap_fragment>',
            'float glow=clamp(1.4-length(local-vec3(.02,.71,.52))*.7,0.,1.);',
            'totalEmissiveRadiance+=vec3(.64,.137,.012)*glow*glow;',
          ].join('\n')
        )
  }
  shell.material = canvas
  const edgePoint = (x: number, y: number, extra = 0): V => [
    x,
    y,
    Math.sqrt(Math.max(0.01, 1.322 ** 2 - (y - 0.09) ** 2 - x ** 2)) + 0.035 + extra,
  ]
  for (const s of [-1, 1]) {
    const door: V[] = [edgePoint(s * 0.476, 0.135), edgePoint(s * 0.476, 0.377), edgePoint(s * 0.476, 0.575)]
    for (let i = 1; i <= 8; i++)
      door.push(
        edgePoint(0.478 * s * Math.cos((i * Math.PI) / 16), 0.575 + 0.453 * Math.sin((i * Math.PI) / 16))
      )
    wire.curve(door, 0.019, iron)
    wire.curve(
      door.map(([x, y, z]) => [x * 1.032, y + 0.006, z + 0.005]),
      0.006,
      safety
    )
    for (let i = 0; i < 5; i++) {
      const y = 0.273 + i * 0.143
      const x = s * (0.517 - Math.max(0, y - 0.6) * 0.285)
      wire.box(edgePoint(x, y), [0.041, 0.042, 0.037], i === 3 ? 0xe19b56 : basalt, 0.007)
    }
    const tab = 0.69 * s
    wire.curve(
      [
        [tab, 0.153, 1.21],
        [tab, 0.441, 1.169],
        [tab * 0.9, 0.7, 1.047],
      ],
      0.036,
      orange
    )
    wire.line([s * 0.82, 0.48, 0.96], [s * 0.51, 0.47, 1.163], 0.012, iron)
  }
  a.box([0, 0.196, 0.4], [1.26, 0.08, 1.72], 0x694022, 0.04)
  for (let j = 0; j < 8; j++)
    a.box([-0.216, 0.273, 0.97 - j * 0.148], [0.518, 0.127, 0.174], j % 2 ? 0x914527 : 0xa4542b, 0.055)
  a.ball([-0.22, 0.352, -0.13], [0.23, 0.12, 0.132], 0xd78a4a)
  a.line([0.27, 0.227, 0.81], [0.27, 0.43, 0.81], 0.078, 0x2e404a, 0.067, 12)
  a.line([0.27, 0.428, 0.81], [0.27, 0.454, 0.81], 0.059, 0xbbb3a2)
  a.line([0, 1.273, 0.57], [0, 0.883, 0.6], 0.009, iron)
  a.line([0, 0.893, 0.6], [0, 0.834, 0.6], 0.1, iron, 0.117, 16)
  lamp.line([0, 0.71, 0.6], [0, 0.84, 0.6], 0.079, 0xffeab7, 0.08, 16)
  a.line([0, 0.7, 0.6], [0, 0.719, 0.6], 0.088, iron, 0.09, 12)
  for (let s of [-1, 1]) a.line([s * 0.082, 0.715, 0.6], [s * 0.082, 0.85, 0.6], 0.005, basalt)
  g.add(beacon(0, 0.78, 0.73, 2.25))
  g.add(beacon(0, 0.53, 1.1, 1.29))
  made(g, a)
  made(g, wire)
  made(g, lamp, lightPlastic)
  return contact(g, 4.4, 4.4)
}
function shelter() {
  const g = new T.Group(),
    walls = new Cut(),
    frame = new Cut(),
    lit = new Cut(),
    rand = rng(6673)
  walls.box([0, 0.72, 0], [4.43, 3.01, 3.36], 0x544842)
  for (let j = 0; j < 10; j++) {
    for (let i = 0; i < 8; i++) {
      const x = -2.046 + i * 0.558 + (j % 2 ? 0.107 : 0)
      walls.box(
        [x, 0.275 * j - 0.21, 1.672],
        [0.547, 0.264, 0.174 + rand() * 0.11],
        rand() < 0.48 ? 0x776e60 : 0x665e52,
        0.028
      )
    }
  }
  for (const sign of [-1, 1]) {
    const angle = -sign * 0.59
    frame.box([sign * 1.25, 3.08, 0], [3.28, 0.19, 4.12], iron, 0, [0, 0, angle])
    frame.box([sign * 1.25, 3.203, 0], [3.3, 0.105, 4.17], 0xe0e5e2, 0, [0, 0, angle])
    frame.box([sign * 2.21, 1.07, 1.834], [0.153, 2.58, 0.17], birch)
    frame.box([sign * 1.45, 1.27, 1.88], [1.09, 1.1, 0.15], 0x362925)
    lit.box([sign * 1.45, 1.3, 1.97], [0.842, 0.838, 0.05], 0xffcd71)
    frame.box([sign * 1.45, 1.27, 2.01], [0.063, 0.95, 0.07], 0x443026)
    frame.box([sign * 1.45, 1.27, 2.01], [0.963, 0.061, 0.07], 0x443026)
    g.add(beacon(sign * 1.45, 1.34, 2.17, 2.6))
  }
  for (let j = 0; j < 9; j++) walls.box([0, 2.43 + 0.162 * j, 0], [4.45 - j * 0.48, 0.16, 3.48], 0x563929)
  frame.box([0, 1.045, 1.904], [1.23, 2.18, 0.198], 0x25191a)
  for (let j = 0; j < 6; j++) frame.box([0.178 * j - 0.445, 1.01, 2.022], [0.17, 2.04, 0.09], 0x9c3720)
  frame.box([0.32, 1.03, 2.125], [0.125, 0.048, 0.092], 0xb6a176)
  frame.box([-1.48, 3.34, -0.46], [0.4, 1.84, 0.46], basalt)
  for (let i = 0; i < 3; i++)
    frame.box([0, 0.156 - i * 0.11, 2.18 + 0.24 * i], [1.67, 0.136, 0.396], 0x5e6463)
  made(g, walls, masonry)
  made(g, frame, timber)
  made(g, lit, lightPlastic)
  return contact(g, 8.3, 7.4)
}
function flag(kind = 0) {
  const g = new T.Group(),
    a = new Cut(),
    l = new Cut()
  a.line([0, -0.41, 0], [0, 2.006, 0], 0.043, basalt, 0.031, 10)
  for (let i = 0; i < 7; i++)
    a.line([0, 0.12 + i * 0.246, 0], [0, 0.241 + i * 0.246, 0], 0.045, i % 2 ? 0xe35625 : 0xc8d3d1)
  a.box([0, 1.93, 0], [0.25, 0.087, 0.25], iron, 0.025)
  a.box([0, 1.655, 0], [0.226, 0.07, 0.213], iron, 0.02)
  l.line([0, 1.69, 0], [0, 1.894, 0], 0.099, 0xffdd7b)
  a.curve(
    [
      [0, 1.52, 0],
      [0.27, 1.49, 0.07],
      [0.61, 1.57, -0.06],
      [0.96, 1.46, 0],
    ],
    0.061,
    orange
  )
  if (kind === 2) {
    a.line([2, -0.4, 0.6], [2, 1.12, 0.6], 0.058, basalt)
    a.curve(
      [
        [0, 1.07, 0],
        [1, 0.71, 0.31],
        [2, 1.09, 0.6],
      ],
      0.025,
      safety
    )
  }
  if (kind === 3) {
    a.box([0.47, 0.29, 0], [0.87, 0.59, 0.72], birch, 0.035)
    a.line([0.46, 0.572, 0], [0.46, 0.89, 0], 0.17, 0xb7401b)
    a.box([0.46, 0.918, 0], [0.31, 0.042, 0.31], iron, 0.017)
  }
  made(g, a)
  made(g, l, lightPlastic)
  g.add(beacon(0, 1.8, 0, 2.14))
  return contact(g, 0.73, 0.86)
}
function crate() {
  const g = new T.Group(),
    cut = new Cut()
  cut.box([0, 0.28, 0], [0.88, 0.68, 0.55], 0x885d2e, 0.04)
  cut.box([0, 0.62, 0], [0.912, 0.084, 0.568], 0xad7943, 0.024)
  for (const s of [-1, 1]) cut.box([s * 0.284, 0.285, 0], [0.059, 0.752, 0.574], basalt, 0.021)
  cut.box([0, 0.46, 0.286], [0.138, 0.145, 0.031], 0xb6ada1, 0.019)
  made(g, cut, timber)
  return contact(g, 1.64, 1.46)
}
function pool(pal: Palette) {
  const g = new T.Group(),
    geo = new T.CircleGeometry(1, 66)
  geo.rotateX(-Math.PI / 2)
  const mat = new T.ShaderMaterial({
    uniforms: pal.u,
    vertexShader: `varying vec3 v;varying vec2 t;
      void main(){vec4 w=modelMatrix*vec4(position,1.);v=w.xyz;t=uv;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `varying vec3 v;varying vec2 t;
    uniform float uTime,uDay,uDensity;uniform vec3 uAir;
    uniform sampler2D clouds;
    void main(){
      vec3 r=normalize(v-cameraPosition);
      float w=.007*sin(v.x*5.+v.z*2.+uTime*1.7)+.003*sin(v.z*13.-uTime*2.2+v.x*15.);
      vec3 refl=texture2D(clouds,vec2(.54+atan(r.x,-r.z)*.173,.43+abs(r.y)*.26+w)).rgb;
      float fresnel=pow(1.-abs(r.y),3.);
      vec3 water=mix(vec3(.044,.236,.244),vec3(.19,.54,.52),length(t-.5)*2.);
      water=mix(water,refl,.16+.53*fresnel)+w*1.3;
      float dist=length(v-cameraPosition);
      gl_FragColor=vec4(mix(uAir,water*(.18+.82*uDay),exp(-dist*uDensity)),1.);
    }`,
  })
  const mesh = new T.Mesh(geo, mat)
  mesh.scale.set(1.68, 1, 3.9)
  g.add(mesh)
  return g
}
export class Places {
  group = new T.Group()

  active = new Map<string, T.Group>()
  private lastKey = ''
  constructor(private pal: Palette) {}
  update(d: number, mode: Mode, r: Run | undefined, posts: Post[] = []) {
    const key = [mode, Math.floor(d / 9), r?.camp, posts.map((p) => p.kind + '-' + p.d).join()].join('/')
    if (this.lastKey === key) return
    this.lastKey = key
    const wanted = new Set<string>()
    const show = (id: string, dist: number, x: number, create: () => T.Group, y?: number) => {
      if (Math.abs(dist - d) > 95) return
      wanted.add(id)
      if (this.active.has(id)) return
      const model = create()
      model.position.set(center(dist) + x, y ?? height(x, dist), -dist)
      this.group.add(model)
      this.active.set(id, model)
    }
    if (mode) {
      const end = MODES[mode].start + MODES[mode].length
      show(
        'goal' + mode,
        mode === 3 ? stormHut : mode === 4 ? rescueSite : end + 1.22,
        mode <= 2 ? 1.43 : 0,
        mode === 4 ? tent : mode === 3 ? shelter : () => flag()
      )
      if (mode === 2 || mode === 3)
        for (let i = 1; i <= 3; i++) show('pole' + mode + i, end - i * 12, (i % 2 ? -1 : 1) * 2, () => flag())
    } else {
      show('lake', lakeD, 24, () => iceLake(this.pal), lakeLevel)
      show('cabin', at(15), 2.69, shelter)
      show('finish', LENGTH + 4.65, 0, shelter)
      for (const i of [5, 9, 16, 20]) show('tent' + i, at(i), -2.36, tent)
      for (const i of [1, 10]) show('pool' + i, at(i), 2.44, () => pool(this.pal), springY(at(i)))
      for (const i of [3, 13, 21]) show('supply' + i, at(i), 1.797, crate)
      for (const i of [4, 7, 12, 14, 17, 22]) show('sign' + i, at(i), 1.95, () => flag())
      if (r?.camp) show('basecamp', d + 2.75, r.x, tent)
      for (const p of posts) show('built' + p.i, p.d + 2.17, -1.64, p.kind === 1 ? tent : () => flag(p.kind))
    }
    for (const [id, obj] of this.active)
      if (!wanted.has(id)) {
        release(obj)
        this.active.delete(id)
      }
  }
}
