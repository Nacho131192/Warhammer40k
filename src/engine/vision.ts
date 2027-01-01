/** Campo de visión para mostrarlo en pantalla. Usa la misma función de línea de visión que el disparo: no hay una segunda regla. */
import { shootingVolley } from './combat'
import { dist, pointInPoly, segHitsPoly } from './geometry'
import { ability, center, defOf, enemiesOf, figureSight, leadFigure, onTable, pointSight, unitGap, weaponOf, type Sight } from './query'
import type { GameState, TerrainKind, Unit, Vec } from './types'

export interface VisionField { cell: number; cols: number; rows: number; /** 0 oculto, 1 a cubierto, 2 despejado. */ data: Uint8Array; eyes: Vec[] }
const RANK: Record<Sight, 0 | 1 | 2> = { nada: 0, cubierta: 1, libre: 2 }

/** Puntos de vista: la figura guía y las de los extremos. Bastan para dibujar; los objetivos se comprueban con todas. */
export function eyesOf(u: Unit, spots: Vec[] = u.figures.map(f => f.pos)): Vec[] {
  if (spots.length <= 4) return spots.slice()
  const pick = (f: (p: Vec) => number) => spots.reduce((a, p) => (f(p) > f(a) ? p : a))
  const lead = u.figures.some(f => f.pos === spots[0]) ? leadFigure(u).pos : spots[0]
  return [...new Set([lead, pick(p => p.x), pick(p => -p.x), pick(p => p.y), pick(p => -p.y)])]
}
/** Calcula el campo por filas. Quien lo llama decide cuánto trabajo hace en cada fotograma. */
export function* visionSteps(s: GameState, eyes: Vec[], cell: number): Generator<VisionField, VisionField> {
  const cols = Math.ceil(s.map.w / cell), rows = Math.ceil(s.map.h / cell), f: VisionField = { cell, cols, rows, data: new Uint8Array(cols * rows), eyes }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p = { x: Math.min(s.map.w, (i + 0.5) * cell), y: Math.min(s.map.h, (j + 0.5) * cell) }; let best: 0 | 1 | 2 = 0
      for (const e of eyes) { best = Math.max(best, RANK[pointSight(s, e, p)]) as 0 | 1 | 2; if (best === 2) break }
      f.data[j * cols + i] = best
    }
    yield f
  }
  return f
}
export function computeVision(s: GameState, eyes: Vec[], cell = 1): VisionField { const g = visionSteps(s, eyes, cell); for (;;) { const r = g.next(); if (r.done) return r.value } }
export function visionAt(f: VisionField, p: Vec): 0 | 1 | 2 { const i = Math.floor(p.x / f.cell), j = Math.floor(p.y / f.cell); return i < 0 || j < 0 || i >= f.cols || j >= f.rows ? 0 : (f.data[j * f.cols + i] as 0 | 1 | 2) }
/** Distancia a la que se corta la vista en cada dirección desde un punto. */
export function visionRays(f: VisionField, from: Vec, n = 128, max = 60): number[] {
  return Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2, dx = Math.cos(a), dy = Math.sin(a); let d = 0; while (d < max && visionAt(f, { x: from.x + dx * (d + f.cell), y: from.y + dy * (d + f.cell) }) > 0) d += f.cell * 0.5; return d })
}

export interface SightLine { id: string; sight: Sight; gap: number; /** Llega alguna de sus armas. */ inRange: boolean; /** Por qué no podría dispararle ahora, si no puede. */ reason: string | null; through: TerrainKind[] }
/** Qué ve la unidad y qué se interpone, con todas sus figuras. */
export function sightReport(s: GameState, u: Unit): SightLine[] {
  if (!onTable(u)) return []
  const r = defOf(s, u).radius, reach = Math.max(0, ...u.figures.flatMap(f => f.weapons).map(w => weaponOf(s, u.owner, w)).filter(w => w.kind === 'fuego').map(w => w.range))
  return enemiesOf(s, u.owner).map(e => {
    let best: Sight = 'nada'
    for (const f of u.figures) { const v = figureSight(s, f.pos, r, e).sight; if (RANK[v] > RANK[best]) best = v; if (best === 'libre') break }
    const gap = unitGap(s, u, e), a = center(u), b = center(e)
    if (ability(s, e, 'sigiloso') && gap > 12) best = 'nada'
    const v = shootingVolley(s, u, e)
    return { id: e.id, sight: best, gap, inRange: gap <= reach, reason: u.fired ? 'Ya ha disparado' : v.groups.length ? null : v.reason ?? null, through: best === 'libre' ? [] : [...new Set(s.map.terrain.filter(t => t.kind !== 'canal' && segHitsPoly(a, b, t.poly)).map(t => t.kind))] }
  }).sort((x, y) => x.gap - y.gap)
}
/** Primer obstáculo en una dirección. `slope` es lo que sube el rayo por pulgada; `eye`, la altura de los ojos. */
const TALL: Record<TerrainKind, number> = { roca: 3, pecio: 2.6, coral: 1.3, espigon: 0.7, canal: 0 }
export function obstacleAhead(s: GameState, from: Vec, yaw: number, slope: number, eye: number, max = 80): { kind: TerrainKind; dist: number } | null {
  const inside = new Set(s.map.terrain.filter(t => pointInPoly(from, t.poly)).map(t => t.id))
  for (let d = 0.2; d < max; d += 0.2) {
    const y = eye + slope * d, p = { x: from.x + Math.cos(yaw) * d, y: from.y + Math.sin(yaw) * d }
    if (y < 0 || p.x < 0 || p.y < 0 || p.x > s.map.w || p.y > s.map.h) return null
    const t = s.map.terrain.find(z => y < TALL[z.kind] && !inside.has(z.id) && pointInPoly(p, z.poly)); if (t) return { kind: t.kind, dist: d }
  }
  return null
}
/** Fuentes a la vista desde los puntos dados. */
export const wellsInSight = (s: GameState, eyes: Vec[]) => s.fuentes.map(f => ({ id: f.id, name: f.name, sight: (['libre', 'cubierta', 'nada'] as Sight[])[2 - Math.max(...eyes.map(e => RANK[pointSight(s, e, f.pos)]))], gap: Math.min(...eyes.map(e => dist(e, f.pos))) }))
