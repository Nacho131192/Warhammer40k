import { describe, expect, it } from 'vitest'
import { forecast, meanDamage, meleeVolley, rollVolley, shootingVolley, soak } from '../src/engine/combat'
import { actors, applyAction, canAct, canReachCharge, chargeChance, chargeNeed, planMove, projectedScore, RuleError } from '../src/engine/game'
import { controller, effectsOf, figureSight, getUnit, isBroken, isEngaged, sightBetween, unitGap } from '../src/engine/query'
import { parseDice, Rng } from '../src/engine/rng'
import { dist, segHitsPoly } from '../src/engine/geometry'
import { Session } from '../src/app/session'
import { flat, put, rect, scene } from './helpers'

const crew = { unitId: 'cuadrilla', size: 10 }, reap = { unitId: 'segadoras', size: 10 }
const boss = { unitId: 'capataz', size: 1 }, crane = { unitId: 'grua', size: 1 }

describe('dados', () => {
  it('lee expresiones y rechaza basura', () => {
    expect(parseDice('2d5+1')).toEqual({ n: 2, sides: 5, plus: 1 })
    expect(parseDice(3)).toEqual({ n: 0, sides: 0, plus: 3 })
    expect(() => parseDice('dd')).toThrow()
  })
  it('el d10 es uniforme y repetible', () => {
    const c = Array(11).fill(0), r = new Rng(5)
    for (let i = 0; i < 50_000; i++) c[r.d10()]++
    for (let v = 1; v <= 10; v++) expect(Math.abs(c[v] - 5000)).toBeLessThan(300)
    expect(new Rng(9).d10()).toBe(new Rng(9).d10())
  })
})

describe('movimiento', () => {
  it('avanza, corre y respeta el máximo', () => {
    const s = scene({ f: 'dique', units: [boss] }, { f: 'sal', units: [reap] })
    const u = put(s, '0-0', 10, 20); put(s, '1-0', 50, 20)
    expect(planMove(s, u, { x: 16, y: 20 }, 'grupo')).toMatchObject({ ok: true, runs: false })
    expect(planMove(s, u, { x: 19, y: 20 }, 'grupo')).toMatchObject({ ok: true, runs: true })
    expect(planMove(s, u, { x: 20.5, y: 20 }, 'grupo').ok).toBe(false)
  })
  it('rodea la roca y no la atraviesa', () => {
    const s = scene({ f: 'dique', units: [boss] }, { f: 'sal', units: [reap] }, { map: flat([{ id: 'r', kind: 'roca', poly: rect(12, 18, 2, 4) }]) })
    const u = put(s, '0-0', 10, 20); put(s, '1-0', 50, 20)
    const p = planMove(s, u, { x: 15.5, y: 20 }, 'grupo')
    expect(p.cost).toBeGreaterThan(6.5)
    expect(p.path.length).toBeGreaterThan(2)
    const rock = s.map.terrain[0].poly
    for (let i = 1; i < p.path.length; i++) expect(segHitsPoly(p.path[i - 1], p.path[i], rock)).toBe(false)
  })
  it('la marea encarece los canales salvo a los anfibios', () => {
    const map = flat([{ id: 'c', kind: 'canal', poly: rect(10, 0, 10, 42) }])
    const s = scene({ f: 'dique', units: [boss, { unitId: 'buzos', size: 5 }] }, { f: 'sal', units: [reap] }, { map })
    const u = put(s, '0-0', 8, 10), d = put(s, '0-1', 8, 30); put(s, '1-0', 50, 20)
    const to = (y: number) => ({ x: 13, y })
    expect(planMove(s, u, to(10), 'grupo').cost).toBeCloseTo(5, 0)
    s.round = 4 // pleamar
    expect(planMove(s, u, to(10), 'grupo').cost).toBeGreaterThan(9)
    expect(planMove(s, d, to(30), 'grupo').cost).toBeCloseTo(5, 0)
  })
  it('mantiene coherencia y no acaba junto al enemigo', () => {
    let s = scene({ f: 'dique', units: [crew] }, { f: 'sal', units: [reap] })
    put(s, '0-0', 10, 20); put(s, '1-0', 18, 20)
    expect(() => applyAction(s, { t: 'move', unit: '0-0', to: { x: 17, y: 20 }, formation: 'grupo' })).toThrow(RuleError)
    s = applyAction(s, { t: 'move', unit: '0-0', to: { x: 13, y: 20 }, formation: 'grupo' }).state
    const u = getUnit(s, '0-0')!
    expect(unitGap(s, u, getUnit(s, '1-0')!)).toBeGreaterThan(1)
    for (const f of u.figures) expect(u.figures.some(g => g !== f && dist(f.pos, g.pos) - 1.1 <= 2)).toBe(true)
  })
  it('retirarse impide disparar y suma presión', () => {
    let s = scene({ f: 'dique', units: [crew] }, { f: 'sal', units: [reap] })
    put(s, '0-0', 20, 20); put(s, '1-0', 21.6, 20)
    expect(isEngaged(s, getUnit(s, '0-0')!)).toBe(true)
    s = applyAction(s, { t: 'move', unit: '0-0', to: { x: 15, y: 20 }, formation: 'grupo' }).state
    const u = getUnit(s, '0-0')!
    expect(u.retreated).toBe(true); expect(u.pressure).toBe(1)
    expect(shootingVolley(s, u, getUnit(s, '1-0')!).groups).toHaveLength(0)
  })
})

describe('visión y disparo', () => {
  it('roca bloquea, coral cubre, campo abierto es libre', () => {
    const a = { x: 10, y: 20 }, b = { x: 30, y: 20 }
    const see = (k: 'roca' | 'coral' | 'pecio') => sightBetween(scene({ f: 'dique', units: [boss] }, { f: 'sal', units: [reap] }, { map: flat([{ id: 'x', kind: k, poly: rect(18, 15, 4, 10) }]) }), a, b, 0.5)
    expect(see('roca')).toBe('nada'); expect(see('pecio')).toBe('nada'); expect(see('coral')).toBe('cubierta')
  })
  it('la cobertura y la posición quieta cambian los números', () => {
    const s = scene({ f: 'flota', units: [{ unitId: 'marineria', size: 10 }] }, { f: 'dique', units: [crew] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 30, 20)
    const g0 = shootingVolley(s, a, t).groups[0]
    expect(g0.need).toBe(4); expect(g0.penNeed).toBe(4) // blindaje 9 − penetración 5
    t.still = true; t.effects = { cover: true }
    const g1 = shootingVolley(s, a, t).groups[0]
    expect(g1.need).toBe(5); expect(g1.penNeed).toBe(5)
  })
  it('sin alcance o trabada no dispara', () => {
    const s = scene({ f: 'dique', units: [crew] }, { f: 'sal', units: [reap] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 45, 20)
    expect(shootingVolley(s, a, t).reason).toBe('Fuera de alcance')
    put(s, '1-0', 11.6, 20)
    expect(shootingVolley(s, a, t).reason).toBe('Está trabada en combate')
  })
  it('sigilosa solo es objetivo a 12″', () => {
    const s = scene({ f: 'dique', units: [crew] }, { f: 'sal', units: [{ unitId: 'vigia', size: 1 }] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 26, 20)
    expect(shootingVolley(s, a, t).groups).toHaveLength(0)
    put(s, '1-0', 20, 20)
    expect(shootingVolley(s, a, t).groups.length).toBeGreaterThan(0)
  })
  it('el uno falla y el diez acierta siempre', () => {
    const s = scene({ f: 'dique', units: [crew] }, { f: 'dique', units: [{ unitId: 'tuneladora', size: 1 }] }, { phase: 'fuego' })
    const v = shootingVolley(s, put(s, '0-0', 10, 20), put(s, '1-0', 25, 20))
    const rng = new Rng(3)
    for (let i = 0; i < 200; i++) for (const g of rollVolley(v, rng).groups) {
      for (const h of g.hits) { if (h.v === 1) expect(h.ok).toBe(false); if (h.v === 10) expect(h.ok).toBe(true) }
      for (const p of g.pens) { if (p.v === 1) expect(p.ok).toBe(false); if (p.v === 10) expect(p.ok).toBe(true) }
    }
  })
  it('el daño sobrante se pierde y se remata antes al herido', () => {
    expect(soak([1, 3, 3], [2, 2])).toEqual({ kills: 1, dealt: 3, hps: [1, 3] })
    expect(soak([2], [9, 9])).toEqual({ kills: 1, dealt: 2, hps: [] })
  })
  it('la media analítica coincide con la simulación', () => {
    const s = scene({ f: 'flota', units: [{ unitId: 'marineria', size: 10 }] }, { f: 'coro', units: [{ unitId: 'nacarados', size: 10 }] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 30, 20), v = shootingVolley(s, a, t)
    expect(Math.abs(meanDamage(v, t) - forecast(s, v, a, t).dmg)).toBeLessThan(0.5)
  })
  it('disparar agota a la unidad, aplica presión y es determinista', () => {
    const s = scene({ f: 'dique', units: [crew, boss] }, { f: 'sal', units: [reap] }, { phase: 'fuego' })
    put(s, '0-0', 10, 20); put(s, '0-1', 10, 35); put(s, '1-0', 26, 20)
    const x = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-0' }), y = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-0' })
    expect(x.state.units).toEqual(y.state.units)
    expect(getUnit(x.state, '0-0')!.fired).toBe(true)
    expect(getUnit(x.state, '1-0')!.pressure).toBeGreaterThan(0)
    expect(getUnit(s, '0-0')!.fired).toBe(false) // el estado anterior no se toca
  })
})

describe('choque', () => {
  it('la probabilidad de carga cuadra con la distancia', () => {
    const s = scene({ f: 'dique', units: [boss] }, { f: 'dique', units: [boss] }, { phase: 'choque' })
    const u = put(s, '0-0', 10, 20), t = put(s, '1-0', 10 + 1.4 + 7, 20)
    const need = chargeNeed(s, u, t)
    expect(need).toBeCloseTo(7, 0)
    expect(chargeChance(s, u, 7)).toBeCloseTo(0.7) // 3 + d10 ≥ 7
    expect(chargeChance(s, u, 14)).toBe(0)
  })
  it('una carga con éxito acaba en contacto y el rival responde', () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = scene({ f: 'sal', units: [{ unitId: 'danzantes', size: 10 }] }, { f: 'dique', units: [{ unitId: 'escuderos', size: 10 }] }, { phase: 'choque', seed })
      put(s, '0-0', 20, 20); put(s, '1-0', 26, 20)
      const r = applyAction(s, { t: 'charge', unit: '0-0', target: '1-0' })
      const c = r.events.find(e => e.t === 'chargeRoll')!
      if (c.t !== 'chargeRoll' || !c.ok) continue
      const blows = r.events.filter(e => e.t === 'volley')
      expect(blows).toHaveLength(2)
      expect(isEngaged(r.state, getUnit(r.state, '0-0')!)).toBe(true)
      return
    }
    throw new Error('ninguna carga llegó')
  })
  it('Viento a favor da cobertura a quien corre', () => {
    const s = scene({ f: 'dique', units: [crew], doc: 'relevo' }, { f: 'sal', units: [reap] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 26, 20)
    expect(shootingVolley(s, a, t).groups[0].need).toBe(5)
    t.ran = true; expect(shootingVolley(s, a, t).groups[0].need).toBe(6)
  })
  it('no se puede cargar tras correr', () => {
    const s = scene({ f: 'sal', units: [reap] }, { f: 'dique', units: [crew] }, { phase: 'choque' })
    put(s, '0-0', 20, 20).ran = true; put(s, '1-0', 26, 20)
    expect(() => applyAction(s, { t: 'charge', unit: '0-0', target: '1-0' })).toThrow(RuleError)
  })
  it('la embestida solo golpea al cargar', () => {
    const s = scene({ f: 'sal', units: [{ unitId: 'yate', size: 1 }] }, { f: 'dique', units: [crew] }, { phase: 'choque' })
    const u = put(s, '0-0', 20, 20), t = put(s, '1-0', 22.4, 20)
    expect(meleeVolley(s, u, t).groups.some(g => g.weapon.id === 'embestida')).toBe(false)
    u.charged = true
    expect(meleeVolley(s, u, t).groups.some(g => g.weapon.id === 'embestida')).toBe(true)
  })
})

describe('órdenes, presión y puntuación', () => {
  it('las órdenes cuestan mando y solo una por unidad', () => {
    let s = scene({ f: 'dique', units: [crew, boss] }, { f: 'sal', units: [reap] })
    put(s, '0-0', 10, 20); put(s, '0-1', 10, 35); put(s, '1-0', 50, 20)
    s = applyAction(s, { t: 'order', unit: '0-0', order: 'apuntalar' }).state
    expect(s.players[0].command).toBe(5)
    expect(effectsOf(s, getUnit(s, '0-0')!).armor).toBe(2)
    expect(() => applyAction(s, { t: 'order', unit: '0-0', order: 'tierra' })).toThrow('Ya tiene una orden')
  })
  it('la alerta dispara al enemigo que se acerca', () => {
    let s = scene({ f: 'dique', units: [crew, boss] }, { f: 'sal', units: [reap] })
    put(s, '0-0', 20, 20); put(s, '0-1', 5, 38); put(s, '1-0', 36, 20)
    s = applyAction(s, { t: 'order', unit: '0-0', order: 'alerta' }).state
    expect(s.active).toBe(1)
    const r = applyAction(s, { t: 'move', unit: '1-0', to: { x: 28, y: 20 }, formation: 'linea' })
    expect(r.events.some(e => e.t === 'volley' && e.kind === 'alerta')).toBe(true)
    expect(getUnit(r.state, '0-0')!.alert).toBe(false)
  })
  it('la alerta también responde a una carga', () => {
    let seen = false
    for (let seed = 1; seed < 40 && !seen; seed++) {
      const s = scene({ f: 'sal', units: [reap] }, { f: 'dique', units: [crew] }, { phase: 'choque', seed })
      put(s, '0-0', 20, 20); put(s, '1-0', 25, 20).alert = true
      const r = applyAction(s, { t: 'charge', unit: '0-0', target: '1-0' })
      const c = r.events.find(e => e.t === 'chargeRoll')
      if (c?.t === 'chargeRoll' && c.ok) { expect(r.events.some(e => e.t === 'volley' && e.kind === 'alerta')).toBe(true); seen = true }
    }
    expect(seen).toBe(true)
  })
  it('una unidad quebrada no controla fuentes', () => {
    const s = scene({ f: 'dique', units: [crew] }, { f: 'sal', units: [reap] })
    const u = put(s, '0-0', 30, 21); put(s, '1-0', 55, 5)
    const f = s.fuentes[2]
    expect(controller(s, f)).toBe(0)
    u.pressure = 4
    expect(isBroken(s, u)).toBe(true); expect(controller(s, f)).toBe(null)
  })
  it('puntúa fuentes y encargos al cerrar la ronda y pasa la iniciativa al que va perdiendo', () => {
    let s = scene({ f: 'dique', units: [crew, crane], mandates: ['baluarte'] }, { f: 'sal', units: [reap] }, { phase: 'choque' })
    put(s, '0-0', 30, 21); put(s, '0-1', 12, 13.4); put(s, '1-0', 55, 5)
    expect(projectedScore(s, 0)).toBe(2 + 2 + 2 + 2) // dos fuentes, mayoría y baluarte
    s.units.forEach(u => { u.moved = u.fired = u.fought = true })
    s = applyAction(s, { t: 'endPhase' }).state
    expect(s.players[0].vp).toBe(8); expect(s.round).toBe(2); expect(s.phase).toBe('maniobra')
    expect(s.initiative).toBe(1)
  })
  it('aniquilar termina la partida', () => {
    let s = scene({ f: 'flota', units: [{ unitId: 'acorazado', size: 1 }] }, { f: 'sal', units: [{ unitId: 'vigia', size: 1 }] }, { phase: 'fuego' })
    put(s, '0-0', 20, 20); put(s, '1-0', 30, 20).figures[0].hp = 1
    s.rng = 1
    for (let i = 0; i < 60 && s.phase !== 'fin'; i++) { const r = applyAction({ ...s, rng: i }, { t: 'shoot', unit: '0-0', target: '1-0' }); if (r.state.phase === 'fin') s = r.state }
    expect(s.phase).toBe('fin'); expect(s.winner).toBe(0)
    expect(() => applyAction(s, { t: 'endPhase' })).toThrow('terminado')
  })
  it('la guía cercana mejora la puntería', () => {
    const s = scene({ f: 'dique', units: [crew, boss], doc: 'relevo' }, { f: 'sal', units: [reap] }, { phase: 'fuego' })
    const a = put(s, '0-0', 10, 20), t = put(s, '1-0', 26, 20)
    put(s, '0-1', 10, 40); expect(shootingVolley(s, a, t).groups[0].need).toBe(5)
    put(s, '0-1', 8, 20); expect(shootingVolley(s, a, t).groups[0].need).toBe(4)
    expect(figureSight(s, a.figures[0].pos, 0.5, t).sight).toBe('libre')
  })
})

describe('reservas', () => {
  const start = () => {
    const s = scene({ f: 'dique', units: [crew, boss, { unitId: 'buzos', size: 5 }, crane] }, { f: 'sal', units: [reap, { unitId: 'vigia', size: 1 }] }, { phase: 'despliegue' })
    s.round = 0
    return s
  }
  it('admite como máximo la mitad y no participan hasta la ronda 2', () => {
    let s = start()
    s = applyAction(s, { t: 'reserve', unit: '0-0' }).state; s.active = 0
    s = applyAction(s, { t: 'reserve', unit: '0-2' }).state; s.active = 0
    expect(() => applyAction(s, { t: 'reserve', unit: '0-1' })).toThrow('Como máximo 2')
    s = applyAction(s, { t: 'autoDeploy' }).state
    if (s.phase === 'despliegue') s = applyAction(s, { t: 'autoDeploy' }).state
    expect(s.round).toBe(1)
    expect(actors(s, 0).map(u => u.id).sort()).toEqual(['0-1', '0-3'])
  })
  it('entran por el borde, lejos del enemigo, y no cargan', () => {
    const s = start()
    put(s, '0-1', 5, 5); put(s, '0-3', 5, 35); put(s, '1-0', 50, 20); put(s, '1-1', 8, 20)
    s.phase = 'maniobra'; s.round = 2; s.active = 0
    for (const id of ['0-0', '0-2']) getUnit(s, id)!.reserve = true
    expect(() => applyAction(s, { t: 'deploy', unit: '0-0', at: { x: 30, y: 21 }, formation: 'grupo' })).toThrow('No puede entrar')
    expect(() => applyAction(s, { t: 'deploy', unit: '0-0', at: { x: 3, y: 20 }, formation: 'grupo' })).toThrow('No puede entrar')
    const r = applyAction(s, { t: 'deploy', unit: '0-0', at: { x: 20, y: 3 }, formation: 'linea' })
    const u = getUnit(r.state, '0-0')!
    expect(u.deployed && u.arrived && !u.reserve).toBe(true); expect(canReachCharge(r.state, u)).toBe(false)
    expect(applyAction(s, { t: 'deploy', unit: '0-2', at: { x: 30, y: 30 }, formation: 'grupo' }).events[0].t).toBe('arrive') // emboscada
  })
  it('lo que no entra en la ronda 3 se pierde y cuenta como destruido', () => {
    const s = start()
    put(s, '0-1', 5, 5); put(s, '0-3', 5, 35); put(s, '1-0', 50, 20); put(s, '1-1', 50, 5)
    for (const id of ['0-0', '0-2']) getUnit(s, id)!.reserve = true
    s.players[1].mandates = [{ id: 'caza', vp: 0 }]
    s.phase = 'choque'; s.round = 3; s.units.forEach(u => { u.fought = true })
    const r = applyAction(s, { t: 'endPhase' }).state
    expect(getUnit(r, '0-0')!.figures).toHaveLength(0)
    expect(r.players[1].mandates[0].vp).toBe(4)
  })
})

describe('reparto de fuego y sincronía', () => {
  const duel = () => {
    const s = scene({ f: 'flota', units: [{ unitId: 'corbeta', size: 1 }, { unitId: 'almirante', size: 1 }] }, { f: 'dique', units: [crew, crane] }, { phase: 'fuego' })
    put(s, '0-0', 15, 20); put(s, '0-1', 15, 30); put(s, '1-0', 32, 12); put(s, '1-1', 32, 28)
    return s
  }
  it('conserva la activación hasta gastar las armas y no repite ninguna', () => {
    let s = duel()
    s = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-1', weapons: ['canon_naval'] }).state
    expect(s.focus).toBe('0-0'); expect(s.active).toBe(0)
    expect(canAct(s, getUnit(s, '0-1')!)).toBe(false)
    expect(shootingVolley(s, getUnit(s, '0-0')!, getUnit(s, '1-0')!).groups.map(g => g.weapon.id)).toEqual(['multiple'])
    expect(() => applyAction(s, { t: 'shoot', unit: '0-0', target: '1-1', weapons: ['canon_naval'] })).toThrow()
    s = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-0', weapons: ['multiple'] }).state
    expect(s.focus).toBe(null); expect(getUnit(s, '0-0')!.fired).toBe(true)
  })
  it('terminar la fase a medias cierra la activación', () => {
    let s = duel()
    s = applyAction(s, { t: 'shoot', unit: '0-0', target: '1-1', weapons: ['canon_naval'] }).state
    s = applyAction(s, { t: 'endPhase' }).state
    expect(s.focus).toBe(null); expect(getUnit(s, '0-0')!.fired).toBe(true)
  })
  it('deshacer invalida el alcance calculado (regresión)', () => {
    const s = scene({ f: 'dique', units: [boss, crew] }, { f: 'sal', units: [reap] })
    put(s, '0-0', 10, 20); put(s, '0-1', 10, 35); put(s, '1-0', 50, 20)
    const g = new Session(s); g.stop()
    const go = (x: number) => { g.state.active = 0; g.select('0-0'); g.preview({ x, y: 20 }, true); g.confirm() }
    go(14); const a = g.fieldFor(getUnit(g.state, '0-0')!).start.x
    g.undo(); go(7); const b = g.fieldFor(getUnit(g.state, '0-0')!).start.x
    g.stop()
    expect(a).toBeCloseTo(14); expect(b).toBeCloseTo(7)
  })
})
