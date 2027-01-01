/** Resolución de ataques: impacto (1d10 ≥ puntería) y penetración (1d10 + penetración ≥ blindaje). */
import { dist } from './geometry'
import { ability, defOf, effectsOf, engagedWith, figureSight, hasAura, isBroken, isColossus, isEngaged, unitGap, weaponOf } from './query'
import { meanDice, Rng } from './rng'
import type { GameState, GroupResult, Unit, Weapon, WeaponTraitKey } from './types'

export interface Group {
  weapon: Weapon; count: number; bonusAttacks: number; need: number; penNeed: number; critPenNeed: number
  auto: boolean; rerollOnes: boolean; rerollAll: boolean; dmgReduction: number; covered: boolean; notes: string[]
}
export interface Volley { groups: Group[]; reason?: string }
export const trait = (w: Weapon, k: WeaponTraitKey) => w.traits.find(t => t.key === k)
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

/** Motivo por el que la unidad no puede disparar en absoluto, o null. */
export function cannotShoot(s: GameState, u: Unit, ignoreContact = false): string | null {
  if (u.retreated) return 'Se ha retirado esta ronda'
  if (!ignoreContact && isEngaged(s, u)) return 'Está trabada en combate'
  const ws = u.figures.flatMap(f => f.weapons).map(id => weaponOf(s, u.owner, id)).filter(w => w.kind === 'fuego')
  if (!ws.length) return 'No tiene armas de fuego'
  if (u.ran && !effectsOf(s, u).runAndShoot && !ability(s, u, 'veloz') && !ws.some(w => trait(w, 'asalto'))) return 'Ha corrido esta ronda'
  return null
}

export function shootingVolley(s: GameState, a: Unit, t: Unit, alert = false, only?: string[]): Volley {
  // El fuego de alerta se resuelve justo antes del contacto: trabarse con el propio objetivo no lo impide.
  const locked = engagedWith(s, a).some(e => !alert || e.id !== t.id)
  const no = locked ? 'Está trabada en combate' : cannotShoot(s, a, alert)
  if (no) return { groups: [], reason: no }
  if (engagedWith(s, t).some(e => !alert || e.id !== a.id)) return { groups: [], reason: 'El objetivo está trabado con los tuyos' }
  if (ability(s, t, 'sigiloso') && unitGap(s, a, t) > 12) return { groups: [], reason: 'Sigilosa: solo se la ve a 12″ o menos' }
  const ea = effectsOf(s, a), et = effectsOf(s, t)
  const freeRun = !a.ran || ea.runAndShoot || !!ability(s, a, 'veloz')
  const r = defOf(s, a).radius
  const map = new Map<string, Group>()
  let inRange = false
  for (const f of a.figures) {
    const v = figureSight(s, f.pos, r, t)
    for (const id of f.weapons) {
      const w = weaponOf(s, a.owner, id)
      if (w.kind !== 'fuego' || a.spent.includes(id) || (only && !only.includes(id)) || (!freeRun && !trait(w, 'asalto'))) continue
      const indirect = v.sight === 'nada' && !!trait(w, 'indirecta')
      const gap = indirect ? v.nearest : v.gap
      if (v.nearest <= w.range) inRange = true
      if ((v.sight === 'nada' && !indirect) || gap > w.range) continue
      const covered = !trait(w, 'abrasadora') &&
        // No ver al objetivo no es estar a cubierto: la indirecta ya lo paga con su −2.
        (v.sight === 'cubierta' || !!et.cover || (!!ability(s, t, 'parapeto') && t.still) || (!!et.farCover && gap > 18))
      const close = !!trait(w, 'rafaga') && gap <= w.range / 2
      const key = `${id}|${covered}|${close}|${indirect}`
      let g = map.get(key)
      if (!g) {
        const notes: string[] = []
        let mod = 0
        const add = (n: number, why: string) => { if (n) { mod += n; notes.push(`${n > 0 ? '+' : '−'}${Math.abs(n)} ${why}`) } }
        add(ea.aim ?? 0, 'doctrina u orden')
        if (covered) add(-1, 'cobertura')
        if (indirect) add(-2, 'tiro indirecto')
        if (alert) add(-2, 'fuego de alerta')
        if (isBroken(s, a)) add(-1, 'quebrada')
        if (hasAura(s, a, 'guia')) add(1, 'guía cercano')
        if (trait(w, 'pesada') && a.still) add(1, 'arma pesada quieta')
        if (ea.focusAim && t.shotAt) add(ea.focusAim, 'fuego concentrado')
        g = makeGroup(s, a, t, w, clamp(w.aim - clamp(mod, -3, 2), 2, 10), ea.pen ?? 0, notes)
        g.covered = covered
        g.auto = !!trait(w, 'abrasadora')
        g.bonusAttacks = (close ? trait(w, 'rafaga')!.value ?? 1 : 0) + (trait(w, 'explosiva') ? Math.floor(t.figures.length / 5) : 0)
        if (close) notes.push('ráfaga a corta distancia')
        map.set(key, g)
      }
      g.count++
    }
  }
  const groups = [...map.values()]
  return groups.length ? { groups } : { groups, reason: inRange ? 'Sin línea de visión' : 'Fuera de alcance' }
}

export function meleeVolley(s: GameState, a: Unit, t: Unit, assumeContact = false): Volley {
  const ea = effectsOf(s, a), ra = defOf(s, a).radius, rt = defOf(s, t).radius
  const map = new Map<string, Group>()
  let contacts = a.figures.filter(f => t.figures.some(g => dist(f.pos, g.pos) - ra - rt <= 2 + 1e-6)).length
  if (assumeContact) contacts = Math.max(1, Math.ceil(a.figures.length * 0.85))
  a.figures.forEach((f, i) => {
    if (assumeContact ? i >= contacts : !t.figures.some(g => dist(f.pos, g.pos) - ra - rt <= 2 + 1e-6)) return
    for (const id of f.weapons) {
      const w = weaponOf(s, a.owner, id)
      if (w.kind !== 'choque') continue
      let g = map.get(id)
      if (!g) {
        const notes: string[] = []
        let mod = ea.meleeAim ?? 0
        if (mod) notes.push(`+${mod} doctrina u orden`)
        if (isBroken(s, a)) { mod -= 1; notes.push('−1 quebrada') }
        g = makeGroup(s, a, t, w, clamp(w.aim - clamp(mod, -3, 2), 2, 10), (ea.meleePen ?? 0) + (hasAura(s, a, 'azote') ? 1 : 0), notes)
        g.bonusAttacks = ea.meleeAttacks ?? 0
        map.set(id, g)
      }
      g.count++
    }
  })
  const ram = ability(s, a, 'embestida')
  if (ram && a.charged) {
    const w: Weapon = { id: 'embestida', name: 'Embestida', kind: 'choque', range: 0, attacks: ram.value ?? 3, aim: 2, pen: 6, dmg: 1, traits: [] }
    const g = makeGroup(s, a, t, w, 2, 0, [])
    g.auto = true; g.count = 1
    map.set('embestida', g)
  }
  const groups = [...map.values()]
  return groups.length ? { groups } : { groups, reason: 'Sin armas de choque en contacto' }
}

function makeGroup(s: GameState, a: Unit, t: Unit, w: Weapon, need: number, penBonus: number, notes: string[]): Group {
  const ea = effectsOf(s, a), et = effectsOf(s, t)
  const armor = defOf(s, t).armor + (et.armor ?? 0)
  const pen = w.pen + penBonus + (trait(w, 'demoledora') && isColossus(s, t) ? 2 : 0)
  return {
    weapon: w, count: 0, bonusAttacks: 0, need, notes, auto: false, covered: false,
    penNeed: clamp(armor - pen, 2, 10), critPenNeed: clamp(armor - pen - (trait(w, 'perforante') ? 4 : 0), 2, 10),
    rerollOnes: !!ea.rerollOnes, rerollAll: !!trait(w, 'acoplada'), dmgReduction: et.dmgReduction ?? 0,
  }
}

export function rollVolley(v: Volley, rng: Rng): { groups: GroupResult[]; hits: number; damages: { dmg: number; drain: boolean }[]; suppress: boolean } {
  const groups: GroupResult[] = [], damages: { dmg: number; drain: boolean }[] = []
  let hits = 0, suppress = false
  for (const g of v.groups) {
    const out: GroupResult = { weapon: g.weapon.name, count: g.count, need: g.need, penNeed: g.penNeed, auto: g.auto, hits: [], pens: [], dmg: [] }
    let n = 0
    for (let i = 0; i < g.count; i++) n += Math.max(0, rng.roll(g.weapon.attacks) + g.bonusAttacks)
    for (let i = 0; i < n; i++) {
      let crit = false
      if (!g.auto) {
        let v1 = rng.d10(), ok = v1 !== 1 && (v1 === 10 || v1 >= g.need), re = false
        if (!ok && (g.rerollAll || (g.rerollOnes && v1 === 1))) { v1 = rng.d10(); ok = v1 !== 1 && (v1 === 10 || v1 >= g.need); re = true }
        out.hits.push(re ? { v: v1, ok, reroll: true } : { v: v1, ok })
        if (!ok) continue
        crit = v1 === 10
      }
      hits++
      if (trait(g.weapon, 'supresora')) suppress = true
      const p = rng.d10(), pok = p !== 1 && (p === 10 || p >= (crit ? g.critPenNeed : g.penNeed))
      out.pens.push({ v: p, ok: pok })
      if (!pok) continue
      const dmg = Math.max(1, rng.roll(g.weapon.dmg) - g.dmgReduction)
      out.dmg.push(dmg); damages.push({ dmg, drain: !!trait(g.weapon, 'drenante') })
    }
    groups.push(out)
  }
  return { groups, hits, damages, suppress }
}

/** Reparte impactos: primero la figura herida, luego la siguiente. El daño sobrante se pierde. */
export function soak(hps: number[], damages: number[]): { kills: number; dealt: number; hps: number[] } {
  const h = hps.slice()
  let kills = 0, dealt = 0
  for (const d of damages) {
    if (!h.length) break
    const real = Math.min(d, h[0])
    dealt += real; h[0] -= real
    if (h[0] <= 0) { h.shift(); kills++ }
  }
  return { kills, dealt, hps: h }
}
export const figureOrder = (s: GameState, t: Unit, from: Unit) => {
  const full = defOf(s, t).hp
  const near = (p: { x: number; y: number }) => Math.min(...from.figures.map(f => dist(f.pos, p)))
  return t.figures.map(f => ({ f, d: near(f.pos) }))
    .sort((a, b) => (a.f.hp < full ? 0 : 1) - (b.f.hp < full ? 0 : 1) || a.d - b.d).map(x => x.f)
}

/** Media analítica, rápida: la usa la IA. */
export function meanDamage(v: Volley, t: Unit): number {
  let total = 0
  const top = Math.max(...t.figures.map(f => f.hp), 0)
  const p = (need: number) => (11 - need) / 10
  for (const g of v.groups) {
    const n = g.count * (meanDice(g.weapon.attacks) + g.bonusAttacks)
    let ph = g.auto ? 1 : p(g.need)
    if (!g.auto && g.rerollAll) ph += (1 - ph) * ph
    else if (!g.auto && g.rerollOnes) ph += 0.1 * ph
    // Un 10 natural penetra con la tirada mejorada de las armas perforantes.
    const crit = g.auto ? 0 : 0.1 * (g.rerollAll ? 1 + (1 - p(g.need)) : g.rerollOnes ? 1.1 : 1)
    total += n * ((ph - crit) * p(g.penNeed) + crit * p(g.critPenNeed)) * Math.min(top, Math.max(1, meanDice(g.weapon.dmg) - g.dmgReduction))
  }
  return Math.min(total, t.figures.reduce((a, f) => a + f.hp, 0))
}
export interface Forecast { dmg: number; killsMean: number; killsLow: number; killsHigh: number; wipe: number }
/** Previsión para el jugador: 400 simulaciones con un generador aparte (no altera la partida). */
export function forecast(s: GameState, v: Volley, a: Unit, t: Unit): Forecast {
  const rng = new Rng(12345), N = 400, order = figureOrder(s, t, a).map(f => f.hp)
  const ks: number[] = []
  let dmg = 0, wipe = 0
  for (let i = 0; i < N; i++) {
    const r = soak(order, rollVolley(v, rng).damages.map(d => d.dmg))
    ks.push(r.kills); dmg += r.dealt
    if (!r.hps.length) wipe++
  }
  ks.sort((x, y) => x - y)
  return { dmg: dmg / N, killsMean: ks.reduce((x, y) => x + y, 0) / N, killsLow: ks[N * 0.1], killsHigh: ks[N * 0.9], wipe: wipe / N }
}
