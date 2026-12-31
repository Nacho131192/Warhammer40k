import { afterAll, describe, expect, it } from 'vitest'
import { BUILTIN } from '../src/data/factions'
import { EQUIVALENTS, plain, setEquivalents, withEquivalents, word } from '../src/data/equivalencias'
import { ABILITY_TEXT, TERRAIN_TEXT, TRAIT_TEXT } from '../src/data/glossary'
import { COMMON_ORDERS, MANDATES } from '../src/data/orders'

afterAll(() => setEquivalents(false))
describe('equivalencias', () => {
  it('cubren todas las facciones, unidades, armas, doctrinas y órdenes', () => {
    for (const f of BUILTIN) { const e = EQUIVALENTS.FACTION[f.id]; expect(e, f.id).toBeTruthy(); for (const [k, list] of [['units', f.units], ['weapons', f.weapons], ['doctrines', f.doctrines], ['orders', f.orders]] as const) expect(Object.keys(e[k]).sort(), `${f.id} ${k}`).toEqual(list.map(x => x.id).sort()) }
    const T = EQUIVALENTS.TERMS; expect(Object.keys(T.trait).sort()).toEqual(Object.keys(TRAIT_TEXT).sort()); expect(Object.keys(T.ability).sort()).toEqual(Object.keys(ABILITY_TEXT).sort()); expect(Object.keys(T.terrain).sort()).toEqual(Object.keys(TERRAIN_TEXT).sort()); expect(Object.keys(T.order).sort()).toEqual(COMMON_ORDERS.map(o => o.id).sort()); expect(Object.keys(T.mandate).sort()).toEqual(MANDATES.map(m => m.id).sort())
  })
  it('se encienden y se apagan sin dejar rastro ni acumularse', () => {
    const before = JSON.stringify([TRAIT_TEXT.rafaga.name, COMMON_ORDERS, MANDATES])
    setEquivalents(true); setEquivalents(true); const f = withEquivalents(BUILTIN[4]); expect(f.units[2].name).toBe('Vigilantes (≈ Intercessors)'); expect(plain(f.units[2].name)).toBe('Vigilantes'); expect(TRAIT_TEXT.asalto.name).toBe('Asalto'); expect(word('PM')).toBe('PM (≈ CP)'); expect(COMMON_ORDERS[2].name.match(/≈/g)).toHaveLength(1)
    expect(BUILTIN[4].units[2].name).toBe('Vigilantes'); expect(f.units[2].move).toBe(BUILTIN[4].units[2].move)
    setEquivalents(false); expect(JSON.stringify([TRAIT_TEXT.rafaga.name, COMMON_ORDERS, MANDATES])).toBe(before); expect(withEquivalents(BUILTIN[4])).toBe(BUILTIN[4])
  })
})
