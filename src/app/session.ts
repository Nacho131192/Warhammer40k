/** Sesión de partida: une el motor con la interfaz. Selección, vista previa, deshacer, IA y guardado. */
import { chooseAction } from '../engine/ai'
import { forecast, meanDamage, meleeVolley, shootingVolley, type Forecast, type Volley } from '../engine/combat'
import { actors, applyAction, canAct, chargeChance, chargeNeed, chargeTargets, planArrive, planDeploy, planMove, reserveBlock, type MovePlan } from '../engine/game'
import { dist, pointInPoly } from '../engine/geometry'
import { moveField, type MoveField } from '../engine/movement'
import { threatsTo, type Threats } from '../engine/threat'
import { ability, defOf, enemiesOf, engagedWith, getUnit, onTable, runOf, unitGap } from '../engine/query'
import type { Action, Formation, GameEvent, GameState, Unit, Vec } from '../engine/types'
import { buzz, play, setMood, type Sound } from './audio'
import { store } from './storage'

export interface Ghost { to: Vec; spots: Vec[]; ok: boolean; reason?: string; plan?: MovePlan; pinned: boolean; warnings: string[]; targets: string[]; /** Qué puede hacerle el enemigo en ese destino. Las cargas solo se calculan con el destino fijado. */ threats?: Threats }
export interface TargetInfo { unit: Unit; kind: 'fuego' | 'carga' | 'lucha'; volley: Volley; fc: Forecast; chance?: number; need?: number; reply?: Forecast }
export type VolleyEvent = Extract<GameEvent, { t: 'volley' }>
export type ChargeEvent = Extract<GameEvent, { t: 'chargeRoll' }>
export interface FxListener { (ev: GameEvent[], before: GameState, after: GameState): void }
const PACE = { lenta: 1.7, normal: 1, rapida: 0.35 }

/** El timbre del disparo depende del arma: chorro, cañón o ráfaga. */
function shotSound(e: VolleyEvent, heavy: boolean): Sound {
  if (e.kind === 'choque') return 'clash'
  if (e.groups.some(g => g.auto)) return 'spray'
  return heavy || e.groups.every(g => g.penNeed <= 3 && g.count <= 3) ? 'cannon' : 'shot'
}

/** Nombre corto de lo último que se hizo, para el botón Deshacer. */
function labelOf(s: GameState, a: Action): string {
  const n = 'unit' in a && a.unit ? getUnit(s, a.unit)?.name ?? '' : ''
  switch (a.t) { case 'move': return `movimiento de ${n}`; case 'deploy': return `despliegue de ${n}`; case 'reserve': return `reserva de ${n}`; case 'order': return `orden a ${n}`; case 'hold': return `posición de ${n}`; case 'autoDeploy': return 'despliegue automático'; case 'endPhase': return 'fin de fase'; default: return `acción de ${n}` }
}
export class Session {
  selectedId: string | null = null
  targetId: string | null = null
  ghost: Ghost | null = null
  formation: Formation = 'grupo'
  measuring = false
  measure: { a: Vec; b: Vec } | null = null
  tray: (VolleyEvent | ChargeEvent)[] = []
  notice: { text: string; n: number } | null = null
  askEnd = false
  thinking = false
  version = 0
  private history: { state: GameState; label: string }[] = []
  /** Filtro de acciones del tutorial: devuelve el motivo si ahora no toca. */
  gate: ((a: Action) => string | null) | null = null
  /** Sustituye a la IA (tutorial). */
  brain: ((s: GameState) => Action) | null = null
  /** Una sesión de práctica no pisa la partida guardada ni cuenta en el perfil. */
  persist = true
  /** El jugador ha pedido ver el turno rival deprisa. */
  hurried = false
  private subs = new Set<() => void>()
  private fx = new Set<FxListener>()
  private timer: ReturnType<typeof setTimeout> | null = null
  // Las cachés se atan al objeto de estado: deshacer cambia de estado y las invalida.
  private field: { state: GameState; id: string; f: MoveField } | null = null
  private infoCache: { state: GameState; key: string; v: TargetInfo | null } | null = null
  /** Armas excluidas de la próxima descarga (reparto de fuego). */
  held = new Set<string>()
  private dead = false
  private readonly gameId = crypto.randomUUID()
  /** Se llama una vez, al terminar la partida. */
  static onFinish: (s: GameState, id: string) => void = () => {}

  constructor(public state: GameState) { this.autoSelect(); this.schedule(700) }
  /** React monta los efectos dos veces en desarrollo: `start` permite reanudar tras `stop`. */
  start() { this.dead = false; this.schedule(700) }
  stop() { this.dead = true; if (this.timer) clearTimeout(this.timer) }
  subscribe = (f: () => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = () => this.version
  onFx(f: FxListener) { this.fx.add(f); return () => { this.fx.delete(f) } }
  private bump() { this.version++; this.subs.forEach(f => f()) }

  get humans() { return this.state.players.filter(p => !p.ai).length }
  get myTurn() { return this.state.phase !== 'fin' && !this.state.players[this.state.active].ai }
  get selected() { return this.selectedId ? getUnit(this.state, this.selectedId) ?? null : null }
  get canUndo() { const h = this.history.at(-1)?.state; return !!h && h.rng === this.state.rng && this.state.phase !== 'fin' && this.humans > 0 }
  get undoLabel() { return this.canUndo ? this.history.at(-1)!.label : '' }
  get pending() { return this.myTurn ? actors(this.state, this.state.active) : [] }
  /** La unidad seleccionada es propia y puede actuar ahora. */
  get acting(): Unit | null {
    const u = this.selected
    return u && this.myTurn && u.owner === this.state.active && canAct(this.state, u) ? u : null
  }
  fieldFor(u: Unit): MoveField {
    if (this.field?.state !== this.state || this.field.id !== u.id) this.field = { state: this.state, id: u.id, f: moveField(this.state, u, runOf(this.state, u)) }
    return this.field.f
  }

  private autoSelect() {
    this.targetId = null; this.ghost = null; this.held = new Set()
    if (!this.myTurn) return
    if (this.state.focus) { this.selectedId = this.state.focus; return }
    const cur = this.selected
    if (cur && cur.owner === this.state.active && canAct(this.state, cur)) return
    this.selectedId = this.state.phase === 'despliegue' ? this.pending[0]?.id ?? null : null
  }
  select(id: string | null) {
    if (this.selectedId !== id) { this.ghost = null; this.targetId = null }
    this.selectedId = id; this.askEnd = false
    this.bump()
  }
  cycle(dir = 1) {
    const list = this.pending
    if (!list.length) return
    const i = list.findIndex(u => u.id === this.selectedId)
    this.select(list[(i + dir + list.length) % list.length].id)
  }
  say(text: string) { this.notice = { text, n: (this.notice?.n ?? 0) + 1 }; play('error'); this.bump() }

  /** Cambia la partida por otra, sin historial. La usan las lecciones del tutorial. */
  load(s: GameState, select: string | null = null) {
    if (this.timer) clearTimeout(this.timer)
    this.state = s; this.history = []; this.tray = []; this.ghost = null; this.targetId = null; this.measure = null; this.measuring = false; this.askEnd = false; this.held = new Set(); this.selectedId = select; this.autoSelect(); if (select) this.selectedId = select
    this.bump(); this.schedule()
  }
  /** Acelera lo que queda del turno rival. */
  hurry() { if (!this.thinking || this.hurried) return; this.hurried = true; this.schedule(60); this.bump() }
  private get pace() { return this.hurried ? 0.12 : PACE[store.settings.speed] }

  /* ---------- Vista previa ---------- */
  unitAt(p: Vec, slop = 0): Unit | null {
    let best: Unit | null = null, bd = Infinity
    for (const u of this.state.units) {
      if (!onTable(u)) continue
      const r = defOf(this.state, u).radius
      for (const f of u.figures) { const d = dist(f.pos, p) - r; if (d <= slop && d < bd) { bd = d; best = u } }
    }
    return best
  }
  preview(p: Vec, pinned: boolean) {
    const u = this.acting, s = this.state
    if (!u || (this.ghost?.pinned && !pinned)) return
    if (s.phase === 'despliegue') {
      const spots = planDeploy(s, u, p, this.formation)
      this.ghost = { to: p, spots: spots ?? [], ok: !!spots, reason: spots ? undefined : ability(s, u, 'emboscada') ? 'Debe quedar a más de 9″ del enemigo' : 'Coloca la unidad entera en tu zona', pinned: pinned && !!spots, warnings: [], targets: [] }
    } else if (u.reserve) {
      const spots = planArrive(s, u, p, this.formation)
      this.ghost = { to: p, spots: spots ?? [], ok: !!spots, reason: spots ? undefined : ability(s, u, 'emboscada') ? 'Debe quedar a más de 9″ del enemigo' : 'Entra a 6″ de un borde propio y a más de 9″ del enemigo', pinned: pinned && !!spots, warnings: ['Al entrar no podrá cargar esta ronda'], targets: [] }
    } else if (s.phase === 'maniobra') {
      const plan = planMove(s, u, p, this.formation, this.fieldFor(u))
      const g: Ghost = { to: p, spots: plan.spots, ok: plan.ok, reason: plan.reason, plan, pinned: pinned && plan.ok, warnings: [], targets: [] }
      if (plan.ok) this.annotate(g, u, plan)
      this.ghost = g
    } else return
    if (pinned && !this.ghost.ok) { this.say(this.ghost.reason ?? 'No se puede'); return }
    this.bump()
  }
  /** Avisos de reglas fáciles de olvidar y objetivos disponibles desde el destino. */
  private annotate(g: Ghost, u: Unit, plan: MovePlan) {
    const s = this.state, d = defOf(s, u)
    const moved: Unit = { ...u, moved: true, ran: plan.runs, still: false, retreated: engagedWith(s, u).length > 0, figures: u.figures.map((f, i) => ({ ...f, pos: plan.spots[i] })) }
    const view: GameState = { ...s, units: s.units.map(x => (x.id === u.id ? moved : x)) }
    g.threats = threatsTo(view, moved, g.pinned)
    g.targets = enemiesOf(view, u.owner).filter(e => shootingVolley(view, moved, e).groups.length > 0).map(e => e.id)
    if (moved.retreated) g.warnings.push(ability(s, u, 'inquebrantable') ? 'Retirada: sin disparar ni cargar' : 'Retirada: +1 de presión, sin disparar ni cargar')
    else if (plan.runs) g.warnings.push(g.targets.length ? 'Corre: no podrá cargar' : 'Corre: no podrá disparar ni cargar')
    if (!ability(s, u, 'anfibio') && !ability(s, u, 'volador') && s.scenario.tide[s.round] === 2 && s.map.terrain.some(t => t.kind === 'canal' && plan.spots.some(q => pointInPoly(q, t.poly)))) g.warnings.push('Acaba en un canal y viene pleamar')
    if (enemiesOf(s, u.owner).some(e => e.alert && unitGap(view, e, moved) <= 12)) g.warnings.push('Entra en fuego de alerta')
    if (d.tag !== 'lider' && u.figures.some(f => f.weapons.length > 0) && s.fuentes.some(f => u.figures.some(q => dist(q.pos, f.pos) - d.radius <= 3) && !plan.spots.some(q => dist(q, f.pos) - d.radius <= 3))) g.warnings.push('Abandona una fuente')
  }
  clearHover() { if (this.ghost && !this.ghost.pinned) { this.ghost = null; this.bump() } }
  setFormation(f: Formation) {
    this.formation = f
    const g = this.ghost
    if (g) { this.ghost = null; this.preview(g.to, g.pinned) }
    this.bump()
  }
  targetsOf(u: Unit): { unit: Unit; kind: TargetInfo['kind'] }[] {
    const s = this.state
    if (s.phase === 'fuego') return enemiesOf(s, u.owner).filter(t => shootingVolley(s, u, t).groups.length > 0).map(unit => ({ unit, kind: 'fuego' as const }))
    if (s.phase === 'choque') {
      const e = engagedWith(s, u)
      return e.length ? e.map(unit => ({ unit, kind: 'lucha' as const })) : chargeTargets(s, u).map(unit => ({ unit, kind: 'carga' as const }))
    }
    return []
  }
  private rankCache: { state: GameState; id: string; v: { unit: Unit; kind: TargetInfo['kind']; dmg: number; chance?: number }[] } | null = null
  /** Objetivos de la unidad activa, del más rentable al menos: daño medio esperado, contando la opción de llegar. */
  ranked() {
    const u = this.acting, s = this.state; if (!u || (s.phase !== 'fuego' && s.phase !== 'choque')) return []
    if (this.rankCache?.state === s && this.rankCache.id === u.id) return this.rankCache.v
    const v = this.targetsOf(u).map(t => { const charge = t.kind === 'carga', chance = charge ? chargeChance(s, u, chargeNeed(s, u, t.unit)) : undefined, dmg = meanDamage(t.kind === 'fuego' ? shootingVolley(s, u, t.unit) : meleeVolley(s, charge ? { ...u, charged: true } : u, t.unit, charge), t.unit); return { ...t, dmg, chance } }).sort((a, b) => b.dmg * (b.chance ?? 1) - a.dmg * (a.chance ?? 1))
    this.rankCache = { state: s, id: u.id, v }; return v
  }
  /** Elige el objetivo n de la lista, o el siguiente con `step`. */
  aimAt(n: number, step = false) {
    const l = this.ranked(); if (!l.length) return null
    const i = step ? (l.findIndex(t => t.unit.id === this.targetId) + n + l.length * 2) % l.length : n; if (!l[i]) return null
    this.targetId = l[i].unit.id; this.held = new Set(); play('tap'); this.bump(); return l[i].unit
  }
  targetInfo(): TargetInfo | null {
    const u = this.acting, t = this.targetId ? getUnit(this.state, this.targetId) : null
    if (!u || !t || !onTable(t)) return null
    const key = `${u.id}|${t.id}|${[...this.held].sort()}`
    if (this.infoCache?.state === this.state && this.infoCache.key === key) return this.infoCache.v
    const s = this.state, kind = this.targetsOf(u).find(x => x.unit.id === t.id)?.kind
    let v: TargetInfo | null = null
    if (kind === 'fuego') { const all = shootingVolley(s, u, t), some = shootingVolley(s, u, t, false, this.chosen(all)), volley = some.groups.length ? some : all; v = { unit: t, kind, volley, fc: forecast(s, volley, u, t) } }
    else if (kind) {
      const charge = kind === 'carga'
      const a: Unit = charge ? { ...u, charged: true } : u
      const volley = meleeVolley(s, a, t, charge), need = charge ? chargeNeed(s, u, t) : undefined
      const back = t.fought ? { groups: [] } : meleeVolley(s, t, u, charge)
      v = { unit: t, kind, volley, fc: forecast(s, volley, a, t), need, chance: need === undefined ? undefined : chargeChance(s, u, need), reply: back.groups.length ? forecast(s, back, t, u) : undefined }
    }
    this.infoCache = { state: s, key, v }
    return v
  }

  private chosen(v: Volley) { return v.groups.map(g => g.weapon.id).filter(id => !this.held.has(id)) }
  toggleWeapon(id: string) {
    const u = this.acting, t = this.targetId ? getUnit(this.state, this.targetId) : null
    if (!u || !t) return
    const next = new Set(this.held)
    if (!next.delete(id)) next.add(id)
    if (shootingVolley(this.state, u, t).groups.every(g => next.has(g.weapon.id))) return this.say('Tiene que disparar al menos un arma')
    this.held = next; this.bump()
  }
  setMeasure(m: { a: Vec; b: Vec } | null) { this.measure = m; this.bump() }
  reserve() { const u = this.acting; if (u && !reserveBlock(this.state, u)) this.act({ t: 'reserve', unit: u.id }) }

  /* ---------- Entrada ---------- */
  /** `hitId`: unidad que el renderizador ha localizado bajo el puntero (modelos con altura). */
  tap(p: Vec, slop: number, hitId?: string | null) {
    const s = this.state, hit = (hitId && getUnit(s, hitId)) || this.unitAt(p, slop), u = this.acting
    if (this.ghost?.pinned && this.ghost.spots.some(q => dist(q, p) <= (u ? defOf(s, u).radius : 0.6) + slop)) return this.confirm()
    if (hit) {
      if (u && hit.owner !== u.owner && (s.phase === 'fuego' || s.phase === 'choque')) {
        if (this.targetsOf(u).some(t => t.unit.id === hit.id)) {
          if (this.targetId === hit.id) return this.confirm()
          this.targetId = hit.id; play('tap'); return this.bump()
        }
        const why = s.phase === 'fuego' ? shootingVolley(s, u, hit).reason : 'No llega a cargar contra esa unidad'
        this.say(why ?? 'No es un objetivo válido'); return
      }
      play('tap'); return this.select(hit.id === this.selectedId && !u ? null : hit.id)
    }
    if (u && (s.phase === 'maniobra' || s.phase === 'despliegue')) { this.ghost = null; return this.preview(p, true) }
    this.select(s.phase === 'despliegue' ? this.selectedId : null)
  }
  confirm() {
    const u = this.acting, s = this.state
    if (!u) return
    if ((s.phase === 'despliegue' || u.reserve) && this.ghost?.ok) return this.act({ t: 'deploy', unit: u.id, at: this.ghost.to, formation: this.formation })
    if (s.phase === 'maniobra' && this.ghost?.ok) return this.act({ t: 'move', unit: u.id, to: this.ghost.to, formation: this.formation })
    const info = this.targetInfo()
    if (info?.kind === 'fuego') {
      const part = shootingVolley(s, u, info.unit).groups.some(g => this.held.has(g.weapon.id))
      return this.act({ t: 'shoot', unit: u.id, target: info.unit.id, ...(part ? { weapons: this.chosen(info.volley) } : {}) })
    }
    if (info) this.act({ t: info.kind === 'carga' ? 'charge' : 'fight', unit: u.id, target: info.unit.id })
  }
  hold() { const u = this.acting; if (u && this.state.phase !== 'despliegue') this.act({ t: 'hold', unit: u.id }) }
  endPhase(force = false) {
    if (!this.myTurn || this.state.phase === 'despliegue') return
    if (!force && store.settings.confirmEnd && this.pending.length) { this.askEnd = true; return this.bump() }
    this.act({ t: 'endPhase' })
  }
  cancel() {
    if (this.askEnd) this.askEnd = false
    else if (this.measuring) { this.measuring = false; this.measure = null }
    else if (this.ghost) this.ghost = null
    else if (this.targetId) this.targetId = null
    else if (this.state.phase !== 'despliegue') this.selectedId = null
    this.bump()
  }
  undo() {
    if (!this.canUndo) return
    if (this.timer) clearTimeout(this.timer)
    this.state = this.history.pop()!.state
    this.thinking = false; this.tray = []; this.askEnd = false
    this.selectedId = null; this.autoSelect()
    if (this.persist) store.saveGame(this.state)
    buzz(12); play('tap'); this.bump(); this.schedule()
  }
  act(a: Action) {
    if (!this.myTurn) return
    const why = this.gate?.(a); if (why) return this.say(why)
    const before = this.state
    if (this.run(a)) { this.history.push({ state: before, label: labelOf(before, a) }); buzz(a.t === 'shoot' || a.t === 'charge' || a.t === 'fight' ? [18, 40, 28] : 14) }
    if (this.history.length > 60) this.history.shift()
    this.bump()
  }

  /* ---------- Ejecución ---------- */
  private run(a: Action): boolean {
    const before = this.state
    let r
    try { r = applyAction(before, a) } catch (e) { this.say((e as Error).message); return false }
    this.state = r.state; this.askEnd = false
    const rolls = r.events.filter((e): e is VolleyEvent | ChargeEvent => e.t === 'volley' || e.t === 'chargeRoll')
    if (rolls.length) this.tray = rolls
    this.sounds(r.events, before)
    this.fx.forEach(f => f(r.events, before, r.state))
    if (rolls.length || !this.myTurn) this.selectedId = null // deja sitio para leer la tirada
    this.autoSelect()
    if (this.persist) store.saveGame(r.state.phase === 'fin' ? null : r.state)
    if (this.persist && r.state.phase === 'fin') Session.onFinish(r.state, this.gameId)
    // Tras una tirada del jugador, la IA deja tiempo para leer el resultado.
    this.schedule(this.waitFor(r.events) + (rolls.length && !before.players[before.active].ai ? 1100 * this.pace : 0))
    // Le vuelve a tocar: se nota aunque estuviera mirando a otro lado.
    if (this.myTurn && before.players[before.active].ai) { this.hurried = false; play('turn') }
    return true
  }
  private waitFor(ev: GameEvent[]): number {
    let ms = 260
    for (const e of ev) ms += e.t === 'volley' ? 1100 : e.t === 'chargeRoll' ? 600 : e.t === 'move' ? 380 : e.t === 'round' ? 800 : 0
    return ms * this.pace
  }
  private sounds(ev: GameEvent[], before: GameState) {
    const heavy = (id: string) => { const u = getUnit(before, id); return !!u && defOf(before, u).tag === 'coloso' }
    setMood(this.state.phase === 'fuego' || this.state.phase === 'choque' ? 'tension' : 'calma')
    let at = 0
    const later = (f: () => void, ms: number) => setTimeout(() => { if (!this.dead) f() }, ms)
    for (const e of ev) {
      if (e.t === 'move' || e.t === 'arrive') play(heavy(e.unit) ? 'heavy' : 'move')
      if (e.t === 'order') play('order')
      if (e.t === 'round') later(() => play('round'), at)
      if (e.t === 'phase' && !ev.some(x => x.t === 'round')) later(() => play('phase'), at)
      if (e.t === 'end') later(() => play('win'), at + 500)
      if (e.t === 'chargeRoll') { play('dice'); at += 350 }
      if (e.t === 'volley') {
        later(() => play('dice'), at); later(() => play(shotSound(e, heavy(e.unit))), at + 260)
        if (e.damage) later(() => play('impact'), at + 400)
        if (e.kills) later(() => play('kill'), at + 480)
        at += 600
      }
    }
  }
  private schedule(ms = 400) {
    if (this.timer) clearTimeout(this.timer)
    const ai = this.state.phase !== 'fin' && !!this.state.players[this.state.active].ai
    if (this.thinking !== ai) { this.thinking = ai }
    if (!ai || this.dead) return
    this.timer = setTimeout(() => {
      if (this.dead || this.state.phase === 'fin' || !this.state.players[this.state.active].ai) return
      if (!this.run((this.brain ?? chooseAction)(this.state))) this.run({ t: 'endPhase' })
      this.bump()
    }, ms)
  }
}
