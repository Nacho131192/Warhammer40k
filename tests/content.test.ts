import { describe, expect, it } from 'vitest'
import { armyIssues, armyPoints, randomArmy } from '../src/engine/army'
import { parseFaction } from '../src/engine/custom'
import { polyDist } from '../src/engine/geometry'
import { Rng } from '../src/engine/rng'
import { BUILTIN } from '../src/data/factions'
import { buildMap, MAP_DEFS, SCENARIOS } from '../src/data/maps'

describe('contenido', () => {
  it('las facciones incluidas pasan su propio validador', () => {
    for (const f of BUILTIN) expect(parseFaction(JSON.stringify(f), []).errors).toEqual([])
  })
  it('el validador explica los errores y protege los identificadores incluidos', () => {
    expect(parseFaction('{', []).errors[0]).toMatch(/JSON/)
    expect(parseFaction('[]', []).errors[0]).toMatch(/objeto/)
    expect(parseFaction(JSON.stringify(BUILTIN[0]), ['dique']).errors[0]).toMatch(/incluida/)
    const bad = structuredClone(BUILTIN[0]); bad.units[0].weapons = ['nada']; bad.weapons[0].attacks = '99d99'
    expect(parseFaction(JSON.stringify(bad), []).errors.length).toBe(2)
  })
  it('los mapas son simétricos y ninguna fuente cae en terreno infranqueable', () => {
    for (const d of MAP_DEFS) for (const size of ['chico', 'grande'] as const) {
      const m = buildMap(d.id, size)
      for (const sc of SCENARIOS) for (const f of sc.fuentes) for (const t of m.terrain)
        if (t.kind === 'roca') expect(polyDist({ x: f.x * m.w, y: f.y * m.h }, t.poly), `${d.id}/${size}/${f.name}`).toBeGreaterThan(0.6)
      const area = (side: number) => m.terrain.filter(t => t.id[0] === 'ab'[side]).length
      expect(area(0)).toBe(area(1))
    }
  })
  it('genera ejércitos legales a todos los límites', () => {
    const r = new Rng(4)
    for (const f of BUILTIN) for (const lim of [500, 1000, 1500]) for (let i = 0; i < 10; i++) {
      const a = randomArmy(f, lim, () => r.next())
      expect(armyIssues(f, a)).toEqual([]); expect(armyPoints(f, a)).toBeGreaterThan(lim * 0.85)
    }
  })
})
