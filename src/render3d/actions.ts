/** Qué gesto hace cada unidad con cada arma. Solo presentación: el resultado ya lo ha decidido el motor. */
import type { Faction, GameState, Unit, UnitDef, Weapon } from '../engine/types'
import { defOf, weaponOf } from '../engine/query'
import { meanDice } from '../engine/rng'
import type { ActionName } from './bones'

const MELEE: Record<string, ActionName> = {
  // Compañía del Dique
  capataz: 'tajo', aparejadora: 'barrido', cuadrilla: 'estocada', escuderos: 'embestida', buzos: 'tajo', morteros: 'barrido', grua: 'pisoton', tuneladora: 'embestida',
  // Hijas de la Sal
  matriarca: 'barrido', vigia: 'estocada', segadoras: 'tajo', danzantes: 'barrido', patinadoras: 'embestida', cometas: 'embestida', yate: 'embestida',
  // Coro Abisal
  cantor: 'barrido', madre: 'barrido', marea_garras: 'mordisco', nacarados: 'tajo', agujas: 'estocada', rayas: 'embestida', kelpo: 'embestida', antigua: 'mordisco',
  // Flota Varada
  almirante: 'estocada', contramaestre: 'tajo', marineria: 'estocada', abordaje: 'tajo', chalupa: 'pisoton', corbeta: 'pisoton', bombardera: 'pisoton', acorazado: 'pisoton',
  // Orden del Faro
  farera: 'barrido', vidriero: 'tajo', vigilantes: 'barrido', alabarderos: 'tajo', atalayas: 'barrido', zancudos: 'barrido', campanario: 'pisoton', gran_faro: 'pisoton',
  // Consorcio Meridiano
  agrimensora: 'estocada', contable: 'tajo', medidores: 'barrido', jaloneros: 'estocada', plomadas: 'barrido', falua: 'embestida', teodolito: 'pisoton',
}
const FALLBACK = { lider: 'tajo', infanteria: 'estocada', montada: 'embestida', coloso: 'pisoton' } as const
const THROWN = ['venablo', 'torpedo']
function shot(d: UnitDef, ws: Weapon[]): ActionName {
  if (!ws.length) return 'disparo'
  // Entre las armas disparadas manda la más contundente.
  const w = ws.reduce((a, b) => (b.pen * meanDice(b.dmg) > a.pen * meanDice(a.dmg) ? b : a))
  if (w.traits.some(t => t.key === 'abrasadora')) return 'chorro'
  if (THROWN.includes(w.id)) return 'lanzamiento'
  return d.tag === 'coloso' || (w.pen >= 8 && meanDice(w.dmg) >= 2) ? 'canonazo' : 'disparo'
}
const blow = (d: UnitDef): ActionName => MELEE[d.id] ?? FALLBACK[d.tag]
/** `used`: nombres de las armas que han intervenido, tal como los da el motor. */
export function attackAction(s: GameState, u: Unit, kind: 'fuego' | 'choque' | 'alerta', used: string[]): ActionName {
  const d = defOf(s, u)
  if (kind === 'choque') return blow(d)
  return shot(d, [...new Set(u.figures.flatMap(f => f.weapons))].map(w => weaponOf(s, u.owner, w)).filter(w => w && w.kind === 'fuego' && (!used.length || used.includes(w.name))))
}
export function gestureFor(f: Faction, d: UnitDef, kind: 'fuego' | 'choque', alt = false): ActionName {
  return kind === 'choque' ? blow(d) : shot(d, (alt && d.options[0] ? d.options[0].weapons : d.weapons).map(w => f.weapons.find(x => x.id === w)!).filter(w => w?.kind === 'fuego'))
}
