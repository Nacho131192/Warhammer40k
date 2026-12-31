/** Escenografía del lecho marino: relieve, canales, rocas, pecios, coral y espigones. */
import * as THREE from 'three'
import { dist, pointInPoly, segDist } from '../engine/geometry'
import type { Fuente, GameMap, Vec } from '../engine/types'
import { relief } from '../render/contours'
import { Kit, NOISE, type P3, type Paint } from './kit'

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
  const sand = new THREE.Color('#8f8468'), olive = new THREE.Color('#5f665a'), silt = new THREE.Color('#474f4d'), wet = new THREE.Color('#262e30'), c = new THREE.Color(), seed = m.id.length * 13 + m.w
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const p = { x: (i / nx) * m.w, y: (j / ny) * m.h }, y = groundY({ ...m, terrain: m.terrain.filter(t => t.kind === 'canal') }, p), r = relief(p.x / 13, p.y / 13, seed), fine = relief(p.x / 1.9, p.y / 1.9, seed + 9)
    pos.push(p.x - m.w / 2, y + (y < -0.05 ? 0 : (fine - 0.5) * 0.09), p.y - m.h / 2); uv.push(p.x / m.w, 1 - p.y / m.h)
    c.copy(silt).lerp(olive, THREE.MathUtils.smoothstep(r, 0.3, 0.5)).lerp(sand, THREE.MathUtils.smoothstep(r, 0.48, 0.7)).lerp(wet, Math.min(0.85, -y * 1.3)).multiplyScalar(0.8 + fine * 0.4)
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

/** Suelo húmedo: grietas, charcos que reflejan el cielo y costra de sal. */
export function groundMaterial(fine: boolean, map: GameMap): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })
  if (!fine) return m
  m.onBeforeCompile = sh => {
    sh.uniforms.uB = { value: new THREE.Vector3(map.w, map.h, map.deploy) }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = position;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; uniform vec3 uB; float gH = .5; float gPud = 0.;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 gp = vec3(vW.x, 0., vW.z); float big = n3(gp * .33 + 4.), mid = n3(gp * 1.5), sml = n3(gp * 6.5);
        float crk = abs(n3(gp * .95 + mid * .5) - .5); crk = smoothstep(.0, .028, crk);
        gPud = smoothstep(.75, .81, big + mid * .1) * step(-.2, vW.y); gH = mid * .5 + sml * .3 + crk * .35;
        diffuseColor.rgb *= mix(.72, 1.18, sml * .5 + mid * .5) * mix(.5, 1., crk);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .49, .45), smoothstep(.66, .8, n3(gp * .8 + 21.)) * sml * .55 * (1. - gPud));
        // Losas de 6″ bajo el barro: las juntas son también la rejilla de medir.
        vec2 bp = vW.xz + uB.xy * .5, gj = abs(fract(bp / 6. + .5) - .5) * 6.; float jd = min(gj.x, gj.y), dry = step(-.2, vW.y);
        float slabM = smoothstep(.5, .6, n3(gp * .17 + 40.) + sml * .1) * dry, jt = 1. - smoothstep(.05, .13, jd), bolt = 1. - smoothstep(.09, .13, length(gj - .5));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.27, .27, .255) * (.7 + .5 * sml) * mix(.75, 1., crk), slabM * .72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .045, .04), jt * mix(.22, .85, slabM) * dry); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .11, .09), bolt * slabM); gH += slabM * .25 - jt * slabM * .6 + bolt * slabM * .4;
        // Pintura gastada que marca las zonas de despliegue.
        float ed = min(bp.x, uB.x - bp.x) - uB.z, worn = smoothstep(.36, .56, n3(gp * 1.7 + 9.) * .7 + sml * .3) * dry * (1. - gPud);
        float pnt = smoothstep(.2, .15, abs(ed)) + smoothstep(.62, .56, abs(ed + 1.15)) * smoothstep(.46, .54, abs(fract((bp.y + ed) / 1.9) - .5) * 2.) * .8;
        diffuseColor.rgb = mix(diffuseColor.rgb, bp.x < uB.x * .5 ? vec3(.5, .035, .2) : vec3(.05, .16, .5), clamp(pnt, 0., 1.) * worn * .72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05, .066, .07), gPud * .8);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(clamp(roughness - gH * .16, .3, 1.), .07, gPud);')
      .replace('#include <normal_fragment_maps>', 'normal = bumpN(normal, -vViewPosition, gH * (1. - gPud), .11);')
  }
  return m
}

const stone: Paint = { c: '#6a675f', rough: 0.9 }, stone2: Paint = { c: '#4d4d49', rough: 0.95 }, planks: Paint = { c: '#4f4030', rough: 0.9 }, rusty: Paint = { c: '#7a3f26', metal: 0.55, rough: 0.75 }, plateP: Paint = { c: '#525a5c', metal: 0.65, rough: 0.6 }
const block: Paint = { c: '#8b887c', rough: 0.9 }, brick: Paint = { c: '#6f5346', rough: 0.92 }, girder: Paint = { c: '#343a3d', metal: 0.8, rough: 0.55 }, weed: Paint = { c: '#3f4f34', rough: 0.95 }, sodium: Paint = { c: '#ffb050', rough: 0.4, glow: 4 }
export function sceneryGeometry(m: GameMap, fuentes: Fuente[], detail: number): THREE.BufferGeometry {
  const k = new Kit({ detail }), R = rng(m.w * 31 + m.id.length), X = (p: Vec, y = 0): P3 => [p.x - m.w / 2, y, p.y - m.h / 2]
  const free = (p: Vec) => !m.terrain.some(t => pointInPoly(p, t.poly))
  for (const t of m.terrain) {
    const c = t.poly.reduce((a, p) => ({ x: a.x + p.x / t.poly.length, y: a.y + p.y / t.poly.length }), { x: 0, y: 0 })
    if (t.kind === 'roca') {
      k.add(rockGeometry(t.poly, c, m, R), stone)
      // Restos de obra anclados a la roca: viguería, tubería y baliza.
      const [x, , z] = X(c); k.rod(girder, [x - 0.5, 2.6, z], [x - 0.5, 5.0, z], 0.1, 0.07, 6).rod(girder, [x + 0.5, 2.6, z + 0.3], [x - 0.5, 4.4, z], 0.06, 0.06, 6).box(girder, [1.3, 0.1, 0.1], [x - 0.1, 4.7, z]).ball(sodium, 0.13, [x + 0.5, 4.6, z])
      k.tube(rusty, [[x + 1.5, 0, z + 0.9], [x + 1.3, 1.5, z + 0.8], [x + 0.6, 2.6, z + 0.5], [x - 0.2, 3.1, z + 0.2]], 0.17, 0.15)
    } else if (t.kind === 'pecio') { if ((t.id.charCodeAt(1) || 0) % 4 === 0) ruin(k, t.poly, X, R); else wreck(k, t.poly, X, R) }
    else if (t.kind === 'espigon') bulwark(k, t.poly, X, R)
    else if (t.kind === 'coral') {
      const xs = t.poly.map(p => p.x), ys = t.poly.map(p => p.y), hues: Paint[] = [{ c: '#7d5a52', rough: 0.85 }, { c: '#8a8474', rough: 0.9 }, { c: '#4b5f5c', rough: 0.8 }, { c: '#a89c88', rough: 0.85 }], tip: Paint = { c: '#58e0c0', rough: 0.4, glow: 1.5 }
      let put = 0
      for (let i = 0; i < 110 && put < 21; i++) {
        const p = { x: Math.min(...xs) + R() * (Math.max(...xs) - Math.min(...xs)), y: Math.min(...ys) + R() * (Math.max(...ys) - Math.min(...ys)) }
        if (!pointInPoly(p, t.poly) || edge(p, t.poly) < 0.3 || fuentes.some(f => dist(f.pos, p) < 1.4)) continue
        put++; const h = hues[Math.floor(R() * hues.length)], s = 0.7 + R() * 0.55, [x, , z] = X(p)
        if (put % 4 === 0) { k.lathe(h, [[0.34 * s, 0], [0.44 * s, 0.2 * s], [0.34 * s, 0.42 * s], [0.12 * s, 0.4 * s]], [x, 0, z]).ball(tip, 0.07 * s, [x, 0.42 * s, z]) }
        else if (put % 4 < 3) for (let b = 0; b < 6; b++) { const a = b * 1.047 + R(), top: P3 = [x + Math.cos(a) * 0.46 * s, (1.0 + R() * 0.55) * s, z + Math.sin(a) * 0.46 * s]; k.rod(h, [x, 0, z], [x + Math.cos(a) * 0.2 * s, 0.5 * s, z + Math.sin(a) * 0.2 * s], 0.1 * s, 0.075 * s, 5).rod(h, [x + Math.cos(a) * 0.2 * s, 0.5 * s, z + Math.sin(a) * 0.2 * s], top, 0.075 * s, 0.025 * s, 5); if (b % 3 === 0) k.ball(tip, 0.045 * s, top) }
        else { const a = R() * 3; for (let b = -3; b <= 3; b++) k.rod(h, [x, 0.05, z], [x + Math.cos(a) * b * 0.2 * s, (1.45 - Math.abs(b) * 0.17) * s, z + Math.sin(a) * b * 0.2 * s], 0.06 * s, 0.022 * s, 5) }
      }
      t.poly.forEach(p => k.ball(stone2, [0.4, 0.18, 0.32], X(p, 0.03), [0, R() * 3, 0]))
    }
  }
  for (const f of fuentes) {
    const [x, , z] = X(f.pos), y = groundY(m, f.pos)
    // Boca de extracción: brocal remachado, válvulas y mástil con baliza.
    k.lathe(girder, [[1.12, 0], [1.12, 0.16], [0.98, 0.26], [0.8, 0.26], [0.74, 0.08]], [x, y, z], [0, 0, 0], 1, 16)
    for (let i = 0; i < 8; i++) { const a = i * 0.785; k.box(i % 2 ? rusty : plateP, [0.34, 0.24, 0.26], [x + Math.cos(a) * 1.08, y + 0.12, z + Math.sin(a) * 1.08], [0, -a, 0]) }
    k.rod(girder, [x, y, z], [x, y + 2.7, z], 0.1, 0.06).ring({ c: '#a87832', metal: 0.95, rough: 0.34 }, 0.24, 0.045, [x, y + 2.72, z], [Math.PI / 2, 0, 0]).ring(rusty, 0.2, 0.04, [x, y + 1.0, z], [Math.PI / 2, 0, 0])
    for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4; k.rod(girder, [x, y + 1.5, z], [x + Math.cos(a) * 0.85, y + 0.2, z + Math.sin(a) * 0.85], 0.035) }
  }
  // Matas secas junto a los obstáculos y restos de chapa y cadena a ras de suelo.
  for (let i = 0; i < 46 * detail; i++) { const p = { x: 1 + R() * (m.w - 2), y: 1 + R() * (m.h - 2) }; if (!free(p) || !m.terrain.some(t => t.kind !== 'canal' && edge(p, t.poly) < 2.4) || fuentes.some(f => dist(f.pos, p) < 1.5)) continue; const at = X(p, 0); for (let b = 0; b < 8; b++) { const a = R() * 6.28, h = 0.35 + R() * 0.55; k.rod({ c: b % 3 ? '#6b5f3e' : '#4a4530', rough: 1 }, at, [at[0] + Math.cos(a) * h * 0.55, h, at[2] + Math.sin(a) * h * 0.55], 0.03, 0.008, 4) } }
  for (let i = 0; i < 26 * detail; i++) { const p = { x: 1 + R() * (m.w - 2), y: 1 + R() * (m.h - 2) }; if (!free(p)) continue; const at = X(p, 0.05), a = R() * 3; if (i % 3) k.box(i % 2 ? rusty : plateP, [0.5 + R() * 0.7, 0.05, 0.3 + R() * 0.4], at, [R() * 0.16, a, R() * 0.16]); else for (let b = 0; b < 6; b++) k.ring(girder, 0.11, 0.03, [at[0] + Math.cos(a) * b * 0.17, 0.05, at[2] + Math.sin(a) * b * 0.17], [b % 2 ? Math.PI / 2 : 0.5, a, 0]) }
  for (let i = 0; i < 190 * detail; i++) {
    const p = { x: R() * m.w, y: R() * m.h }
    if (!free(p)) continue
    const s = 0.06 + R() * 0.15, at = X(p, 0.02), r = R()
    if (r < 0.7) k.ball(r < 0.35 ? stone : stone2, [s * 1.4, s * 0.8, s], at, [0, R() * 3, 0])
    else if (r < 0.86) for (let b = 0; b < 4; b++) k.rod(weed, at, [at[0] + (R() - 0.5) * 0.3, 0.25 + R() * 0.25, at[2] + (R() - 0.5) * 0.3], 0.025, 0.008, 4)
    else for (let b = 0; b < 5; b++) { const a = b * 1.257; k.rod({ c: '#7a4a3c', rough: 0.8 }, at, [at[0] + Math.cos(a) * 0.2, 0.03, at[2] + Math.sin(a) * 0.2], 0.05, 0.015, 4) }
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
type At = (p: Vec, y?: number) => P3
const frame = (q: Vec[]) => {
  const long = dist(q[0], q[1]) >= dist(q[1], q[2]), [a, b, , d] = long ? q : [q[1], q[2], q[3], q[0]]
  return { L: dist(a, b), W: dist(a, d), yaw: -Math.atan2(b.y - a.y, b.x - a.x), P: (u: number, w: number): Vec => ({ x: a.x + (b.x - a.x) * u + (d.x - a.x) * w, y: a.y + (b.y - a.y) * u + (d.y - a.y) * w }) }
}
/** Casco partido: suelo transitable, cuadernas y planchas desiguales en los costados. */
function wreck(k: Kit, q: Vec[], X: At, R: () => number) {
  const { L, W, yaw, P } = frame(q), n = Math.round(W / 0.5)
  for (let i = 0; i < n; i++) k.box(i % 2 ? planks : { ...planks, c: '#40342a' }, [L * (0.9 + R() * 0.08), 0.08, W / n - 0.05], X(P(0.5, (i + 0.5) / n), 0.05), [0, yaw, 0])
  const ribs = Math.round(L / 1.25)
  for (let i = 0; i <= ribs; i++) for (const s of [0, 1]) {
    const u = 0.02 + (i / ribs) * 0.96, h = 1.9 + 1.6 * Math.sin(u * 2.6 + 0.5) + R() * 0.5, e = (w: number) => P(u, s ? 1 - w : w)
    k.rod(rusty, X(e(0.03), 0), X(e(-0.005), h * 0.6), 0.13, 0.1, 6).rod(rusty, X(e(-0.005), h * 0.6), X(e(0.07), h), 0.1, 0.05, 6)
    if (i < ribs && R() < 0.8) { const f = P(u + 0.48 / ribs, s ? 0.99 : 0.01), H = h * (0.4 + R() * 0.45), o = 0.05 * (s ? 1 : -1), pl = X(f, H / 2); k.box(R() < 0.4 ? rusty : plateP, [L / ribs - 0.05, H, 0.08], pl, [o, yaw, 0]); for (const y of [0.15, H - 0.12]) { const A = X(P(u + 0.1 / ribs, s ? 0.995 : 0.005), y), B = X(P(u + 0.9 / ribs, s ? 0.995 : 0.005), y); k.rivets(girder, A, B, 5, 0.05) } }
  }
  // Pasarela elevada y mamparo con ventanas.
  for (const u of [0.62, 0.92]) for (const w of [0.12, 0.34]) k.rod(girder, X(P(u, w), 0), X(P(u, w), 1.9), 0.07, 0.07, 6)
  k.box(plateP, [L * 0.34, 0.08, W * 0.26], X(P(0.77, 0.23), 1.92), [0, yaw, 0]); for (const u of [0.61, 0.69, 0.77, 0.85, 0.93]) k.rod(girder, X(P(u, 0.35), 1.95), X(P(u, 0.35), 2.5), 0.025, 0.025, 4)
  k.rod(girder, X(P(0.6, 0.35), 2.5), X(P(0.94, 0.35), 2.5), 0.03, 0.03, 4).rod(rusty, X(P(0.99, 0.5), 0), X(P(1, 0.5), 3.9), 0.2, 0.12, 6).rod(planks, X(P(0.3, 0.22), 0.1), X(P(0.62, 0.05), 3.1), 0.1, 0.06, 6).lathe(plateP, [[0.36, 0], [0.36, 0.7], [0.27, 0.78]], X(P(0.14, 0.24), 0.08)).ball(sodium, 0.11, X(P(0.93, 0.35), 2.62))
}
/** Sala de bombas en ruinas: muros de ladrillo con arcos apuntados, pilastras, tubería y maquinaria. */
function ruin(k: Kit, q: Vec[], X: At, R: () => number) {
  const { L, W, yaw, P } = frame(q), T = 0.34
  k.box(stone2, [L * 0.98, 0.1, W * 0.98], X(P(0.5, 0.5), 0.05), [0, yaw, 0])
  for (let i = 0; i < 9; i++) k.box(i % 2 ? stone : block, [0.7 + R() * 0.7, 0.05, 0.6 + R() * 0.5], X(P(0.08 + R() * 0.84, 0.1 + R() * 0.8), 0.11), [0, yaw + R(), 0])
  const wall = (A: Vec, B: Vec, bays: number, hs: number[]) => {
    const len = dist(A, B), w = len / bays, ry = -Math.atan2(B.y - A.y, B.x - A.x)
    for (let i = 0; i <= bays; i++) { const t = i / bays, h = Math.max(hs[Math.min(i, bays - 1)], hs[Math.max(0, i - 1)]) + 0.35, p = { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t }; k.box(block, [0.46, h, T + 0.22], X(p, h / 2), [0, ry, 0]).cone(block, 0.3, 0.42, X(p, h + 0.2), [0, ry + 0.785, 0], 4) }
    for (let i = 0; i < bays; i++) {
      const h = hs[i], c = { x: A.x + (B.x - A.x) * (i + 0.5) / bays, y: A.y + (B.y - A.y) * (i + 0.5) / bays }; if (h < 0.5) continue
      const a = w * 0.5, o = w * 0.24, sill = 0.75, spring = 1.7, tip = 2.45
      if (h > 2.6) k.plate(brick, [[-a, 0], [a, 0], [a, h], [a * 0.35, h - 0.25 * R()], [-a * 0.2, h + 0.2 * R()], [-a, h - 0.15], [-a, tip + 0.12], [0, tip + 0.12], [0, tip], [o * 0.7, spring + 0.42], [o, spring], [o, sill], [-o, sill], [-o, spring], [-o * 0.7, spring + 0.42], [-0.01, tip], [-0.01, tip + 0.1], [-a, tip + 0.1]], T, X(c), [0, ry, 0]).box(block, [o * 2.4, 0.12, T + 0.14], X(c, sill), [0, ry, 0]).rod(girder, X(c, sill), X(c, tip - 0.1), 0.03, 0.03, 4)
      else k.plate(brick, [[-a, 0], [a, 0], [a, h * 0.8], [a * 0.4, h], [-a * 0.1, h * 0.72], [-a * 0.6, h * 0.95], [-a, h * 0.7]], T, X(c), [0, ry, 0])
    }
  }
  const bays = Math.max(2, Math.round(L / 2.2)), jag = (n: number, hi: boolean) => Array.from({ length: n }, (_, i) => (hi ? (i === 1 ? 1.5 : 3.1 + R() * 0.6) : i % 2 ? 1.1 + R() * 0.5 : i === n - 1 ? 3.0 : 0.3))
  wall(P(0.02, 0.03), P(0.98, 0.03), bays, jag(bays, true)); wall(P(0.02, 0.97), P(0.98, 0.97), bays, jag(bays, false)); wall(P(0.02, 0.03), P(0.02, 0.97), 2, [3.2, 1.3]); wall(P(0.98, 0.03), P(0.98, 0.97), 2, [1.6, 0.3])
  // Bomba, volante y colectores.
  const u = X(P(0.24, 0.3), 0.1); k.lathe(plateP, [[0.55, 0], [0.55, 0.9], [0.4, 1.15], [0, 1.2]], u).ring(rusty, 0.5, 0.06, [u[0], 0.9, u[2]], [Math.PI / 2, 0, 0]).ring(rusty, 0.34, 0.045, [u[0], 1.45, u[2]], [Math.PI / 2, 0, 0]).rod(girder, [u[0], 1.2, u[2]], [u[0], 1.45, u[2]], 0.05)
  k.tube(rusty, [X(P(0.3, 0.3), 0.5), X(P(0.45, 0.14), 0.6), X(P(0.7, 0.12), 1.4), X(P(0.95, 0.12), 1.5)], 0.17, 0.17).ball(sodium, 0.11, X(P(0.06, 0.12), 2.7))
  for (let i = 0; i < 12; i++) k.box(i % 2 ? brick : block, [0.3 + R() * 0.3, 0.16, 0.2], X(P(0.1 + R() * 0.85, 0.72 + R() * 0.3), 0.14), [R() * 0.4, R() * 3, 0])
}
/** Baluarte bajo: sillares, contrafuertes, chapa atornillada y cadena. */
function bulwark(k: Kit, q: Vec[], X: At, R: () => number) {
  const { L, W, yaw, P } = frame(q), n = Math.max(3, Math.round(L / 1.15))
  for (let i = 0; i < n; i++) k.box(i % 3 ? block : stone, [L / n - 0.05, 0.62 + R() * 0.1, W * 0.92], X(P((i + 0.5) / n, 0.5), 0.33), [0, yaw + (R() - 0.5) * 0.05, 0])
  for (let i = 0; i <= n; i += 2) for (const w of [0.02, 0.98]) k.box(stone, [0.3, 0.86, 0.26], X(P(i / n, w), 0.4), [0, yaw, 0])
  for (let i = 1; i < n; i += 2) { const o = P((i + 0.5) / n, 1.0); k.box(i % 4 === 1 ? rusty : plateP, [L / n - 0.12, 0.5, 0.07], X(o, 0.34), [0, yaw, 0]) }
  for (const u of [0.02, 0.98]) k.rod(girder, X(P(u, 0.5), 0), X(P(u, 0.5), 1.5), 0.12, 0.1, 6).ball(u < 0.5 ? sodium : girder, 0.12, X(P(u, 0.5), 1.58))
}
/** Bloque del tablero con su marco graduado y las rocas del foso. */
export function slabGeometry(m: GameMap): THREE.BufferGeometry {
  const k = new Kit({ detail: 1 }), R = rng(5), layers: [string, number, number][] = [['#4b463a', -0.8, 0.6], ['#3a3932', -1.3, 0.5], ['#2b2d2a', -1.9, 0.7]]
  layers.forEach(([c, y, h], i) => k.box({ c, rough: 1 }, [m.w + 0.3 + i * 0.7, h, m.h + 0.3 + i * 0.7], [0, y - h / 2 + 0.3, 0]))
  // Marco graduado: cada tramo mide 6″.
  const A: Paint = { c: '#a87832', metal: 0.9, rough: 0.4 }, B: Paint = { c: '#23292c', metal: 0.7, rough: 0.5 }
  for (const s of [1, -1]) {
    for (let x = 0; x < m.w; x += 6) { const w = Math.min(6, m.w - x); k.box((x / 6) % 2 ? A : B, [w - 0.04, 0.5, 0.42], [x + w / 2 - m.w / 2, -0.2, s * (m.h / 2 + 0.21)]) }
    for (let y = 0; y < m.h; y += 6) { const h = Math.min(6, m.h - y); k.box((y / 6) % 2 ? A : B, [0.42, 0.5, h - 0.04], [s * (m.w / 2 + 0.21), -0.2, y + h / 2 - m.h / 2]) }
    for (const t of [1, -1]) k.lathe(B, [[0.6, 0], [0.6, 0.5], [0.42, 0.66], [0, 0.7]], [s * (m.w / 2 + 0.2), -0.35, t * (m.h / 2 + 0.2)], [0, 0, 0], 1, 8)
  }
  for (let i = 0; i < 100; i++) { const a = R() * 6.28, r = 0.4 + R() * 1.7, x = Math.cos(a), z = Math.sin(a), t = Math.min((m.w / 2 + 1.7) / Math.abs(x), (m.h / 2 + 1.7) / Math.abs(z)); k.ball(i % 2 ? stone2 : { c: '#3b3c38', rough: 1 }, [r, r * 0.6, r * 0.8], [x * (t + R() * 4), -2 + R() * 0.3, z * (t + R() * 4)], [0, R() * 3, 0]) }
  // Cables y chatarra entre las rocas del foso.
  for (let i = 0; i < 14; i++) { const a = i * 0.45 + 0.2, x = Math.cos(a), z = Math.sin(a), t = Math.min((m.w / 2 + 1) / Math.abs(x), (m.h / 2 + 1) / Math.abs(z)), o = t + 2.6, b = a + 0.12; k.tube(i % 2 ? girder : rusty, [[x * t, -0.7, z * t], [x * (t + 1), -1.2, z * (t + 1)], [Math.cos(b) * o, -1.9, Math.sin(b) * o]], 0.12, 0.09); if (i % 3 === 0) k.box(plateP, [1.6, 0.12, 1.1], [x * (t + 2), -1.75, z * (t + 2)], [0.35, a, 0.2]) }
  return k.build()
}
