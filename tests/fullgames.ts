import { expect } from 'vitest'
import { chooseAction } from '../src/engine/ai'
import { randomArmy } from '../src/engine/army'
import { dist } from '../src/engine/geometry'
import { applyAction, createGame } from '../src/engine/game'
import { defOf, onTable } from '../src/engine/query'
import { Rng } from '../src/engine/rng'
import type { GameState } from '../src/engine/types'
import { BUILTIN } from '../src/data/factions'
import { boardFor, buildMap, MAP_DEFS, SCENARIOS } from '../src/data/maps'

const factions = Object.fromEntries(BUILTIN.map(f => [f.id, f]))

function invariants(s: GameState) {
  for (const u of s.units) {
    if (!onTable(u)) continue
    const d = defOf(s, u)
    for (const f of u.figures) {
      expect(f.hp).toBeGreaterThan(0); expect(f.hp).toBeLessThanOrEqual(d.hp)
      expect(f.pos.x).toBeGreaterThanOrEqual(d.radius - 0.01); expect(f.pos.x).toBeLessThanOrEqual(s.map.w - d.radius + 0.01)
      expect(f.pos.y).toBeGreaterThanOrEqual(d.radius - 0.01); expect(f.pos.y).toBeLessThanOrEqual(s.map.h - d.radius + 0.01)
    }
  }
  const all = s.units.filter(onTable).flatMap(u => u.figures.map(f => ({ p: f.pos, r: defOf(s, u).radius, u: u.id })))
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++)
    if (dist(all[i].p, all[j].p) < all[i].r + all[j].r - 0.02) throw new Error(`peanas solapadas ${all[i].u} ${all[j].u}`)
  for (const p of s.players) { expect(p.command).toBeGreaterThanOrEqual(0); expect(p.command).toBeLessThanOrEqual(6) }
}

/** Seis partidas completas entre IA; cada archivo de prueba juega una cuarta parte. */
export function playPart(part: number) {
  const levels = ['facil', 'normal', 'dificil'] as const
  for (let g = part; g < 24; g += 4) {
      const r = new Rng(77 + g)
    const lim = [500, 1000, 1500][g % 3], A = BUILTIN[g % 6], B = BUILTIN[(g + 1 + ((g / 6) | 0)) % 6]
    let s = createGame({
      seed: g * 31 + 1, map: buildMap(MAP_DEFS[(g >> 1) % 3].id, boardFor(lim)), scenario: SCENARIOS[g % 3], factions,
      players: [{ name: 'A', ai: levels[g % 3], army: randomArmy(A, lim, () => r.next()), mandates: ['caza', 'sondeo'] }, { name: 'B', ai: levels[(g + 1) % 3], army: randomArmy(B, lim, () => r.next()), mandates: ['incursion', 'capitan'] }],
    })
    let n = 0
    while (s.phase !== 'fin') {
      if (++n > 1500) throw new Error('la partida no termina')
      s = applyAction(s, chooseAction(s)).state
      invariants(s)
      if (n === 20) { const copy = JSON.parse(JSON.stringify(s)) as GameState; expect(copy).toEqual(s); s = copy }
    }
    expect(s.winner).not.toBeNull()
  }
}
