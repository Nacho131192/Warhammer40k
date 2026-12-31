/** Paquetes de datos locales: facciones, escenarios y notas que el jugador importa en su navegador. */
import { parseFaction } from './custom'
import type { Faction, ScenarioDef } from './types'

export interface PackNote { title: string; body: string; source?: string }
export interface Pack { id: string; name: string; factions: Faction[]; scenarios: ScenarioDef[]; notes: PackNote[] }
export const PACK_FORMAT = 'bajamar-paquete'
export const PACK_MAX = 2_000_000
type Obj = Record<string, unknown>
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x)
const text = (x: unknown, max: number): x is string => typeof x === 'string' && !!x.trim() && x.length <= max
const inRange = (x: unknown, a: number, b: number): x is number => typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b

/** Acepta un paquete o una facción suelta. `taken` son los identificadores que ya usan el juego u otros paquetes. */
export function parsePack(raw: string, taken: { factions: string[]; scenarios: string[] }): { pack?: Pack; errors: string[] } {
  if (raw.length > PACK_MAX) return { errors: ['El archivo es demasiado grande (máximo 2 MB).'] }
  let j: unknown
  try { j = JSON.parse(raw) } catch { return { errors: ['El archivo no es JSON válido.'] } }
  if (!isObj(j)) return { errors: ['Se esperaba un objeto con el paquete o la facción.'] }
  if (j.formato !== PACK_FORMAT) {
    if (!('units' in j)) return { errors: [`Falta «formato»: "${PACK_FORMAT}".`] }
    const r = parseFaction(raw, taken.factions)
    return r.faction ? { pack: { id: r.faction.id, name: r.faction.name, factions: [r.faction], scenarios: [], notes: [] }, errors: [] } : { errors: r.errors }
  }
  const errors: string[] = [], list = (k: string): unknown[] => { const v = j[k] ?? []; if (Array.isArray(v)) return v; errors.push(`«${k}» debe ser una lista.`); return [] }
  if (!text(j.id, 60)) errors.push('Paquete: falta «id».')
  if (!text(j.name, 100)) errors.push('Paquete: falta «name».')
  const factions: Faction[] = [], used = [...taken.factions]
  list('factions').forEach((f, i) => {
    const r = parseFaction(JSON.stringify(f), used)
    if (r.faction) { factions.push(r.faction); used.push(r.faction.id) } else errors.push(...r.errors.map(e => `Facción ${i + 1}. ${e}`))
  })
  const scenarios: ScenarioDef[] = [], usedS = [...taken.scenarios]
  list('scenarios').forEach((s, i) => {
    const at = `Escenario ${i + 1}`, before = errors.length
    if (!isObj(s)) return errors.push(`${at}: no es un objeto.`)
    if (!text(s.id, 60) || usedS.includes(s.id)) errors.push(`${at}: «id» falta o está repetido.`)
    if (!text(s.name, 80) || !text(s.desc, 600)) errors.push(`${at}: faltan «name» o «desc».`)
    if (!Array.isArray(s.tide) || s.tide.length < 1 || s.tide.length > 10 || s.tide.some(t => ![0, 1, 2].includes(t as number))) errors.push(`${at}: «tide» debe tener de 1 a 10 valores entre 0 y 2, uno por ronda.`)
    if (!inRange(s.moreBonus, 0, 20) || !inRange(s.raidBonus, 0, 20)) errors.push(`${at}: «moreBonus» y «raidBonus» deben estar entre 0 y 20.`)
    if (!Array.isArray(s.fuentes) || !s.fuentes.length || s.fuentes.length > 9 || s.fuentes.some(f => !isObj(f) || !text(f.name, 60) || !inRange(f.x, 0.03, 0.97) || !inRange(f.y, 0.03, 0.97) || !inRange(f.value, 0, 20))) errors.push(`${at}: «fuentes» debe tener de 1 a 9 objetos con name, x, y y value.`)
    if (errors.length === before) { scenarios.push(s as unknown as ScenarioDef); usedS.push(s.id as string) }
  })
  const notes: PackNote[] = []
  list('notes').forEach((n, i) => {
    if (!isObj(n) || !text(n.title, 160) || !text(n.body, 40_000)) return errors.push(`Nota ${i + 1}: faltan «title» o «body», o son demasiado largos.`)
    notes.push({ title: n.title, body: n.body, ...(text(n.source, 300) ? { source: n.source } : {}) })
  })
  if (!errors.length && !factions.length && !scenarios.length && !notes.length) errors.push('El paquete está vacío.')
  return errors.length ? { errors: errors.slice(0, 20) } : { pack: { id: j.id as string, name: j.name as string, factions, scenarios, notes }, errors: [] }
}
export const packToJson = (p: Pack) => JSON.stringify({ formato: PACK_FORMAT, version: 1, ...p }, null, 2)
