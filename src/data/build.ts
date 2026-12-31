/** Ayudas para escribir facciones de forma compacta. */
import type { Ability, AbilityKey, DiceExpr, Weapon, WeaponTraitKey } from '../engine/types'

type T = WeaponTraitKey | [WeaponTraitKey, number]
const traits = (t: T[]) => t.map(x => (Array.isArray(x) ? { key: x[0], value: x[1] } : { key: x }))
export const gun = (id: string, name: string, range: number, attacks: DiceExpr, aim: number, pen: number, dmg: DiceExpr, ...t: T[]): Weapon =>
  ({ id, name, kind: 'fuego', range, attacks, aim, pen, dmg, traits: traits(t) })
export const blade = (id: string, name: string, attacks: DiceExpr, aim: number, pen: number, dmg: DiceExpr, ...t: T[]): Weapon =>
  ({ id, name, kind: 'choque', range: 0, attacks, aim, pen, dmg, traits: traits(t) })
export const ab = (...a: (AbilityKey | [AbilityKey, number])[]): Ability[] =>
  a.map(x => (Array.isArray(x) ? { key: x[0], value: x[1] } : { key: x }))
