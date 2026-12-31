import { createGame } from '../src/engine/game'
import { BUILTIN } from '../src/data/factions'
import { SCENARIOS } from '../src/data/maps'
import type { ArmyEntry, GameMap, GameState, MandateId, PlayerId, Terrain, Unit, Vec } from '../src/engine/types'

export const factions = Object.fromEntries(BUILTIN.map(f => [f.id, f]))
export const flat = (terrain: Terrain[] = []): GameMap => ({ id: 't', name: 't', w: 60, h: 42, deploy: 12, terrain })
export const rect = (x: number, y: number, w: number, h: number): Vec[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }]
interface P { f: string; units: ArmyEntry[]; doc?: string; mandates?: MandateId[] }
/** Partida ya desplegada, ronda 1, fase pedida, con las unidades donde diga la prueba. */
export function scene(a: P, b: P, o: { map?: GameMap; phase?: GameState['phase']; seed?: number; scenario?: number } = {}): GameState {
  const mk = (p: P, n: string) => ({ name: n, ai: null, mandates: p.mandates ?? [], army: { id: n, name: n, factionId: p.f, doctrineId: p.doc ?? factions[p.f].doctrines[0].id, limit: 9999, units: p.units } })
  const s = createGame({ seed: o.seed ?? 1, map: o.map ?? flat(), scenario: SCENARIOS[o.scenario ?? 0], factions, players: [mk(a, 'A'), mk(b, 'B')] })
  s.round = 1; s.phase = o.phase ?? 'maniobra'; s.active = 0; s.initiative = 0
  s.players[0].command = s.players[1].command = 6
  return s
}
export function put(s: GameState, id: string, x: number, y: number): Unit {
  const u = s.units.find(v => v.id === id)!
  const r = factions[s.players[u.owner as PlayerId].factionId].units.find(d => d.id === u.defId)!.radius
  u.figures.forEach((f, i) => { f.pos = { x, y: y + (i - (u.figures.length - 1) / 2) * (2 * r + 0.1) } })
  u.deployed = true
  return u
}
