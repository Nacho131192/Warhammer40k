/** Escenografía del lecho marino: relieve, canales, rocas, pecios, coral y espigones. */
import * as THREE from 'three'
import { dist, pointInPoly, segDist } from '../engine/geometry'
import type { Fuente, GameMap, Vec } from '../engine/types'
import { relief } from '../render/contours'
import { Kit, type P3, type Paint } from './kit'

export const WATER_Y = [-0.6, -0.33, -0.07]
const DEPTH = 0.78
const edge = (p: Vec, poly: Vec[]) => { let d = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segDist(p, poly[j], poly[i])); return d }
/** Altura del suelo donde se apoya una peana. Es solo visual: las reglas son planas. */
export function groundY(m: GameMap, p: Vec): number {
  let y = 0
  for (const t of m.terrain) {
    if (t.kind === 'roca' || t.kind === 'coral' || !pointInPoly(p, t.poly)) continue
    if (t.kind === 'canal') {
      // En el borde del tablero el canal sigue abierto: no cuenta como orilla.
      const open = Math.min(p.x, p.y, m.w - p.x, m.h - p.y), d = edge(p, t.poly), k = Math.min(1, (d >= open - 0.05 ? Math.max(d, inner(p, t.poly, m)) : d) / 1.5)
      y = Math.min(y, -DEPTH * k * k * (3 - 2 * k))
    } else y = t.kind === 'espigon' ? 0.72 : Math.max(y, 0.1)
  }
  return y
}
function inner(p: Vec, poly: Vec[], m: GameMap) {
  let d = Infinity
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[j], b = poly[i], on = (k: 'x' | 'y', v: number) => Math.abs(a[k] - v) < 0.01 && Math.abs(b[k] - v) < 0.01
    if (on('x', 0) || on('y', 0) || on('x', m.w) || on('y', m.h)) continue
    d = Math.min(d, segDist(p, a, b))
  }
  return d
}
function rng(seed: number) { let s = seed | 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

/** Malla del suelo en coordenadas del mundo (centro del tablero en el origen), con uv para la capa táctica. */
export function groundGeometry(m: GameMap): THREE.BufferGeometry {
  const nx = Math.round(m.w * 2), ny = Math.round(m.h * 2), pos: number[] = [], col: number[] = [], uv: number[] = [], idx: number[] = []
  const sand = new THREE.Color('#c9b98a'), olive = new THREE.Color('#93a06c'), silt = new THREE.Color('#7c8a6a'), wet = new THREE.Color('#5d6a58'), c = new THREE.Color(), seed = m.id.length * 13 + m.w
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = { x: (i / nx) * m.w, y: (j / ny) * m.h }, y = groundY({ ...m, terrain: m.terrain.filter(t => t.kind === 'canal') }, p), r = relief(p.x / 13, p.y / 13, seed), fine = relief(p.x / 1.9, p.y / 1.9, seed + 9)
    pos.push(p.x - m.w / 2, y + (y < -0.05 ? 0 : (fine - 0.5) * 0.09), p.y - m.h / 2); uv.push(p.x / m.w, 1 - p.y / m.h)
    c.copy(silt).lerp(olive, THREE.MathUtils.smoothstep(r, 0.3, 0.5)).lerp(sand, THREE.MathUtils.smoothstep(r, 0.48, 0.7)).lerp(wet, Math.min(0.85, -y * 1.3)).multiplyScalar(0.86 + fine * 0.28)
    col.push(c.r, c.g, c.b)
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, d = a + nx + 1; idx.push(a, d, b, b, d, d + 1) }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
export function waterGeometry(m: GameMap): THREE.BufferGeometry | null {
  const canals = m.terrain.filter(t => t.kind === 'canal' && t.poly.length > 2)
  if (!canals.length) return null
  const g = new THREE.ShapeGeometry(canals.map(t => new THREE.Shape(t.poly.map(p => new THREE.Vector2(p.x - m.w / 2, -(p.y - m.h / 2))))))
  g.rotateX(-Math.PI / 2)
  return g
}

const stone: Paint = { c: '#b39a6c', rough: 0.95 }, stone2: Paint = { c: '#94805a', rough: 0.95 }, planks: Paint = { c: '#7b644a', rough: 0.9 }, rusty: Paint = { c: '#8a5138', metal: 0.35, rough: 0.8 }, plateP: Paint = { c: '#737a75', metal: 0.4, rough: 0.7 }
const block: Paint = { c: '#a9a694', rough: 0.95 }, weed: Paint = { c: '#5c7446', rough: 0.95 }
export function sceneryGeometry(m: GameMap, fuentes: Fuente[], detail: number): THREE.BufferGeometry {
  const k = new Kit(detail), R = rng(m.w * 31 + m.id.length), X = (p: Vec, y = 0): P3 => [p.x - m.w / 2, y, p.y - m.h / 2]
  const free = (p: Vec) => !m.terrain.some(t => pointInPoly(p, t.poly))
  for (const t of m.terrain) {
    const c = t.poly.reduce((a, p) => ({ x: a.x + p.x / t.poly.length, y: a.y + p.y / t.poly.length }), { x: 0, y: 0 })
    if (t.kind === 'roca') k.add(rockGeometry(t.poly, c, m, R), stone).ball(weed, [0.5, 0.12, 0.5], X({ x: c.x + 0.4, y: c.y }, 3.05))
    else if (t.kind === 'pecio') wreck(k, t.poly, X, R)
    else if (t.kind === 'espigon') {
      const long = dist(t.poly[0], t.poly[1]) > dist(t.poly[1], t.poly[2]), [a, b, d, e] = long ? t.poly : [t.poly[1], t.poly[2], t.poly[3], t.poly[0]]
      const A = { x: (a.x + e.x) / 2, y: (a.y + e.y) / 2 }, B = { x: (b.x + d.x) / 2, y: (b.y + d.y) / 2 }, L = dist(A, B), W = dist(a, e), yaw = -Math.atan2(B.y - A.y, B.x - A.x), n = Math.round(L / 1.1)
      for (let i = 0; i < n; i++) { const f = (i + 0.5) / n; k.box(i % 3 ? block : stone2, [L / n - 0.06, 0.66 + R() * 0.1, W * 0.94], X({ x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }, 0.33), [0, yaw + (R() - 0.5) * 0.06, 0]) }
      for (const f of [0.03, 0.97]) k.rod(rusty, X({ x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }, 0), X({ x: A.x + (B.x - A.x) * f, y: A.y + (B.y - A.y) * f }, 1.25), 0.12)
    } else if (t.kind === 'coral') {
      const xs = t.poly.map(p => p.x), ys = t.poly.map(p => p.y), hues: Paint[] = [{ c: '#d9826b', rough: 0.8 }, { c: '#c9a24f', rough: 0.8 }, { c: '#6f9c86', rough: 0.8 }, { c: '#e2cfb4', rough: 0.8 }]
      let put = 0
      for (let i = 0; i < 90 && put < 17; i++) {
        const p = { x: Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), y: Math.min(...ys) + R() * (Math.max(...ys) - Math.min(...ys)) }
        if (!pointInPoly(p, t.poly) || edge(p, t.poly) < 0.3 || fuentes.some(f => dist(f.pos, p) < 1.4)) continue
        put++; const h = hues[Math.floor(R() * hues.length)], s = 0.7 + R() * 0.8, [x, , z] = X(p)
        if (put % 3 === 0) k.lathe(h, [[0.3 * s, 0], [0.42 * s, 0.18 * s], [0.34 * s, 0.4 * s], [0, 0.48 * s]], [x, 0, z])
        else if (put % 3 === 1) for (let b = 0; b < 5; b++) { const a = b * 1.257 + R(); k.tube(h, [[x, 0, z], [x + Math.cos(a) * 0.2 * s, 0.5 * s, z + Math.sin(a) * 0.2 * s], [x + Math.cos(a) * 0.42 * s, (0.95 + R() * 0.4) * s, z + Math.sin(a) * 0.42 * s]], 0.09 * s, 0.035 * s) }
        else { const a = R() * 3; for (let b = -2; b <= 2; b++) k.rod(h, [x, 0.05, z], [x + Math.cos(a) * b * 0.24 * s, (1.25 - Math.abs(b) * 0.2) * s, z + Math.sin(a) * b * 0.24 * s], 0.05 * s, 0.025 * s, 5) }
      }
      for (let i = 0; i < t.poly.length; i++) { const p = t.poly[i]; k.ball(stone2, [0.35, 0.16, 0.3], X(p, 0.03), [0, R() * 3, 0]) }
    }
  }
  for (const f of fuentes) {
    const [x, , z] = X(f.pos), y = groundY(m, f.pos)
    k.ring(block, 0.86, 0.13, [x, y + 0.08, z], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 8; i++) { const a = i * 0.785; k.box(stone2, [0.26, 0.2, 0.2], [x + Math.cos(a) * 0.98, y + 0.1, z + Math.sin(a) * 0.98], [0, -a, 0]) }
    k.rod({ c: '#4a5256', metal: 0.7, rough: 0.5 }, [x, y, z], [x, y + 2.7, z], 0.07, 0.05).ring({ c: '#c8963c', metal: 0.9, rough: 0.35 }, 0.2, 0.035, [x, y + 2.72, z], [Math.PI / 2, 0, 0])
  }
  for (let i = 0; i < 150 * detail; i++) {
    const p = { x: R() * m.w, y: R() * m.h }
    if (!free(p)) continue
    const s = 0.06 + R() * 0.15, at = X(p, 0.02), r = R()
    if (r < 0.7) k.ball(r < 0.35 ? stone : stone2, [s * 1.4, s * 0.8, s], at, [0, R() * 3, 0])
    else if (r < 0.86) for (let b = 0; b < 4; b++) k.rod(weed, at, [at[0] + (R() - 0.5) * 0.3, 0.25 + R() * 0.25, at[2] + (R() - 0.5) * 0.3], 0.025, 0.008, 4)
    else for (let b = 0; b < 5; b++) { const a = b * 1.257; k.rod({ c: '#cf6f52', rough: 0.8 }, at, [at[0] + Math.cos(a) * 0.2, 0.03, at[2] + Math.sin(a) * 0.2], 0.05, 0.015, 4) }
  }
  return k.build()
}
function rockGeometry(poly: Vec[], c: Vec, m: GameMap, R: () => number): THREE.BufferGeometry {
  const pts: Vec[] = []
  poly.forEach((p, i) => { const q = poly[(i + 1) % poly.length]; for (let k = 0; k < 3; k++) pts.push({ x: p.x + ((q.x - p.x) * k) / 3, y: p.y + ((q.y - p.y) * k) / 3 }) })
  const levels: [number, number][] = [[1, -0.1], [0.97, 0.7], [0.84, 1.0], [0.82, 1.9], [0.62, 2.2], [0.56, 3.0], [0, 3.15]], pos: number[] = []
  const rows = levels.map(([k, y], l) => pts.map(p => { const j = l === 0 || k === 0 ? 1 : 0.92 + R() * 0.12; return [c.x + (p.x - c.x) * k * j - m.w / 2, y + (l && k ? (R() - 0.5) * 0.25 : 0), c.y + (p.y - c.y) * k * j - m.h / 2] }))
  for (let l = 0; l < rows.length - 1; l++) for (let i = 0; i < pts.length; i++) { const n = (i + 1) % pts.length, a = rows[l][i], b = rows[l][n], d = rows[l + 1][i], e = rows[l + 1][n]; pos.push(...a, ...d, ...b, ...b, ...d, ...e) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals()
  return g
}
/** Casco partido: suelo transitable, cuadernas y planchas desiguales en los costados. */
function wreck(k: Kit, q: Vec[], X: (p: Vec, y?: number) => P3, R: () => number) {
  const long = dist(q[0], q[1]) >= dist(q[1], q[2]), [a, b, , d] = long ? q : [q[1], q[2], q[3], q[0]], L = dist(a, b), W = dist(a, d), yaw = -Math.atan2(b.y - a.y, b.x - a.x)
  const P = (u: number, v: number): Vec => ({ x: a.x + (b.x - a.x) * u + (d.x - a.x) * v, y: a.y + (b.y - a.y) * u + (d.y - a.y) * v })
  const n = Math.round(W / 0.5)
  for (let i = 0; i < n; i++) k.box(i % 2 ? planks : { ...planks, c: '#6b563f' }, [L * (0.9 + R() * 0.08), 0.08, W / n - 0.05], X(P(0.5, (i + 0.5) / n), 0.05), [0, yaw, 0])
  const ribs = Math.round(L / 1.35)
  for (let i = 0; i <= ribs; i++) for (const s of [0, 1]) {
    const u = 0.02 + (i / ribs) * 0.96, h = 1.5 + 1.5 * Math.sin(u * 2.6 + 0.5) + R() * 0.5, e = (v: number) => P(u, s ? 1 - v : v)
    k.rod(rusty, X(e(0.03), 0), X(e(-0.005), h * 0.6), 0.11, 0.09, 5).rod(rusty, X(e(-0.005), h * 0.6), X(e(0.06), h), 0.09, 0.05, 5)
    if (i < ribs && R() < 0.72) { const f = P(u + 0.48 / ribs, s ? 0.99 : 0.01), H = h * (0.35 + R() * 0.4); k.box(R() < 0.4 ? rusty : plateP, [L / ribs - 0.06, H, 0.07], X(f, H / 2), [s ? 0.05 : -0.05, yaw, 0]) }
  }
  k.rod(rusty, X(P(0.99, 0.5), 0), X(P(1, 0.5), 3.3), 0.17, 0.1, 6).rod(planks, X(P(0.3, 0.22), 0.1), X(P(0.62, 0.05), 2.9), 0.1, 0.06, 6).lathe(plateP, [[0.32, 0], [0.32, 0.55], [0.25, 0.62]], X(P(0.14, 0.2), 0.08))
}
export function slabGeometry(m: GameMap): THREE.BufferGeometry {
  const k = new Kit(1), R = rng(5), layers: [string, number, number][] = [['#8d8059', -0.8, 0.6], ['#6f6a51', -1.3, 0.5], ['#54574a', -1.9, 0.7]]
  layers.forEach(([c, y, h], i) => k.box({ c, rough: 1 }, [m.w + 0.3 + i * 0.7, h, m.h + 0.3 + i * 0.7], [0, y - h / 2 + 0.3, 0]))
  // Marco graduado: cada tramo mide 6″.
  for (const s of [1, -1]) {
    for (let x = 0; x < m.w; x += 6) k.box({ c: (x / 6) % 2 ? '#f0ead8' : '#1d3a45', rough: 0.6 }, [Math.min(6, m.w - x), 0.5, 0.35], [x + Math.min(6, m.w - x) / 2 - m.w / 2, -0.2, s * (m.h / 2 + 0.18)])
    for (let y = 0; y < m.h; y += 6) k.box({ c: (y / 6) % 2 ? '#f0ead8' : '#1d3a45', rough: 0.6 }, [0.35, 0.5, Math.min(6, m.h - y)], [s * (m.w / 2 + 0.18), -0.2, y + Math.min(6, m.h - y) / 2 - m.h / 2])
  }
  for (let i = 0; i < 90; i++) { const a = R() * 6.28, r = 0.4 + R() * 1.6, x = Math.cos(a), z = Math.sin(a), t = Math.min((m.w / 2 + 1.5) / Math.abs(x), (m.h / 2 + 1.5) / Math.abs(z)); k.ball(i % 2 ? stone2 : { c: '#6f6a51', rough: 1 }, [r, r * 0.6, r * 0.8], [x * (t + R() * 3), -2 + R() * 0.3, z * (t + R() * 3)], [0, R() * 3, 0]) }
  return k.build()
}
