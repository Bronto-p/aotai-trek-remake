import * as T from 'three'

/** Math.hypot guards against overflow and is several times slower in these loops. */
export const norm = (x: number, y: number, z = 0) => Math.sqrt(x * x + y * y + z * z)
/** Turns a signed distance field into one continuous, smoothly shaded mesh (naive surface nets). */
export interface Clay {
  min: [number, number, number]
  max: [number, number, number]
  cell: number
  distance(x: number, y: number, z: number): number
  color(x: number, y: number, z: number): number
}
export function sculpt({ min, max, cell, distance, color }: Clay) {
  const nx = Math.ceil((max[0] - min[0]) / cell) + 1,
    ny = Math.ceil((max[1] - min[1]) / cell) + 1,
    nz = Math.ceil((max[2] - min[2]) / cell) + 1
  const field = new Float32Array(nx * ny * nz)
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k)
  // Most of the volume is far from the surface. One sample settles such a block.
  const B = 4,
    reach = B * cell * 1.15
  for (let k = 0; k < nz; k += B)
    for (let j = 0; j < ny; j += B)
      for (let i = 0; i < nx; i += B) {
        const v = distance(min[0] + (i + 1.5) * cell, min[1] + (j + 1.5) * cell, min[2] + (k + 1.5) * cell)
        const far = Math.abs(v) > reach
        for (let c = k; c < Math.min(nz, k + B); c++)
          for (let b = j; b < Math.min(ny, j + B); b++)
            for (let a = i; a < Math.min(nx, i + B); a++)
              field[at(a, b, c)] = far ? v : distance(min[0] + a * cell, min[1] + b * cell, min[2] + c * cell)
      }
  const ids = new Int32Array(field.length).fill(-1)
  const p: number[] = [],
    n: number[] = [],
    c: number[] = [],
    idx: number[] = []
  const tone = new T.Color()
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1]
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k)
        let mask = 0
        for (let q = 0; q < 8; q++) if (field[o + corner[q]] < 0) mask |= 1 << q
        if (mask === 0 || mask === 255) continue
        let x = 0,
          y = 0,
          z = 0,
          hits = 0
        for (let a = 0; a < 8; a++)
          for (let axis = 0; axis < 3; axis++) {
            const b = a | (1 << axis)
            if (b === a || !!(mask & (1 << a)) === !!(mask & (1 << b))) continue
            const va = field[o + corner[a]],
              vb = field[o + corner[b]],
              t = va / (va - vb)
            x += (a & 1) + (axis === 0 ? t : 0)
            y += ((a >> 1) & 1) + (axis === 1 ? t : 0)
            z += ((a >> 2) & 1) + (axis === 2 ? t : 0)
            hits++
          }
        let X = min[0] + (i + x / hits) * cell,
          Y = min[1] + (j + y / hits) * cell,
          Z = min[2] + (k + z / hits) * cell
        const e = cell * 0.35
        const gx = distance(X + e, Y, Z) - distance(X - e, Y, Z),
          gy = distance(X, Y + e, Z) - distance(X, Y - e, Z),
          gz = distance(X, Y, Z + e) - distance(X, Y, Z - e)
        const l = norm(gx, gy, gz) || 1
        const off = Math.max(-cell, Math.min(cell, distance(X, Y, Z)))
        X -= (gx / l) * off
        Y -= (gy / l) * off
        Z -= (gz / l) * off
        ids[o] = p.length / 3
        p.push(X, Y, Z)
        n.push(gx / l, gy / l, gz / l)
        tone.set(color(X, Y, Z))
        c.push(tone.r, tone.g, tone.b)
      }
  const steps = [1, nx, nx * ny]
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k)
        const inside = field[o] < 0
        for (let axis = 0; axis < 3; axis++) {
          if (inside === field[o + steps[axis]] < 0) continue
          const u = steps[(axis + 1) % 3],
            v = steps[(axis + 2) % 3]
          const a = ids[o - u - v],
            b = ids[o - v],
            d = ids[o - u],
            e = ids[o]
          if (a < 0 || b < 0 || d < 0 || e < 0) continue
          if (inside) idx.push(a, b, e, a, e, d)
          else idx.push(a, e, b, a, d, e)
        }
      }
  return { p, n, c, idx }
}
export const blend = (a: number, b: number, k: number) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k
  return Math.min(a, b) - h * h * k * 0.25
}
/** Capsule with a different radius at either end. */
export function capsule(
  x: number,
  y: number,
  z: number,
  a: readonly number[],
  b: readonly number[],
  ra: number,
  rb: number
) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const px = x - a[0],
    py = y - a[1],
    pz = z - a[2]
  const t = Math.max(0, Math.min(1, (px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz)))
  return norm(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t)
}
export function slab(x: number, y: number, z: number, hx: number, hy: number, hz: number, r: number) {
  const a = Math.abs(x) - hx + r,
    b = Math.abs(y) - hy + r,
    c = Math.abs(z) - hz + r
  return norm(Math.max(a, 0), Math.max(b, 0), Math.max(c, 0)) + Math.min(Math.max(a, b, c), 0) - r
}
