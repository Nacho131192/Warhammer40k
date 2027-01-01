/** Qué puede hacerte el enemigo si terminas ahí. Usa las mismas funciones que el disparo y la carga: no es otra regla. */
import { shootingVolley } from './combat'
import { chargeChance, chargeNeed } from './game'
import { CHARGE_MAX, defOf, enemiesOf, isBroken, onTable, unitGap, weaponOf } from './query'
import type { GameState, Unit } from './types'

export interface Threats { /** Enemigos que podrán dispararle en Fuego desde donde están. */ shoot: string[]; /** De ellos, los que lo harán con cobertura en contra. */ covered: string[]; /** Opción de llegar a la carga, de 0 a 1. */ charge: { id: string; chance: number }[] }
/** `s` ya tiene a la unidad en su destino. El cálculo de cargas busca rutas: conviene pedirlo solo con el destino fijado. */
export function threatsTo(s: GameState, u: Unit, charges = true): Threats {
  const out: Threats = { shoot: [], covered: [], charge: [] }
  if (!onTable(u)) return out
  for (const e of enemiesOf(s, u.owner)) {
    // En Fuego todavía no ha disparado nadie: lo gastado en la ronda anterior no cuenta.
    const fresh: Unit = { ...e, spent: [] }, v = shootingVolley(s, fresh, u)
    if (v.groups.length) { out.shoot.push(e.id); if (v.groups.every(g => g.covered)) out.covered.push(e.id) }
    const fights = e.figures.some(f => f.weapons.some(w => weaponOf(s, e.owner, w).kind === 'choque'))
    if (charges && fights && !e.ran && !e.retreated && !e.arrived && !isBroken(s, e) && defOf(s, e).move > 0 && unitGap(s, e, u) <= CHARGE_MAX) { const chance = chargeChance(s, e, chargeNeed(s, e, u)); if (chance > 0) out.charge.push({ id: e.id, chance }) }
  }
  out.charge.sort((a, b) => b.chance - a.chance)
  return out
}
