/** IA táctica. Usa la misma API de acciones que el jugador: no ve ni puede nada extra. */
import { cannotShoot, meanDamage, meleeVolley, shootingVolley } from './combat'
import { dist } from './geometry'
import { actors, canReachCharge, chargeChance, chargeNeed, chargeTargets, orderBlock, ordersFor, planArrive, planMove, reserveBlock } from './game'
import { moveField, reachable } from './movement'
import {
  ability, alive, center, controller, defOf, enemiesOf, engagedWith, figureSight, isBroken, isEngaged, leadFigure,
  moveOf, onTable, other, presenceAt, runOf, tide, unitGap, weaponOf,
} from './query'
import { Rng } from './rng'
import { pointInPoly } from './geometry'
import type { Action, GameState, Unit, Vec } from './types'

const worth = (s: GameState, u: Unit) => {
  const d = defOf(s, u), size = d.sizes.find(z => z.count >= u.startCount) ?? d.sizes[d.sizes.length - 1]
  return size.points / (u.startCount * d.hp) // puntos por herida
}
interface Power { ranged: number; reach: number; melee: number }
function power(s: GameState, u: Unit): Power {
  let ranged = 0, reach = 0, melee = 0
  for (const f of u.figures) for (const id of f.weapons) {
    const w = weaponOf(s, u.owner, id)
    const n = (typeof w.attacks === 'number' ? w.attacks : 4) * ((11 - w.aim) / 10) * (w.pen / 10) * (typeof w.dmg === 'number' ? w.dmg : 4)
    if (w.kind === 'fuego') { ranged += n; reach = Math.max(reach, w.range) } else melee += n
  }
  return { ranged, reach, melee }
}

export function chooseAction(s: GameState): Action {
  const p = s.active, level = s.players[p].ai ?? 'normal'
  const rng = new Rng(s.rng ^ 0x5bd1e995 ^ (s.logN * 7919))
  const noise = level === 'facil' ? 0.8 : level === 'normal' ? 0.15 : 0
  const jitter = () => 1 + (rng.next() - 0.5) * noise
  if (s.phase === 'despliegue') {
    // Guarda como mucho una unidad de emboscada para entrar cerca de una fuente.
    const u = level === 'facil' ? undefined : actors(s, p).find(x => ability(s, x, 'emboscada') && !reserveBlock(s, x))
    if (u && !s.units.some(x => x.owner === p && x.reserve) && rng.next() < 0.5) return { t: 'reserve', unit: u.id }
    return { t: 'autoDeploy', one: true }
  }
  const mine = actors(s, p)
  if (!mine.length) return { t: 'endPhase' }
  if (s.phase === 'maniobra') return maneuver(s, mine, jitter, level)
  if (s.phase === 'fuego') {
    let best: { u: Unit; t: Unit; v: number; dmg: number } | null = null
    for (const u of mine) for (const t of enemiesOf(s, p)) {
      const v = shootingVolley(s, u, t)
      if (!v.groups.length) continue
      const dmg = meanDamage(v, t), hp = t.figures.reduce((n, f) => n + f.hp, 0)
      let val = dmg * worth(s, t) * (dmg >= hp * 0.9 ? 1.5 : 1)
      if (s.fuentes.some(f => presenceAt(s, f, t.owner) > 0 && dist(center(t), f.pos) < 6)) val *= 1.3
      val = (val + 0.01) * jitter()
      if (!best || val > best.v) best = { u, t, v: val, dmg }
    }
    if (!best) return { t: 'endPhase' }
    if (level !== 'facil' && best.v > 14) {
      const o = ordersFor(s, p).filter(o => o.phases.includes('fuego') && o.effects && (o.effects.pen || o.effects.aim || o.effects.rerollOnes) && !orderBlock(s, best!.u, o)).sort((a, b) => b.cost - a.cost)[0]
      if (o) return { t: 'order', unit: best.u.id, order: o.id }
    }
    return { t: 'shoot', unit: best.u.id, target: best.t.id }
  }
  // Choque
  let best: { a: Action; u: Unit; v: number } | null = null
  const consider = (a: Action, u: Unit, v: number) => { if (!best || v > best.v) best = { a, u, v } }
  for (const u of mine) {
    const eng = engagedWith(s, u)
    if (eng.length) {
      for (const t of eng) consider({ t: 'fight', unit: u.id, target: t.id }, u, (5 + meanDamage(meleeVolley(s, u, t), t) * worth(s, t)) * jitter())
      continue
    }
    for (const t of chargeTargets(s, u)) {
      const chance = chargeChance(s, u, chargeNeed(s, u, t))
      const charging = { ...u, charged: true }
      const give = meanDamage(meleeVolley(s, charging, t, true), t) * worth(s, t)
      const take = t.fought ? 0 : meanDamage(meleeVolley(s, t, u, true), u) * worth(s, u) * 0.75
      const shooter = power(s, u).ranged > power(s, u).melee * 1.6
      const obj = s.fuentes.some(f => controller(s, f) === t.owner && dist(center(t), f.pos) < 6) ? 6 : 0
      const v = chance * (give - take + obj + (shooter ? -6 : 3)) * jitter()
      if (v > 0.5) consider({ t: 'charge', unit: u.id, target: t.id }, u, v)
    }
  }
  if (!best) return { t: 'endPhase' }
  const b = best as { a: Action; u: Unit; v: number }
  if (level !== 'facil' && b.v > 10) {
    const o = ordersFor(s, p).find(o => o.phases.includes('choque') && (o.effects?.meleeAttacks || (o.effects?.charge && b.a.t === 'charge')) && !orderBlock(s, b.u, o))
    if (o) return { t: 'order', unit: b.u.id, order: o.id }
  }
  return b.a
}

/** Entrada de reservas: el punto legal más cercano a la fuente que más falta hace. */
function arrive(s: GameState, u: Unit): Action | null {
  const p = u.owner
  const goals = s.fuentes.map(f => ({ f, w: f.value + (controller(s, f) === p ? -2 : 1) }))
  const spots: { at: Vec; v: number }[] = []
  for (let x = 1; x < s.map.w; x += 2) for (let y = 1; y < s.map.h; y += 2)
    spots.push({ at: { x, y }, v: Math.max(...goals.map(g => g.w * 4 - dist({ x, y }, g.f.pos))) })
  spots.sort((a, b) => b.v - a.v)
  const best = spots.find(q => planArrive(s, u, q.at, 'grupo'))
  return best ? { t: 'deploy', unit: u.id, at: best.at, formation: 'grupo' } : null
}

function maneuver(s: GameState, mine: Unit[], jitter: () => number, level: string): Action {
  const p = s.active
  const waiting = mine.find(u => u.reserve)
  if (waiting) return arrive(s, waiting) ?? { t: 'hold', unit: waiting.id }
  // Primero los que más tienen que ganar en las fuentes; al final, los tiradores que ya están colocados.
  const u = mine.slice().sort((a, b) => defOf(s, b).move * defOf(s, b).presence * b.figures.length - defOf(s, a).move * defOf(s, a).presence * a.figures.length)[0]
  const broken = isBroken(s, u)
  if (level !== 'facil' && broken) {
    const o = ordersFor(s, p).find(o => o.clearPressure && !orderBlock(s, u, o))
    if (o) return { t: 'order', unit: u.id, order: o.id }
  }
  const pow = power(s, u), d = defOf(s, u), foes = enemiesOf(s, p)
  const engaged = isEngaged(s, u)
  if (engaged && pow.melee * 1.5 >= pow.ranged) return { t: 'hold', unit: u.id }
  const walk = moveOf(s, u), max = runOf(s, u), field = moveField(s, u, max)
  const here = leadFigure(u).pos
  const foePow = foes.map(e => ({ e, c: center(e), pw: power(s, e), r: defOf(s, e).radius, mv: moveOf(s, e) }))
  const need = s.fuentes.map(f => {
    const his = presenceAt(s, f, other(p)), ours = presenceAt(s, f, p) - (u.figures.some(g => dist(g.pos, f.pos) - d.radius <= 3) ? d.presence * u.figures.length : 0)
    const own = d.presence * u.figures.length
    const value = f.value + (f.nearSide === other(p) ? s.scenario.raidBonus : 0) + s.scenario.moreBonus * 0.5
    // Vale poco si ya la tenemos segura; vale mucho si nuestra presencia la decide.
    const gain = ours > his + 2 ? 0.2 : ours + own > his ? 1 : 0.45
    return { f, w: value * gain }
  })
  const water = tide(s) === 2 || s.scenario.tide[s.round] === 2
  const canRunShoot = ability(s, u, 'veloz') || pow.ranged === 0
  const score = (q: Vec, cost: number): number => {
    let v = 0, bestObj = -Infinity
    for (const { f, w } of need) {
      const g = dist(q, f.pos)
      bestObj = Math.max(bestObj, (g <= 2.6 ? w * 7 : w * 5 * Math.max(0, 1 - g / 40)))
    }
    v += bestObj * (broken ? 0.3 : 1)
    const runs = cost > walk + 1e-6
    let shot = 0, threat = 0
    for (const { e, c, pw, r, mv } of foePow) {
      const g = dist(q, c) - r - d.radius
      const near = g <= pw.reach || g <= pow.reach
      const sight = near ? figureSight(s, q, d.radius, e).sight : 'nada'
      if (g <= pow.reach && sight !== 'nada' && (!runs || canRunShoot)) shot = Math.max(shot, Math.min(pow.ranged, 18) * (sight === 'libre' ? 1 : 0.8) * (g < pow.reach / 2 ? 1.1 : 1))
      if (g <= pw.reach && sight !== 'nada') threat += Math.min(pw.ranged, 15) * (sight === 'libre' ? 0.22 : 0.15)
      if (g <= mv + 7) threat += Math.min(pw.melee, 15) * (pow.melee > pw.melee ? 0.03 : 0.16)
      if (pow.melee > pow.ranged * 0.6 && canReachCharge(s, u)) {
        if (g <= 8 && !runs) v += Math.min(pow.melee, 20) * 0.9 * (1 - g / 16)
        else v += Math.min(pow.melee, 20) * 0.35 * Math.max(0, 1 - g / 36)
      }
    }
    v += shot * 0.9 - threat * (d.tag === 'lider' ? 1.6 : 0.8)
    if (water && !ability(s, u, 'anfibio') && !ability(s, u, 'volador') && s.map.terrain.some(t => t.kind === 'canal' && pointInPoly(q, t.poly))) v -= 8
    if (cost < 0.3) v += 1.2
    return v * jitter()
  }
  const spots = reachable(field, max, level === 'dificil' ? 3 : 4)
  const ranked = spots.map(x => ({ ...x, v: score(x.p, x.cost) }))
  for (const { f } of need) { // el centro exacto de cada fuente siempre es candidato
    const near = spots.reduce<{ p: Vec; cost: number } | null>((a, x) => (!a || dist(x.p, f.pos) < dist(a.p, f.pos) ? x : a), null)
    if (near) ranked.push({ ...near, v: score(near.p, near.cost) })
  }
  ranked.sort((a, b) => b.v - a.v)
  const stay = score(here, 0)
  for (const r of ranked.slice(0, 14)) {
    if (r.v <= stay || dist(r.p, here) < 0.5) break
    for (const formation of ['grupo', 'linea', 'columna'] as const)
      if (planMove(s, u, r.p, formation, field).ok) return { t: 'move', unit: u.id, to: r.p, formation }
  }
  if (level === 'dificil' && !cannotShoot(s, u) && pow.ranged > 5 && foes.some(e => unitGap(s, u, e) < 16 && power(s, e).melee > 8)) {
    const o = ordersFor(s, p).find(o => o.alert && !orderBlock(s, u, o))
    if (o && s.players[p].command > 2) return { t: 'order', unit: u.id, order: o.id }
  }
  return { t: 'hold', unit: u.id }
}
export const _internals = { power, worth, alive, onTable }
