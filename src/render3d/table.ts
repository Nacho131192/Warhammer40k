/** Todo lo que rodea al tablero: mesa de guerra, objetos de campaña, cubierta, cielo y horizonte. */
import * as THREE from 'three'
import type { GameMap } from '../engine/types'
import acA from './tex/acero_albedo.webp'
import acAh from './tex/acero_albedo_hd.webp'
import acNh from './tex/acero_normal_hd.webp'
import acOh from './tex/acero_orm_hd.webp'
import maAh from './tex/madera_albedo_hd.webp'
import maNh from './tex/madera_normal_hd.webp'
import maOh from './tex/madera_orm_hd.webp'
import acN from './tex/acero_normal.webp'
import acO from './tex/acero_orm.webp'
import maA from './tex/madera_albedo.webp'
import maN from './tex/madera_normal.webp'
import maO from './tex/madera_orm.webp'
import { Kit, NOISE, type P3, type Paint } from './kit'

/** Foso de agua entre el tablero y el marco, ancho del marco y altura del tablero de la mesa. */
export const MOAT = 6, FRAME = 2.4, TOP = -0.7
const DECK = -30

/* ---------- Texturas ---------- */
export interface TableMaterials { wood: THREE.MeshStandardMaterial; steel: THREE.MeshStandardMaterial; deck: THREE.MeshStandardMaterial }
/** Las texturas se piden una sola vez. Si alguna falla, queda el color liso y la partida sigue. */
export async function tableMaterials(full: boolean, aniso: number, hd = false): Promise<TableMaterials> {
  const L = new THREE.TextureLoader()
  const get = async (url: string, color: boolean, rep: number) => { try { const t = await L.loadAsync(url); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(rep); t.anisotropy = aniso; if (color) t.colorSpace = THREE.SRGBColorSpace; return t } catch { return null } }
  const mk = async (a: string, n: string, o: string, rep: number, tint: string) => {
    const [A, N, O] = await Promise.all([get(a, true, rep), full ? get(n, false, rep) : null, full ? get(o, false, rep) : null])
    return new THREE.MeshStandardMaterial({ color: tint, map: A, normalMap: N, roughnessMap: O, metalnessMap: O, aoMap: O, metalness: O ? 1 : 0.2, roughness: O ? 1 : 0.7 })
  }
  const [wood, steel, deck] = await Promise.all([hd ? mk(maAh, maNh, maOh, 1 / 15, '#b99f88') : mk(maA, maN, maO, 1 / 15, '#b99f88'), hd ? mk(acAh, acNh, acOh, 1 / 7, '#c3c0ba') : mk(acA, acN, acO, 1 / 7, '#c3c0ba'), mk(acA, acN, acO, 1 / 26, '#565a5c')])
  return { wood, steel, deck }
}
export function disposeTable(t: TableMaterials) { for (const m of Object.values(t) as THREE.MeshStandardMaterial[]) { for (const x of new Set([m.map, m.normalMap, m.roughnessMap])) x?.dispose(); m.dispose() } }

/* ---------- Geometría ---------- */
const rect = (w: number, h: number) => new THREE.Shape([[-w, -h], [w, -h], [w, h], [-w, h]].map(p => new THREE.Vector2(...(p as [number, number]))))
/** Anillo rectangular extruido con bisel; uv en pulgadas para que la textura no se estire. */
function slab(ow: number, oh: number, iw: number, ih: number, depth: number, bevel: number, top: number) {
  const s = rect(ow, oh); if (iw) s.holes.push(rect(iw, ih))
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 })
  return g.rotateX(-Math.PI / 2).translate(0, top - depth + bevel, 0)
}
export const tableSize = (m: GameMap) => ({ fw: m.w / 2 + MOAT, fh: m.h / 2 + MOAT, tw: m.w / 2 + 36, th: m.h / 2 + 30 })
export function tableGeometry(m: GameMap) {
  const { fw, fh, tw, th } = tableSize(m)
  return {
    frame: slab(fw + FRAME, fh + FRAME, fw, fh, 4.2, 0.34, 0.55),
    top: slab(tw, th, fw + FRAME - 0.5, fh + FRAME - 0.5, 1.6, 0.25, TOP),
    rim: slab(tw + 1.3, th + 1.3, tw - 0.1, th - 0.1, 2.6, 0.3, TOP + 0.35),
    deck: new THREE.CircleGeometry(170, 48).rotateX(-Math.PI / 2).translate(0, DECK, 0),
    water: new THREE.PlaneGeometry(fw * 2, fh * 2, 1, 1).rotateX(-Math.PI / 2),
  }
}

const brass: Paint = { c: '#b07f35', metal: 0.95, rough: 0.3 }, iron: Paint = { c: '#2f3538', metal: 0.8, rough: 0.5 }, paper: Paint = { c: '#c8b88f', rough: 0.95 }, paper2: Paint = { c: '#a8966c', rough: 0.95 }, ink: Paint = { c: '#2a2a26', rough: 0.9 }
const leather: Paint = { c: '#4a2c1e', rough: 0.7 }, felt: Paint = { c: '#173a3a', rough: 1 }, flame: Paint = { c: '#ffc070', rough: 0.4, glow: 5 }, glass: Paint = { c: '#ffd9a0', rough: 0.15, glow: 0.9 }, bone: Paint = { c: '#d8cfba', rough: 0.45 }, dark: Paint = { c: '#3b281c', rough: 0.75 }
const MAG: Paint = { c: '#a8125f', rough: 0.6 }, BLU: Paint = { c: '#1c56a8', rough: 0.6 }
export interface Props { geo: THREE.BufferGeometry; lamps: P3[] }
/** Objetos de campaña. Los altos van al fondo y a la derecha: ninguna de las dos vistas iniciales los cruza con el tablero. */
export function propsGeometry(m: GameMap, detail: number): Props {
  const k = new Kit({ detail }), { fw, fh } = tableSize(m), E = fw + FRAME, S = fh + FRAME, Y = TOP, lamps: P3[] = []
  // Cantoneras, pernos y asas del marco.
  for (const a of [1, -1]) for (const b of [1, -1]) {
    k.box(brass, [4.6, 0.32, 0.5], [a * (E - 2.0), 0.6, b * (S - 0.35)]).box(brass, [0.5, 0.32, 4.6], [a * (E - 0.35), 0.6, b * (S - 2.0)]).lathe(brass, [[1.1, 0], [1.1, 0.24], [0.7, 0.5], [0.25, 0.62], [0, 0.64]], [a * (E - 1.2), 0.52, b * (S - 1.2)], [0, 0, 0], 1, 8)
    for (let i = 0; i < 3; i++) k.lathe(iron, [[0.17, 0], [0.17, 0.1], [0, 0.15]], [a * (E - 2.6 - i), 0.76, b * (S - 0.35)], [0, 0, 0], 1, 6)
  }
  for (let x = -m.w / 2; x <= m.w / 2; x += 6) for (const s of [1, -1]) k.lathe(iron, [[0.24, 0], [0.24, 0.12], [0, 0.18]], [x, 0.54, s * (fh + 1.2)], [0, 0, 0], 1, 6)
  for (let z = -m.h / 2 + 3; z <= m.h / 2; z += 6) for (const s of [1, -1]) k.lathe(iron, [[0.24, 0], [0.24, 0.12], [0, 0.18]], [s * (fw + 1.2), 0.54, z], [0, 0, 0], 1, 6)
  // Tuberías que alimentan el foso, y sus válvulas.
  for (const [x, z, s] of [[fw - 0.6, -m.h * 0.3, 1], [fw - 0.6, m.h * 0.28, 1], [-fw + 0.6, -m.h * 0.1, -1]] as const) k.tube(iron, [[x + s * 5, Y + 0.5, z], [x + s * 3.4, 1.4, z], [x + s * 0.8, 1.2, z], [x - s * 0.7, 0.3, z], [x - s * 0.9, -1.6, z]], 0.42, 0.42).ring(brass, 0.55, 0.13, [x + s * 1.9, 1.38, z], [0, Math.PI / 2, 0]).ring(MAG, 0.5, 0.08, [x + s * 1.9, 2.2, z], [Math.PI / 2, 0, 0]).rod(iron, [x + s * 1.9, 1.4, z], [x + s * 1.9, 2.2, z], 0.07)

  // Bandeja de dados con fieltro.
  const tx = E + 10, tz = m.h * 0.12
  k.box(felt, [12, 0.2, 15], [tx, Y + 0.12, tz]); for (const s of [1, -1]) k.box(dark, [0.9, 1.7, 16.6], [tx + s * 6.4, Y + 0.85, tz]).box(dark, [12, 1.7, 0.9], [tx, Y + 0.85, tz + s * 7.85]).box(brass, [0.3, 0.16, 16.8], [tx + s * 6.4, Y + 1.74, tz]).box(brass, [12, 0.16, 0.3], [tx, Y + 1.74, tz + s * 7.85])
  ;([[-3, -4, 0.3], [1.5, -2.4, 1.2], [3.2, 2.6, 2.2], [-1.6, 3.4, 0.8], [-3.6, 0.8, 2.9]] as const).forEach(([a, b, r], i) => k.add(new THREE.OctahedronGeometry(0.85), i % 3 ? bone : i ? MAG : BLU, [tx + a, Y + 0.78, tz + b], [0.6, r, 0.3], [1, 1.15, 1]))
  // Atril con cartas de órdenes.
  const cx = E + 9, cz = -m.h * 0.42
  k.box(dark, [11, 0.5, 3], [cx, Y + 0.25, cz]).box(brass, [11.2, 0.14, 0.3], [cx, Y + 0.56, cz + 1.3])
  for (let i = 0; i < 3; i++) { const x = cx - 3.4 + i * 3.4, t = -0.32, col = [MAG, brass, BLU][i]; k.box(paper, [2.7, 4.1, 0.09], [x, Y + 2.45, cz - 0.1], [t, 0, 0]).box(col, [2.2, 0.55, 0.05], [x, Y + 3.85, cz - 0.47], [t, 0, 0]).ring(ink, 0.55, 0.07, [x, Y + 2.8, cz - 0.12], [t, 0, 0]); for (let j = 0; j < 4; j++) k.box(ink, [1.9 - (j % 2) * 0.5, 0.07, 0.04], [x - (j % 2) * 0.25, Y + 1.75 - j * 0.24, cz + 0.22 + j * 0.08], [t, 0, 0]) }
  // Farol principal al fondo y otro menor.
  const lantern = (x: number, z: number, s: number) => {
    k.lathe(iron, [[1.7 * s, 0], [1.7 * s, 0.4 * s], [1.2 * s, 0.8 * s], [1.1 * s, 0.9 * s]], [x, Y, z]).lathe(glass, [[0.95 * s, 0.9 * s], [1.25 * s, 1.9 * s], [0.9 * s, 3.1 * s]], [x, Y, z]).lathe(brass, [[1.05 * s, 3.1 * s], [1.3 * s, 3.3 * s], [0.6 * s, 4 * s], [0.55 * s, 4.5 * s], [0, 4.6 * s]], [x, Y, z]).ball(flame, [0.32 * s, 0.62 * s, 0.32 * s], [x, Y + 1.9 * s, z]).ring(iron, 1.15 * s, 0.07 * s, [x, Y + 5 * s, z])
    for (let i = 0; i < 6; i++) { const a = i * 1.047; k.rod(iron, [x + Math.cos(a) * 1.2 * s, Y + 0.8 * s, z + Math.sin(a) * 1.2 * s], [x + Math.cos(a) * 1.2 * s, Y + 3.2 * s, z + Math.sin(a) * 1.2 * s], 0.06 * s, 0.06 * s, 4) }
    lamps.push([x, Y + 2.4 * s, z])
  }
  lantern(-m.w * 0.3, -S - 7, 1.7); lantern(E + 21, m.h * 0.34, 1.35)
  // Carta náutica extendida, regla graduada, compás y brújula.
  const chart = (x: number, z: number, w: number, h: number, r: number) => {
    const c = Math.cos(r), s = Math.sin(r), at = (u: number, v: number, y: number): P3 => [x + u * c + v * s, Y + y, z - u * s + v * c]
    k.box(paper, [w, 0.06, h], at(0, 0, 0.05), [0, r, 0]).rod(paper2, at(-w / 2, -h / 2, 0.38), at(-w / 2, h / 2, 0.38), 0.4).rod(paper2, at(w / 2, -h / 2, 0.3), at(w / 2, h / 2, 0.3), 0.3)
    for (let i = 1; i < 6; i++) { k.box(paper2, [0.05, 0.02, h * 0.92], at(-w / 2 + (w * i) / 6, 0, 0.09), [0, r, 0]); if (i < 5) k.box(paper2, [w * 0.92, 0.02, 0.05], at(0, -h / 2 + (h * i) / 5, 0.09), [0, r, 0]) }
    for (let i = 0; i < 4; i++) k.ring(ink, 0.9 + i * 0.75, 0.035, at(w * 0.12, -h * 0.05, 0.09), [Math.PI / 2, 0, 0])
    for (let i = 0; i < 5; i++) k.lathe(i % 2 ? MAG : BLU, [[0.42, 0], [0.42, 0.22], [0.3, 0.3], [0, 0.32]], at(-w * 0.3 + i * w * 0.13, h * (0.26 - (i % 3) * 0.17), 0.09), [0, 0, 0], 1, 8)
  }
  chart(m.w * 0.12, -S - 9.5, 22, 12, 0.08); chart(-E - 12, m.h * 0.12, 13, 17, -0.12); chart(-m.w * 0.2, S + 9, 20, 11, -0.06)
  const ruler = (x: number, z: number, L: number, r: number) => { const c = Math.cos(r), s = Math.sin(r); k.box(brass, [L, 0.14, 1.3], [x, Y + 0.12, z], [0, r, 0]); for (let i = 0; i <= L; i++) { const u = -L / 2 + i, h = i % 6 ? 0.32 : 0.7; k.box(ink, [0.05, 0.03, h], [x + u * c + (0.6 - h / 2) * s, Y + 0.2, z - u * s + (0.6 - h / 2) * c], [0, r, 0]) } }
  ruler(m.w * 0.2, S + 6, 24, 0.05); ruler(E + 9, m.h * 0.12 + 13.5, 12, 1.2)
  const bx = m.w * 0.42, bz = -S - 6; k.lathe(brass, [[2.1, 0], [2.2, 0.7], [1.95, 0.95], [1.9, 0.8], [0, 0.78]], [bx, Y, bz], [0, 0, 0], 1, 24).lathe(paper, [[1.8, 0.8], [0, 0.82]], [bx, Y, bz], [0, 0, 0], 1, 24).box(MAG, [1.5, 0.05, 0.2], [bx + 0.5, Y + 0.93, bz - 0.4], [0, 0.7, 0]).box(iron, [1.5, 0.05, 0.2], [bx - 0.5, Y + 0.93, bz + 0.4], [0, 0.7, 0])
  k.rod(brass, [m.w * 0.3, Y + 0.25, S + 10], [m.w * 0.3 + 5, Y + 0.25, S + 12], 0.14, 0.05).rod(brass, [m.w * 0.3, Y + 0.25, S + 10], [m.w * 0.3 + 5.2, Y + 0.25, S + 9], 0.14, 0.05).ball(brass, 0.36, [m.w * 0.3, Y + 0.32, S + 10])
  // Libros de bitácora, taza y catalejo.
  ;([[8, 1.1, 6, 0.1], [7.4, 0.9, 5.6, -0.16], [6.6, 0.8, 5, 0.25]] as const).reduce((y, [w, h, d, r], i) => { k.box([leather, { c: '#1f3540', rough: 0.7 }, { c: '#5a1f24', rough: 0.7 }][i], [w, h, d], [-m.w * 0.52, y + h / 2, -S - 8], [0, r, 0]).box(paper, [w - 0.3, h * 0.72, d + 0.06], [-m.w * 0.52 + 0.12, y + h / 2, -S - 8], [0, r, 0]).box(brass, [0.5, h + 0.04, 0.5], [-m.w * 0.52 - w * 0.4, y + h / 2, -S - 8 + d * 0.4], [0, r, 0]); return y + h }, Y)
  k.lathe(iron, [[1.0, 0], [1.05, 1.9], [0.92, 1.9], [0.88, 0.3], [0, 0.28]], [-E - 8, Y, -m.h * 0.32], [0, 0, 0], 1, 16).ring(iron, 0.6, 0.12, [-E - 9.3, Y + 1, -m.h * 0.32]).lathe({ c: '#1a0f08', rough: 0.15 }, [[0.9, 1.5], [0, 1.5]], [-E - 8, Y, -m.h * 0.32])
  k.rod(brass, [E + 19, Y + 0.6, -m.h * 0.16], [E + 21, Y + 0.6, -m.h * 0.02], 0.6, 0.5).rod(leather, [E + 21, Y + 0.6, -m.h * 0.02], [E + 23, Y + 0.6, m.h * 0.13], 0.72, 0.68).rod(brass, [E + 23, Y + 0.6, m.h * 0.13], [E + 23.4, Y + 0.6, m.h * 0.155], 0.85)
  return { geo: k.build(), lamps }
}

/** Siluetas lejanas entre la niebla: barcos varados, grúas y torres. */
export function horizonGeometry(): THREE.BufferGeometry {
  const k = new Kit({ detail: 0.6 }), rust: Paint = { c: '#3c2a24', rough: 1 }, gir: Paint = { c: '#1e2427', rough: 0.9 }, sod: Paint = { c: '#ffb050', rough: 0.4, glow: 6 }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.3, r = 185 + (i % 3) * 26, x = Math.cos(a) * r, z = Math.sin(a) * r, ry = -a + 1.1 + (i % 4) * 0.35, c = Math.cos(ry), s = Math.sin(ry), at = (u: number, y: number, w = 0): P3 => [x + u * c + w * s, DECK + y, z - u * s + w * c]
    if (i % 3 === 2) { for (const p of [-7, 7]) for (const q of [-7, 7]) k.rod(gir, at(p, -4, q), at(p * 0.3, 74, q * 0.3), 0.9, 0.5, 4); for (let j = 1; j < 7; j++) k.box(gir, [16 - j * 1.6, 0.6, 16 - j * 1.6], at(0, j * 10), [0, ry, 0]); k.rod(gir, at(-26, 72), at(46, 78), 1.1, 0.6, 4).rod(gir, at(44, 77), at(44, 40), 0.15).ball(sod, 1.4, at(0, 80)) }
    else { const L = 74 + i * 5; k.box(rust, [L, 20, 17], at(0, 5), [0.1, ry, 0.05]).box(gir, [L * 0.24, 15, 13], at(-L * 0.24, 21), [0.1, ry, 0.05]).rod(gir, at(-L * 0.16, 26), at(-L * 0.12, 48), 3, 2.7, 8).rod(gir, at(L * 0.2, 14), at(L * 0.24, 56), 0.8, 0.4, 5).rod(gir, at(L * 0.24, 50), at(L * 0.02, 24), 0.35, 0.35, 4).ball(sod, 1.1, at(L * 0.24, 57)); for (let j = 0; j < 5; j++) k.ball(sod, 0.5, at(-L * 0.34 + j * 4, 22, 7)) }
  }
  return k.build()
}

/** Cúpula de nubes de tormenta. Los colores siguen la hora de la partida. */
export function skyDome(time: { value: number }) {
  const u = { uT: time, uTop: { value: new THREE.Color('#1c262c') }, uHor: { value: new THREE.Color('#56656b') }, uSun: { value: new THREE.Vector3(0, 0.4, -1) }, uGlow: { value: new THREE.Color('#ffb67a') } }
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(360, 32, 20), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: u, vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uT; uniform vec3 uTop, uHor, uSun, uGlow; varying vec3 vD;\n${NOISE}
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.); vec3 q = vec3(d.xz / (h + .28) * 1.5, uT * .012); q.x += uT * .015; float c = n3(q) * .5 + n3(q * 2.1 + 5.) * .27 + n3(q * 4.6) * .15 + n3(q * 9.) * .08;
        vec3 col = mix(uHor, uTop, smoothstep(0., .5, h)); col = mix(col, col * .42, smoothstep(.42, .7, c) * smoothstep(.02, .2, h)); float s = max(dot(d, normalize(uSun)), 0.);
        col += uGlow * (pow(s, 24.) * .55 + pow(s, 5.) * .14) * (1.2 - c); gl_FragColor = vec4(col, 1.); #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`.replace('gl_FragColor = vec4(col, 1.); #include', 'gl_FragColor = vec4(col, 1.);\n        #include'),
  }))
  mesh.frustumCulled = false; mesh.renderOrder = -1
  return { mesh, u }
}
/** Halo de los faroles. */
export function haloTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d')!, r = g.createRadialGradient(64, 64, 2, 64, 64, 64)
  r.addColorStop(0, 'rgba(255,205,140,.95)'); r.addColorStop(0.18, 'rgba(255,170,90,.4)'); r.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(cv)
}
/** Corona dentada que gira sobre cada fuente. */
export function gearGeometry() {
  const k = new Kit({ detail: 1 }), b: Paint = { c: '#e6c48a', metal: 0.9, rough: 0.35, glow: 0.25 }
  k.ring(b, 0.92, 0.075, [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; k.box(b, [0.24, 0.13, 0.16], [Math.cos(a) * 1.06, 0, Math.sin(a) * 1.06], [0, -a, 0]) } for (let i = 0; i < 3; i++) { const a = i * 2.094; k.rod(b, [0, 0, 0], [Math.cos(a) * 0.9, 0, Math.sin(a) * 0.9], 0.035) }
  return k.build()
}
