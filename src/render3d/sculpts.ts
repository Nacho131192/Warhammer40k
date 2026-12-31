/**
 * Esculturas hechas en Blender (`arte/blender`). Se descargan solo las que hacen falta.
 * Formato propio: gzip con cabecera JSON y columnas de vértices (posición, normal, oclusión, desgaste y peso de hueso).
 */
import * as THREE from 'three'
import type { Model, P3 } from './kit'

interface Group { l: number; p: number; b: number; a: P3; j: P3; m: number; t: number; v: number; n: number; i: number; k: number }
export interface Sculpture { paints: [string, number, number, number][]; aims: P3[]; groups: Group[]; data: ArrayBuffer }

const files = import.meta.glob('./sculpts/*.bin', { query: '?url', import: 'default', eager: true }) as Record<string, string>
const url = (id: string, hd: boolean) => files[`./sculpts/${id}${hd ? '.hd' : ''}.bin`]
const loaded = new Map<string, Sculpture>(), waiting = new Map<string, Promise<void>>()
export const hasBlender = (id: string) => !!url(id, false)

/** Lee un archivo ya descomprimido. */
export function parseSculpture(raw: ArrayBuffer): Sculpture {
  const n = new DataView(raw).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n)))
  return { ...h, data: raw.slice(4 + n) }
}
/** Descarga una escultura. Si falla, el juego sigue con la miniatura hecha por código. */
export function loadSculpture(id: string, hd = false): Promise<void> {
  const key = `${id}${hd ? '.hd' : ''}`, u = url(id, hd)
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
export function sculptureAt(id: string, lod: number): { s: Sculpture; lod: number } | null {
  const hd = lod === 0 ? loaded.get(`${id}.hd`) : undefined; if (hd) return { s: hd, lod: 0 }
  const s = loaded.get(id); return s ? { s, lod: Math.max(1, lod) } : null
}

export function buildSculpture({ paints, aims, groups, data }: Sculpture, lod: number, side: string, alt: boolean, livery: Record<string, string>): Model {
  const use = groups.filter(g => g.l === lod && (g.t === 0 || g.t === (alt ? 2 : 1)))
  const make = (aim: number) => {
    const gs = use.filter(g => g.m === aim), V = gs.reduce((n, g) => n + g.n, 0), I = gs.reduce((n, g) => n + g.k, 0)
    const pos = new Float32Array(V * 3), nor = new Int8Array(V * 4), col = new Float32Array(V * 3), pbr = new Float32Array(V * 4), ra = new Float32Array(V * 4), rb = new Float32Array(V * 4), idx = V > 65535 ? new Uint32Array(I) : new Uint16Array(I), c = new THREE.Color()
    let o = 0, q = 0
    for (const g of gs) {
      const n = g.n, P = new Int16Array(data, g.v, n * 3), N = new Int8Array(data, g.v + n * 6, n * 3), ao = new Uint8Array(data, g.v + n * 9, n), ed = new Uint8Array(data, g.v + n * 10, n), w = new Uint8Array(data, g.v + n * 11, n), ix = n > 65535 ? new Uint32Array(data, g.i, g.k) : new Uint16Array(data, g.i, g.k)
      const [hex, metal, rough, glow] = paints[g.p]; c.set(hex === 'S' ? side : livery[hex] ?? hex)
      for (let i = 0; i < n; i++) {
        const v = o + i, shade = glow ? 1 : 0.4 + 0.6 * (ao[i] / 255) ** 1.15
        pos[v * 3] = P[i] / 4096; pos[v * 3 + 1] = P[n + i] / 4096; pos[v * 3 + 2] = P[2 * n + i] / 4096
        nor[v * 4] = N[i]; nor[v * 4 + 1] = N[n + i]; nor[v * 4 + 2] = N[2 * n + i]
        col[v * 3] = c.r * shade; col[v * 3 + 1] = c.g * shade; col[v * 3 + 2] = c.b * shade
        pbr[v * 4] = metal; pbr[v * 4 + 1] = rough; pbr[v * 4 + 2] = glow; pbr[v * 4 + 3] = (ed[i] / 255) ** 2 * 0.42
        ra[v * 4] = g.a[0]; ra[v * 4 + 1] = g.a[1]; ra[v * 4 + 2] = g.a[2]; ra[v * 4 + 3] = g.b
        rb[v * 4] = g.j[0]; rb[v * 4 + 1] = g.j[1]; rb[v * 4 + 2] = g.j[2]; rb[v * 4 + 3] = w[i] / 255
      }
      for (let i = 0; i < g.k; i++) idx[q + i] = ix[i] + o
      o += n; q += g.k
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setAttribute('pbr', new THREE.BufferAttribute(pbr, 4)); geo.setAttribute('rigA', new THREE.BufferAttribute(ra, 4)); geo.setAttribute('rigB', new THREE.BufferAttribute(rb, 4)); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingBox(); geo.computeBoundingSphere()
    return geo
  }
  const body = make(-1), parts = aims.map((pivot, m) => ({ pivot, m })).filter(a => use.some(g => g.m === a.m)).map(a => ({ geo: make(a.m), pivot: a.pivot }))
  return { body, aims: parts, height: Math.max(body.boundingBox!.max.y, ...parts.map(a => a.geo.boundingBox!.max.y + a.pivot[1])), triangles: use.reduce((n, g) => n + g.k / 3, 0) }
}
