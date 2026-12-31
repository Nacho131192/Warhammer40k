/** Consultas de solo lectura sobre la partida: atributos, distancias, visión y control. */
import { dist, pointInPoly, polyDist, segHitsPoly } from './geometry'
import type { AbilityKey, Effects, Figure, Fuente, GameState, PlayerId, Unit, UnitDef, Vec, Weapon } from './types'

export const ENGAGE = 1
export const FUENTE_RANGE = 3
export const RUN_BONUS = 4
export const CHARGE_BASE = 3
export const CHARGE_MAX = 12
export const COMMAND_CAP = 6

export const other = (p: PlayerId): PlayerId => (p === 0 ? 1 : 0)
export const factionOf = (s: GameState, p: PlayerId) => s.factions[s.players[p].factionId]
export function defOf(s: GameState, u: Unit): UnitDef {
  return factionOf(s, u.owner).units.find(d => d.id === u.defId)!
}
export function weaponOf(s: GameState, owner: PlayerId, id: string): Weapon {
  return factionOf(s, owner).weapons.find(w => w.id === id)!
}
export const ability = (s: GameState, u: Unit, key: AbilityKey) => defOf(s, u).abilities.find(a => a.key === key)
export const getUnit = (s: GameState, id: string) => s.units.find(u => u.id === id)
export const alive = (u: Unit) => u.figures.length > 0
export const onTable = (u: Unit) => u.deployed && u.figures.length > 0
export const unitsOf = (s: GameState, p: PlayerId) => s.units.filter(u => u.owner === p && alive(u))
export const enemiesOf = (s: GameState, p: PlayerId) => s.units.filter(u => u.owner !== p && onTable(u))
export const tide = (s: GameState) => s.scenario.tide[Math.min(s.round, s.scenario.tide.length) - 1] ?? 0
export const isColossus = (s: GameState, u: Unit) => defOf(s, u).tag === 'coloso'
export const isBroken = (s: GameState, u: Unit) => u.pressure >= defOf(s, u).temple

/** Distancia entre bordes de peana. */
export function unitGap(s: GameState, a: Unit, b: Unit): number {
  const r = defOf(s, a).radius + defOf(s, b).radius
  let best = Infinity
  for (const f of a.figures) for (const g of b.figures) best = Math.min(best, dist(f.pos, g.pos) - r)
  return best
}
export function pointGap(s: GameState, u: Unit, p: Vec): number {
  const r = defOf(s, u).radius
  return Math.min(...u.figures.map(f => dist(f.pos, p) - r))
}
export const engagedWith = (s: GameState, u: Unit) => enemiesOf(s, u.owner).filter(e => unitGap(s, u, e) <= ENGAGE + 1e-6)
export const isEngaged = (s: GameState, u: Unit) => engagedWith(s, u).length > 0
export function center(u: Unit): Vec {
  const n = u.figures.length || 1
  return { x: u.figures.reduce((a, f) => a + f.pos.x, 0) / n, y: u.figures.reduce((a, f) => a + f.pos.y, 0) / n }
}
export const inFuente = (s: GameState, u: Unit) => s.fuentes.some(f => pointGap(s, u, f.pos) <= FUENTE_RANGE)

/** Suma los modificadores de rasgo, doctrina y orden que ahora mismo se aplican a la unidad. */
export function effectsOf(s: GameState, u: Unit): Effects {
  const f = factionOf(s, u.owner)
  const doc = f.doctrines.find(d => d.id === s.players[u.owner].doctrineId)
  const out: Effects = {}
  const add = (e: Effects) => {
    for (const k of Object.keys(e) as (keyof Effects)[]) {
      const v = e[k]
      if (typeof v === 'number') (out as Record<string, number>)[k] = ((out[k] as number) ?? 0) + v
      else if (v) (out as Record<string, boolean>)[k] = true
    }
  }
  for (const p of [...f.trait.passives, ...(doc?.passives ?? [])]) {
    const ok =
      p.when === 'siempre' ||
      (p.when === 'quieta' && u.still) ||
      (p.when === 'corriendo' && u.ran) ||
      (p.when === 'marea' && tide(s) >= 1) ||
      (p.when === 'enFuente' && inFuente(s, u)) ||
      (p.when === 'cargando' && u.charged) ||
      (p.when === 'coloso' && isColossus(s, u))
    if (ok) add(p.effects)
  }
  add(u.effects)
  return out
}
/** Aura propia a 6″: la unidad se beneficia si ella o un aliado cercano tiene la habilidad. */
export function hasAura(s: GameState, u: Unit, key: AbilityKey): boolean {
  return unitsOf(s, u.owner).some(a => onTable(a) && ability(s, a, key) && (a === u || unitGap(s, a, u) <= 6))
}

export function moveOf(s: GameState, u: Unit): number {
  return defOf(s, u).move + (effectsOf(s, u).move ?? 0)
}
export function runOf(s: GameState, u: Unit): number {
  if (isBroken(s, u) || isEngaged(s, u)) return moveOf(s, u)
  return moveOf(s, u) + RUN_BONUS + (effectsOf(s, u).run ?? 0)
}

/* ---------- Visión ---------- */
export type Sight = 'nada' | 'cubierta' | 'libre'
/** Visión entre dos puntos. La usan el disparo, la previsión y el campo de visión dibujado. */
export function pointSight(s: GameState, a: Vec, b: Vec): Sight { return lineSight(s, a, b) }
function lineSight(s: GameState, a: Vec, b: Vec): Sight {
  let covered = false
  for (const t of s.map.terrain) {
    if (t.kind === 'canal') continue
    if (!segHitsPoly(a, b, t.poly)) continue
    if (t.kind === 'roca') return 'nada'
    if (t.kind === 'pecio') {
      // Se ve hacia dentro y desde dentro de un pecio, pero no a través.
      const inA = pointInPoly(a, t.poly), inB = pointInPoly(b, t.poly)
      if (!inA && !inB) return 'nada'
      if (inB) covered = true
    } else if (t.kind === 'coral') {
      if (!pointInPoly(a, t.poly) || pointInPoly(b, t.poly)) covered = true
    } else if (polyDist(a, t.poly) > 1.5) covered = true // espigón: quien está pegado dispara por encima
  }
  return covered ? 'cubierta' : 'libre'
}
/** Prueba el centro y los dos bordes de la peana objetivo; se queda con la mejor línea. */
export function sightBetween(s: GameState, a: Vec, b: Vec, rb: number): Sight {
  const mid = lineSight(s, a, b)
  if (mid === 'libre') return mid
  const d = dist(a, b) || 1
  const nx = (-(b.y - a.y) / d) * rb * 0.9, ny = ((b.x - a.x) / d) * rb * 0.9
  const l = lineSight(s, a, { x: b.x + nx, y: b.y + ny })
  if (l === 'libre') return l
  const r = lineSight(s, a, { x: b.x - nx, y: b.y - ny })
  if (r === 'libre') return r
  return mid === 'cubierta' || l === 'cubierta' || r === 'cubierta' ? 'cubierta' : 'nada'
}
/** Mejor visión de una figura hacia una unidad y distancia a la figura visible más cercana. */
export function figureSight(s: GameState, from: Vec, rFrom: number, target: Unit): { sight: Sight; gap: number; nearest: number } {
  const r = defOf(s, target).radius
  const sorted = target.figures.map(f => ({ f, d: dist(from, f.pos) - rFrom - r })).sort((a, b) => a.d - b.d)
  let sight: Sight = 'nada', gap = Infinity
  for (const { f, d } of sorted.slice(0, 4)) {
    const v = sightBetween(s, from, f.pos, r)
    if (v === 'nada') continue
    if (gap === Infinity) gap = d
    if (v === 'libre') { sight = 'libre'; break }
    sight = 'cubierta'
  }
  return { sight, gap, nearest: sorted[0]?.d ?? Infinity }
}

/* ---------- Control de fuentes ---------- */
export function presenceAt(s: GameState, f: Fuente, p: PlayerId): number {
  let total = 0
  for (const u of unitsOf(s, p)) {
    if (!onTable(u) || isBroken(s, u)) continue
    const d = defOf(s, u)
    total += d.presence * u.figures.filter(g => dist(g.pos, f.pos) - d.radius <= FUENTE_RANGE).length
  }
  return total
}
export function controller(s: GameState, f: Fuente): PlayerId | null {
  const a = presenceAt(s, f, 0), b = presenceAt(s, f, 1)
  return a > b ? 0 : b > a ? 1 : null
}
export const inZone = (s: GameState, p: PlayerId, x: number, r: number) =>
  p === 0 ? x + r <= s.map.deploy + 1e-6 : x - r >= s.map.w - s.map.deploy - 1e-6

export const leadFigure = (u: Unit): Figure => {
  const c = center(u)
  return u.figures.reduce((a, f) => (dist(f.pos, c) < dist(a.pos, c) - 1e-9 ? f : a))
}
