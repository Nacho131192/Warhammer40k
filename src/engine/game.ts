/** Reductor de la partida: (estado, acción) → estado nuevo + sucesos. Determinista y sin interfaz. */
import { figureOrder, meleeVolley, rollVolley, shootingVolley, soak, cannotShoot, type Volley } from './combat'
import { dist } from './geometry'
import { assignSpots, costTo, moveField, pathTo, placeFormation, reachable, spotOk } from './movement'
import {
  ability, alive, center, CHARGE_BASE, CHARGE_MAX, COMMAND_CAP, controller, defOf, effectsOf, enemiesOf, engagedWith,
  factionOf, figureSight, getUnit, hasAura, inZone, isBroken, isColossus, isEngaged, leadFigure, moveOf, onTable, other,
  runOf, tide, unitGap, unitsOf,
} from './query'
import { Rng } from './rng'
import { COMMON_ORDERS } from '../data/orders'
import type {
  Action, ArmyList, Faction, GameEvent, GameMap, GameState, LogEntry, MandateId, OrderDef, Phase, PlayerId, PlayerState,
  ScenarioDef, Unit, Vec,
} from './types'

export interface SetupPlayer { name: string; ai: PlayerState['ai']; army: ArmyList; mandates: MandateId[] }
export interface Setup { seed: number; map: GameMap; scenario: ScenarioDef; factions: Record<string, Faction>; players: [SetupPlayer, SetupPlayer] }
export class RuleError extends Error {}
const PHASE_NAME: Record<Phase, string> = { despliegue: 'Despliegue', maniobra: 'Maniobra', fuego: 'Fuego', choque: 'Choque', fin: 'Final' }

export function createGame(o: Setup): GameState {
  const units: Unit[] = []
  o.players.forEach((p, pi) => {
    const f = o.factions[p.army.factionId]
    const seen: Record<string, number> = {}
    p.army.units.forEach((e, i) => {
      const d = f.units.find(x => x.id === e.unitId)!
      const opt = d.options.find(x => x.id === e.optionId)
      const special = opt ? (opt.perFive ? Math.max(1, Math.floor(e.size / 5) * opt.perFive) : e.size) : 0
      const total = p.army.units.filter(x => x.unitId === e.unitId).length
      seen[d.id] = (seen[d.id] ?? 0) + 1
      units.push({
        id: `${pi}-${i}`, owner: pi as PlayerId, defId: d.id, name: total > 1 ? `${d.name} ${seen[d.id]}` : d.name,
        figures: Array.from({ length: e.size }, (_, k) => ({
          id: k, pos: { x: 0, y: 0 }, hp: d.hp,
          weapons: opt && k < special ? (opt.replaces ? opt.weapons.slice() : [...d.weapons, ...opt.weapons]) : d.weapons.slice(),
        })),
        startCount: e.size, pressure: 0, deployed: false, moved: false, ran: false, still: false, retreated: false,
        fired: false, charged: false, fought: false, shotAt: false, alert: false, orderId: null, effects: {}, reserve: false, arrived: false, spent: [],
      })
    })
  })
  const mk = (p: SetupPlayer): PlayerState => ({
    name: p.name, ai: p.ai, factionId: p.army.factionId, doctrineId: p.army.doctrineId, vp: 0, command: 0,
    mandates: p.mandates.map(id => ({ id, vp: 0 })), army: { name: p.army.name, points: p.army.limit }, killsThisRound: 0, colossiThisRound: 0, vpByRound: [],
  })
  const rng = new Rng(o.seed | 0)
  const first = (rng.d10() <= 5 ? 0 : 1) as PlayerId
  const s: GameState = {
    version: 2, factions: o.factions, map: o.map, scenario: o.scenario,
    fuentes: o.scenario.fuentes.map((f, i) => ({
      id: `f${i}`, name: f.name, pos: { x: f.x * o.map.w, y: f.y * o.map.h }, value: f.value,
      nearSide: f.x < 0.42 ? 0 : f.x > 0.58 ? 1 : null,
    })),
    rng: rng.state, round: 0, maxRounds: o.scenario.tide.length, phase: 'despliegue', active: first, initiative: first,
    units, players: [mk(o.players[0]), mk(o.players[1])], passed: [false, false], focus: null, log: [], logN: 0, winner: null,
  }
  log(s, null, `${s.players[first].name} despliega primero.`, 'info')
  return s
}

function log(s: GameState, player: PlayerId | null, text: string, tone: LogEntry['tone']) {
  s.log.push({ n: s.logN++, round: s.round, phase: s.phase, player, text, tone })
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400)
}
/** Copia lo mutable; mapa, escenario y facciones son inmutables y se comparten. */
export function cloneState(s: GameState): GameState {
  return {
    ...s, units: structuredClone(s.units), players: structuredClone(s.players),
    passed: [...s.passed], log: s.log.slice(),
  }
}

export function ordersFor(s: GameState, p: PlayerId): OrderDef[] { return [...COMMON_ORDERS, ...factionOf(s, p).orders] }
export function orderBlock(s: GameState, u: Unit, o: OrderDef): string | null {
  if (u.owner !== s.active) return 'No es tu activación'
  if (!onTable(u)) return 'Está en reserva'
  if (s.focus) return 'Termina antes de disparar'
  if (!o.phases.includes(s.phase)) return `Se usa en ${o.phases.map(p => PHASE_NAME[p]).join(' o ')}`
  if (u.orderId) return 'Ya tiene una orden esta ronda'
  if (s.players[u.owner].command < o.cost) return 'Faltan puntos de mando'
  // Basta con no haber actuado: una unidad sin objetivos también puede cubrirse o recuperar el ánimo.
  if (s.phase === 'maniobra' ? u.moved : s.phase === 'fuego' ? u.fired : u.fought) return 'Ya ha actuado en esta fase'
  if (o.clearPressure && !o.heal && u.pressure === 0) return 'No tiene presión'
  if (o.alert && cannotShoot(s, u)) return cannotShoot(s, u)
  return null
}

export const canReachCharge = (s: GameState, u: Unit) =>
  !u.ran && !u.retreated && !u.arrived && !isBroken(s, u) && !isEngaged(s, u) &&
  u.figures.some(f => f.weapons.some(w => factionOf(s, u.owner).weapons.find(x => x.id === w)?.kind === 'choque'))
export function chargeNeed(s: GameState, u: Unit, t: Unit): number {
  const f = moveField(s, u, CHARGE_MAX + 6, t.id)
  const reach = defOf(s, u).radius + defOf(s, t).radius
  let best = Infinity
  for (const g of t.figures) {
    // Punto de contacto por varios lados del objetivo, no solo el más directo.
    const base = Math.atan2(f.start.y - g.pos.y, f.start.x - g.pos.x)
    for (const a of [0, 0.5, -0.5, 1, -1, 1.7, -1.7]) {
      const p = { x: g.pos.x + Math.cos(base + a) * (reach + 0.05), y: g.pos.y + Math.sin(base + a) * (reach + 0.05) }
      if (!spotOk(s, u, p, [], { chargeTarget: t.id })) continue
      best = Math.min(best, costTo(f, p))
    }
  }
  return best
}
export const chargeBonus = (s: GameState, u: Unit) => CHARGE_BASE + (effectsOf(s, u).charge ?? 0)
export function chargeChance(s: GameState, u: Unit, need: number): number {
  const roll = Math.max(1, Math.ceil(need - chargeBonus(s, u) - 1e-6))
  return roll > 10 ? 0 : (11 - roll) / 10
}
export function chargeTargets(s: GameState, u: Unit): Unit[] {
  if (!canReachCharge(s, u)) return []
  return enemiesOf(s, u.owner).filter(t => unitGap(s, u, t) <= CHARGE_MAX && chargeChance(s, u, chargeNeed(s, u, t)) > 0)
}

/** Las reservas entran en las rondas 2 y 3. Lo que quede fuera al acabar la 3 se pierde. */
export const RESERVE_FROM = 2
export const RESERVE_LAST = 3
export function reserveBlock(s: GameState, u: Unit): string | null {
  if (s.phase !== 'despliegue' || u.deployed || u.reserve) return 'Solo durante el despliegue'
  const own = unitsOf(s, u.owner), max = Math.floor(own.length / 2)
  if (own.filter(x => x.reserve).length >= max) return max ? `Como máximo ${max} en reserva` : 'Hacen falta más unidades'
  return null
}
/** ¿Puede activarse la unidad en la fase actual? */
export function canAct(s: GameState, u: Unit): boolean {
  if (u.reserve) return s.phase === 'maniobra' && s.round >= RESERVE_FROM && !u.moved && alive(u)
  if (!onTable(u) && s.phase !== 'despliegue') return false
  if (s.focus && s.focus !== u.id) return false
  switch (s.phase) {
    case 'despliegue': return alive(u) && !u.deployed && !u.reserve
    case 'maniobra': return !u.moved
    case 'fuego': return !u.fired && !cannotShoot(s, u) && enemiesOf(s, u.owner).some(t => shootingVolley(s, u, t).groups.length > 0)
    case 'choque': return !u.fought && (isEngaged(s, u) || chargeTargets(s, u).length > 0)
    default: return false
  }
}
export const actors = (s: GameState, p: PlayerId) => s.units.filter(u => u.owner === p && canAct(s, u))

/** Comprueba un movimiento y devuelve la colocación resultante. Lo usan la vista previa y el reductor. */
export interface MovePlan { ok: boolean; reason?: string; cost: number; runs: boolean; spots: Vec[]; path: Vec[] }
export function planMove(s: GameState, u: Unit, to: Vec, formation: MoveFormation, field = moveField(s, u, runOf(s, u))): MovePlan {
  const cost = costTo(field, to), max = runOf(s, u), walk = moveOf(s, u)
  const bad = (reason: string): MovePlan => ({ ok: false, reason, cost, runs: false, spots: [], path: [] })
  if (cost === Infinity) return bad('No hay paso hasta ahí')
  if (cost > max + 1e-6) return bad(`Fuera de alcance: ${max.toFixed(0)}″ como máximo`)
  const from = leadFigure(u).pos
  const facing = dist(from, to) > 0.3 ? { x: to.x - from.x, y: to.y - from.y } : { x: u.owner === 0 ? 1 : -1, y: 0 }
  const spots = placeFormation(s, u, to, formation, facing)
  if (!spots) return bad('La unidad no cabe ahí')
  return { ok: true, cost, runs: cost > walk + 1e-6, spots, path: pathTo(field, to) }
}
export function planDeploy(s: GameState, u: Unit, to: Vec, formation: MoveFormation): Vec[] | null {
  return placeFormation(s, u, to, formation, { x: u.owner === 0 ? 1 : -1, y: 0 }, { zone: true, infiltrate: !!ability(s, u, 'emboscada') })
}
export function planArrive(s: GameState, u: Unit, to: Vec, formation: MoveFormation): Vec[] | null {
  const ambush = !!ability(s, u, 'emboscada')
  return placeFormation(s, u, to, formation, { x: u.owner === 0 ? 1 : -1, y: 0 }, ambush ? { infiltrate: true } : { edge: true })
}
type MoveFormation = Extract<Action, { t: 'move' }>['formation']

export function applyAction(prev: GameState, a: Action): { state: GameState; events: GameEvent[] } {
  const s = cloneState(prev), ev: GameEvent[] = []
  if (s.phase === 'fin') throw new RuleError('La partida ha terminado')
  const rng = new Rng(s.rng)
  const p = s.active
  const mine = (id: string): Unit => {
    const u = getUnit(s, id)
    if (!u || !alive(u)) throw new RuleError('Esa unidad ya no está')
    if (u.owner !== p) throw new RuleError('No es tu activación')
    return u
  }
  const foe = (id: string): Unit => {
    const u = getUnit(s, id)
    if (!u || !onTable(u) || u.owner === p) throw new RuleError('Objetivo no válido')
    return u
  }
  const need = (phase: Phase) => { if (s.phase !== phase) throw new RuleError(`Solo en la fase de ${PHASE_NAME[phase]}`) }

  switch (a.t) {
    case 'deploy': {
      const u = mine(a.unit)
      if (u.reserve) {
        need('maniobra')
        if (!canAct(s, u)) throw new RuleError(`Las reservas entran desde la ronda ${RESERVE_FROM}`)
        const at = planArrive(s, u, a.at, a.formation)
        if (!at) throw new RuleError('No puede entrar por ahí')
        u.figures.forEach((f, i) => { f.pos = { ...at[i] } })
        Object.assign(u, { deployed: true, reserve: false, arrived: true, moved: true })
        log(s, p, `${u.name} entra desde la reserva.`, 'info')
        ev.push({ t: 'arrive', unit: u.id })
        alertFire(s, u, ev, rng)
        handOver(s, ev, rng)
        break
      }
      need('despliegue')
      if (u.deployed) throw new RuleError('Ya está desplegada')
      const spots = planDeploy(s, u, a.at, a.formation)
      if (!spots) throw new RuleError('No cabe ahí')
      u.figures.forEach((f, i) => { f.pos = { ...spots[i] } })
      u.deployed = true
      log(s, p, `${u.name} despliega.`, 'info')
      handOver(s, ev, rng)
      break
    }
    case 'reserve': {
      need('despliegue')
      const u = mine(a.unit), why = reserveBlock(s, u)
      if (why) throw new RuleError(why)
      u.reserve = true
      log(s, p, `${u.name} queda en reserva.`, 'info')
      handOver(s, ev, rng)
      break
    }
    case 'autoDeploy': {
      need('despliegue')
      // Azar derivado: colocar de forma automática no consume la semilla de la partida.
      autoPlace(s, p, new Rng(s.rng ^ (s.logN * 7919 + 17)), a.one ? 1 : Infinity)
      log(s, p, a.one ? `${s.players[p].name} despliega una unidad.` : `${s.players[p].name} completa su despliegue.`, 'info')
      handOver(s, ev, rng)
      break
    }
    case 'order': {
      const u = mine(a.unit), o = ordersFor(s, p).find(x => x.id === a.order)
      if (!o) throw new RuleError('Orden desconocida')
      const why = orderBlock(s, u, o)
      if (why) throw new RuleError(why)
      s.players[p].command -= o.cost
      u.orderId = o.id
      if (o.effects) u.effects = { ...o.effects }
      if (o.clearPressure) u.pressure = 0
      if (o.heal) heal(s, u, o.heal)
      log(s, p, `${u.name}: ${o.name} (−${o.cost} PM).`, 'orden')
      ev.push({ t: 'order', unit: u.id, order: o.id })
      if (o.alert) { u.alert = true; u.moved = true; u.still = true; handOver(s, ev, rng) }
      break
    }
    case 'move': {
      need('maniobra')
      const u = mine(a.unit)
      if (u.moved) throw new RuleError('Ya ha maniobrado')
      const plan = planMove(s, u, a.to, a.formation)
      if (!plan.ok) throw new RuleError(plan.reason!)
      const was = isEngaged(s, u)
      assignSpots(u, plan.spots)
      u.moved = true; u.ran = plan.runs; u.retreated = was
      if (was) addPressure(s, u, 1)
      log(s, p, `${u.name} ${was ? 'se retira' : plan.runs ? 'corre' : 'avanza'} ${plan.cost.toFixed(1)}″.`, 'info')
      ev.push({ t: 'move', unit: u.id, path: plan.path })
      alertFire(s, u, ev, rng)
      handOver(s, ev, rng)
      break
    }
    case 'hold': {
      const u = mine(a.unit)
      if (!canAct(s, u)) throw new RuleError('No puede activarse')
      if (s.phase === 'despliegue') throw new RuleError('Hay que desplegarla')
      if (u.reserve) {
        u.moved = true
        log(s, p, `${u.name} sigue en reserva.`, 'info')
        handOver(s, ev, rng)
        break
      }
      s.focus = null
      markDone(s, u)
      if (s.phase === 'maniobra') log(s, p, `${u.name} mantiene la posición.`, 'info')
      handOver(s, ev, rng)
      break
    }
    case 'shoot': {
      need('fuego')
      const u = mine(a.unit), t = foe(a.target)
      if (u.fired) throw new RuleError('Ya ha disparado')
      if (!canAct(s, u)) throw new RuleError('No puede activarse')
      const v = shootingVolley(s, u, t, false, a.weapons)
      if (!v.groups.length) throw new RuleError(v.reason ?? 'No puede disparar')
      u.spent.push(...new Set(v.groups.map(g => g.weapon.id)))
      resolve(s, u, t, v, 'fuego', ev, rng)
      t.shotAt = true
      // Con fuego repartido conserva la activación mientras le quede un arma con objetivo.
      s.focus = a.weapons ? u.id : null
      if (!a.weapons || !canAct(s, u)) { s.focus = null; endFire(u) }
      handOver(s, ev, rng)
      break
    }
    case 'charge': {
      need('choque')
      const u = mine(a.unit), t = foe(a.target)
      if (u.fought) throw new RuleError('Ya ha luchado')
      if (!canReachCharge(s, u)) throw new RuleError('No puede cargar')
      if (unitGap(s, u, t) > CHARGE_MAX) throw new RuleError('Demasiado lejos para cargar')
      const needD = chargeNeed(s, u, t)
      if (chargeChance(s, u, needD) <= 0) throw new RuleError('No hay ruta de carga')
      const roll = rng.d10(), total = roll + chargeBonus(s, u)
      let ok = total + 1e-6 >= needD
      if (ok) {
        const spots = chargeSpots(s, u, t, total)
        if (spots) assignSpots(u, spots); else ok = false
      }
      ev.push({ t: 'chargeRoll', unit: u.id, target: t.id, roll, total, need: needD, ok })
      log(s, p, `${u.name} carga contra ${t.name}: ${total}″ de ${needD.toFixed(1)}″. ${ok ? 'Llega.' : total + 1e-6 >= needD ? 'No hay sitio para la unidad.' : 'No llega.'}`, 'dado')
      if (ok) {
        u.charged = true
        alertFire(s, u, ev, rng)
        if (alive(u) && alive(t)) melee(s, u, t, ev, rng)
      }
      u.fought = true
      handOver(s, ev, rng)
      break
    }
    case 'fight': {
      need('choque')
      const u = mine(a.unit), t = foe(a.target)
      if (u.fought) throw new RuleError('Ya ha luchado')
      if (!engagedWith(s, u).includes(t)) throw new RuleError('No está en contacto')
      melee(s, u, t, ev, rng)
      handOver(s, ev, rng)
      break
    }
    case 'endPhase': {
      need(s.phase)
      if (s.phase === 'despliegue') throw new RuleError('Primero hay que desplegar todas las unidades')
      if (s.focus) { endFire(getUnit(s, s.focus)!); s.focus = null }
      if (s.phase === 'maniobra') for (const u of actors(s, p)) { if (u.reserve) u.moved = true; else markDone(s, u) }
      s.passed[p] = true
      log(s, p, `${s.players[p].name} termina su ${PHASE_NAME[s.phase].toLowerCase()}.`, 'info')
      handOver(s, ev, rng)
      break
    }
  }
  s.rng = rng.state
  return { state: s, events: ev }
}

/** Cierra la activación de Fuego. Las armas quedan libres para la alerta en Choque. */
function endFire(u: Unit) { u.fired = true; u.spent = [] }
/** Toda la presión pasa por aquí, para que Inquebrantable valga siempre. */
function addPressure(s: GameState, u: Unit, n: number): number {
  const add = ability(s, u, 'inquebrantable') ? Math.floor(n / 2) : n
  u.pressure = Math.min(9, u.pressure + add)
  return add
}
function markDone(s: GameState, u: Unit) {
  if (s.phase === 'maniobra') { u.moved = true; u.still = true }
  if (s.phase === 'fuego') endFire(u)
  if (s.phase === 'choque') u.fought = true
}

function chargeSpots(s: GameState, u: Unit, t: Unit, budget: number): Vec[] | null {
  const f = moveField(s, u, budget + 1, t.id), reach = defOf(s, u).radius + defOf(s, t).radius + 0.05
  const cand: { p: Vec; c: number }[] = []
  for (const g of t.figures) for (let k = 0; k < 16; k++) {
    const an = (k / 16) * Math.PI * 2 + Math.atan2(f.start.y - g.pos.y, f.start.x - g.pos.x)
    const p = { x: g.pos.x + Math.cos(an) * reach, y: g.pos.y + Math.sin(an) * reach }
    const c = costTo(f, p)
    if (c <= budget + 0.05 && spotOk(s, u, p, [], { chargeTarget: t.id })) cand.push({ p, c })
  }
  cand.sort((a, b) => a.c - b.c)
  for (const { p } of cand.slice(0, 12)) {
    const c = center(t)
    const spots = placeFormation(s, u, p, 'grupo', { x: c.x - p.x, y: c.y - p.y }, { chargeTarget: t.id })
    if (spots) return spots
  }
  return null
}

function melee(s: GameState, u: Unit, t: Unit, ev: GameEvent[], rng: Rng) {
  u.fought = true
  const v = meleeVolley(s, u, t)
  if (v.groups.length) resolve(s, u, t, v, 'choque', ev, rng)
  // Respuesta: solo si el objetivo sigue vivo y aún no ha luchado esta fase.
  if (alive(t) && alive(u) && !t.fought) {
    t.fought = true
    const r = meleeVolley(s, t, u)
    if (r.groups.length) resolve(s, t, u, r, 'choque', ev, rng)
  }
}

function alertFire(s: GameState, mover: Unit, ev: GameEvent[], rng: Rng) {
  for (const e of enemiesOf(s, mover.owner)) {
    if (!e.alert || !alive(mover) || unitGap(s, e, mover) > 12) continue
    const v = shootingVolley(s, e, mover, true)
    if (!v.groups.length) continue
    e.alert = false
    resolve(s, e, mover, v, 'alerta', ev, rng)
  }
}
function resolve(s: GameState, a: Unit, t: Unit, v: Volley, kind: 'fuego' | 'choque' | 'alerta', ev: GameEvent[], rng: Rng) {
  const r = rollVolley(v, rng)
  const order = figureOrder(s, t, a)
  const res = soak(order.map(f => f.hp), r.damages.map(d => d.dmg))
  order.slice(res.kills).forEach((f, i) => { f.hp = res.hps[i] })
  const dead = new Set(order.slice(0, res.kills))
  const last = center(t)
  t.figures = t.figures.filter(f => !dead.has(f))
  if (r.hits > 0) {
    addPressure(s, t, 1 + (r.suppress ? 1 : 0) + (res.kills >= t.startCount / 4 && res.kills > 0 ? 1 : 0))
  }
  const drained = r.damages.some(d => d.drain) && res.dealt > 0
  if (drained) heal(s, a, 1)
  const destroyed = !alive(t)
  ev.push({ t: 'volley', unit: a.id, target: t.id, kind, groups: r.groups, damage: res.dealt, kills: res.kills, destroyed })
  const verb = kind === 'fuego' ? 'dispara a' : kind === 'alerta' ? 'responde en alerta contra' : 'golpea a'
  const hits = r.groups.reduce((n, g) => n + (g.auto ? g.pens.length : g.hits.filter(h => h.ok).length), 0)
  log(s, a.owner, `${a.name} ${verb} ${t.name}: ${hits} impactos, ${r.damages.length} penetran, ${res.dealt} de daño${res.kills ? `, ${res.kills} ${res.kills === 1 ? 'baja' : 'bajas'}` : ''}.`, res.kills ? 'baja' : 'dado')
  if (destroyed) onDestroyed(s, t, a.owner, last, rng)
  else if (isBroken(s, t) && r.hits > 0) log(s, t.owner, `${t.name} está quebrada.`, 'info')
}

function onDestroyed(s: GameState, t: Unit, by: PlayerId, at: Vec, rng: Rng) {
  log(s, by, `${t.name} queda destruida.`, 'baja')
  const pl = s.players[by]
  pl.killsThisRound++
  if (isColossus(s, t)) pl.colossiThisRound++
  if (ability(s, t, 'deflagra')) {
    const near = s.units.filter(u => onTable(u) && u.id !== t.id && Math.min(...u.figures.map(f => dist(f.pos, at))) - defOf(s, u).radius <= 6)
    for (const u of near) {
      // Otra explosión de la misma cadena puede haberla destruido ya.
      if (!alive(u)) continue
      const own = center(u), n = rng.die(5), res = soak(figureOrder(s, u, u).map(f => f.hp), Array(n).fill(1))
      const ord = figureOrder(s, u, u)
      ord.slice(res.kills).forEach((f, i) => { f.hp = res.hps[i] })
      const dead = new Set(ord.slice(0, res.kills))
      u.figures = u.figures.filter(f => !dead.has(f))
      log(s, null, `La deflagración de ${t.name} causa ${res.dealt} de daño a ${u.name}.`, 'dado')
      if (!alive(u)) onDestroyed(s, u, other(u.owner), own, rng)
    }
  }
}

function heal(s: GameState, u: Unit, n: number): number {
  const max = defOf(s, u).hp
  let left = n
  for (const f of u.figures.slice().sort((a, b) => a.hp - b.hp)) {
    const h = Math.min(left, max - f.hp)
    f.hp += h; left -= h
  }
  return n - left
}

/** Pasa la activación y, si nadie puede actuar, avanza de fase. */
function handOver(s: GameState, ev: GameEvent[], rng: Rng) {
  if (wipedOut(s, ev)) return
  if (s.focus) return
  for (let guard = 0; guard < 12; guard++) {
    const next = other(s.active)
    const can = (p: PlayerId) => !s.passed[p] && actors(s, p).length > 0
    if (can(next)) { s.active = next; return }
    if (can(s.active)) return
    advance(s, ev, rng)
    if ((s.phase as Phase) === 'fin') return
    if (can(s.active)) return
  }
}
function wipedOut(s: GameState, ev: GameEvent[]): boolean {
  if (s.phase === 'despliegue') return false
  const a = unitsOf(s, 0).length, b = unitsOf(s, 1).length
  if (a && b) return false
  s.winner = a ? 0 : b ? 1 : 'empate'
  log(s, null, 'Un ejército ha sido aniquilado. Fin de la partida.', 'pv')
  s.phase = 'fin'; ev.push({ t: 'end' })
  return true
}
function advance(s: GameState, ev: GameEvent[], rng: Rng) {
  s.passed = [false, false]
  if (s.phase === 'despliegue') startRound(s, ev, rng)
  else if (s.phase === 'maniobra') s.phase = 'fuego'
  else if (s.phase === 'fuego') s.phase = 'choque'
  else {
    loseReserves(s)
    if (wipedOut(s, ev)) return
    scoreRound(s, ev)
    if (s.round >= s.maxRounds) { finish(s, ev); return }
    startRound(s, ev, rng)
  }
  s.active = s.initiative
  ev.push({ t: 'phase', phase: s.phase })
}

function loseReserves(s: GameState) {
  if (s.round !== RESERVE_LAST) return
  for (const u of s.units) if (u.reserve && alive(u)) {
    u.figures = []; u.reserve = false
    const rival = s.players[other(u.owner)]
    rival.killsThisRound++
    if (isColossus(s, u)) rival.colossiThisRound++
    log(s, u.owner, `${u.name} no llega a tiempo desde la reserva y se da por perdida.`, 'baja')
  }
}

function startRound(s: GameState, ev: GameEvent[], rng: Rng) {
  s.round++
  s.phase = 'maniobra'
  if (s.round > 1) {
    const [a, b] = s.players
    s.initiative = a.vp === b.vp ? other(s.initiative) : a.vp < b.vp ? 0 : 1
  }
  const level = tide(s)
  log(s, null, `Ronda ${s.round}. ${['Marea baja: canales secos.', 'Marea media: los canales frenan.', 'Pleamar: los canales arrastran.'][level]} Iniciativa: ${s.players[s.initiative].name}.`, 'info')
  ev.push({ t: 'round', round: s.round, tide: level })
  for (const p of [0, 1] as PlayerId[]) {
    const pl = s.players[p]
    pl.killsThisRound = 0; pl.colossiThisRound = 0
    const leader = unitsOf(s, p).some(u => defOf(s, u).tag === 'lider')
    pl.command = Math.min(COMMAND_CAP, pl.command + 2 + (leader ? 1 : 0))
  }
  for (const u of s.units) {
    if (!alive(u)) continue
    Object.assign(u, { moved: false, ran: false, still: false, retreated: false, fired: false, charged: false, fought: false, shotAt: false, alert: false, orderId: null, effects: {}, arrived: false, spent: [] })
    if (u.reserve) continue
    const fx = effectsOf(s, u)
    let healed = 0
    const regen = ability(s, u, 'regenera')
    if (regen) healed += heal(s, u, regen.value ?? 1)
    if (hasAura(s, u, 'medico')) healed += heal(s, u, 1)
    if (fx.healTide && level > 0) healed += heal(s, u, fx.healTide * level)
    if (healed) log(s, u.owner, `${u.name} recupera ${healed} de aguante.`, 'info')
    if (u.pressure > 0) {
      const foes = enemiesOf(s, u.owner)
      const dread = foes.reduce((n, e) => Math.max(n, unitGap(s, e, u) <= 6 ? effectsOf(s, e).enemyRally ?? 0 : 0), 0)
      const n = Math.max(0, 1 + (rng.d10() >= 6 ? 1 : 0) + (hasAura(s, u, 'sereno') ? 1 : 0) + (fx.rally ?? 0) - dread)
      u.pressure = Math.max(0, u.pressure - n)
    }
    // Pleamar: lo que siga dentro de un canal sufre el arrastre.
    if (level === 2 && !ability(s, u, 'anfibio') && !ability(s, u, 'volador') && inChannel(s, u)) {
      const add = addPressure(s, u, 2)
      log(s, u.owner, `La corriente arrastra a ${u.name}: +${add} de presión.`, 'info')
    }
  }
}
const inChannel = (s: GameState, u: Unit) =>
  s.map.terrain.some(t => t.kind === 'canal' && u.figures.some(f => pointIn(f.pos, t.poly)))
function pointIn(p: Vec, poly: Vec[]) {
  let c = false
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++)
    if (poly[i].y > p.y !== poly[j].y > p.y && p.x < ((poly[j].x - poly[i].x) * (p.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c
  return c
}

export const MANDATE_CAP = 12
function mandateScore(s: GameState, p: PlayerId, id: MandateId, last: boolean): number {
  const pl = s.players[p], own = unitsOf(s, p).filter(u => onTable(u) && !isBroken(s, u)), foes = unitsOf(s, other(p))
  switch (id) {
    case 'caza': return Math.min(4, pl.killsThisRound * 2)
    case 'colosos': return pl.colossiThisRound * 4
    case 'capitan': return last && !foes.some(u => defOf(s, u).tag === 'lider') ? 8 : 0
    case 'baluarte': return s.fuentes.some(f => f.nearSide === p && controller(s, f) === p) ? 2 : 0
    case 'incursion': return own.some(u => u.figures.every(f => inZone(s, other(p), f.pos.x, defOf(s, u).radius))) ? 4 : 0
    case 'sondeo': {
      const c = { x: s.map.w / 2, y: s.map.h / 2 }, q = new Set<number>()
      for (const u of own) { const m = center(u); if (dist(m, c) > 6) q.add((m.x > c.x ? 1 : 0) + (m.y > c.y ? 2 : 0)) }
      return q.size === 4 ? 4 : q.size === 3 ? 3 : 0
    }
  }
}
/** Lo que puntuaría cada bando si la ronda acabase ahora. */
export function projectedScore(s: GameState, p: PlayerId): number {
  return primaryScore(s, p) + s.players[p].mandates.reduce((n, m) => n + Math.min(MANDATE_CAP - m.vp, mandateScore(s, p, m.id, s.round >= s.maxRounds)), 0)
}
function primaryScore(s: GameState, p: PlayerId): number {
  const owns = s.fuentes.map(f => controller(s, f))
  let vp = 0
  s.fuentes.forEach((f, i) => { if (owns[i] === p) vp += f.value + (f.nearSide === other(p) ? s.scenario.raidBonus : 0) })
  const mine = owns.filter(o => o === p).length, his = owns.filter(o => o === other(p)).length
  return vp + (mine > his ? s.scenario.moreBonus : 0)
}
function scoreRound(s: GameState, ev: GameEvent[]) {
  const last = s.round >= s.maxRounds
  for (const p of [0, 1] as PlayerId[]) {
    const pl = s.players[p], prim = primaryScore(s, p)
    let sec = 0
    for (const m of pl.mandates) {
      const v = Math.min(MANDATE_CAP - m.vp, mandateScore(s, p, m.id, last))
      m.vp += v; sec += v
    }
    pl.vp += prim + sec
    pl.vpByRound.push(prim + sec)
    log(s, p, `${pl.name} suma ${prim + sec} PV: ${prim} por fuentes y ${sec} por encargos.`, 'pv')
    ev.push({ t: 'score', player: p, vp: prim + sec })
  }
}
function finish(s: GameState, ev: GameEvent[]) {
  const [a, b] = s.players
  s.winner = a.vp === b.vp ? 'empate' : a.vp > b.vp ? 0 : 1
  s.phase = 'fin'
  log(s, null, s.winner === 'empate' ? 'La partida acaba en empate.' : `Gana ${s.players[s.winner].name}, ${Math.max(a.vp, b.vp)} a ${Math.min(a.vp, b.vp)}.`, 'pv')
  ev.push({ t: 'end' })
}

/** Despliegue automático: duros y rápidos delante, tiradores y colosos detrás, repartidos por el frente. */
export function autoPlace(s: GameState, p: PlayerId, rng: Rng, limit = Infinity) {
  const todo = unitsOf(s, p).filter(u => !u.deployed && !u.reserve)
    .sort((a, b) => defOf(s, b).radius * Math.sqrt(b.figures.length) - defOf(s, a).radius * Math.sqrt(a.figures.length))
    .slice(0, limit)
  todo.forEach(u => {
    const reach = Math.max(0, ...u.figures.flatMap(f => f.weapons).map(w => factionOf(s, p).weapons.find(x => x.id === w)!).filter(w => w.kind === 'fuego').map(w => w.range))
    const wantDepth = reach >= 30 ? 0.35 : reach >= 20 ? 0.6 : 0.85
    let best: { spots: Vec[]; w: number } | null = null
    for (let i = 0; i < 160; i++) {
      const d = rng.next() * s.map.deploy, y = rng.next() * s.map.h
      const at = { x: p === 0 ? d : s.map.w - d, y }
      const form: MoveFormation = u.figures.length > 5 && i % 3 === 0 ? 'columna' : 'grupo'
      const spots = placeFormation(s, u, at, form, { x: p === 0 ? 1 : -1, y: 0 }, { zone: true })
      if (!spots) continue
      const nearest = Math.min(...s.fuentes.map(f => Math.abs(f.pos.y - y)))
      const crowd = unitsOf(s, p).filter(onTable).reduce((n, v) => n + Math.max(0, 9 - dist(center(v), at)), 0)
      const wet = s.map.terrain.some(t => t.kind === 'canal' && pointIn(at, t.poly)) ? 6 : 0
      const w = Math.abs(d / s.map.deploy - wantDepth) * 10 + nearest * 0.4 + crowd * 1.2 + wet
      if (!best || w < best.w) best = { spots, w }
    }
    if (!best) {
      // Zona saturada: barrido completo hasta encontrar hueco.
      for (let x = 0.5; x < s.map.deploy && !best; x += 0.5) for (let y = 0.5; y < s.map.h && !best; y += 0.5) {
        const spots = placeFormation(s, u, { x: p === 0 ? x : s.map.w - x, y }, 'grupo', { x: 1, y: 0 }, { zone: true })
        if (spots) best = { spots, w: 0 }
      }
    }
    if (!best) {
      // Sin hueco no se bloquea la partida: espera fuera, aunque supere el límite de reservas.
      u.reserve = true
      log(s, p, `${u.name} no cabe en la zona y queda en reserva.`, 'info')
      return
    }
    u.figures.forEach((f, i) => { f.pos = { ...best!.spots[i] } })
    u.deployed = true
  })
}

export { figureSight, reachable, PHASE_NAME }
