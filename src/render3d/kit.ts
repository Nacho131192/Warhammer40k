/** Caja de piezas para modelar por código. Color y material PBR por vértice; torretas como partes articuladas. */
import * as THREE from 'three'
import { BONE, BONES, type BoneId } from './bones'
import { DETAIL_GLSL } from './detail'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export interface Paint { c: string; metal?: number; rough?: number; glow?: number }
export type P3 = [number, number, number]
export interface Part { geo: THREE.BufferGeometry; pivot: P3 }
export interface Model { body: THREE.BufferGeometry; aims: Part[]; height: number; triangles: number; /** Altura de los ojos, si el modelo la conoce. */ eye?: number }
export interface KitOptions { detail?: number; /** Radio mínimo: las piezas menores se omiten en los LOD lejanos. */ min?: number; /** Esquema de color: hexadecimal original → nuevo. */ livery?: Record<string, string>; /** Variante de pose: 0, 1 o 2. */ pose?: number }
const v = (p: P3) => new THREE.Vector3(...p)

/** Caja con aristas achaflanadas. El chaflán se marca para pintar el desgaste. */
function chamfer([a, b, c]: P3): THREE.BufferGeometry {
  const h = [a / 2, b / 2, c / 2], e = Math.min(0.045, Math.min(a, b, c) * 0.16), pos: number[] = [], edge: number[] = []
  const P = (s: number[], ax: number) => new THREE.Vector3(...([0, 1, 2].map(i => s[i] * (i === ax ? h[i] : h[i] - e)) as P3))
  const tri = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, w: number) => {
    const n = q.clone().sub(p).cross(r.clone().sub(p)), out = n.dot(p.clone().add(q).add(r)) >= 0
    for (const x of out ? [p, q, r] : [p, r, q]) { pos.push(x.x, x.y, x.z); edge.push(w) }
  }
  const quad = (p: THREE.Vector3, q: THREE.Vector3, r: THREE.Vector3, s: THREE.Vector3, w: number) => { tri(p, q, r, w); tri(p, r, s, w) }
  const S = [-1, 1]
  for (let ax = 0; ax < 3; ax++) {
    const i = (ax + 1) % 3, j = (ax + 2) % 3, mk = (x: number, y: number, z: number) => { const s = [0, 0, 0]; s[ax] = x; s[i] = y; s[j] = z; return s }
    for (const x of S) quad(P(mk(x, -1, -1), ax), P(mk(x, 1, -1), ax), P(mk(x, 1, 1), ax), P(mk(x, -1, 1), ax), 0)
    for (const y of S) for (const z of S) quad(P(mk(-1, y, z), i), P(mk(1, y, z), i), P(mk(1, y, z), j), P(mk(-1, y, z), j), 1)
  }
  for (const x of S) for (const y of S) for (const z of S) tri(P([x, y, z], 0), P([x, y, z], 1), P([x, y, z], 2), 1)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new THREE.Float32BufferAttribute(edge, 1)); g.computeVertexNormals()
  return g
}

export class Kit {
  private main: THREE.BufferGeometry[] = []
  private aims: { parts: THREE.BufferGeometry[]; pivot: P3 }[] = []
  private cur = this.main
  /** Hueso de las piezas siguientes. `w` es el peso fijo; con `free` se calcula por distancia (telas y tentáculos). */
  private rig: { id: BoneId; a: P3; b: P3; w: number; free?: { sway: number; from: P3 | number; len: number } } = { id: 0, a: [0, 0, 0], b: [0, 0, 0], w: 0 }
  private hipY = 0.7
  private detail: number; private min: number; private livery: Record<string, string>
  readonly pose: number
  constructor(o: KitOptions = {}) { this.pose = o.pose ?? 0; this.detail = o.detail ?? 1; this.min = o.min ?? 0; this.livery = o.livery ?? {} }
  bone(id: BoneId, a: P3, b: P3 = [0, 0, 0], w = 0) { this.rig = { id, a, b, w }; return this }
  /** Tronco y lo que carga. */
  upper(y: number) { this.hipY = y; return this.bone(BONE.torso, [0, y, 0]) }
  headBone(neck: P3) { return this.bone(BONE.cabeza, neck) }
  /** Arma a dos manos: brazos y arma giran juntos sobre los hombros. */
  twoHands(shoulder: P3) { return this.bone(BONE.arma, shoulder, [0, this.hipY, 0]) }
  /** Lo que lleva una mano sigue al antebrazo de ese lado. */
  private hands: Partial<Record<1 | -1, { a: P3; b: P3 }>> = {}
  arms(side: 1 | -1, shoulder: P3, elbow: P3) { this.hands[side] = { a: shoulder, b: elbow }; return this }
  hold(side: 1 | -1) { const h = this.hands[side]; return h && this.rig.id !== BONE.arma ? this.bone(side > 0 ? BONE.brazoI : BONE.brazoD, h.a, h.b, 1) : this }
  release() { return this.rig.id === BONE.arma ? this : this.upper(this.hipY) }
  get gripped() { return this.rig.id === BONE.arma }
  /** Tela sujeta en `top` y libre a `len` (negativo: libre por arriba). Sobre un tronco se mueve con él. */
  flutter(sway: number, top: number, len: number) { const on = this.rig.id !== 0; this.rig = { id: on ? BONE.tela : BONE.vela, a: [0, top, 0], b: [0, this.hipY, 0], w: 0, free: { sway, from: top, len } }; return this }
  still() { return this.bone(BONE.fijo, [0, 0, 0]) }
  private seg(n: number) { return Math.max(4, Math.round(n * this.detail)) }
  /** Desde aquí y hasta `end`, las piezas forman una parte que gira sobre `pivot` para apuntar. */
  part(pivot: P3) { this.still(); this.aims.push({ parts: [], pivot }); this.cur = this.aims[this.aims.length - 1].parts; return this }
  end() { this.cur = this.main; return this }

  add(g: THREE.BufferGeometry, m: Paint, at: P3 = [0, 0, 0], rot: P3 = [0, 0, 0], scale: P3 | number = 1) {
    const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : v(scale)
    return this.put(g, m, new THREE.Matrix4().compose(v(at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), s))
  }
  private put(g: THREE.BufferGeometry, m: Paint, mat: THREE.Matrix4) {
    const q = g.index ? g.toNonIndexed() : g
    q.applyMatrix4(mat)
    if (this.min) { q.computeBoundingSphere(); if (q.boundingSphere!.radius < this.min) { q.dispose(); return this } }
    const e = q.attributes.edge as THREE.BufferAttribute | undefined
    const n = q.attributes.position.count, col = new Float32Array(n * 3), pbr = new Float32Array(n * 4), c = new THREE.Color(this.livery[m.c] ?? m.c)
    for (let i = 0; i < n; i++) { col.set([c.r, c.g, c.b], i * 3); pbr.set([m.metal ?? 0, m.rough ?? 0.75, m.glow ?? 0, e ? e.getX(i) : 0], i * 4) }
    for (const k of Object.keys(q.attributes)) if (k !== 'position' && k !== 'normal') q.deleteAttribute(k)
    q.setAttribute('color', new THREE.BufferAttribute(col, 3)); q.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4))
    const r = this.rig, P = q.attributes.position, ra = new Float32Array(n * 4), rb = new Float32Array(n * 4), own = g.userData.weights as Float32Array | undefined
    for (let i = 0; i < n; i++) {
      let w = own ? own[i] : r.w
      if (r.free) { const f = r.free; w = f.sway * Math.max(0, Math.min(1, typeof f.from === 'number' ? (f.from - P.getY(i)) / f.len : Math.hypot(P.getX(i) - f.from[0], P.getY(i) - f.from[1], P.getZ(i) - f.from[2]) / f.len)) }
      ra.set([...r.a, r.id], i * 4); rb.set([...r.b, w], i * 4)
    }
    q.setAttribute('rigA', new THREE.BufferAttribute(ra, 4)); q.setAttribute('rigB', new THREE.BufferAttribute(rb, 4))
    this.cur.push(q)
    return this
  }
  box(m: Paint, size: P3, at: P3, rot: P3 = [0, 0, 0]) { return this.add(this.detail < 0.7 ? new THREE.BoxGeometry(...size) : chamfer(size), m, at, rot) }
  ball(m: Paint, r: number | P3, at: P3, rot: P3 = [0, 0, 0]) { return this.add(new THREE.SphereGeometry(1, this.seg(12), this.seg(8)), m, at, rot, r) }
  cone(m: Paint, r: number, h: number, at: P3, rot: P3 = [0, 0, 0], sides = 10) { return this.add(new THREE.ConeGeometry(r, h, this.seg(sides)), m, at, rot) }
  ring(m: Paint, r: number, t: number, at: P3, rot: P3 = [0, 0, 0]) { return this.add(new THREE.TorusGeometry(r, t, this.seg(6), this.seg(16)), m, at, rot) }
  /** Cilindro o cono truncado entre dos puntos. */
  rod(m: Paint, a: P3, b: P3, r1: number, r2 = r1, sides = 8) {
    const A = v(a), B = v(b), d = B.clone().sub(A), L = d.length() || 1e-3
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())
    return this.put(new THREE.CylinderGeometry(r2, r1, L, this.seg(sides)), m, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)))
  }
  /** Miembro con volumen: grueso en el centro, como un músculo o una manga llena. */
  muscle(m: Paint, a: P3, b: P3, ra: number, rm: number, rb: number, sides = 10) {
    const A = v(a), B = v(b), d = B.clone().sub(A), L = d.length() || 1e-3, q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), R = [[0, -0.06], [ra * 0.8, -0.03], [ra, 0.06], [(ra + rm) / 2 + rm * 0.06, 0.24], [rm, 0.42], [(rm + rb) / 2, 0.7], [rb, 0.94], [rb * 0.8, 1.03], [0, 1.05]]
    return this.put(new THREE.LatheGeometry(R.map(([r, t]) => new THREE.Vector2(r, t * L)), this.seg(sides)), m, new THREE.Matrix4().compose(A, q, new THREE.Vector3(1, 1, 1)))
  }
  /** Brazo o pierna de una sola piel, de `a` a `c` pasando por la articulación `b`. El peso cambia poco a poco para que doble como carne. */
  bend2(m: Paint, a: P3, b: P3, c: P3, radii: [number, number][], sides = 12) {
    const A = v(a), B = v(b), C = v(c), L1 = A.distanceTo(B), L2 = B.distanceTo(C), L = L1 + L2, soft = Math.min(L1, L2) * 0.3, n = this.seg(sides), rows = this.seg(20), pos: number[] = [], idx: number[] = [], ws: number[] = [], up = new THREE.Vector3(0, 0, 1)
    const at = (d: number) => { if (d < L1 - soft) return A.clone().lerp(B, d / L1); if (d > L1 + soft) return B.clone().lerp(C, (d - L1) / L2); const t = (d - L1 + soft) / (2 * soft), p = A.clone().lerp(B, 1 - soft / L1), q = B.clone().lerp(C, soft / L2); return p.multiplyScalar((1 - t) ** 2).addScaledVector(B, 2 * t * (1 - t)).addScaledVector(q, t * t) }
    const rad = (t: number) => { let i = 1; while (i < radii.length - 1 && radii[i][0] < t) i++; const [t0, r0] = radii[i - 1], [t1, r1] = radii[i], k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), s = k * k * (3 - 2 * k); return r0 + (r1 - r0) * s }
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, d = t * L, p = at(d), T = at(Math.min(L, d + 0.01)).sub(at(Math.max(0, d - 0.01))).normalize(), X = new THREE.Vector3().crossVectors(up, T).normalize(), Z = new THREE.Vector3().crossVectors(T, X), r = rad(t), k = Math.max(0, Math.min(1, (d - L1 + soft) / (2 * soft)))
      for (let i = 0; i <= n; i++) { const q = (i / n) * Math.PI * 2; pos.push(p.x + (X.x * Math.cos(q) + Z.x * Math.sin(q)) * r, p.y + (X.y * Math.cos(q) + Z.y * Math.sin(q)) * r, p.z + (X.z * Math.cos(q) + Z.z * Math.sin(q)) * r); ws.push(k * k * (3 - 2 * k)) }
    }
    for (let j = 0; j < rows; j++) for (let i = 0; i < n; i++) { const p = j * (n + 1) + i, q = p + n + 1; idx.push(p, p + 1, q, p + 1, q + 1, q) }
    for (const [j, flip] of [[0, false], [rows, true]] as const) { const e = pos.length / 3, p = j ? C : A; pos.push(p.x, p.y, p.z); ws.push(j ? 1 : 0); for (let i = 0; i < n; i++) { const o = j * (n + 1) + i; if (flip) idx.push(o, o + 1, e); else idx.push(o + 1, o, e) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    // La orientación depende del sentido del miembro: se corrige mirando hacia fuera.
    const N = g.attributes.normal, mid = at(L * 0.25), i0 = Math.round(rows * 0.25) * (n + 1), out = new THREE.Vector3(pos[i0 * 3], pos[i0 * 3 + 1], pos[i0 * 3 + 2]).sub(mid)
    if (out.x * N.getX(i0) + out.y * N.getY(i0) + out.z * N.getZ(i0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals() }
    g.userData.weights = new Float32Array(idx.map(i => ws[i]))
    return this.put(g, m, new THREE.Matrix4())
  }
  /** Superficie que une secciones elípticas horizontales. `fold` añade pliegues de tela que crecen hacia la primera sección. */
  loft(m: Paint, secs: { at: P3; rx: number; rz: number }[], fold = 0, waves = 9, sides = 16, open = false) {
    const n = this.seg(sides), pos: number[] = [], idx: number[] = [], rows = secs.length
    secs.forEach((s, j) => { const t = 1 - j / Math.max(1, rows - 1); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, k = 1 + fold * t * (Math.sin(a * waves + j * 0.35) * 0.7 + Math.sin(a * (waves * 0.5 + 1) + 1.3) * 0.3); pos.push(s.at[0] + Math.cos(a) * s.rx * k, s.at[1], s.at[2] - Math.sin(a) * s.rz * k) } })
    for (let j = 0; j < rows - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; idx.push(a, b, c, b, d, c) }
    if (!open) for (const [j, up] of [[0, false], [rows - 1, true]] as const) { const c = pos.length / 3; pos.push(...secs[j].at); for (let i = 0; i < n; i++) { const a = j * (n + 1) + i; if (up) idx.push(a, a + 1, c); else idx.push(a + 1, a, c) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    // Suaviza la costura entre la primera y la última columna.
    const N = g.attributes.normal; for (let j = 0; j < rows; j++) { const a = j * (n + 1), b = a + n, x = N.getX(a) + N.getX(b), y = N.getY(a) + N.getY(b), z = N.getZ(a) + N.getZ(b), l = Math.hypot(x, y, z) || 1; N.setXYZ(a, x / l, y / l, z / l); N.setXYZ(b, x / l, y / l, z / l) }
    return this.put(g, m, new THREE.Matrix4())
  }
  /** Tubo curvo y liso que se afina hacia la punta. */
  tube(m: Paint, pts: P3[], r1: number, r2 = r1 * 0.3) {
    const c = new THREE.CatmullRomCurve3(pts.map(v)), n = this.seg(pts.length * 4), w = this.seg(9), f = c.computeFrenetFrames(n, false), pos: number[] = [], nor: number[] = [], idx: number[] = [], p = new THREE.Vector3(), d = new THREE.Vector3()
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); const r = r1 + (r2 - r1) * (i / n); for (let j = 0; j <= w; j++) { const a = (j / w) * Math.PI * 2; d.copy(f.normals[i]).multiplyScalar(-Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)).normalize(); pos.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); nor.push(d.x, d.y, d.z) } }
    for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) { const a = i * (w + 1) + j, b = a + w + 1; idx.push(a, b, a + 1, b, b + 1, a + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx)
    this.put(g, m, new THREE.Matrix4()); return this.ball(m, r2, pts[pts.length - 1])
  }
  /** Tentáculo: tubo con ventosas por la cara inferior. */
  tentacle(m: Paint, pts: P3[], r1: number, r2 = r1 * 0.3, pad: Paint = { c: '#c9a894', rough: 0.4 }) {
    this.tube(m, pts, r1, r2); const c = new THREE.CatmullRomCurve3(pts.map(v)), n = Math.max(4, Math.round(c.getLength() / Math.max(0.09, r1 * 0.8)))
    for (let i = 1; i < n; i++) { const t = i / n, p = c.getPointAt(t), r = r1 + (r2 - r1) * t; this.add(new THREE.TorusGeometry(r * 0.3, r * 0.13, 5, 8), pad, [p.x, p.y - r * 0.88, p.z], [Math.PI / 2, 0, 0]) }
    return this
  }
  /** Perfil de revolución: pares [radio, altura]. */
  lathe(m: Paint, prof: [number, number][], at: P3, rot: P3 = [0, 0, 0], scale: P3 | number = 1, sides = 14) {
    return this.add(new THREE.LatheGeometry(prof.map(p => new THREE.Vector2(...p)), this.seg(sides)), m, at, rot, scale)
  }
  /** Placa: contorno en XY extruido en Z, centrada en Z. */
  plate(m: Paint, pts: [number, number][], depth: number, at: P3, rot: P3 = [0, 0, 0]) {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false })
    g.translate(0, 0, -depth / 2)
    return this.add(g, m, at, rot)
  }
  /** Hilera de remaches entre dos puntos. */
  rivets(m: Paint, a: P3, b: P3, n: number, r = 0.028) { for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0; this.add(new THREE.OctahedronGeometry(r), m, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]) } return this }

  private fuse(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
    const g = mergeGeometries(parts)!
    parts.forEach(p => p.dispose())
    // Oclusión pintada: las zonas bajas y las caras que miran al suelo se oscurecen.
    const pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color
    for (let i = 0; i < pos.count; i++) {
      const k = (0.55 + 0.45 * Math.min(1, Math.max(0, pos.getY(i)) / 0.95)) * (0.78 + 0.22 * Math.max(-1, Math.min(1, nor.getY(i) + 0.4)))
      col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k)
    }
    g.computeBoundingBox(); g.computeBoundingSphere()
    return g
  }
  /** Funde todo en una sola geometría (escenografía). */
  build(): THREE.BufferGeometry { const g = this.fuse([...this.main, ...this.aims.flatMap(a => a.parts)]); g.deleteAttribute('rigA'); g.deleteAttribute('rigB'); return g }
  model(): Model {
    const body = this.fuse(this.main), aims = this.aims.filter(a => a.parts.length).map(a => { const geo = this.fuse(a.parts); geo.translate(-a.pivot[0], -a.pivot[1], -a.pivot[2]); geo.computeBoundingBox(); return { geo, pivot: a.pivot } })
    return { body, aims, height: Math.max(body.boundingBox!.max.y, ...aims.map(a => a.geo.boundingBox!.max.y + a.pivot[1])), triangles: [body, ...aims.map(a => a.geo)].reduce((n, g) => n + g.attributes.position.count / 3, 0) }
  }
}

/** Ruido 3D barato, compartido por los materiales con detalle procedural. */
export const NOISE = `
float h31(vec3 p){ p = fract(p * vec3(.1031,.1030,.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z); }
vec3 bumpN(vec3 n, vec3 pos, float h, float k){ vec3 dx = dFdx(pos), dy = dFdy(pos); vec3 r1 = cross(dy, n), r2 = cross(n, dx); float d = dot(dx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - k * g + 1e-9 * n); }
`
/** Material único de los modelos. Con `fine` añade suciedad, desgaste de aristas, microrrelieve y contraluz. */
export function kitDepth(time: { value: number }) {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })
  m.onBeforeCompile = sh => { sh.uniforms.uT = time; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${BONES}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 nn = vec3(0., 1., 0.); boned(transformed, nn, 0.);') }
  return m
}
export function kitMaterial(opts: THREE.MeshStandardMaterialParameters = {}, fine = true, micro = false, time: { value: number } = { value: 0 }, detail: THREE.Texture | null = null): THREE.MeshStandardMaterial {
  const det = !!detail
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1, ...opts })
  m.customProgramCacheKey = () => `kit-${fine}-${micro}-${det}`
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = time; if (det) sh.uniforms.uDet = { value: detail }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 pbr;\nvarying vec4 vPbr; varying vec3 vObj;${det ? ' varying vec3 vN0;' : ''}\n${BONES}`).replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 pn = objectNormal; boned(pn, objectNormal, 1.);').replace('#include <begin_vertex>', `#include <begin_vertex>\nvPbr = pbr; vObj = position;${det ? ' vN0 = normal;' : ''} vec3 n0 = vec3(0.); boned(transformed, n0, 0.);`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vPbr; varying vec3 vObj; float kGrime = .5; float kWear = 0.; float kBump = .5;\n${fine ? NOISE : ''}${det ? DETAIL_GLSL : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fine ? `
        kGrime = n3(vObj * 3.1) * .6 + n3(vObj * 11.) * .4;
        ${det ? `vec4 kD = kDetail(vObj, vPbr, dot(diffuseColor.rgb, vec3(.3, .6, .1))); diffuseColor.rgb *= 1. + (kD.z - .5) * mix(.55, .3, vPbr.x) * (1. - min(1., vPbr.z));` : micro ? `// Microdetalle calculado en el momento: nítido a cualquier distancia. Se apaga antes de ser menor que un píxel para no parpadear.
        float fw = length(fwidth(vObj)), m1 = 1. - smoothstep(.012, .035, fw), m2 = 1. - smoothstep(.004, .012, fw);
        float scr = smoothstep(.62, .8, n3(vec3(vObj.x * 31. + vObj.y * 9., vObj.y * 190., vObj.z * 31.))) * m1 * smoothstep(.3, .7, vPbr.x);
        // La tela lleva trama; el metal, arañazos.
        float weave = (sin(vObj.y * 420.) * sin((vObj.x + vObj.z) * 420.)) * m2 * (1. - vPbr.x) * smoothstep(.7, .85, vPbr.y); diffuseColor.rgb *= 1. + weave * .07; kGrime = mix(kGrime, n3(vObj * 34.), .22 * m1) + (n3(vObj * 95.) - .5) * .16 * m2; diffuseColor.rgb *= 1. - scr * .16 * (1. - vPbr.z);` : ''}
        kBump = ${det ? 'n3(vObj * 3.1) * .7' : micro ? 'n3(vObj * 3.1) * .7 + n3(vObj * 26.) * .06 * m1 - scr * .022' : 'kGrime'};
        diffuseColor.rgb *= mix(.66, 1.14, smoothstep(.22, .72, kGrime));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .075, .035), vPbr.x * smoothstep(.6, .8, n3(vObj * 4.7 + 9.)) * .34);
        kWear = vPbr.w * smoothstep(.34, .58, n3(vObj * 7.3 + 3.)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.56, .55, .5), kWear * .8);` : 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5), vPbr.w * .4);'}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(roughness * vPbr.y + (.5 - kGrime) * .3 - kWear * .25 DETR, .08, 1.);'.replace('DETR', det ? '+ (kD.w - .5) * .42' : ''))
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(metalness * vPbr.x, kWear * .8);')
      .replace('#include <normal_fragment_maps>', fine ? `normal = bumpN(normal, -vViewPosition, kBump, .035);${det ? ` { vec3 smoothN = normal; normal = bumpG(normal, -vViewPosition, dot(kGrad, dFdx(vObj)) * .021 * kDepth, dot(kGrad, dFdy(vObj)) * .021 * kDepth);
        // Antialias del brillo: donde la normal cambia más rápido que los píxeles, la superficie se ve más mate.
        vec3 nx = dFdx(normal), ny = dFdy(normal); roughnessFactor = sqrt(clamp(roughnessFactor * roughnessFactor + min(.2, .35 * (dot(nx, nx) + dot(ny, ny))), 0., 1.)); }` : ''}` : '')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * vPbr.z;\n${fine ? 'totalEmissiveRadiance += vec3(.32, .42, .5) * pow(1. - max(dot(normalize(vViewPosition), normal), 0.), 3.5) * .22;' : ''}`)
  }
  return m
}
