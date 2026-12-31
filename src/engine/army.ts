import type { ArmyEntry, ArmyList, Faction, UnitDef } from './types'

export function entryPoints(d: UnitDef, e: ArmyEntry): number {
  const size = d.sizes.find(z => z.count === e.size) ?? d.sizes[0]
  const o = d.options.find(x => x.id === e.optionId)
  return size.points + (o ? o.points * (o.perFive ? Math.max(1, Math.floor(e.size / 5)) : 1) : 0)
}
export function armyPoints(f: Faction, a: ArmyList): number {
  return a.units.reduce((n, e) => { const d = f.units.find(u => u.id === e.unitId); return n + (d ? entryPoints(d, e) : 0) }, 0)
}
export const maxCopies = (d: UnitDef) => (d.tag === 'lider' ? 1 : 3)
export function armyIssues(f: Faction | undefined, a: ArmyList): string[] {
  if (!f) return ['La facción de este ejército no está cargada.']
  const out: string[] = [], pts = armyPoints(f, a)
  if (!a.units.length) out.push('Añade al menos una unidad.')
  if (pts > a.limit) out.push(`Sobran ${pts - a.limit} puntos.`)
  if (!a.units.some(e => f.units.find(u => u.id === e.unitId)?.tag === 'lider')) out.push('Hace falta al menos un líder.')
  if (!f.doctrines.some(d => d.id === a.doctrineId)) out.push('Elige una doctrina.')
  for (const d of f.units) {
    const n = a.units.filter(e => e.unitId === d.id).length
    if (n > maxCopies(d)) out.push(`${d.name}: ${maxCopies(d)} como máximo.`)
  }
  for (const e of a.units) {
    const d = f.units.find(u => u.id === e.unitId)
    if (!d) out.push(`Unidad desconocida: ${e.unitId}.`)
    else if (!d.sizes.some(z => z.count === e.size)) out.push(`${d.name}: tamaño no válido.`)
    else if (e.optionId && !d.options.some(o => o.id === e.optionId)) out.push(`${d.name}: equipo no válido.`)
  }
  return out
}
/** Genera un ejército legal que llena el límite. `rnd` devuelve [0,1). */
export function randomArmy(f: Faction, limit: number, rnd: () => number, name = f.name): ArmyList {
  let best: ArmyList | null = null, bestPts = -1
  for (let k = 0; k < 40; k++) {
    const a: ArmyList = { id: `auto-${f.id}-${limit}-${k}`, name, factionId: f.id, doctrineId: f.doctrines[Math.floor(rnd() * f.doctrines.length)].id, limit, units: [] }
    const add = (d: UnitDef) => {
      const size = d.sizes[Math.floor(rnd() * d.sizes.length)].count
      const o = d.options.length && rnd() < 0.6 ? d.options[Math.floor(rnd() * d.options.length)].id : undefined
      const e: ArmyEntry = o ? { unitId: d.id, size, optionId: o } : { unitId: d.id, size }
      if (armyPoints(f, a) + entryPoints(d, e) <= limit && a.units.filter(x => x.unitId === d.id).length < maxCopies(d)) a.units.push(e)
    }
    const pick = (t: UnitDef[]) => t[Math.floor(rnd() * t.length)]
    const leaders = f.units.filter(u => u.tag === 'lider'), core = f.units.filter(u => u.tag === 'infanteria'), rest = f.units.filter(u => u.tag !== 'lider')
    add(pick(leaders)); add(core.length ? pick(core) : pick(rest)); add(core.length ? pick(core) : pick(rest))
    for (let i = 0; i < 30; i++) add(pick(rest))
    const pts = armyPoints(f, a)
    if (pts > bestPts && !armyIssues(f, a).length) { best = a; bestPts = pts }
  }
  if (!best) throw new Error(`No se puede formar un ejército de ${f.name} con ${limit} puntos`)
  return best
}
