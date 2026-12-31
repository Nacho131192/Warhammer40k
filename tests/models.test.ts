import { describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/factions'
import { LIVERIES } from '../src/render3d/liveries'
import { hasSculpt, modelFor } from '../src/render3d/models'

describe('miniaturas', () => {
  for (const f of BUILTIN) for (const d of f.units) it(`${f.name}: ${d.name}`, () => {
    expect(hasSculpt(d.id)).toBe(true)
    for (const alt of [false, true]) {
      const near = modelFor(f, d, 0, alt, 0), mid = modelFor(f, d, 0, alt, 2), far = modelFor(f, d, 0, alt, 3)
      for (const g of [near.body, ...near.aims.map(a => a.geo)]) for (const x of g.attributes.position.array) if (!Number.isFinite(x)) throw new Error('vértice no válido')
      expect(near.body.boundingBox!.min.y).toBeGreaterThan(-0.2)
      expect(near.height).toBeGreaterThan(0.7); expect(near.height).toBeLessThan(6)
      expect(near.triangles).toBeLessThan(90_000); expect(modelFor(f, d, 0, alt, 1).triangles, 'nivel de partida').toBeLessThan(48_000)
      expect(mid.triangles).toBeLessThan(near.triangles * 0.75); expect(far.triangles).toBeLessThan(mid.triangles * 0.75)
      expect(Math.abs(far.height - near.height), 'la silueta se conserva').toBeLessThan(0.35)
    }
  })
  it('las piezas de artillería y los colosos con torreta apuntan por separado', () => {
    for (const [f, u] of [[3, 'acorazado'], [3, 'corbeta'], [3, 'bombardera'], [3, 'chalupa'], [0, 'grua'], [1, 'yate']] as const) expect(modelFor(BUILTIN[f], BUILTIN[f].units.find(x => x.id === u)!, 0, false).aims.length, u).toBeGreaterThan(0)
  })
  it('cada esquema de color cambia el modelo y sus pinturas existen', () => {
    for (const f of BUILTIN) { const cols = LIVERIES[f.id].map(l => f.units.map(d => modelFor(f, d, 0, false, 3, l.id).body.attributes.color.array.slice(0, 9000)).map(a => Array.from(a).reduce((x, y) => x + y, 0)).join()); expect(new Set(cols).size, f.id).toBe(3) }
  })
  it('una facción propia recibe un modelo genérico', () => {
    const f = { ...BUILTIN[0], id: 'mia' }
    expect(modelFor(f, { ...f.units[2], id: 'rara' }, 1, false).triangles).toBeGreaterThan(100)
  })
})
