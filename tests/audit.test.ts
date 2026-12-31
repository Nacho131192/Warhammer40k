import { describe, expect, it } from 'vitest'
import { chooseAction } from '../src/engine/ai'
import { shootingVolley } from '../src/engine/combat'
import { applyAction, createGame } from '../src/engine/game'
import { getUnit, isEngaged, sightBetween } from '../src/engine/query'
import type { Faction, GameState } from '../src/engine/types'
import { BUILTIN } from '../src/data/factions'
import { buildMap, SCENARIOS } from '../src/data/maps'
import { flat, put, rect, scene } from './helpers'

const play = (s: GameState, max = 1500) => { let n = 0; while (s.phase !== 'fin') { if (++n > max) throw new Error(`bloqueo en ${s.phase}, ronda ${s.round}`); s = applyAction(s, chooseAction(s)).state } return s }

describe('auditoría', () => {
  it('una unidad que no cabe en la zona no bloquea la partida', () => {
    const big: Faction = structuredClone(BUILTIN[0]); big.id = 'mia'
    big.units.forEach(u => { u.radius = 3; u.sizes = [{ count: 30, points: 50 }] })
    const army = (id: string) => ({ id, name: id, factionId: 'mia', doctrineId: big.doctrines[0].id, limit: 500, units: big.units.map(u => ({ unitId: u.id, size: 30 })) })
    const p = (n: string) => ({ name: n, ai: 'normal' as const, army: army(n), mandates: [] })
    expect(play(createGame({ seed: 3, map: buildMap('arrecife', 'chico'), scenario: SCENARIOS[0], factions: { mia: big }, players: [p('A'), p('B')] })).phase).toBe('fin')
  })
  it('la línea de visión es simétrica cuando se tapa del todo', () => {
    for (const [x, y] of [[18, 15], [20, 19], [24, 10]] as const) {
      const s = scene({ f: 'dique', units: [{ unitId: 'capataz', size: 1 }] }, { f: 'sal', units: [{ unitId: 'vigia', size: 1 }] }, { map: flat([{ id: 'r', kind: 'roca', poly: rect(x, y, 4, 12) }]) })
      const a = { x: 10, y: 21 }, b = { x: 34, y: 21 }
      expect(sightBetween(s, a, b, 0.6) === 'nada').toBe(sightBetween(s, b, a, 0.6) === 'nada')
    }
  })
  it('quien ha sido trabado en choque no puede disparar ni ser objetivo', () => {
    const s = scene({ f: 'dique', units: [{ unitId: 'cuadrilla', size: 10 }, { unitId: 'capataz', size: 1 }] }, { f: 'sal', units: [{ unitId: 'segadoras', size: 10 }] }, { phase: 'fuego' })
    put(s, '0-0', 20, 20); put(s, '0-1', 10, 20); put(s, '1-0', 21.6, 20)
    expect(isEngaged(s, getUnit(s, '1-0')!)).toBe(true)
    expect(shootingVolley(s, getUnit(s, '0-1')!, getUnit(s, '1-0')!).groups).toHaveLength(0)
  })
  it('recorre las fases en orden y termina en la última ronda', () => {
    let s = scene({ f: 'dique', units: [{ unitId: 'capataz', size: 1 }] }, { f: 'sal', units: [{ unitId: 'vigia', size: 1 }] })
    put(s, '0-0', 3, 3); put(s, '1-0', 57, 39)
    const seen: string[] = []
    for (let n = 0; s.phase !== 'fin' && n < 60; n++) { const k = `${s.round}${s.phase}`; if (seen.at(-1) !== k) seen.push(k); s = applyAction(s, { t: 'endPhase' }).state }
    expect(s.phase).toBe('fin'); expect(s.round).toBe(5)
    expect(seen.filter(k => k.endsWith('maniobra'))).toHaveLength(5)
    expect(s.players[0].vpByRound).toHaveLength(5)
    expect(s.players.map(p => p.vp)).toEqual(s.players.map(p => p.vpByRound.reduce((a, b) => a + b, 0)))
  })
})
