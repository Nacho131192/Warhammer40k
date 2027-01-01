/** Validación de facciones importadas en JSON. Devuelve errores legibles; nunca lanza. */
import { parseDice } from './rng'
import type { Faction } from './types'

const TRAITS = ['rafaga', 'explosiva', 'pesada', 'asalto', 'perforante', 'demoledora', 'abrasadora', 'indirecta', 'supresora', 'acoplada', 'drenante']
const ABIL = ['anfibio', 'volador', 'sigiloso', 'emboscada', 'inquebrantable', 'regenera', 'guia', 'azote', 'sereno', 'medico', 'embestida', 'parapeto', 'deflagra', 'veloz']
const EFFECTS = ['aim', 'meleeAim', 'pen', 'meleePen', 'armor', 'move', 'run', 'charge', 'meleeAttacks', 'dmgReduction', 'rally', 'enemyRally', 'healTide', 'focusAim', 'cover', 'farCover', 'rerollOnes', 'runAndShoot']
const FLAGS = ['cover', 'farCover', 'rerollOnes', 'runAndShoot']
const WHEN = ['siempre', 'quieta', 'corriendo', 'marea', 'enFuente', 'cargando', 'coloso']
type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)

export function parseFaction(text: string, reserved: string[]): { faction?: Faction; errors: string[] } {
  if (text.length > 500_000) return { errors: ['El archivo es demasiado grande (máximo 500 KB).'] }
  let j: unknown
  try { j = JSON.parse(text) } catch { return { errors: ['El archivo no es JSON válido.'] } }
  const errors: string[] = []
  const e = (m: string) => { if (errors.length < 20) errors.push(m) }
  if (!isObj(j)) return { errors: ['Se esperaba un objeto con la facción.'] }
  const str = (o: Obj, k: string, at: string) => { if (typeof o[k] !== 'string' || !(o[k] as string).trim()) e(`${at}: falta «${k}».`) }
  const num = (o: Obj, k: string, at: string, a: number, b: number) => { const v = o[k]; if (typeof v !== 'number' || !Number.isFinite(v) || v < a || v > b) e(`${at}: «${k}» debe estar entre ${a} y ${b}.`) }
  const arr = (o: Obj, k: string, at: string): Obj[] => {
    const v = o[k]
    if (!Array.isArray(v)) { e(`${at}: «${k}» debe ser una lista.`); return [] }
    return v.filter((x, i) => isObj(x) || (e(`${at}: ${k}[${i}] no es un objeto.`), false)) as Obj[]
  }
  const dice = (o: Obj, k: string, at: string) => {
    try { const d = parseDice(o[k] as string); if (d.n > 12 || d.sides > 20 || d.plus > 40 || !Number.isInteger(d.plus) || d.plus < 0) throw 0 } catch { e(`${at}: «${k}» no es un número ni un dado como "d5+1".`) }
  }
  /** Valor opcional de un rasgo o habilidad: entero pequeño. Un texto aquí se concatenaría al sumar ataques. */
  const value = (o: Obj, at: string) => { if (o.value !== undefined && !(Number.isInteger(o.value) && (o.value as number) >= 1 && (o.value as number) <= 20)) e(`${at}: «value» debe ser un entero de 1 a 20.`) }
  const effects = (v: unknown, at: string) => {
    if (!isObj(v)) return e(`${at}: faltan «effects».`)
    for (const [k, x] of Object.entries(v)) {
      if (!EFFECTS.includes(k)) e(`${at}: efecto desconocido «${k}».`)
      else if (FLAGS.includes(k) ? typeof x !== 'boolean' : typeof x !== 'number' || Math.abs(x) > 6) e(`${at}: valor no válido en «${k}».`)
    }
  }
  const passives = (o: Obj, at: string) => arr(o, 'passives', at).forEach(p => { if (!WHEN.includes(p.when as string)) e(`${at}: condición desconocida «${String(p.when)}».`); effects(p.effects, at) })
  const uniq = (list: Obj[], at: string) => { const s = new Set<unknown>(); for (const x of list) { if (s.has(x.id)) e(`${at}: identificador repetido «${String(x.id)}».`); s.add(x.id) } }

  for (const k of ['id', 'name', 'motto', 'blurb', 'style']) str(j, k, 'Facción')
  if (reserved.includes(j.id as string)) e(`El identificador «${String(j.id)}» pertenece a una facción incluida.`)
  if (!['muro', 'vela', 'coral', 'ancla', 'faro', 'meridiano', 'rosa'].includes(j.glyph as string)) j.glyph = 'rosa'
  if (isObj(j.trait)) { str(j.trait, 'name', 'Rasgo'); str(j.trait, 'desc', 'Rasgo'); passives(j.trait, 'Rasgo') } else e('Falta «trait».')
  const docs = arr(j, 'doctrines', 'Facción'); uniq(docs, 'Doctrinas')
  if (!docs.length) e('Hace falta al menos una doctrina.')
  docs.forEach(d => { const at = `Doctrina ${String(d.name)}`; for (const k of ['id', 'name', 'desc']) str(d, k, at); passives(d, at) })
  const orders = arr(j, 'orders', 'Facción'); uniq(orders, 'Órdenes')
  orders.forEach(o => {
    const at = `Orden ${String(o.name)}`
    for (const k of ['id', 'name', 'desc']) str(o, k, at)
    num(o, 'cost', at, 0, 6)
    if (!Array.isArray(o.phases) || !o.phases.length || o.phases.some(p => !['maniobra', 'fuego', 'choque'].includes(p as string))) e(`${at}: «phases» no válido.`)
    if (o.effects !== undefined) effects(o.effects, at)
    if (o.heal !== undefined) num(o, 'heal', at, 0, 20)
    if (o.alert && (o.phases as unknown[])?.some(p => p !== 'maniobra')) e(`${at}: una orden de alerta solo puede usarse en maniobra.`)
  })
  const weapons = arr(j, 'weapons', 'Facción'); uniq(weapons, 'Armas')
  weapons.forEach(w => {
    const at = `Arma ${String(w.name)}`
    str(w, 'id', at); str(w, 'name', at)
    if (w.kind !== 'fuego' && w.kind !== 'choque') e(`${at}: «kind» debe ser "fuego" o "choque".`)
    num(w, 'range', at, 0, 96); num(w, 'aim', at, 2, 10); num(w, 'pen', at, 0, 20); dice(w, 'attacks', at); dice(w, 'dmg', at)
    arr(w, 'traits', at).forEach(t => { if (!TRAITS.includes(t.key as string)) e(`${at}: rasgo desconocido «${String(t.key)}».`); value(t, at) })
  })
  const ids = new Set(weapons.map(w => w.id))
  const refs = (v: unknown, at: string) => { if (!Array.isArray(v)) return e(`${at}: «weapons» debe ser una lista.`); for (const x of v) if (!ids.has(x)) e(`${at}: arma desconocida «${String(x)}».`) }
  const units = arr(j, 'units', 'Facción'); uniq(units, 'Unidades')
  units.forEach(u => {
    const at = `Unidad ${String(u.name)}`
    str(u, 'id', at); str(u, 'name', at)
    if (typeof u.blurb !== 'string') u.blurb = ''
    if (!['lider', 'infanteria', 'montada', 'coloso'].includes(u.tag as string)) e(`${at}: «tag» no válido.`)
    num(u, 'move', at, 0, 24); num(u, 'armor', at, 2, 24); num(u, 'hp', at, 1, 60); num(u, 'temple', at, 1, 12); num(u, 'presence', at, 0, 12); num(u, 'radius', at, 0.4, 3)
    refs(u.weapons, at)
    arr(u, 'abilities', at).forEach(a => { if (!ABIL.includes(a.key as string)) e(`${at}: habilidad desconocida «${String(a.key)}».`); value(a, at) })
    const sizes = arr(u, 'sizes', at)
    if (!sizes.length) e(`${at}: falta al menos un tamaño.`)
    sizes.forEach(z => { num(z, 'count', at, 1, 30); num(z, 'points', at, 1, 2000); if (!Number.isInteger(z.count)) e(`${at}: «count» debe ser entero.`) })
    const opts = arr(u, 'options', at); uniq(opts, at)
    opts.forEach(o => { str(o, 'id', at); str(o, 'name', at); num(o, 'points', at, 0, 500); refs(o.weapons, at); if (o.perFive !== undefined && !(Number.isInteger(o.perFive) && (o.perFive as number) >= 1 && (o.perFive as number) <= 5)) e(`${at}: «perFive» debe ser un entero de 1 a 5.`); if (o.replaces !== undefined && typeof o.replaces !== 'boolean') e(`${at}: «replaces» debe ser true o false.`) })
  })
  if (!units.some(u => u.tag === 'lider')) e('Hace falta al menos una unidad con tag "lider".')
  return errors.length ? { errors } : { faction: j as unknown as Faction, errors: [] }
}
