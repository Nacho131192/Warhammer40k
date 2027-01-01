import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/factions'
import { govern, type Load, MIN_RELIEF, MIN_RES, SLOW_MS } from '../src/render3d/governor'
import { type Lod, type LodItem, planLods, wantedLod } from '../src/render3d/lod'
import { baseGeometry, EYE, eyeHeight } from '../src/render3d/models'
import { buildSculpture, parseSculpture, sculptureTriangles } from '../src/render3d/sculpts'
import { TIERS } from '../src/render3d/tiers'

const rules = (budget: number, min: Lod = 0) => ({ min, px: [90, 22, 9], budget })
const item = (id: string, px: number, o: Partial<LodItem> = {}): LodItem => ({ id, figures: 5, px, visible: true, tris: [80_000, 14_000, 6_000, 2_500], ...o })
const sum = (items: LodItem[], lods: Map<string, Lod>) => items.reduce((n, u) => n + u.tris[lods.get(u.id)!] * u.figures, 0)

describe('reparto de nivel de detalle', () => {
  it('cuanto más cerca, más detalle, y nunca por encima de lo que permite el perfil', () => {
    expect([120, 40, 12, 4].map(px => wantedLod(px, rules(1e9)))).toEqual([0, 1, 2, 3])
    expect([120, 40, 12, 4].map(px => wantedLod(px, rules(1e9, 2)))).toEqual([2, 2, 2, 3])
  })
  it('en la frontera conserva el nivel que tenía', () => { expect(wantedLod(85, rules(1e9))).toBe(1); expect(wantedLod(85, rules(1e9), 0)).toBe(0); expect(wantedLod(70, rules(1e9), 0)).toBe(1); expect(wantedLod(95, rules(1e9), 1)).toBe(0) })
  it('recorta primero lo lejano, respeta la unidad elegida y cumple el presupuesto', () => {
    const items = [item('cerca', 200), item('media', 150), item('lejos', 100), item('elegida', 95, { focus: true })], p = planLods(items, rules(900_000))
    expect(p.triangles).toBe(sum(items, p.lods)); expect(p.triangles).toBeLessThanOrEqual(900_000)
    expect(p.lods.get('elegida')).toBe(0); expect(p.lods.get('lejos')).toBeGreaterThan(0); expect(p.lods.get('cerca')! <= p.lods.get('lejos')!).toBe(true); expect(p.trimmed).toBeGreaterThan(0)
  })
  it('lo que queda fuera del encuadre baja al mínimo y nada desaparece aunque el presupuesto sea imposible', () => {
    const items = [item('a', 200, { visible: false }), item('b', 200)], p = planLods(items, rules(1)); expect(p.lods.get('a')).toBe(3); expect(p.lods.get('b')).toBe(3); expect(p.lods.size).toBe(2)
  })
  it('una mesa cargada cabe en todos los perfiles', () => {
    for (const [q, t] of Object.entries(TIERS)) { const items = Array.from({ length: 24 }, (_, i) => item(`u${i}`, 10 + i * 12)), p = planLods(items, { min: t.lod as Lod, px: t.lodPx, budget: t.tris }); expect(p.triangles, q).toBeLessThanOrEqual(Math.max(t.tris, 24 * 5 * 2_500)) }
    const b = Object.values(TIERS).map(t => t.tris); expect([...b].sort((x, y) => x - y)).toEqual(b)
  })
})
describe('mallas y puntos ópticos', () => {
  const read = (n: string) => { const b = gunzipSync(readFileSync(`src/render3d/sculpts/${n}`)); return parseSculpture(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer) }
  it('el recuento sin construir coincide con la malla y los vértices van compactos', () => {
    const s = read('vigilantes.bin')
    for (const alt of [false, true]) { const m = buildSculpture(s, 1, '#fff', alt, {}), g = m.body; expect(sculptureTriangles(s, 1, alt)).toBe(m.triangles); const bytes = Object.values(g.attributes).reduce((n, a) => n + a.array.byteLength, 0) / g.attributes.position.count; expect(bytes).toBeLessThanOrEqual(46) }
    expect(sculptureTriangles(s, 1, true)).not.toBe(sculptureTriangles(s, 1, false))
  })
  it('los colores compactos se leen como los originales', () => { const c = buildSculpture(read('cuadrilla.bin'), 3, '#ffffff', false, {}).body.attributes.color; let top = 0; for (let i = 0; i < c.count; i++) { const v = c.getX(i); if (!(v >= 0 && v <= 1)) throw new Error(`color ${v}`); top = Math.max(top, v) } expect(top).toBeGreaterThan(0.5) })
  it('los ojos quedan dentro del cuerpo en todas las unidades', () => { for (const f of BUILTIN) for (const d of f.units) { const e = eyeHeight(f, d, 0); expect(e, d.id).toBeGreaterThan(0.45); expect(e, d.id).toBeLessThan(6) } for (const id of Object.keys(EYE)) { const m = buildSculpture(read(`${id}.bin`), 3, '#fff', false, {}); expect(EYE[id], id).toBeLessThan(m.height); expect(EYE[id], id).toBeGreaterThan(m.height * 0.4) } })
  it('las peanas no crecen de radio ni tapan los pies', () => { for (const s of ['lisa', 'faro', 'dique'] as const) for (const fine of [false, true]) { const g = baseGeometry(s, fine), b = g.boundingBox!; expect(b.max.x).toBeLessThan(1.05); expect(b.min.z).toBeGreaterThan(-1.05); expect(b.max.y).toBeLessThan(1.5); expect(b.min.y).toBeGreaterThan(-0.05); expect(g.attributes.position.count / 3).toBeLessThan(fine ? 9_000 : 1_500) } })
})
describe('control de carga', () => {
  const settle = (cost: (l: Load) => number, l: Load = { res: 1, relief: 1 }) => { let n = 0, prev: Load; do { prev = l; l = govern(l, cost(l)); n++ } while (l !== prev && n < 60); return { l, n } }
  it('primero baja píxeles, luego geometría, y respeta los mínimos', () => {
    expect(govern({ res: 1, relief: 1 }, 60)).toEqual({ res: 0.85, relief: 1 }); expect(govern({ res: MIN_RES, relief: 1 }, 60)).toEqual({ res: MIN_RES, relief: 0.75 })
    expect(settle(() => 500).l).toEqual({ res: MIN_RES, relief: MIN_RELIEF }); const calm = { res: 1, relief: 1 }; expect(govern(calm, 10)).toBe(calm)
  })
  it('se estabiliza por debajo del límite sin oscilar, y se recupera si sobra potencia', () => {
    for (const base of [20, 40, 55, 70, 90]) { const cost = (l: Load) => base * l.res ** 2, { l, n } = settle(cost); expect(n, `${base} ms`).toBeLessThan(20); expect(cost(l)).toBeLessThanOrEqual(SLOW_MS) }
    expect(settle(() => 5, { res: MIN_RES, relief: MIN_RELIEF }).l).toEqual({ res: 1, relief: 1 })
  })
})
