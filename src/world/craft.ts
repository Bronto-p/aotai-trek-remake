import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export type V = [number, number, number]
export type Band = [number, number, number, number?, number?]
export const point = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const vec = (p: V) => new T.Vector3(...p)
export const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.83, metalness: 0.03 })
cloth.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 weavePosition;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n weavePosition=position;'
    )
  shader.fragmentShader =
    'varying vec3 weavePosition;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec2 pattern=vec2(weavePosition.x+weavePosition.z*.83,weavePosition.y+weavePosition.z*.7);
    float fiber=sin(pattern.x*2820.)*.5+sin(pattern.y*2310.)*.5;
    float thread=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    diffuseColor.rgb*=.943+.106*thread+.052*fiber;
  `
    )
}
export const hardware = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.4 })
export const lightPlastic = new T.MeshBasicMaterial({ vertexColors: true })
export const tone = (base: number, k: number) => new T.Color(base).multiplyScalar(k).getHex()

// Sew each group of fixed parts into one indexed coloured mesh. Moving joints
// stay separate, so the limb assembly can use a different pose on every step.
export class Cut {
  p: number[] = []
  n: number[] = []
  c: number[] = []
  idx: number[] = []
  add(g: T.BufferGeometry, color: number, pos: V = [0, 0, 0], rot?: V, scale?: V) {
    if (scale) g.scale(...scale)
    if (rot) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)))
    g.translate(...pos)
    const p = g.getAttribute('position'),
      normal = g.getAttribute('normal'),
      offset = this.p.length / 3
    const col = new T.Color(color)
    for (let i = 0; i < p.count; i++) {
      this.p.push(p.getX(i), p.getY(i), p.getZ(i))
      this.n.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      this.c.push(col.r, col.g, col.b)
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.idx.push(offset + g.index.getX(i))
    else for (let i = 0; i < p.count; i++) this.idx.push(offset + i)
    g.dispose()
    return this
  }
  ball(pos: V, radii: V, color: number, rot?: V, quality = 12) {
    return this.add(new T.SphereGeometry(1, quality, Math.max(5, (quality * 2) / 3)), color, pos, rot, radii)
  }
  box(pos: V, size: V, color: number, radius = 0, rot?: V) {
    const g = radius
      ? new RoundedBoxGeometry(size[0], size[1], size[2], 1, radius)
      : new T.BoxGeometry(...size)
    return this.add(g, color, pos, rot)
  }
  line(a: V, b: V, r: number, c: number, top = r, sides = 8) {
    const x = vec(a),
      y = vec(b),
      dir = y.clone().sub(x)
    const g = new T.CylinderGeometry(top, r, dir.length(), sides)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(point(0, 1), dir.normalize()))
    return this.add(g, c, x.lerp(y, 0.5).toArray() as V)
  }
  curve(nodes: V[], r: number, color: number, round = 6) {
    const c = new T.CatmullRomCurve3(nodes.map(vec))
    return this.add(new T.TubeGeometry(c, nodes.length * 2, r, round, false), color)
  }
  loop(pos: V, r: number, width: number, color: number, rot: V = [Math.PI / 2, 0, 0], scale?: V) {
    return this.add(new T.TorusGeometry(r, width, 5, 20), color, pos, rot, scale)
  }
  loft(rings: Band[], color: number, fold = 0, power = 2.38, segments = 18) {
    const g = new T.BufferGeometry(),
      v: number[] = [],
      idx: number[] = []
    const sp = (n: number) => Math.sign(n) * Math.pow(Math.abs(n), 2 / power)
    for (let j = 0; j < rings.length; j++) {
      const [y, w, d, x = 0, z = 0] = rings[j]
      for (let i = 0; i < segments; i++) {
        const a = (2 * Math.PI * i) / segments
        const f =
          1 +
          fold *
            (0.51 * Math.sin(a * 5 + y * 112) +
              0.39 * Math.sin(a * 9 - y * 56) +
              0.24 * Math.cos(a * 3 + y * 180))
        v.push(
          x + sp(Math.cos(a)) * w * f,
          y + w * fold * (0.44 * Math.sin(3 * a + y * 45) + 0.52 * Math.sin(a + y * 16)),
          z + d * sp(Math.sin(a)) * f
        )
        const a0 = j * segments + i,
          a1 = j * segments + ((i + 1) % segments)
        if (j > 0) idx.push(a0 - segments, a0, a1 - segments, a1 - segments, a0, a1)
      }
    }
    const end = (rings.length - 1) * segments
    for (let i = 1; i < segments - 1; i++) idx.push(0, i, i + 1, end, end + i + 1, end + i)
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    return this.add(g, color)
  }
  mesh(mat: T.Material = cloth) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3))
    g.setIndex(this.idx)
    return new T.Mesh(g, mat)
  }
}
export function made(g: T.Group, cut: Cut, mat?: T.Material) {
  const obj = cut.mesh(mat)
  g.add(obj)
  return obj
}
export function shadeSprite() {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')!,
    gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
  gradient.addColorStop(0, 'rgba(12,18,26,0.82)')
  gradient.addColorStop(0.47, 'rgba(11,15,22,0.48)')
  gradient.addColorStop(1, 'rgba(5,9,14,0)')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 128)
  const mat = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(c),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 2
  return mesh
}
export const place = (mesh: T.Object3D, x: number, y: number, z: number) => {
  mesh.position.set(x, y, z)
  return mesh
}
export function release(g: T.Object3D) {
  g.removeFromParent()
  g.traverse((obj) => {
    if (obj instanceof T.Mesh || obj instanceof T.Points || obj instanceof T.Sprite) {
      if (!(obj instanceof T.Sprite)) obj.geometry.dispose()
      if (![cloth, hardware, lightPlastic].includes(obj.material)) {
        obj.material.map?.dispose()
        obj.material.dispose()
      }
    }
  })
}
