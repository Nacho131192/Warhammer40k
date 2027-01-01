/** Cada prueba compara el motor con el texto que lee el jugador en Reglas, fichas y órdenes. */
import { describe, expect, it } from 'vitest'
import { meanDamage, meleeVolley, rollVolley, shootingVolley, soak } from '../src/engine/combat'
import { applyAction, orderBlock, ordersFor, RuleError } from '../src/engine/game'
import { presenceAt, effectsOf, getUnit, isBroken } from '../src/engine/query'
import { Rng } from '../src/engine/rng'
import { sightReport } from '../src/engine/vision'
import { parseFaction } from '../src/engine/custom'
import { BUILTIN } from '../src/data/factions'
import { flat, put, rect, scene } from './helpers'

const u = (unitId: string, size = 1, optionId?: string) => ({ unitId, size, ...(optionId ? { optionId } : {}) })
const order = (s: ReturnType<typeof scene>, p: 0 | 1, id: string) => ordersFor(s, p).find(o => o.id === id)!

describe('presión', () => {
  it('Inquebrantable divide también la presión de retirarse', () => {
    const s = scene({ f: 'faro', units: [u('alabarderos', 5), u('vigilantes', 5)] }, { f: 'dique', units: [u('cuadrilla', 10), u('cuadrilla', 10)] })
    put(s, '0-0', 20, 10); put(s, '1-0', 21.8, 10); put(s, '0-1', 20, 30); put(s, '1-1', 21.8, 30)
    const a = applyAction(s, { t: 'move', unit: '0-0', to: { x: 15, y: 10 }, formation: 'grupo' }).state
    expect(getUnit(a, '0-0')!.retreated).toBe(true); expect(getUnit(a, '0-0')!.pressure).toBe(0)
    expect(getUnit(applyAction(s, { t: 'move', unit: '0-1', to: { x: 15, y: 30 }, formation: 'grupo' }).state, '0-1')!.pressure).toBe(1)
  })
  it('Inquebrantable divide la presión de la pleamar', () => {
    const s = scene({ f: 'faro', units: [u('alabarderos', 5), u('vigilantes', 5)] }, { f: 'dique', units: [u('capataz')] }, { map: flat([{ id: 'c', kind: 'canal', poly: rect(10, 0, 10, 42) }]), phase: 'choque' })
    s.scenario = { ...s.scenario, tide: [2, 2, 2, 2, 2] }; put(s, '0-0', 15, 10); put(s, '0-1', 15, 30); put(s, '1-0', 50, 20); s.units.forEach(x => { x.fought = true })
    const r = applyAction(s, { t: 'endPhase' }).state; expect(r.round).toBe(2); expect(getUnit(r, '0-0')!.pressure).toBe(1); expect(getUnit(r, '0-1')!.pressure).toBe(2)
  })
})

describe('deflagración', () => {
  const chain = () => {
    const s = scene({ f: 'faro', units: [u('gran_faro'), u('atalayas', 3)] }, { f: 'dique', units: [u('grua'), u('grua'), u('tuneladora'), u('capataz')] }, { phase: 'fuego' })
    put(s, '0-0', 12, 20); put(s, '1-0', 28, 20).figures[0].hp = 1; put(s, '1-1', 33.5, 20).figures[0].hp = 1; put(s, '1-2', 31, 24.5).figures[0].hp = 1; put(s, '1-3', 50, 5); put(s, '0-1', 35, 5)
    s.players[0].mandates = [{ id: 'colosos', vp: 0 }]; return s
  }
  it('una cadena destruye y cuenta cada coloso una sola vez', () => {
    let seen = false
    for (let seed = 1; seed < 60 && !seen; seed++) { const r = applyAction({ ...chain(), rng: seed }, { t: 'shoot', unit: '0-0', target: '1-0' }).state; if (['1-0', '1-1', '1-2'].some(x => getUnit(r, x)!.figures.length)) continue; seen = true; expect(r.players[0].killsThisRound).toBe(3); expect(r.players[0].colossiThisRound).toBe(3); for (const x of ['1-1', '1-2']) expect(r.log.filter(l => l.text === `${getUnit(r, x)!.name} queda destruida.`)).toHaveLength(1) }
    expect(seen).toBe(true)
  })
  it('cada explosión se mide desde quien explota', () => {
    let seen = false
    for (let seed = 1; seed < 60 && !seen; seed++) {
      const s = scene({ f: 'faro', units: [u('gran_faro')] }, { f: 'dique', units: [u('grua'), u('grua'), u('cuadrilla', 10)] }, { phase: 'fuego', seed }); s.rng = seed
      put(s, '0-0', 10, 20); put(s, '1-0', 24, 20).figures[0].hp = 1; put(s, '1-1', 31, 20).figures[0].hp = 1; put(s, '1-2', 37, 20) // la cuadrilla solo está cerca de la segunda
      const r = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-0' }).state; if (getUnit(r, '1-1')!.figures.length || getUnit(r, '1-0')!.figures.length) continue
      seen = true; expect(r.log.some(l => l.text.startsWith('La deflagración') && l.text.includes('Cuadrilla'))).toBe(true)
    }
    expect(seen).toBe(true)
  })
})

describe('disparo', () => {
  it('Indirecta resta 2, no 3: no ver al objetivo no es cobertura', () => {
    const s = scene({ f: 'dique', units: [u('morteros', 3)] }, { f: 'faro', units: [u('vigilantes', 5)] }, { phase: 'fuego', map: flat([{ id: 'r', kind: 'roca', poly: rect(20, 5, 3, 32) }]) }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 36, 20), g = shootingVolley(s, a, t).groups[0]
    expect(g.need).toBe(7); expect(g.covered).toBe(false)
    t.effects = { cover: true }; expect(shootingVolley(s, a, t).groups[0].need).toBe(8) // a cubierto de verdad
  })
  it('haber disparado en Fuego no impide la alerta contra una carga', () => {
    const s = scene({ f: 'dique', units: [u('cuadrilla', 10)] }, { f: 'sal', units: [u('segadoras', 10), u('segadoras', 10)] }, { phase: 'fuego' }); put(s, '0-0', 30, 20).alert = true; put(s, '1-0', 45, 20); put(s, '1-1', 35, 30)
    const r = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-0' }).state, me = getUnit(r, '0-0')!; expect(me.fired).toBe(true); expect(shootingVolley(r, me, getUnit(r, '1-1')!, true).groups.length).toBeGreaterThan(0)
    expect(sightReport(r, me)[0].reason).toBe('Ya ha disparado')
  })
  it('la media tiene en cuenta los impactos perforantes', () => {
    const s = scene({ f: 'faro', units: [u('atalayas', 3)] }, { f: 'dique', units: [u('tuneladora')] }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 35, 20), v = shootingVolley(s, a, t), rng = new Rng(4); let sum = 0
    for (let i = 0; i < 20_000; i++) sum += soak([t.figures[0].hp], rollVolley(v, rng).damages.map(d => d.dmg)).dealt
    expect(Math.abs(meanDamage(v, t) - sum / 20_000)).toBeLessThan(0.05)
  })
})

describe('órdenes', () => {
  it('se dan a cualquier unidad que no haya actuado, aunque no tenga objetivo', () => {
    const s = scene({ f: 'dique', units: [u('capataz'), u('cuadrilla', 10)] }, { f: 'faro', units: [u('vigilantes', 5)] }, { phase: 'fuego' }); const far = put(s, '0-0', 5, 5); put(s, '0-1', 20, 20); put(s, '1-0', 38, 20)
    expect(orderBlock(s, far, order(s, 0, 'apuntalar'))).toBeNull()
    const r = applyAction(s, { t: 'order', unit: '0-0', order: 'apuntalar' }).state; expect(r.active).toBe(0); expect(effectsOf(r, getUnit(r, '0-0')!).armor).toBe(2)
    far.fired = true; expect(orderBlock(s, far, order(s, 0, 'apuntalar'))).toBe('Ya ha actuado en esta fase')
  })
  it('Apuntalar protege en Choque antes de que llegue la carga', () => {
    const s = scene({ f: 'dique', units: [u('cuadrilla', 10)] }, { f: 'faro', units: [u('alabarderos', 5)] }, { phase: 'choque' }), me = put(s, '0-0', 20, 20), foe = put(s, '1-0', 40, 20), before = meleeVolley(s, foe, me, true).groups[0].penNeed
    expect(orderBlock(s, me, order(s, 0, 'apuntalar'))).toBeNull(); const r = applyAction(s, { t: 'order', unit: '0-0', order: 'apuntalar' }).state; expect(meleeVolley(r, getUnit(r, '1-0')!, getUnit(r, '0-0')!, true).groups[0].penNeed).toBe(3); expect(before).toBe(2)
  })
})

describe('Orden del Faro (≈ Marines Espaciales)', () => {
  it('Guardia eterna: +1 de blindaje junto a una fuente y 1 de presión menos por ronda', () => {
    const s = scene({ f: 'faro', units: [u('vigilantes', 5)] }, { f: 'dique', units: [u('cuadrilla', 10)] }, { phase: 'choque' }), a = put(s, '0-0', 30, 21); put(s, '1-0', 50, 5)
    expect(effectsOf(s, a).armor).toBe(1); put(s, '0-0', 20, 32); expect(effectsOf(s, a).armor ?? 0).toBe(0)
    a.pressure = 5; s.units.forEach(x => { x.fought = true }); const r = applyAction(s, { t: 'endPhase' }).state; expect(getUnit(r, '0-0')!.pressure).toBeLessThanOrEqual(3)
  })
  it('Juramento de la luz reduce el daño, con 1 como mínimo', () => {
    const s = scene({ f: 'dique', units: [u('grua', 1, 'testigos')] }, { f: 'faro', units: [u('alabarderos', 5)] }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 30, 20), plain = shootingVolley(s, a, t).groups[0]; t.effects = { ...order(s, 1, 'juramento').effects }; const g = shootingVolley(s, a, t).groups[0]
    expect(g.dmgReduction).toBe(1); expect(g.penNeed).toBe(Math.min(10, plain.penNeed + 1)); const rng = new Rng(2); for (let i = 0; i < 200; i++) for (const d of rollVolley({ groups: [g] }, rng).damages) expect(d.dmg).toBeGreaterThanOrEqual(1)
  })
  it('las lentes de quemar penetran mejor en colosos y el equipo se reparte bien', () => {
    const s = scene({ f: 'faro', units: [u('vigilantes', 10, 'lente')] }, { f: 'dique', units: [u('tuneladora'), u('cuadrilla', 10)] }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20); put(s, '1-0', 30, 15); put(s, '1-1', 30, 30)
    expect(a.figures.filter(f => f.weapons.includes('lente'))).toHaveLength(2); const pen = (id: string) => shootingVolley(s, a, getUnit(s, id)!).groups.find(g => g.weapon.id === 'lente')!.penNeed
    expect(pen('1-0')).toBe(16 - 9 - 2); expect(pen('1-1')).toBe(2)
  })
  it('Cristal templado solo cubre a más de 18″', () => {
    const s = scene({ f: 'dique', units: [u('grua')] }, { f: 'faro', units: [u('vigilantes', 5)], doc: 'cristal' }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 26, 20); expect(shootingVolley(s, a, t).groups[0].covered).toBe(false); put(s, '1-0', 34, 20); expect(shootingVolley(s, a, t).groups[0].covered).toBe(true)
  })
})
describe('Compañía del Dique (≈ Votann)', () => {
  it('Muro firme y Parapeto exigen quedarse quieto', () => {
    const s = scene({ f: 'faro', units: [u('vigilantes', 5)] }, { f: 'dique', units: [u('escuderos', 5)] }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 30, 20), g0 = shootingVolley(s, a, t).groups[0]; t.still = true; const g1 = shootingVolley(s, a, t).groups[0]
    expect(g1.penNeed).toBe(g0.penNeed + 1); expect(g1.need).toBe(g0.need + 1); expect(g0.covered).toBe(false); expect(g1.covered).toBe(true)
  })
  it('los sopletes ignoran la cobertura y las mazas sustituyen al percutor', () => {
    const s = scene({ f: 'dique', units: [u('buzos', 5, 'soplete'), u('escuderos', 5, 'maza')] }, { f: 'faro', units: [u('vigilantes', 5)] }, { phase: 'fuego' }), a = put(s, '0-0', 10, 20), t = put(s, '1-0', 18, 20); t.effects = { cover: true }
    const g = shootingVolley(s, a, t).groups.find(x => x.weapon.id === 'soplete')!; expect(g.auto).toBe(true); expect(g.covered).toBe(false); expect(g.count).toBe(2); expect(getUnit(s, '0-1')!.figures.filter(f => f.weapons.join() === 'maza')).toHaveLength(2)
  })
  it('Obra avanzada y Guía se suman hasta el tope de +2', () => {
    const s = scene({ f: 'dique', units: [u('cuadrilla', 10, 'arpon'), u('capataz')] }, { f: 'faro', units: [u('campanario')] }, { phase: 'fuego' }), a = put(s, '0-0', 30, 21); put(s, '0-1', 28, 21); a.still = true; const t = put(s, '1-0', 46, 21)
    expect(shootingVolley(s, a, t).groups.find(g => g.weapon.id === 'arpon')!.need).toBe(3); a.pressure = 9; expect(isBroken(s, a)).toBe(true); expect(presenceAt(s, s.fuentes[2], 0)).toBe(1) // solo el capataz
  })
})
describe('paquetes privados', () => {
  const base = () => { const f = structuredClone(BUILTIN[0]) as unknown as Record<string, any>; f.id = 'mia'; return f }
  it('rechaza valores que romperían el motor', () => {
    const bad = (edit: (f: Record<string, any>) => void) => { const f = base(); edit(f); return parseFaction(JSON.stringify(f), []).errors }
    expect(bad(() => {})).toEqual([])
    expect(bad(f => { f.weapons[1].traits[0].value = '1' }).join()).toContain('value'); expect(bad(f => { f.units[7].abilities[2].value = -4 }).join()).toContain('value')
    expect(bad(f => { f.units[2].options[0].perFive = 0 }).join()).toContain('perFive'); expect(bad(f => { f.units[2].options[0].replaces = 'si' }).join()).toContain('replaces')
  })
})
it('RuleError sigue siendo el único error de reglas', () => { const s = scene({ f: 'dique', units: [u('capataz')] }, { f: 'faro', units: [u('farera')] }); put(s, '0-0', 10, 10); put(s, '1-0', 50, 10); expect(() => applyAction(s, { t: 'fight', unit: '0-0', target: '1-0' })).toThrow(RuleError) })
