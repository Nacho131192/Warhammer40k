import { describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/factions'
import { hasSculpt, modelFor } from '../src/render3d/models'

describe('miniaturas', () => {
  for (const f of BUILTIN) for (const d of f.units) it(`${f.name}: ${d.name}`, () => {
    expect(hasSculpt(d.id)).toBe(true)
    for (const alt of [false, true]) {
      const g = modelFor(f, d, 0, alt), b = g.boundingBox!, pos = g.attributes.position
      for (let i = 0; i < pos.count * 3; i++) if (!Number.isFinite(pos.array[i])) throw new Error('vértice no válido')
      expect(pos.count / 3).toBeLessThan(14_000)
      expect(b.min.y).toBeGreaterThan(-0.15); expect(b.max.y).toBeLessThan(6)
      expect(b.max.y, 'altura legible').toBeGreaterThan(0.7)
    }
    expect(modelFor(f, d, 0, false, 0.6).attributes.position.count).toBeLessThanOrEqual(modelFor(f, d, 0, false).attributes.position.count)
  })
  it('una facción propia recibe un modelo genérico', () => {
    const f = { ...BUILTIN[0], id: 'mia' }
    expect(modelFor(f, { ...f.units[2], id: 'rara' }, 1, false).attributes.position.count).toBeGreaterThan(100)
  })
})
