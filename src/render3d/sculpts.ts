/**
 * Esculturas hechas en Blender (`arte/blender`). Se descargan solo las que hacen falta.
 * Formato propio: gzip con cabecera JSON y columnas de vértices (posición, normal, oclusión, desgaste y peso de hueso).
 */
import * as THREE from 'three'
import { BONE } from './bones'
import type { Model, P3 } from './kit'

interface Group { l: number; p: number; b: number; a: P3; j: P3; m: number; t: number; v: number; n: number; i: number; k: number }
export interface Sculpture { paints: [string, number, number, number][]; aims: P3[]; groups: Group[]; data: ArrayBuffer; /** Boca del arma, en el espacio del modelo. */ boca?: P3 }
/** Archivos de una escultura: el de la mesa, el ultra y el de densidad sin límite. */
export type Grade = 'mesa' | 'hd' | 'uhd'

const files = import.meta.glob('./sculpts/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const name = (id: string, g: Grade) => (g === 'mesa' ? id : `${id}.${g}`), url = (id: string, g: Grade) => files[`./sculpts/${name(id, g)}.bin`]
const loaded = new Map<string, Sculpture>(), waiting = new Map<string, Promise<void>>()
export const hasBlender = (id: string) => !!url(id, 'mesa')
/** La mejor malla que existe para un perfil: solo algunas unidades tienen la de densidad sin límite. */
export const bestGrade = (id: string, raw: boolean): Grade => (raw && url(id, 'uhd') ? 'uhd' : 'hd')
export const hasHd = (id: string, raw = false) => loaded.has(name(id, bestGrade(id, raw)))
export const mouthOf = (id: string): P3 | undefined => loaded.get(id)?.boca
/** Descargas en curso, para el diagnóstico y para no lanzar demasiadas a la vez. */
export const pendingSculptures = () => waiting.size

/** Lee un archivo ya descomprimido. */
export function parseSculpture(raw: ArrayBuffer): Sculpture {
  const n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)))
  return { ...h, data: raw.slice(4 + n) }
}
/** Descarga una escultura. Si falla, el juego sigue con la miniatura hecha por código. */
export function loadSculpture(id: string, grade: Grade = 'mesa'): Promise<void> {
  const key = name(id, grade), u = url(id, grade)
  if (!u || loaded.has(key) || typeof DecompressionStream === 'undefined') return Promise.resolve()
  let p = waiting.get(key)
  if (!p) {
    p = (async () => {
      const r = await fetch(u); if (!r.ok || !r.body) throw new Error(String(r.status))
      let buf = await r.arrayBuffer(); const b = new Uint8Array(buf, 0, 2)
      // Algunos servidores ya entregan el gzip abierto.
      if (b[0] === 0x1f && b[1] === 0x8b) buf = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
      loaded.set(key, parseSculpture(buf))
    })().catch(() => {}).finally(() => waiting.delete(key))
    waiting.set(key, p)
  }
  return p
}
/** Nivel de detalle disponible ahora mismo: el de escaparate cae al de cerca mientras no llega. */
export function sculptureAt(id: string, lod: number, raw = false): { s: Sculpture; lod: number; grade: Grade } | null {
  if (lod === 0) for (const g of raw ? (['uhd', 'hd'] as const) : (['hd'] as const)) { const s = loaded.get(`${id}.${g}`); if (s) return { s, lod: 0, grade: g } }
  const s = loaded.get(id); return s ? { s, lod: Math.max(1, lod), grade: 'mesa' } : null
}

/** Olvida el archivo de una malla sin límite: pesa decenas de megas y se puede volver a pedir. */
export const forgetRaw = (id: string) => loaded.delete(`${id}.uhd`)
/** Triángulos de una figura sin construir la malla. */
export const sculptureTriangles = (s: Sculpture, lod: number, alt: boolean) => s.groups.reduce((n, g) => (g.l === lod && (g.t === 0 || g.t === (alt ? 2 : 1)) ? n + g.k / 3 : n), 0)
/** El cuello está 0,16″ por debajo del centro de la cabeza (`arte/blender/humano.py`). */
const NECK = 0.16
/** Los navegadores sin Float16Array usan 32 bits: la malla es la misma y solo ocupa más. */
const Half = ((globalThis as unknown as { Float16Array?: Float32ArrayConstructor }).Float16Array ?? Float32Array) as Float32ArrayConstructor
/**
 * Malla lista para la GPU. Pinturas y huesos van en 16 bits: 46 bytes por vértice en vez de 76, sin diferencia visible.
 */
export function buildSculpture({ paints, aims, groups, data }: Sculpture, lod: number, side: string, alt: boolean, livery: Record<string, string>): Model {
  const use = groups.filter(g => g.l === lod && (g.t === 0 || g.t === (alt ? 2 : 1)))
  const make = (aim: number) => {
    const gs = use.filter(g => g.m === aim), V = gs.reduce((n, g) => n + g.n, 0), I = gs.reduce((n, g) => n + g.k, 0)
    const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Uint16Array(V * 3), pbr = new Half(V * 4), ra = new Half(V * 4), rb = new Half(V * 4), idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I), c = new THREE.Color()
    let o = 0, q = 0
    for (const g of gs) {
      const n = g.n, P = new Int16Array(data, g.v, n * 3), N = new Int8Array(data, g.v + n * 6, n * 3), ao = new Uint8Array(data, g.v + n * 9, n), ed = new Uint8Array(data, g.v + n * 10, n), w = new Uint8Array(data, g.v + n * 11, n), ix = n > 65535 ? new Uint32Array(data, g.i, g.k) : new Uint16Array(data, g.i, g.k)
      const [hex, metal, rough, glow] = paints[g.p]; c.set(hex === 'S' ? side : livery[hex] ?? hex)
      const H = [metal, rough, glow, ...g.a, g.b, ...g.j]
      for (let i = 0; i < n; i++) {
        const v = o + i, shade = glow ? 1 : 0.4 + 0.6 * (ao[i] / 255) ** 1.15
        pos[v * 3] = P[i] / 4096; pos[v * 3 + 1] = P[n + i] / 4096; pos[v * 3 + 2] = P[2 * n + i] / 4096
        nor[v * 4] = N[i]; nor[v * 4 + 1] = N[n + i]; nor[v * 4 + 2] = N[2 * n + i]
        col[v * 3] = c.r * shade * 65535; col[v * 3 + 1] = c.g * shade * 65535; col[v * 3 + 2] = c.b * shade * 65535
        pbr[v * 4] = H[0]; pbr[v * 4 + 1] = H[1]; pbr[v * 4 + 2] = H[2]; pbr[v * 4 + 3] = (ed[i] / 255) ** 2 * 0.42
        ra[v * 4] = H[3]; ra[v * 4 + 1] = H[4]; ra[v * 4 + 2] = H[5]; ra[v * 4 + 3] = H[6]
        rb[v * 4] = H[7]; rb[v * 4 + 1] = H[8]; rb[v * 4 + 2] = H[9]; rb[v * 4 + 3] = w[i] / 255
      }
      for (let i = 0; i < g.k; i++) idx[q + i] = ix[i] + o
      o += n; q += g.k
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true)); geo.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4)); geo.setAttribute('rigA', new THREE.BufferAttribute(ra, 4)); geo.setAttribute('rigB', new THREE.BufferAttribute(rb, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere()
    return geo
  }
  const body = make(-1), parts = aims.map((pivot, m) => ({ pivot, m })).filter(a => use.some(g => g.m === a.m)).map(a => ({ geo: make(a.m), pivot: a.pivot }))
  const head = use.find(g => g.b === BONE.cabeza)
  return { body, aims: parts, eye: head && head.a[1] + NECK, height: Math.max(body.boundingBox!.max.y, ...parts.map(a => a.geo.boundingBox!.max.y + a.pivot[1])), triangles: use.reduce((n, g) => n + g.k / 3, 0) }
}
