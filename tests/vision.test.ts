import { describe, expect, it } from 'vitest'
import { shootingVolley } from '../src/engine/combat'
import { chooseAction } from '../src/engine/ai'
import { randomArmy } from '../src/engine/army'
import { applyAction, createGame } from '../src/engine/game'
import { defOf, enemiesOf, figureSight, onTable, unitsOf } from '../src/engine/query'
import { Rng } from '../src/engine/rng'
import { computeVision, eyesOf, obstacleAhead, sightReport, visionAt, visionRays, visionSteps } from '../src/engine/vision'
import { BUILTIN } from '../src/data/factions'
import { boardFor, buildMap, MAP_DEFS, SCENARIOS } from '../src/data/maps'
import { flat, put, rect, scene } from './helpers'

const one = { unitId: 'capataz', size: 1 }, foe = { unitId: 'segadoras', size: 10 }
describe('campo de visión', () => {
  it('la roca oculta, el coral cubre y el resto queda despejado', () => {
    const s = scene({ f: 'dique', units: [one] }, { f: 'sal', units: [foe] }, { map: flat([{ id: 'r', kind: 'roca', poly: rect(20, 18, 4, 6) }, { id: 'c', kind: 'coral', poly: rect(20, 30, 4, 6) }]) })
    const f = computeVision(s, [{ x: 10, y: 21 }], 1); expect(visionAt(f, { x: 35.5, y: 21.5 })).toBe(0); expect(visionAt(f, { x: 15.5, y: 21.5 })).toBe(2); expect(visionAt(f, { x: 30.5, y: 38.5 })).toBe(1); expect(visionAt(f, { x: -1, y: 3 })).toBe(0)
    const r = visionRays(f, { x: 10, y: 21 }, 4); expect(r[0]).toBeGreaterThan(8); expect(r[0]).toBeLessThan(12); expect(r[1]).toBeGreaterThan(18)
  })
  it('la retícula mide hasta el obstáculo, y por encima de él si se mira alto', () => {
    const s = scene({ f: 'dique', units: [one] }, { f: 'sal', units: [foe] }, { map: flat([{ id: 'r', kind: 'roca', poly: rect(20, 18, 4, 6) }]) }), hit = obstacleAhead(s, { x: 10, y: 21 }, 0, 0, 1.6)!
    expect(hit.kind).toBe('roca'); expect(hit.dist).toBeCloseTo(10, 0); expect(obstacleAhead(s, { x: 10, y: 21 }, 0, 0.3, 1.6)).toBeNull(); expect(obstacleAhead(s, { x: 10, y: 21 }, Math.PI, 0, 1.6)).toBeNull()
  })
  it('se calcula por tandas y da lo mismo que de una vez', () => { const s = scene({ f: 'dique', units: [one] }, { f: 'sal', units: [foe] }, { map: buildMap('cascos', 'grande') }); let n = 0, last; for (const x of visionSteps(s, [{ x: 5, y: 5 }], 1)) { n++; last = x } expect(n).toBe(42); expect(last!.data).toEqual(computeVision(s, [{ x: 5, y: 5 }], 1).data) })
  it('el informe respeta sigilo, alcance y obstáculos', () => {
    const s = scene({ f: 'dique', units: [{ unitId: 'cuadrilla', size: 10 }] }, { f: 'sal', units: [{ unitId: 'vigia', size: 1 }, foe] }, { phase: 'fuego', map: flat([{ id: 'r', kind: 'roca', poly: rect(20, 4, 3, 34) }]) }), u = put(s, '0-0', 10, 20); put(s, '1-0', 10, 40); put(s, '1-1', 45, 20)
    const [near, far] = sightReport(s, u); expect(near).toMatchObject({ id: '1-0', sight: near.gap > 12 ? 'nada' : 'libre' }); expect(far).toMatchObject({ id: '1-1', sight: 'nada', inRange: false, through: ['roca'] }); expect(far.reason).toBeTruthy()
  })
  it('en partidas reales, lo dibujado y el motor nunca se contradicen', () => {
    let checked = 0
    for (let g = 0; g < 6; g++) {
      const r = new Rng(g + 5), A = BUILTIN[g], B = BUILTIN[(g + 1) % 6], fs = Object.fromEntries(BUILTIN.map(f => [f.id, f])), mk = (f: typeof A) => ({ name: f.name, ai: 'normal' as const, army: randomArmy(f, 500, () => r.next()), mandates: [] })
      let s = createGame({ seed: g + 1, map: buildMap(MAP_DEFS[g % 3].id, boardFor(500)), scenario: SCENARIOS[0], factions: fs, players: [mk(A), mk(B)] })
      for (let n = 0; n < 45 && s.phase !== 'fin'; n++) s = applyAction(s, chooseAction(s)).state
      for (const u of unitsOf(s, 0).filter(onTable)) {
        const f = computeVision(s, eyesOf(u), 0.5), rep = sightReport(s, u)
        for (const e of enemiesOf(s, 0)) {
          const line = rep.find(l => l.id === e.id)!, v = shootingVolley(s, u, e), seen = Math.max(...e.figures.map(q => visionAt(f, q.pos)))
          // Si el motor deja disparar en directo, el informe tiene que verlo.
          if (v.groups.some(x => !x.weapon.traits.some(t => t.key === 'indirecta'))) expect(line.sight).not.toBe('nada')
          // Si el centro de una figura cae en zona despejada, alguna figura la ve de verdad (se admite el error de media casilla en los bordes).
          if (seen === 2 && !defOf(s, e).abilities.some(a => a.key === 'sigiloso')) { checked++; const real = u.figures.some(q => figureSight(s, q.pos, defOf(s, u).radius, e).sight !== 'nada'); expect(real).toBe(true) }
        }
      }
    }
    expect(checked).toBeGreaterThan(20)
  })
})
